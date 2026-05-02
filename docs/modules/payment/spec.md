# Module: Payment

## Tổng quan

Xử lý thanh toán qua **SePay Payment Gateway** (QR ngân hàng, NAPAS, thẻ quốc tế tùy cấu hình merchant), áp voucher, sử dụng điểm tích lũy. Xác nhận giao dịch qua **IPN** (Instant Payment Notification). Escrow/disbursement vẫn theo luồng nghiệp vụ Courtly (tách khỏi cổng).

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_06-1 | Thanh toán trực tuyến | Customer |
| CB_06-2 | Áp voucher | Customer |
| CB_06-1-3 | Sử dụng điểm tích lũy | Customer |

## Database Tables

- `payments`
- `vouchers`
- `voucher_usages`

## Payment Flow

```
Customer tạo booking (PENDING, 10 phút)
         │
         ↓
POST /payments/:bookingId/create
  → Validate voucher (nếu có)
  → Trừ điểm tạm (nếu có)
  → Tính final_amount
  → Lưu payment PENDING + checkout_invoice_number (unique)
  → Ký HMAC form SePay → trả object checkout (action + fields) cho web
         │
         ↓
Web tự POST form tới SePay checkout/init → khách thanh toán trên trang SePay
         │
         ↓
SePay gọi IPN → POST /payments/webhook
  → Verify header X-Secret-Key
  → Cập nhật payment COMPLETED
  → Booking → CONFIRMED
  → Cộng loyalty points
  → Gửi email xác nhận
  → Emit socket events
         │
         ↓
Sau giờ kết thúc → Booking COMPLETED
  → Escrow disburse cho owner
```

## API Endpoints

### POST /api/v1/payments/:bookingId/create

Tạo payment cho booking PENDING.

**Auth:** Required (CUSTOMER, owner của booking)

**Request:**
```json
{
  "method": "MOMO",
  "voucher_code": "WELCOME10",
  "points_to_use": 50
}
```

**Validation:**
- `method`: enum `BANK_TRANSFER | MOMO | ZALOPAY | VNPAY | SHOPEE_PAY`
- `voucher_code`: optional, string 4-20 ký tự
- `points_to_use`: optional, number ≥ 0

**Logic:**

1. Kiểm tra booking thuộc customer, status = PENDING, chưa hết 10 phút
2. **Áp voucher** (nếu có):
   a. Tìm voucher theo code (case-insensitive)
   b. Validate: tồn tại, status ACTIVE, trong khoảng start_date - end_date
   c. Check điều kiện: min_order_amount, target_tiers (hạng KH), branch_id (nếu voucher chủ sân)
   d. Check lượt dùng: current_uses < max_uses, user usage < uses_per_user
   e. Tính giảm giá: PERCENT → `min(value% * total_amount, max_discount)` (max_discount nếu có, else cap tại total_amount). FIXED → `value`
   f. Không áp cho phí dịch vụ
3. **Sử dụng điểm** (nếu có):
   a. Check customer_tiers.active_points ≥ points_to_use
   b. Quy đổi: 10 điểm = 1.000đ
   c. Áp dụng SAU voucher: `remaining = total_amount - voucher_discount - points_value`
   d. Không cho final_amount < 0
4. Cập nhật booking: discount_amount, final_amount, voucher_id, points_used
5. Tạo payment record PENDING, gán `checkout_invoice_number` dạng `COURTLY-{payment_uuid}`
6. **SePay checkout (server-side):** package [`sepay-pg-node`](https://www.npmjs.com/package/sepay-pg-node) — `SePayPgClient`, `checkout.initOneTimePaymentFields()`, `checkout.initCheckoutUrl()` (chữ ký HMAC do SDK). URL mặc định sandbox `…/v1/checkout/init`; có thể ép bằng `SEPAY_CHECKOUT_INIT_URL`. Map phương thức: `BANK_TRANSFER` → `BANK_TRANSFER`; ví (`MOMO` / `ZALOPAY` / …) → `NAPAS_BANK_TRANSFER`.

**Response 200:**
```json
{
  "data": {
    "payment_id": "uuid",
    "booking_id": "uuid",
    "method": "MOMO",
    "amount": 135000,
    "original_amount": 150000,
    "voucher_discount": 15000,
    "points_discount": 0,
    "checkout": {
      "action": "https://pay-sandbox.sepay.vn/v1/checkout/init",
      "method": "POST",
      "fields": {
        "merchant": "...",
        "operation": "PURCHASE",
        "payment_method": "NAPAS_BANK_TRANSFER",
        "order_amount": "135000",
        "currency": "VND",
        "order_invoice_number": "COURTLY-...",
        "order_description": "...",
        "customer_id": "...",
        "success_url": "...",
        "error_url": "...",
        "cancel_url": "...",
        "signature": "..."
      }
    },
    "expires_at": "2026-03-26T10:10:00Z"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `BOOKING_EXPIRED` | Phiên đặt sân đã hết hạn |
| 400 | `INVALID_VOUCHER` | Mã voucher không hợp lệ |
| 400 | `VOUCHER_EXPIRED` | Mã voucher này đã hết hạn sử dụng |
| 400 | `VOUCHER_USED` | Mã voucher này đã được sử dụng |
| 400 | `VOUCHER_MIN_ORDER` | Đơn hàng chưa đạt giá trị tối thiểu để áp dụng mã này |
| 400 | `INSUFFICIENT_POINTS` | Số điểm không đủ. Bạn hiện có X điểm |
| 400 | `INVALID_AMOUNT` | Số tiền thanh toán không hợp lệ (final_amount dưới 1đ) |
| 400 | `PAYMENT_FAILED` | Thanh toán không thành công. Vui lòng thử lại hoặc chọn phương thức khác |

---

### POST /api/v1/payments/webhook

SePay **IPN** khi trạng thái đơn thay đổi.

**Auth:** Không JWT. Xác thực header `X-Secret-Key` trùng `SEPAY_SECRET_KEY` (cấu hình trên dashboard SePay, kiểu SECRET_KEY).

**Headers:** `X-Secret-Key: <secret>`, `Content-Type: application/json`

**Request (ví dụ, theo [IPN SePay](https://developer.sepay.vn/vi/cong-thanh-toan/IPN)):**
```json
{
  "notification_type": "ORDER_PAID",
  "order": {
    "id": "uuid",
    "order_invoice_number": "COURTLY-...",
    "order_status": "CAPTURED",
    "order_amount": "135000.00",
    "order_description": "..."
  },
  "transaction": {
    "transaction_id": "...",
    "transaction_status": "APPROVED",
    "transaction_amount": "135000"
  }
}
```

**Logic:**
1. Thiếu/sai `X-Secret-Key` → 401 `UNAUTHORIZED`
2. Không có `order.order_invoice_number` → 200 `{ "success": true }` (bỏ qua)
3. Tìm payment theo `checkout_invoice_number` = `order_invoice_number`
4. Không thấy hoặc payment không còn `PENDING` → 200 (idempotent)
5. `notification_type === "ORDER_PAID"` và `order.order_status === "CAPTURED"`: so khớp số tiền IPN với `payment.amount` (parse số thập phân → VNĐ int); lệch → 400 `AMOUNT_MISMATCH`
6. Success: giống bước PayOS cũ — COMPLETED, CONFIRMED, voucher/points/loyalty/notifications/socket/cache
7. `order_status` FAILED/CANCELLED hoặc `ORDER_FAILED`: payment → FAILED, booking giữ PENDING

**Response:** 200 + `{ "success": true }` khi xử lý xong (SePay yêu cầu HTTP 200 để xác nhận đã nhận).

**Cấu hình merchant:** IPN URL public HTTPS trỏ tới `https://<API_HOST>/api/v1/payments/webhook`.

---

### GET /api/v1/payments/:bookingId/status

Check trạng thái thanh toán (polling fallback nếu webhook chậm).

**Auth:** Required (CUSTOMER)

**Response 200:**
```json
{
  "data": {
    "booking_id": "uuid",
    "payment_status": "COMPLETED",
    "booking_status": "CONFIRMED"
  }
}
```

---

### POST /api/v1/vouchers/validate

Kiểm tra mã voucher hợp lệ (trước khi thanh toán, hiển thị preview giảm giá).

**Auth:** Required (CUSTOMER)

**Request:**
```json
{
  "code": "WELCOME10",
  "booking_id": "uuid"
}
```

**Logic:**
1. Tìm voucher theo code
2. Validate tất cả điều kiện (status, dates, min_order, tier, branch, usage limits)
3. Tính preview giảm giá

**Response 200:**
```json
{
  "data": {
    "valid": true,
    "code": "WELCOME10",
    "name": "Ưu đãi chào mừng",
    "type": "PERCENT",
    "value": 10,
    "discount_amount": 15000,
    "message": "Giảm 10% (tối đa 15.000đ)"
  }
}
```

**Response 200 (invalid):**
```json
{
  "data": {
    "valid": false,
    "message": "Mã voucher này đã hết hạn sử dụng"
  }
}
```

---

## Voucher Rules

1. Tối đa 1 voucher/booking
2. Voucher chủ sân chỉ áp dụng tại cơ sở đó (`branch_id` khớp)
3. Voucher hệ thống (admin) áp dụng mọi cơ sở (`branch_id` = NULL)
4. Không áp cho phí dịch vụ
5. Có thể kết hợp voucher + điểm: voucher áp trước, điểm sau
6. Voucher giảm % max 50% giá trị booking (cho voucher chủ sân)
7. `auto_apply` = true: frontend tự hiển thị voucher tốt nhất
8. `combinable` field tồn tại trong schema nhưng hiện **LUÔN = false** và bị ignore. Sẽ implement khi cần multi-voucher support

## Points Redemption Rules

1. Quy đổi: 10 điểm = 1.000đ
2. Chỉ dùng điểm đang active (chưa hết hạn)
3. Áp dụng SAU voucher discount
4. final_amount không thể < 0
5. Điểm bị trừ ngay khi payment thành công

## Escrow & Disbursement

1. Tiền vào escrow (theo chính sách SePay + vận hành Courtly) khi payment COMPLETED
2. Sau booking COMPLETED (giờ kết thúc qua):
   - Job `escrow:disburse` chạy
   - Kiểm tra owner có bank_account VERIFIED
   - Tính: `disburse_amount = final_amount - platform_fee - payment_gateway_fee`
   - Platform fee: theo tier owner (Starter 10%, Partner 7%, Premium 4%, Elite 1.5%)
   - Payment gateway fee: 1.5% cố định (có thể điều chỉnh theo hợp đồng SePay)
   - Giải ngân: tích hợp API đối soát / thủ công tùy quy trình
3. Owner chưa có bank_account verified → tiền giữ escrow cho đến khi verify

## Email Templates

| Template | Trigger | Nội dung |
|----------|---------|----------|
| `booking-confirmed` | Payment COMPLETED | Chi tiết booking + mã QR |
| `booking-cancelled` | Booking CANCELLED | Thông báo hủy + nhắc chính sách |
| `payment-receipt` | Payment COMPLETED | Biên lai thanh toán |
