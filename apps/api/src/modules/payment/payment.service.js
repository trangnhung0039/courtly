import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { AppError } from '../../lib/error.js';
import {
  createSepayClient,
  mapCourtlyMethodToSepayPg,
} from '../../lib/sepay.js';

const PAYMENT_FEE_PERCENT = 1.5;
import { getIO } from '../../lib/socket.js';
import { env } from '../../config/env.js';
import { emitScheduleUpdate } from '../booking/booking.service.js';

// ─── Constants ──────────────────────────────────────────

const POINTS_PER_UNIT = 10;
const POINTS_VALUE_PER_UNIT = 1000;
const LOYALTY_EXPIRY_MONTHS = 12;
const FIRST_BOOKING_BONUS = 20;

// ─── Helpers ────────────────────────────────────────────

function extractTime(dateObj) {
  if (!dateObj) return null;
  return dateObj.toISOString().slice(11, 16);
}

function emitSocket(event, room, payload) {
  try {
    const io = getIO();
    io.to(room).emit(event, payload);
  } catch {
    // Socket not initialized in tests
  }
}

function formatVoucherMessage(voucher) {
  return voucher.type === 'PERCENT'
    ? `Giảm ${voucher.value}%${voucher.maxDiscount ? ` (tối đa ${voucher.maxDiscount.toLocaleString('vi-VN')}đ)` : ''}`
    : `Giảm ${voucher.value.toLocaleString('vi-VN')}đ`;
}

async function getOwnedBookingOrThrow(customerId, bookingId) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking || booking.customerId !== customerId) {
    throw new AppError(
      'Không tìm thấy đặt sân',
      404,
      'NOT_FOUND',
    );
  }

  return booking;
}

// ─── Voucher Validation ─────────────────────────────────

async function validateVoucherForBooking(
  code, booking, customerTier, tx,
) {
  const voucher = await tx.voucher.findFirst({
    where: {
      code: { equals: code, mode: 'insensitive' },
    },
  });

  if (!voucher) {
    throw new AppError(
      'Mã voucher không hợp lệ',
      400,
      'INVALID_VOUCHER',
    );
  }

  const now = new Date();

  if (voucher.status !== 'ACTIVE') {
    throw new AppError(
      'Mã voucher không hợp lệ',
      400,
      'INVALID_VOUCHER',
    );
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now < voucher.startDate || today > voucher.endDate) {
    throw new AppError(
      'Mã voucher này đã hết hạn sử dụng',
      400,
      'VOUCHER_EXPIRED',
    );
  }

  if (
    voucher.minOrderAmount > 0
    && booking.totalAmount < voucher.minOrderAmount
  ) {
    throw new AppError(
      'Đơn hàng chưa đạt giá trị tối thiểu để áp dụng mã này',
      400,
      'VOUCHER_MIN_ORDER',
    );
  }

  if (
    voucher.targetTiers.length > 0
    && customerTier
    && !voucher.targetTiers.includes(customerTier.tier)
  ) {
    throw new AppError(
      'Mã voucher không hợp lệ',
      400,
      'INVALID_VOUCHER',
    );
  }

  if (
    voucher.branchId
    && voucher.branchId !== booking.branchId
    && !voucher.applicableBranchIds.includes(booking.branchId)
  ) {
    throw new AppError(
      'Mã voucher không hợp lệ',
      400,
      'INVALID_VOUCHER',
    );
  }

  if (
    voucher.applicableBranchIds.length > 0
    && !voucher.applicableBranchIds.includes(booking.branchId)
  ) {
    throw new AppError(
      'Mã voucher không hợp lệ',
      400,
      'INVALID_VOUCHER',
    );
  }

  if (voucher.maxUses && voucher.currentUses >= voucher.maxUses) {
    throw new AppError(
      'Mã voucher này đã được sử dụng',
      400,
      'VOUCHER_USED',
    );
  }

  const userUsageCount = await tx.voucherUsage.count({
    where: {
      voucherId: voucher.id,
      userId: booking.customerId,
    },
  });

  if (userUsageCount >= voucher.usesPerUser) {
    throw new AppError(
      'Mã voucher này đã được sử dụng',
      400,
      'VOUCHER_USED',
    );
  }

  let discountAmount;
  if (voucher.type === 'PERCENT') {
    discountAmount = Math.floor(
      (voucher.value / 100) * booking.totalAmount,
    );
    if (voucher.maxDiscount) {
      discountAmount = Math.min(discountAmount, voucher.maxDiscount);
    }
  } else {
    discountAmount = voucher.value;
  }

  discountAmount = Math.min(discountAmount, booking.totalAmount);

  return { voucher, discountAmount };
}

// ─── Voucher Preview (public) ───────────────────────────

export async function validateVoucher(customerId, { code, booking_id }) {
  const booking = await getOwnedBookingOrThrow(customerId, booking_id);

  const customerTier = await db.customerTierRecord.findUnique({
    where: { userId: customerId },
  });

  try {
    const { voucher, discountAmount } =
      await validateVoucherForBooking(
        code, booking, customerTier, db,
      );

    const message = formatVoucherMessage(voucher);

    return {
      valid: true,
      code: voucher.code,
      name: voucher.name,
      type: voucher.type,
      value: voucher.value,
      discount_amount: discountAmount,
      message,
    };
  } catch (err) {
    if (err instanceof AppError) {
      return {
        valid: false,
        message: err.message,
      };
    }
    throw err;
  }
}

export async function listAvailableVouchers(customerId, bookingId) {
  const booking = await getOwnedBookingOrThrow(customerId, bookingId);
  const customerTier = await db.customerTierRecord.findUnique({
    where: { userId: customerId },
  });
  const now = new Date();

  const candidates = await db.voucher.findMany({
    where: {
      status: 'ACTIVE',
      startDate: { lte: now },
      endDate: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
      OR: [
        { branchId: null, applicableBranchIds: { isEmpty: true } },
        { branchId: booking.branchId },
        { applicableBranchIds: { has: booking.branchId } },
      ],
    },
    orderBy: [
      { autoApply: 'desc' },
      { endDate: 'asc' },
      { createdAt: 'desc' },
    ],
  });

  const vouchers = [];

  for (const candidate of candidates) {
    try {
      const { voucher, discountAmount } = await validateVoucherForBooking(
        candidate.code,
        booking,
        customerTier,
        db,
      );

      vouchers.push({
        code: voucher.code,
        name: voucher.name,
        description: voucher.description ?? null,
        type: voucher.type,
        value: voucher.value,
        discount_amount: discountAmount,
        min_order_amount: voucher.minOrderAmount,
        end_date: voucher.endDate.toISOString(),
        auto_apply: voucher.autoApply,
        message: formatVoucherMessage(voucher),
      });
    } catch (err) {
      if (!(err instanceof AppError)) {
        throw err;
      }
    }
  }

  vouchers.sort((a, b) => (
    b.discount_amount - a.discount_amount
    || Number(b.auto_apply) - Number(a.auto_apply)
    || a.code.localeCompare(b.code)
  ));

  return {
    booking_id: bookingId,
    count: vouchers.length,
    vouchers,
  };
}

function normalizeEnvSecret(value) {
  if (value == null || value === '') return '';
  return String(value).replace(/^\uFEFF/, '').trim();
}

function getSepayIpnAllowedSecrets() {
  const keys = [env.SEPAY_IPN_SECRET_KEY, env.SEPAY_SECRET_KEY]
    .map(normalizeEnvSecret)
    .filter(Boolean);
  return [...new Set(keys)];
}

/** @param {{ secretKey?: string | null; authorization?: string | null; extraSecrets?: string[] }} auth */
function collectIpnCredentialAttempts(auth) {
  const attempts = [];
  const sk = normalizeEnvSecret(auth?.secretKey);
  if (sk) attempts.push(sk);
  for (const x of auth?.extraSecrets ?? []) {
    const t = normalizeEnvSecret(x);
    if (t) attempts.push(t);
  }
  const raw = String(auth?.authorization ?? '').trim();
  if (raw) {
    const apikey = /^Apikey\s+(.+)$/i.exec(raw);
    if (apikey) attempts.push(normalizeEnvSecret(apikey[1]));
    const bearer = /^Bearer\s+(.+)$/i.exec(raw);
    if (bearer) attempts.push(normalizeEnvSecret(bearer[1]));
  }
  return attempts;
}

/** @param {{ secretKey?: string | null; authorization?: string | null }} auth */
function verifySepayIpnAuth(auth) {
  const allowed = getSepayIpnAllowedSecrets();
  const attempts = collectIpnCredentialAttempts(auth);
  if (attempts.some((a) => allowed.includes(a))) return true;
  if (attempts.length === 0 && env.SEPAY_IPN_ALLOW_MISSING_SECRET) {
    console.warn(
      'SePay IPN: không có X-Secret-Key / Authorization — chấp nhận vì SEPAY_IPN_ALLOW_MISSING_SECRET=true (không dùng production)',
    );
    return true;
  }
  return false;
}

/**
 * Khởi tạo field form POST SePay; khi lỗi cấu hình/SDK sẽ đánh dấu payment FAILED.
 * @param {string} paymentRowId
 * @param {{ method: string, amount: number, checkoutInvoiceNumber: string | null | undefined, orderDescription: string, customerId: string, successUrl: string, errorUrl: string, cancelUrl: string }} opts
 */
async function createSepayCheckoutFieldsForPayment(paymentRowId, opts) {
  const {
    method,
    amount,
    checkoutInvoiceNumber,
    orderDescription,
    customerId,
    successUrl,
    errorUrl,
    cancelUrl,
  } = opts;

  if (!env.SEPAY_MERCHANT_ID || !env.SEPAY_SECRET_KEY) {
    await db.payment.update({
      where: { id: paymentRowId },
      data: { status: 'FAILED' },
    });
    throw new AppError(
      'Chưa cấu hình SePay: thiếu SEPAY_MERCHANT_ID hoặc SEPAY_SECRET_KEY trong .env của API',
      400,
      'SEPAY_NOT_CONFIGURED',
    );
  }

  if (amount < 1) {
    await db.payment.update({
      where: { id: paymentRowId },
      data: { status: 'FAILED' },
    });
    throw new AppError(
      'Số tiền thanh toán không hợp lệ',
      400,
      'INVALID_AMOUNT',
    );
  }

  if (!checkoutInvoiceNumber) {
    throw new AppError(
      'Giao dịch thanh toán chưa sẵn sàng, vui lòng thử lại',
      400,
      'PAYMENT_INVALID',
    );
  }

  let client;
  try {
    client = createSepayClient();
  } catch (err) {
    console.error('SePay SePayPgClient init failed:', err);
    await db.payment.update({
      where: { id: paymentRowId },
      data: { status: 'FAILED' },
    });
    throw new AppError(
      'Thanh toán không thành công. Vui lòng thử lại hoặc chọn phương thức khác',
      400,
      'PAYMENT_FAILED',
    );
  }

  let checkoutRaw;
  try {
    checkoutRaw = client.checkout.initOneTimePaymentFields({
      operation: 'PURCHASE',
      payment_method: mapCourtlyMethodToSepayPg(method),
      order_invoice_number: checkoutInvoiceNumber,
      order_amount: amount,
      currency: 'VND',
      order_description: orderDescription,
      customer_id: customerId,
      success_url: successUrl,
      error_url: errorUrl,
      cancel_url: cancelUrl,
    });
  } catch (err) {
    console.error('SePay initOneTimePaymentFields failed:', err);
    await db.payment.update({
      where: { id: paymentRowId },
      data: { status: 'FAILED' },
    });
    const isDev = env.NODE_ENV !== 'production';
    const detail = err instanceof Error ? err.message : String(err);
    if (isDev) {
      throw new AppError(
        `Lỗi tạo form SePay: ${detail}`,
        400,
        'SEPAY_CHECKOUT_ERROR',
      );
    }
    throw new AppError(
      'Thanh toán không thành công. Vui lòng thử lại hoặc chọn phương thức khác',
      400,
      'PAYMENT_FAILED',
    );
  }

  const checkoutFieldsStr = Object.fromEntries(
    Object.entries(checkoutRaw).map(([k, v]) => [
      k,
      v === null || v === undefined ? '' : String(v),
    ]),
  );

  const action = env.SEPAY_CHECKOUT_INIT_URL?.trim()
    || client.checkout.initCheckoutUrl();

  return { action, fields: checkoutFieldsStr };
}

async function buildSepayCheckoutResponse({
  customerId,
  bookingId,
  booking,
  paymentRow,
  method,
  finalAmount,
  voucherDiscount,
  pointsDiscount,
}) {
  const dateStr = booking.date
    ? booking.date.toISOString().slice(0, 10)
    : '';
  const startTime = extractTime(booking.startTime) ?? '';

  const orderDescription =
    `Đặt sân ${booking.court.name} - ${dateStr} ${startTime}`.slice(0, 500);

  const { action, fields } = await createSepayCheckoutFieldsForPayment(
    paymentRow.id,
    {
      method,
      amount: finalAmount,
      checkoutInvoiceNumber: paymentRow.checkoutInvoiceNumber,
      orderDescription,
      customerId,
      successUrl: `${env.WEB_URL}/booking/${bookingId}/success`,
      errorUrl: `${env.WEB_URL}/booking/${bookingId}/cancel`,
      cancelUrl: `${env.WEB_URL}/booking/${bookingId}/cancel`,
    },
  );

  return {
    payment_id: paymentRow.id,
    booking_id: bookingId,
    method,
    amount: finalAmount,
    original_amount: booking.totalAmount,
    voucher_discount: voucherDiscount,
    points_discount: pointsDiscount,
    checkout: {
      action,
      method: 'POST',
      fields,
    },
    expires_at: booking.expiresAt?.toISOString() ?? null,
  };
}

const OWNER_SUBSCRIPTION_PLAN_CONFIG = {
  PARTNER: { monthlyFee: 499_000, feePercent: 7 },
  PREMIUM: { monthlyFee: 999_000, feePercent: 4 },
  ELITE: { monthlyFee: 1_999_000, feePercent: 1.5 },
};

const PLAN_DISPLAY = {
  PARTNER: 'Partner',
  PREMIUM: 'Premium',
  ELITE: 'Elite',
};

export async function creditOwnerBookingEarning(tx, booking) {
  const existing = await tx.ownerWalletTransaction.findUnique({
    where: { bookingId: booking.id },
  });

  if (existing) {
    return existing;
  }

  const tierRecord = await tx.ownerTierRecord.findUnique({
    where: { userId: booking.branch.ownerId },
    select: { feePercent: true },
  });

  const platformFeePercent = tierRecord ? Number(tierRecord.feePercent) : 10;
  const platformFee = Math.round(booking.finalAmount * platformFeePercent / 100);
  const paymentFee = Math.round(booking.finalAmount * PAYMENT_FEE_PERCENT / 100);
  const ownerAmount = Math.max(0, booking.finalAmount - platformFee - paymentFee);

  if (ownerAmount < 1) {
    return null;
  }

  return tx.ownerWalletTransaction.create({
    data: {
      ownerId: booking.branch.ownerId,
      type: 'BOOKING_EARNING',
      amount: ownerAmount,
      bookingId: booking.id,
      note: `Doanh thu booking ${booking.id.slice(0, 8)}`,
    },
  });
}

/**
 * Form POST SePay cho phí gói chủ sân (không gắn booking).
 */
export async function buildOwnerSubscriptionSepayResponse(
  paymentRow,
  { ownerUserId, planKey, method },
) {
  const label = PLAN_DISPLAY[planKey] || planKey;
  const orderDescription =
    `Courtly — Phí gói ${label} (tháng)`.slice(0, 500);

  const { action, fields } = await createSepayCheckoutFieldsForPayment(
    paymentRow.id,
    {
      method,
      amount: paymentRow.amount,
      checkoutInvoiceNumber: paymentRow.checkoutInvoiceNumber,
      orderDescription,
      customerId: ownerUserId,
      successUrl: `${env.OWNER_URL}/finance/fees?paid=1`,
      errorUrl: `${env.OWNER_URL}/finance/fees?paid=0`,
      cancelUrl: `${env.OWNER_URL}/finance/fees?paid=0`,
    },
  );

  return {
    checkout: {
      action,
      method: 'POST',
      fields,
    },
    payment_id: paymentRow.id,
    plan: planKey,
    monthly_fee: paymentRow.amount,
    message: 'Đang chuyển tới cổng thanh toán SePay…',
  };
}

// ─── Create Payment ─────────────────────────────────────

export async function createPayment(customerId, bookingId, body) {
  const { method, voucher_code, points_to_use } = body;

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      court: { select: { name: true } },
      branch: { select: { name: true } },
      payment: { select: { id: true, status: true } },
    },
  });

  if (!booking) {
    throw new AppError('Không tìm thấy đặt sân', 404, 'NOT_FOUND');
  }

  if (booking.customerId !== customerId) {
    throw new AppError(
      'Không có quyền thanh toán đặt sân này',
      403,
      'FORBIDDEN',
    );
  }

  if (booking.status !== 'PENDING') {
    throw new AppError(
      'Đặt sân không ở trạng thái chờ thanh toán',
      400,
      'INVALID_STATUS',
    );
  }

  if (booking.expiresAt && new Date() > booking.expiresAt) {
    throw new AppError(
      'Phiên đặt sân đã hết hạn',
      400,
      'BOOKING_EXPIRED',
    );
  }

  if (booking.payment?.status === 'PENDING') {
    const paymentRow = await db.payment.findUnique({
      where: { id: booking.payment.id },
    });
    if (!paymentRow) {
      throw new AppError('Không tìm thấy giao dịch thanh toán', 404, 'NOT_FOUND');
    }
    if (method !== paymentRow.method) {
      await db.payment.update({
        where: { id: paymentRow.id },
        data: { method },
      });
      paymentRow.method = method;
    }
    const fullBooking = await db.booking.findUnique({
      where: { id: bookingId },
      include: {
        court: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });
    if (!fullBooking) {
      throw new AppError('Không tìm thấy đặt sân', 404, 'NOT_FOUND');
    }
    const pointsDiscount = Math.floor(
      (fullBooking.pointsUsed / POINTS_PER_UNIT) * POINTS_VALUE_PER_UNIT,
    );
    const voucherDiscount = Math.max(
      0,
      fullBooking.discountAmount - pointsDiscount,
    );

    const isMock = env.SEPAY_MERCHANT_ID === 'MOCK';
    if (paymentRow.amount === 0 || isMock) {
      const fullPayment = await db.payment.findUnique({
        where: { id: paymentRow.id },
        include: {
          booking: {
            include: {
              court: { select: { id: true, name: true } },
              branch: {
                select: { id: true, name: true, ownerId: true },
              },
              customer: {
                select: { id: true, fullName: true, email: true },
              },
            },
          },
        },
      });

      if (paymentRow.amount === 0) {
        if (fullPayment && fullPayment.status === 'PENDING') {
          await handlePaymentSuccess(
            fullPayment,
            { reference: 'FULL_DISCOUNT' },
          );
        }

        return {
          payment_id: paymentRow.id,
          booking_id: bookingId,
          method: paymentRow.method,
          amount: paymentRow.amount,
          original_amount: fullBooking.totalAmount,
          voucher_discount: voucherDiscount,
          points_discount: pointsDiscount,
          status: 'COMPLETED',
          message: 'Thanh toán thành công',
        };
      }

      // If isMock and amount > 0, return owner bank details
      const ownerBank = await db.bankAccount.findFirst({
        where: { ownerId: fullBooking.branch.ownerId, status: 'VERIFIED' },
        orderBy: { createdAt: 'desc' },
      }) || await db.bankAccount.findFirst({
        where: { ownerId: fullBooking.branch.ownerId },
        orderBy: { createdAt: 'desc' },
      });

      return {
        payment_id: paymentRow.id,
        booking_id: bookingId,
        method: paymentRow.method,
        amount: paymentRow.amount,
        original_amount: fullBooking.totalAmount,
        voucher_discount: voucherDiscount,
        points_discount: pointsDiscount,
        status: 'PENDING',
        is_mock: true,
        mock_bank_info: ownerBank ? {
          bank_name: ownerBank.bankName,
          account_number: ownerBank.accountNumber,
          account_holder: ownerBank.accountHolder,
        } : null,
        message: 'Vui lòng thực hiện chuyển khoản giả lập để hoàn tất',
      };
    }

    return buildSepayCheckoutResponse({
      customerId,
      bookingId,
      booking: fullBooking,
      paymentRow,
      method: paymentRow.method,
      finalAmount: paymentRow.amount,
      voucherDiscount,
      pointsDiscount,
    });
  }

  if (booking.payment && booking.payment.status === 'COMPLETED') {
    throw new AppError(
      'Đặt sân này đã được thanh toán',
      400,
      'ALREADY_PAID',
    );
  }

  const customerTier = await db.customerTierRecord.findUnique({
    where: { userId: customerId },
  });

  const result = await db.$transaction(async (tx) => {
    let voucherId = null;
    let voucherDiscount = 0;

    if (voucher_code) {
      const vResult = await validateVoucherForBooking(
        voucher_code, booking, customerTier, tx,
      );
      voucherDiscount = vResult.discountAmount;
      voucherId = vResult.voucher.id;
    }

    let pointsDiscount = 0;
    let pointsUsed = 0;

    if (points_to_use && points_to_use > 0) {
      if (!customerTier || customerTier.activePoints < points_to_use) {
        const available = customerTier?.activePoints ?? 0;
        throw new AppError(
          `Số điểm không đủ. Bạn hiện có ${available} điểm`,
          400,
          'INSUFFICIENT_POINTS',
        );
      }

      pointsUsed = points_to_use;
      pointsDiscount = Math.floor(
        (points_to_use / POINTS_PER_UNIT) * POINTS_VALUE_PER_UNIT,
      );
    }

    const totalDiscount = voucherDiscount + pointsDiscount;
    const finalAmount = Math.max(
      0, booking.totalAmount - totalDiscount,
    );

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        discountAmount: totalDiscount,
        finalAmount,
        voucherId,
        pointsUsed,
      },
    });

    if (booking.payment && booking.payment.status === 'FAILED') {
      await tx.payment.delete({
        where: { id: booking.payment.id },
      });
    }

    const payment = await tx.payment.create({
      data: {
        bookingId,
        method,
        amount: finalAmount,
        status: 'PENDING',
      },
    });

    const checkoutInvoiceNumber = `COURTLY-${payment.id}`;

    await tx.payment.update({
      where: { id: payment.id },
      data: { checkoutInvoiceNumber },
    });

    return {
      payment: { ...payment, checkoutInvoiceNumber },
      finalAmount,
      voucherDiscount,
      pointsDiscount,
    };
  });

  const isMock = env.SEPAY_MERCHANT_ID === 'MOCK';
  if (result.finalAmount === 0 || isMock) {
    const fullPayment = await db.payment.findUnique({
      where: { id: result.payment.id },
      include: {
        booking: {
          include: {
            court: { select: { id: true, name: true } },
            branch: {
              select: { id: true, name: true, ownerId: true },
            },
            customer: {
              select: { id: true, fullName: true, email: true },
            },
          },
        },
      },
    });

    if (fullPayment) {
      await handlePaymentSuccess(
        fullPayment,
        { reference: isMock ? `MOCK_TX_${Date.now()}` : 'FULL_DISCOUNT' },
      );
    }

    return {
      payment_id: result.payment.id,
      booking_id: bookingId,
      method,
      amount: result.finalAmount,
      original_amount: booking.totalAmount,
      voucher_discount: result.voucherDiscount,
      points_discount: result.pointsDiscount,
      status: 'COMPLETED',
      message: isMock ? 'Thanh toán giả lập thành công' : 'Thanh toán thành công',
    };
  }

  return buildSepayCheckoutResponse({
    customerId,
    bookingId,
    booking,
    paymentRow: result.payment,
    method,
    finalAmount: result.finalAmount,
    voucherDiscount: result.voucherDiscount,
    pointsDiscount: result.pointsDiscount,
  });
}

export async function confirmMockPayment(customerId, bookingId) {
  const isMock = env.SEPAY_MERCHANT_ID === 'MOCK';
  if (!isMock) {
    throw new AppError('Chức năng này chỉ khả dụng trong môi trường giả lập', 403, 'FORBIDDEN');
  }

  const payment = await db.payment.findFirst({
    where: {
      bookingId,
      status: 'PENDING',
    },
    include: {
      booking: {
        include: {
          court: { select: { id: true, name: true } },
          branch: {
            select: { id: true, name: true, ownerId: true },
          },
          customer: {
            select: { id: true, fullName: true, email: true },
          },
        },
      },
    },
  });

  if (!payment) {
    throw new AppError('Không tìm thấy giao dịch thanh toán chờ xử lý', 404, 'NOT_FOUND');
  }

  if (payment.booking?.customerId !== customerId) {
    throw new AppError('Bạn không có quyền thực hiện hành động này', 403, 'FORBIDDEN');
  }

  await handlePaymentSuccess(payment, {
    reference: `MOCK_CONFIRM_${Date.now()}`,
  });

  return { message: 'Xác nhận thanh toán giả lập thành công' };
}

// ─── SePay IPN (webhook) ─────────────────────────────────

function parseVndAmount(value) {
  if (value == null || value === '') return null;
  const n = Number.parseFloat(String(value).replaceAll(',', ''));
  if (Number.isNaN(n)) return null;
  return Math.round(n);
}

export async function handleWebhook(body, authInput) {
  const auth =
    authInput == null
      ? {}
      : typeof authInput === 'string'
        ? { secretKey: authInput }
        : authInput;

  const allowedSecrets = getSepayIpnAllowedSecrets();
  const needSecrets =
    allowedSecrets.length > 0 || !env.SEPAY_IPN_ALLOW_MISSING_SECRET;

  if (needSecrets && allowedSecrets.length === 0) {
    console.warn('SePay IPN: SEPAY_SECRET_KEY / SEPAY_IPN_SECRET_KEY not configured');
    throw new AppError(
      'Cấu hình thanh toán chưa đầy đủ',
      503,
      'SERVICE_UNAVAILABLE',
    );
  }

  if (!verifySepayIpnAuth(auth)) {
    const tries = collectIpnCredentialAttempts(auth);
    console.warn(
      'SePay IPN: xác thực thất bại — IPN phải gửi X-Secret-Key (hoặc x-api-key) trùng SEPAY_IPN_SECRET_KEY hoặc SEPAY_SECRET_KEY trong apps/api/.env. Đã nhận credential:',
      tries.length > 0
        ? `có (${tries.map((t) => t.length).join(',')} ký tự)`
        : 'không (SePay chưa gửi header — kiểm tra Cổng thanh toán → IPN → Authentication = SECRET_KEY và lưu).',
      '| Kỳ vọng độ dài secret trong .env:',
      getSepayIpnAllowedSecrets().map((k) => k.length).join(',') || '(chưa cấu hình)',
    );
    throw new AppError(
      'Không được phép',
      401,
      'UNAUTHORIZED',
    );
  }

  const notificationType = body?.notification_type;
  const order = body?.order;
  const txn = body?.transaction;

  if (!order?.order_invoice_number) {
    return { success: true };
  }

  const payment = await db.payment.findFirst({
    where: { checkoutInvoiceNumber: order.order_invoice_number },
    include: {
      booking: {
        include: {
          court: { select: { id: true, name: true } },
          branch: {
            select: { id: true, name: true, ownerId: true },
          },
          customer: {
            select: { id: true, fullName: true, email: true },
          },
        },
      },
    },
  });

  if (!payment) {
    console.warn(
      `SePay IPN: payment not found for invoice ${order.order_invoice_number}`,
    );
    return { success: true };
  }

  if (payment.status !== 'PENDING') {
    return { success: true };
  }

  if (notificationType === 'ORDER_PAID' && order.order_status === 'CAPTURED') {
    const txAmount = parseVndAmount(
      txn?.transaction_amount ?? order.order_amount,
    );
    if (txAmount != null && txAmount !== payment.amount) {
      console.warn(
        `SePay IPN: amount mismatch payment=${payment.amount} ipn=${txAmount}`,
      );
      throw new AppError(
        'Số tiền không khớp',
        400,
        'AMOUNT_MISMATCH',
      );
    }

    const ref = txn?.transaction_id ?? txn?.id ?? null;
    await handlePaymentSuccess(payment, { reference: ref }, order.id);
    return { success: true };
  }

  if (
    order.order_status === 'FAILED'
    || order.order_status === 'CANCELLED'
    || notificationType === 'ORDER_FAILED'
  ) {
    const ref = txn?.transaction_id ?? txn?.id ?? null;
    await handlePaymentFailure(payment, { reference: ref });
    return { success: true };
  }

  return { success: true };
}

function truncateTxCode(ref) {
  if (ref == null) return null;
  const s = String(ref);
  return s.length <= 50 ? s : s.slice(0, 50);
}

async function handleOwnerSubscriptionPaymentSuccess(
  payment,
  webhookData,
  sepayOrderId = null,
) {
  const userId = payment.ownerSubscriptionUserId;
  const plan = payment.ownerSubscriptionPlan;
  if (!userId || !plan) {
    console.warn('SePay IPN: owner subscription payment missing owner/plan');
    return;
  }

  const cfg = OWNER_SUBSCRIPTION_PLAN_CONFIG[plan];
  if (!cfg) {
    console.warn(`SePay IPN: unknown owner subscription plan ${plan}`);
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'COMPLETED',
        paidAt: new Date(),
        transactionCode: truncateTxCode(webhookData.reference),
        ...(sepayOrderId
          ? { sepayOrderId: String(sepayOrderId).slice(0, 80) }
          : {}),
      },
    });

    await tx.ownerTierRecord.upsert({
      where: { userId },
      create: {
        userId,
        tier: plan,
        subscriptionPlan: plan,
        subscriptionFee: cfg.monthlyFee,
        feePercent: cfg.feePercent,
      },
      update: {
        tier: plan,
        subscriptionPlan: plan,
        subscriptionFee: cfg.monthlyFee,
        feePercent: cfg.feePercent,
      },
    });

    await tx.notification.create({
      data: {
        userId,
        type: 'subscription_activated',
        title: 'Thanh toán gói dịch vụ thành công',
        message: `Gói ${PLAN_DISPLAY[plan] || plan} đã được kích hoạt.`,
        data: { plan, payment_id: payment.id },
      },
    });
  });

  emitSocket(
    'payment:confirmed',
    `owner:${userId}`,
    {
      payment_id: payment.id,
      status: 'COMPLETED',
      kind: 'owner_subscription',
    },
  );
  emitSocket(
    'notification:new',
    `user:${userId}`,
    { type: 'subscription_activated' },
  );
}

async function handlePaymentSuccess(payment, webhookData, sepayOrderId = null) {
  if (!payment.bookingId) {
    await handleOwnerSubscriptionPaymentSuccess(
      payment,
      webhookData,
      sepayOrderId,
    );
    return;
  }

  const { booking } = payment;
  if (!booking) {
    console.warn('SePay IPN: booking payment missing booking relation');
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'COMPLETED',
        paidAt: new Date(),
        transactionCode: truncateTxCode(webhookData.reference),
        ...(sepayOrderId
          ? { sepayOrderId: String(sepayOrderId).slice(0, 80) }
          : {}),
      },
    });

    await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'CONFIRMED' },
    });

    if (booking.voucherId) {
      await tx.voucherUsage.create({
        data: {
          voucherId: booking.voucherId,
          userId: booking.customerId,
          bookingId: booking.id,
          discountAmount: booking.discountAmount,
        },
      });

      await tx.voucher.update({
        where: { id: booking.voucherId },
        data: { currentUses: { increment: 1 } },
      });
    }

    if (booking.pointsUsed > 0) {
      await tx.loyaltyPointsLog.create({
        data: {
          userId: booking.customerId,
          points: -booking.pointsUsed,
          source: 'REDEEM',
          bookingId: booking.id,
          note: `Đổi ${booking.pointsUsed} điểm cho booking ${booking.id.slice(0, 8)}`,
        },
      });
    }

    const earnedPoints = Math.floor(booking.finalAmount / 10000);

    if (earnedPoints > 0) {
      const expiresAt = new Date();
      expiresAt.setMonth(
        expiresAt.getMonth() + LOYALTY_EXPIRY_MONTHS,
      );

      await tx.loyaltyPointsLog.create({
        data: {
          userId: booking.customerId,
          points: earnedPoints,
          source: 'BOOKING',
          bookingId: booking.id,
          note: `Tích điểm từ booking ${booking.id.slice(0, 8)}`,
          expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.customerId,
          type: 'points_earned',
          title: 'Tích điểm thành công',
          message: `Bạn nhận được ${earnedPoints} điểm từ booking ${booking.id.slice(0, 8)}.`,
          data: {
            booking_id: booking.id,
            points: earnedPoints,
          },
        },
      });
    }

    const previousCompleted = await tx.booking.count({
      where: {
        customerId: booking.customerId,
        status: 'CONFIRMED',
        id: { not: booking.id },
        payment: { status: 'COMPLETED' },
      },
    });

    let firstBookingBonus = 0;
    if (previousCompleted === 0) {
      firstBookingBonus = FIRST_BOOKING_BONUS;
      const expiresAt = new Date();
      expiresAt.setMonth(
        expiresAt.getMonth() + LOYALTY_EXPIRY_MONTHS,
      );

      await tx.loyaltyPointsLog.create({
        data: {
          userId: booking.customerId,
          points: FIRST_BOOKING_BONUS,
          source: 'FIRST_BOOKING',
          bookingId: booking.id,
          note: 'Thưởng điểm đặt sân lần đầu',
          expiresAt,
        },
      });
    }

    const totalPointsChange =
      -booking.pointsUsed + earnedPoints + firstBookingBonus;

    if (totalPointsChange !== 0) {
      await tx.customerTierRecord.upsert({
        where: { userId: booking.customerId },
        create: {
          userId: booking.customerId,
          activePoints: Math.max(0, totalPointsChange),
          totalPoints: Math.max(0, earnedPoints + firstBookingBonus),
        },
        update: {
          activePoints: {
            increment: totalPointsChange,
          },
          totalPoints: {
            increment: earnedPoints + firstBookingBonus,
          },
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: booking.customerId,
        type: 'payment_confirmed',
        title: 'Thanh toán thành công',
        message: `Đặt sân ${booking.court.name} tại ${booking.branch.name} đã được xác nhận.`,
        data: {
          booking_id: booking.id,
          court_name: booking.court.name,
          branch_name: booking.branch.name,
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.branch.ownerId,
        type: 'booking_new',
        title: 'Booking mới',
        message: `${booking.customer.fullName} đã đặt sân ${booking.court.name}.`,
        data: {
          booking_id: booking.id,
          branch_id: booking.branchId,
          customer_name: booking.customer.fullName,
          court_name: booking.court.name,
        },
      },
    });

    // Credit owner wallet immediately upon payment success (Escrow simulation/direct)
    await creditOwnerBookingEarning(tx, booking);
  });

  const startStr = extractTime(booking.startTime);
  const datesToRefresh = [];

  if (booking.bookingType === 'LONG_TERM') {
    const sessions = await db.bookingSession.findMany({
      where: { bookingId: booking.id },
      select: { date: true },
    });
    for (const s of sessions) {
      datesToRefresh.push(s.date.toISOString().slice(0, 10));
    }
  } else if (booking.date) {
    datesToRefresh.push(booking.date.toISOString().slice(0, 10));
  }

  for (const d of datesToRefresh) {
    if (startStr) {
      await redis
        .del(`booking_lock:${booking.courtId}:${d}:${startStr}`)
        .catch(() => {});
    }
    await redis.del(`schedule:${booking.courtId}:${d}`).catch(() => {});
    emitScheduleUpdate(booking.courtId, d);
  }

  emitSocket(
    'payment:confirmed',
    `user:${booking.customerId}`,
    {
      booking_id: booking.id,
      payment_id: payment.id,
      status: 'COMPLETED',
    },
  );

  emitSocket(
    'booking:new',
    `owner:${booking.branch.ownerId}`,
    {
      booking_id: booking.id,
      court_name: booking.court.name,
      customer_name: booking.customer.fullName,
    },
  );

  emitSocket(
    'notification:new',
    `user:${booking.customerId}`,
    { type: 'payment_confirmed' },
  );

  emitSocket(
    'notification:new',
    `user:${booking.branch.ownerId}`,
    { type: 'booking_new' },
  );
}

async function handlePaymentFailure(payment, webhookData) {
  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: 'FAILED',
      transactionCode: truncateTxCode(webhookData.reference),
    },
  });

  console.warn(
    `Payment failed: paymentId=${payment.id}, bookingId=${payment.bookingId ?? '—'}, `
    + `invoice=${payment.checkoutInvoiceNumber}`,
  );
}

// ─── Payment Status ─────────────────────────────────────

export async function getPaymentStatus(bookingId, userId, userRole) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      payment: { select: { status: true } },
      branch: { select: { ownerId: true } },
    },
  });

  if (!booking) {
    throw new AppError('Không tìm thấy đặt sân', 404, 'NOT_FOUND');
  }

  if (
    userRole === 'CUSTOMER'
    && booking.customerId !== userId
  ) {
    throw new AppError(
      'Không có quyền xem đặt sân này',
      403,
      'FORBIDDEN',
    );
  }

  if (
    userRole === 'OWNER'
    && booking.branch.ownerId !== userId
  ) {
    throw new AppError(
      'Không có quyền xem đặt sân này',
      403,
      'FORBIDDEN',
    );
  }

  return {
    booking_id: bookingId,
    payment_status: booking.payment?.status ?? null,
    booking_status: booking.status,
  };
}
