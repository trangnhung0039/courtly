'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { SpinnerGap, CaretLeft, MapPin, CalendarBlank, Clock, Buildings, ShieldCheck, Lock } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/booking-utils';
import { CountdownTimer } from '@/components/countdown-timer';
import { VoucherInput } from '@/components/voucher-input';
import { PointsRedeemer } from '@/components/points-redeemer';
import { PaymentMethodSelector, type PaymentMethod } from '@/components/payment-method-selector';
import {
  submitSePayCheckout,
  type SePayCheckoutPayload,
} from '@/lib/sepay-checkout';

interface Booking {
  id: string;
  booking_type: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  branch: { id: string; name: string; address?: string };
  court: { id: string; name: string };
  date: string | null;
  start_time: string;
  end_time: string;
  total_amount: number;
  service_fee: number;
  discount_amount: number;
  final_amount: number;
  status: string;
  expires_at: string;
  event?: { event_name: string; num_participants: number; num_courts: number; description?: string } | null;
  long_term?: { weekdays: number[]; duration_months: number; start_date: string; discount_percent: number } | null;
}

interface VoucherResult {
  valid: boolean;
  code: string;
  name?: string;
  discountAmount: number;
  message: string;
}

interface LoyaltyInfo {
  active_points: number;
}

const TYPE_LABELS: Record<string, string> = {
  HOURLY: 'Theo giờ',
  EVENT: 'Sự kiện',
  LONG_TERM: 'Dài hạn',
};

const DAY_LABELS: Record<number, string> = { 1: 'CN', 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T5', 6: 'T6', 7: 'T7' };

function formatDate(d: string): string {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function getHours(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return (eh * 60 + (em ?? 0) - sh * 60 - (sm ?? 0)) / 60;
}

export default function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [branchImage, setBranchImage] = useState<string | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [redirectingToSePay, setRedirectingToSePay] = useState(false);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const [voucher, setVoucher] = useState<VoucherResult | null>(null);
  const [pointsToUse, setPointsToUse] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);

  useEffect(() => {
    Promise.all([
      api(`/api/v1/bookings/${bookingId}`).then((r) => r.json()),
      api('/api/v1/loyalty/me').then((r) => r.json()).catch(() => ({ data: null })),
    ])
      .then(([bookingJson, loyaltyJson]) => {
        const b = bookingJson.data;
        if (!b || b.status !== 'PENDING') {
          toast.error('Phiên đặt sân không hợp lệ hoặc đã hết hạn.');
          router.push('/branches');
          return;
        }
        setBooking(b);
        // Fetch branch image
        api(`/api/v1/branches/${b.branch.id}`).then(r => r.json())
          .then(j => { if (j.data?.images?.[0]) setBranchImage(j.data.images[0]); })
          .catch(() => {});
        if (loyaltyJson.data) {
          setLoyalty(loyaltyJson.data);
        }
      })
      .catch(() => {
        toast.error('Không thể tải thông tin đặt sân.');
        router.push('/branches');
      })
      .finally(() => setLoading(false));
  }, [bookingId, router]);

  const handleExpired = useCallback(() => {
    toast.error('Phiên đặt sân đã hết hạn');
    router.push('/branches');
  }, [router]);

  async function handleSubmit() {
    if (!paymentMethod || !booking) {
      toast.error('Vui lòng chọn phương thức thanh toán');
      return;
    }

    setSubmitting(true);

    try {
      const res = await api(`/api/v1/payments/${bookingId}/create`, {
        method: 'POST',
        body: JSON.stringify({
          method: paymentMethod,
          voucher_code: voucher?.code ?? undefined,
          points_to_use: pointsToUse > 0 ? pointsToUse : undefined,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        const code = json.error?.code;
        if (code === 'BOOKING_EXPIRED') { handleExpired(); return; }
        if (code === 'ALREADY_PAID') { router.push(`/booking/${bookingId}/success`); return; }
        if (code === 'PAYMENT_EXISTS') { toast.warning('Giao dịch đang xử lý. Vui lòng đợi.'); setSubmitting(false); return; }
        if (code === 'INVALID_AMOUNT') {
          toast.error(json.error?.message ?? 'Số tiền thanh toán không hợp lệ');
          setSubmitting(false);
          return;
        }
        toast.error(json.error?.message ?? 'Thanh toán thất bại');
        setSubmitting(false);
        return;
      }

      const checkout = json.data?.checkout as SePayCheckoutPayload | undefined;
      if (checkout?.action && checkout.fields && Object.keys(checkout.fields).length > 0) {
        setRedirectingToSePay(true);
        requestAnimationFrame(() => {
          submitSePayCheckout(checkout);
        });
        return;
      }

      const paymentUrl = json.data?.payment_url as string | undefined;
      if (paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }

      toast.error('Không nhận được thông tin cổng thanh toán');
      setSubmitting(false);
    } catch {
      toast.error('Đã xảy ra lỗi. Vui lòng thử lại');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!booking) return null;

  const voucherDiscount = voucher?.discountAmount ?? 0;
  const pointsDiscount = pointsToUse * 100;
  const finalAmount = Math.max(0, booking.total_amount - voucherDiscount - pointsDiscount);
  const maxPointsVnd = Math.max(0, booking.total_amount - voucherDiscount);
  const maxPointsRedeemable = Math.floor(maxPointsVnd / 100);
  const hours = getHours(booking.start_time, booking.end_time);
  const displayDate = booking.date ?? booking.long_term?.start_date ?? '';

  const sePayOverlay =
    portalReady &&
    redirectingToSePay &&
    createPortal(
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 px-4"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="w-full max-w-sm rounded-xl border border-grey-100 bg-white px-6 py-8 text-center shadow-md">
          <SpinnerGap className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
          <p className="text-base font-bold text-grey-900">Đang chuyển đến SePay</p>
          <p className="text-sm text-grey-500 mt-2">
            Vui lòng không đóng trình duyệt.
          </p>
        </div>
      </div>,
      document.body,
    );

  return (
    <div className="flex flex-col gap-6 relative">
      {sePayOverlay}

      <button
        onClick={() => router.back()}
        className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
      >
        <CaretLeft size={16} /> Quay lại
      </button>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-grey-900">Thanh toán</h1>
        <span className="text-xs text-grey-400">Mã: {bookingId.slice(0, 8).toUpperCase()}</span>
      </div>

      <CountdownTimer expiresAt={booking.expires_at} onExpired={handleExpired} />

      <div className="flex flex-col lg:flex-row gap-8 lg:items-start">
        {/* Left column */}
        <div className="flex-1 min-w-0 flex flex-col gap-6">

          {/* Booking detail card */}
          <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-grey-900">Chi tiết đặt sân</h3>

            <div className="flex items-center gap-3">
              {branchImage ? (
                <img src={branchImage} alt={booking.branch.name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <Buildings size={24} />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-grey-900">{booking.branch.name}</p>
                {booking.branch.address && (
                  <p className="text-xs text-grey-400 flex items-center gap-1 truncate">
                    <MapPin size={10} className="shrink-0" /> {booking.branch.address}
                  </p>
                )}
              </div>
            </div>

            <div className="h-px bg-grey-50" />

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-grey-400">Sân</span>
                <span className="font-medium text-grey-900">{booking.court.name}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-grey-400">Loại</span>
                <span className="font-medium text-grey-900">{TYPE_LABELS[booking.booking_type]}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-grey-400">Ngày</span>
                <span className="font-medium text-grey-900 flex items-center gap-1">
                  <CalendarBlank size={14} className="text-grey-400" /> {formatDate(displayDate)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-grey-400">Giờ</span>
                <span className="font-medium text-grey-900 flex items-center gap-1">
                  <Clock size={14} className="text-grey-400" /> {booking.start_time} – {booking.end_time} ({hours}h)
                </span>
              </div>
            </div>

            {/* Event details */}
            {booking.event && (
              <>
                <div className="h-px bg-grey-50" />
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex flex-col gap-0.5 col-span-2">
                    <span className="text-xs text-grey-400">Sự kiện</span>
                    <span className="font-medium text-grey-900">{booking.event.event_name}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-grey-400">Số người</span>
                    <span className="font-medium text-grey-900">{booking.event.num_participants}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-grey-400">Số sân</span>
                    <span className="font-medium text-grey-900">{booking.event.num_courts}</span>
                  </div>
                </div>
              </>
            )}

            {/* Long-term details */}
            {booking.long_term && (
              <>
                <div className="h-px bg-grey-50" />
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-grey-400">Các ngày</span>
                    <span className="font-medium text-grey-900">{booking.long_term.weekdays.map(d => DAY_LABELS[d]).join(', ')}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-grey-400">Thời hạn</span>
                    <span className="font-medium text-grey-900">{booking.long_term.duration_months} tháng</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Voucher + Points + Payment method */}
          <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-6">
            <h3 className="text-sm font-bold text-grey-900">Ưu đãi & Thanh toán</h3>

            <VoucherInput
              bookingId={bookingId}
              applied={voucher}
              onApply={(v) => { setVoucher(v); setPointsToUse(0); }}
              onRemove={() => { setVoucher(null); setPointsToUse(0); }}
            />

            {loyalty && loyalty.active_points > 0 && (
              <>
                <div className="h-px bg-grey-50" />
                <PointsRedeemer
                  availablePoints={loyalty.active_points}
                  maxRedeemable={maxPointsRedeemable}
                  value={pointsToUse}
                  onChange={setPointsToUse}
                />
              </>
            )}

            <div className="h-px bg-grey-50" />

            <PaymentMethodSelector value={paymentMethod} onChange={setPaymentMethod} />
            <p className="text-xs text-grey-400 -mt-1">
              Lựa chọn được gửi tới SePay; các hình thức thanh toán khả dụng hiển thị trên trang tiếp theo.
            </p>
          </div>

          {/* Security note */}
          <div className="flex items-center gap-2 text-xs text-grey-400 px-1">
            <Lock size={14} className="shrink-0" />
            <span>Thanh toán qua SePay. Thông tin thẻ không được lưu trên hệ thống Courtly.</span>
          </div>

          {/* Mobile submit */}
          <div className="lg:hidden flex flex-col gap-3">
            <div className="bg-white rounded-2xl border border-grey-100 p-4 flex items-center justify-between">
              <span className="text-sm text-grey-500">Tổng thanh toán</span>
              <span className="text-xl font-bold text-grey-900">{formatVnd(finalAmount)}</span>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!paymentMethod || submitting}
              className="h-14 rounded-2xl bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-100 disabled:text-grey-300 w-full"
            >
              {submitting ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                `Thanh toán ${formatVnd(finalAmount)}`
              )}
            </button>
          </div>
        </div>

        {/* Right sidebar — desktop */}
        <div className="hidden lg:block w-80 shrink-0">
          <div className="sticky top-24 flex flex-col gap-4">
            {/* Price summary */}
            <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-grey-900">Tóm tắt thanh toán</h3>
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-grey-500">Giá sân ({hours}h)</span>
                  <span className="font-medium text-grey-900">{formatVnd(booking.total_amount)}</span>
                </div>
                {voucherDiscount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-grey-500">Voucher</span>
                    <span className="font-medium text-success">-{formatVnd(voucherDiscount)}</span>
                  </div>
                )}
                {pointsDiscount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-grey-500">Điểm tích lũy</span>
                    <span className="font-medium text-success">-{formatVnd(pointsDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-grey-500">Phí dịch vụ</span>
                  <span className="font-medium text-success">Miễn phí</span>
                </div>
              </div>
              <div className="h-px bg-grey-100" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-grey-900">Tổng</span>
                <span className="text-xl font-bold text-grey-900">{formatVnd(finalAmount)}</span>
              </div>
              <button
                type="button"
                disabled={!paymentMethod || submitting}
                onClick={handleSubmit}
                className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-100 disabled:text-grey-300 disabled:cursor-not-allowed"
              >
                {submitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Thanh toán'}
              </button>
            </div>

            {/* Trust badges */}
            <div className="bg-white rounded-2xl border border-grey-100 p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs text-grey-500">
                <ShieldCheck size={16} className="text-primary shrink-0" />
                <span>Thanh toán an toàn qua SePay</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-grey-500">
                <Lock size={16} className="text-primary shrink-0" />
                <span>Mã hóa SSL 256-bit</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-grey-500">
                <CalendarBlank size={16} className="text-primary shrink-0" />
                <span>Xác nhận tức thì sau thanh toán</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
