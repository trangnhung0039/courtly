'use client';

import { useEffect, useState, use } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, SpinnerGap, Star, CalendarBlank, Clock, MapPin, Tag, Racquet, Receipt, CreditCard, Sparkle } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { formatVnd, getHours, WEEKDAY_LABELS } from '@/lib/booking-utils';
import { PhotoUploader } from '@/components/photo-uploader';

interface BookingDetail {
  id: string;
  booking_type: string;
  status: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  total_amount: number;
  service_fee: number;
  discount_amount: number;
  final_amount: number;
  voucher_code: string | null;
  points_used: number;
  branch: {
    id: string;
    name: string;
    address: string | null;
    images?: string[] | null;
  };
  court: { id: string; name: string };
  payment: {
    method: string;
    status: string;
    paid_at: string | null;
  } | null;
  event: {
    event_name: string;
    num_participants: number;
    num_courts: number;
    description: string | null;
  } | null;
  long_term: {
    weekdays: number[];
    duration_months: number;
    discount_percent: number;
    start_date: string;
    end_date: string;
  } | null;
  review: {
    id: string;
    rating: number;
    comment: string | null;
    images?: string[] | null;
    created_at: string;
  } | null;
  created_at: string;
}

const PAYMENT_STATUS: Record<string, string> = {
  PENDING: 'Đang chờ',
  COMPLETED: 'Đã thanh toán',
  FAILED: 'Thất bại',
};

const TYPE_LABELS: Record<string, string> = {
  HOURLY: 'Theo giờ',
  EVENT: 'Sự kiện',
  LONG_TERM: 'Dài hạn',
};

function statusLabel(status: string) {
  switch (status) {
    case 'PENDING':
      return 'Chờ thanh toán';
    case 'CONFIRMED':
      return 'Đã xác nhận';
    case 'COMPLETED':
      return 'Hoàn thành';
    case 'CANCELLED':
      return 'Đã hủy';
    default:
      return status;
  }
}

function formatPaidAt(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

function BranchPhotoStrip({ images, name }: { images: string[]; name: string }) {
  const show = images.slice(0, 4);
  if (show.length === 0) {
    return (
      <div className="h-full min-h-[200px] flex flex-col items-center justify-center bg-gradient-to-br from-grey-25 via-primary-light/25 to-primary/10">
        <Racquet size={56} weight="duotone" className="text-primary/35 mb-2" />
        <p className="text-sm font-medium text-grey-400 px-6 text-center">{name}</p>
      </div>
    );
  }
  if (show.length === 1) {
    return (
      <img src={show[0]} alt="" className="absolute inset-0 w-full h-full object-cover" />
    );
  }
  if (show.length === 2) {
    return (
      <div className="absolute inset-0 grid grid-cols-2 gap-0.5 bg-grey-900">
        {show.map((src, i) => (
          <div key={i} className="relative min-h-0">
            <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
          </div>
        ))}
      </div>
    );
  }
  if (show.length === 3) {
    return (
      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 bg-grey-900">
        <div className="col-span-2 relative min-h-0">
          <img src={show[0]} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </div>
        <div className="relative min-h-0">
          <img src={show[1]} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </div>
        <div className="relative min-h-0">
          <img src={show[2]} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </div>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 bg-grey-900">
      {show.map((src, i) => (
        <div key={i} className="relative min-h-0">
          <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </div>
      ))}
    </div>
  );
}

export default function HistoryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await api(`/api/v1/bookings/${bookingId}`);
      if (cancelled) return;
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error?.message ?? 'Không tải được chi tiết booking');
        router.push('/history');
        setLoading(false);
        return;
      }
      const json = await res.json();
      setBooking(json.data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [bookingId, router]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setSubmitting(true);
    const body: { rating: number; comment?: string; images?: string[] } = { rating };
    const trimmed = comment.trim();
    if (trimmed) body.comment = trimmed;
    if (images.length > 0) body.images = images;

    const res = await api(`/api/v1/bookings/${booking.id}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json();

    if (!res.ok) {
      const code = json.error?.code;
      if (code === 'ALREADY_REVIEWED') {
        toast.error('Bạn đã đánh giá booking này rồi');
      } else if (code === 'NOT_COMPLETED') {
        toast.error('Chỉ có thể đánh giá sau khi booking hoàn thành thời gian chơi');
      } else {
        toast.error(json.error?.message ?? 'Gửi đánh giá thất bại');
      }
      setSubmitting(false);
      return;
    }

    toast.success(`Cảm ơn bạn! Bạn nhận +${json.data.points_earned} điểm tích lũy.`);
    const refresh = await api(`/api/v1/bookings/${bookingId}`);
    if (refresh.ok) {
      const rj = await refresh.json();
      setBooking(rj.data);
    }
    setComment('');
    setImages([]);
    setSubmitting(false);
  }

  async function confirmCancel() {
    setCancelling(true);
    try {
      const res = await api(`/api/v1/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error?.message ?? 'Không hủy được booking');
        setCancelling(false);
        return;
      }
      toast.success(json.data?.message ?? 'Đã hủy booking');
      setShowCancel(false);
      router.replace('/history?tab=cancelled');
    } catch {
      toast.error('Đã xảy ra lỗi. Vui lòng thử lại');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <SpinnerGap className="w-10 h-10 text-primary animate-spin mb-3" />
        <p className="text-sm text-grey-500">Đang tải chi tiết…</p>
      </div>
    );
  }

  if (!booking) {
    return null;
  }

  const now = new Date();
  const bookingDate = booking.date ? new Date(booking.date) : new Date();
  const bookingEnd = new Date(bookingDate);
  if (booking.end_time) {
    const [h, m] = booking.end_time.split(':').map(Number);
    bookingEnd.setHours(h, m, 0, 0);
  }
  const isPast = now > bookingEnd;

  const canReview = (booking.status === 'COMPLETED' || (booking.status === 'CONFIRMED' && isPast)) && !booking.review;
  const canCancel = booking.status === 'PENDING' || booking.status === 'CONFIRMED';
  const hours =
    booking.start_time && booking.end_time
      ? getHours(booking.start_time, booking.end_time)
      : 0;
  const pointsDiscount = (booking.points_used ?? 0) * 100;
  const displayDate = booking.date ?? booking.long_term?.start_date ?? null;
  const branchImages = booking.branch.images?.filter(Boolean) ?? [];

  return (
    <div className="flex flex-col gap-8 pb-8 w-full">
      <Link
        href="/history"
        className="inline-flex items-center gap-2 text-sm font-medium text-grey-500 hover:text-primary w-fit transition-all duration-150 active:scale-[0.98]"
      >
        <ArrowLeft size={18} />
        Lịch sử đặt sân
      </Link>

      {/* Hero ảnh cơ sở */}
      <section className="relative overflow-hidden rounded-3xl border border-grey-100 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.06)] bg-grey-900">
        <div className="relative h-[220px] md:h-[280px]">
          <BranchPhotoStrip images={branchImages} name={booking.branch.name} />
          <div className="absolute inset-0 bg-gradient-to-t from-grey-900/90 via-grey-900/25 to-transparent pointer-events-none" />
          <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 text-white">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/70 mb-1">
                  {TYPE_LABELS[booking.booking_type] ?? booking.booking_type}
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight drop-shadow-sm">
                  {booking.branch.name}
                </h1>
                {booking.branch.address && (
                  <p className="text-sm text-white/85 mt-2 flex items-start gap-2 max-w-xl">
                    <MapPin size={18} className="shrink-0 mt-0.5 text-primary-light" />
                    <span>{booking.branch.address}</span>
                  </p>
                )}
              </div>
              <span className="shrink-0 text-sm font-bold px-4 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/25">
                {statusLabel(booking.status)}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Cột chính */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 md:p-8 flex flex-col gap-6">
            <h2 className="text-lg font-bold text-grey-900 flex items-center gap-2">
              <Receipt size={22} className="text-primary" />
              Thông tin buổi chơi
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex gap-3 p-4 rounded-2xl bg-grey-25 border border-grey-100">
                <span className="w-10 h-10 rounded-xl bg-white border border-grey-100 flex items-center justify-center text-primary shrink-0">
                  <Tag size={20} />
                </span>
                <div>
                  <p className="text-xs text-grey-400 font-medium">Loại đặt</p>
                  <p className="font-semibold text-grey-900">
                    {TYPE_LABELS[booking.booking_type] ?? booking.booking_type}
                  </p>
                </div>
              </div>
              <div className="flex gap-3 p-4 rounded-2xl bg-grey-25 border border-grey-100">
                <span className="w-10 h-10 rounded-xl bg-white border border-grey-100 flex items-center justify-center text-primary shrink-0">
                  <Racquet size={20} />
                </span>
                <div>
                  <p className="text-xs text-grey-400 font-medium">Sân</p>
                  <p className="font-semibold text-grey-900">{booking.court.name}</p>
                </div>
              </div>
              <div className="flex gap-3 p-4 rounded-2xl bg-grey-25 border border-grey-100">
                <span className="w-10 h-10 rounded-xl bg-white border border-grey-100 flex items-center justify-center text-primary shrink-0">
                  <CalendarBlank size={20} />
                </span>
                <div>
                  <p className="text-xs text-grey-400 font-medium">Ngày</p>
                  <p className="font-semibold text-grey-900">
                    {booking.booking_type === 'LONG_TERM' && !booking.date
                      ? 'Gói dài hạn'
                      : (displayDate ?? '—')}
                  </p>
                </div>
              </div>
              <div className="flex gap-3 p-4 rounded-2xl bg-grey-25 border border-grey-100">
                <span className="w-10 h-10 rounded-xl bg-white border border-grey-100 flex items-center justify-center text-primary shrink-0">
                  <Clock size={20} />
                </span>
                <div>
                  <p className="text-xs text-grey-400 font-medium">Giờ</p>
                  <p className="font-semibold text-grey-900">
                    {booking.start_time && booking.end_time
                      ? `${booking.start_time} – ${booking.end_time}${hours > 0 ? ` (${hours} giờ)` : ''}`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {booking.event && (
              <div className="p-5 rounded-2xl bg-primary-light/20 border border-primary/15 text-sm space-y-2">
                <p className="font-bold text-grey-900">{booking.event.event_name}</p>
                <p className="text-grey-600">
                  {booking.event.num_participants} người · {booking.event.num_courts} sân
                </p>
                {booking.event.description && (
                  <p className="text-grey-700 whitespace-pre-wrap leading-relaxed">{booking.event.description}</p>
                )}
              </div>
            )}

            {booking.long_term && (
              <div className="p-5 rounded-2xl bg-grey-25 border border-grey-100 text-sm space-y-2 text-grey-700">
                <p className="font-semibold text-grey-900">Gói dài hạn</p>
                <p>
                  {booking.long_term.weekdays.map((d) => WEEKDAY_LABELS[d]).join(', ')} ·{' '}
                  {booking.long_term.duration_months} tháng (giảm {booking.long_term.discount_percent}%)
                </p>
                <p className="text-grey-500">
                  {booking.long_term.start_date} → {booking.long_term.end_date}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-grey-100 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-grey-400">Tạm tính</span>
                <span className="font-medium text-grey-900">{formatVnd(booking.total_amount)}</span>
              </div>
              {booking.discount_amount > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-grey-400">Giảm giá</span>
                  <span className="font-medium text-success">-{formatVnd(booking.discount_amount)}</span>
                </div>
              )}
              {pointsDiscount > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-grey-400">Điểm tích lũy</span>
                  <span className="font-medium text-success">-{formatVnd(pointsDiscount)}</span>
                </div>
              )}
              {booking.voucher_code && (
                <div className="flex justify-between gap-4">
                  <span className="text-grey-400">Voucher</span>
                  <span className="font-medium text-grey-900">{booking.voucher_code}</span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-grey-400">Phí dịch vụ</span>
                <span className="font-medium text-grey-900">
                  {booking.service_fee > 0 ? formatVnd(booking.service_fee) : 'Miễn phí'}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-3 border-t border-grey-50">
                <span className="font-bold text-grey-900">Tổng thanh toán</span>
                <span className="font-bold text-primary text-xl">{formatVnd(booking.final_amount)}</span>
              </div>
            </div>

            {booking.payment && (
              <div className="p-5 rounded-2xl bg-grey-25 border border-grey-100 text-sm space-y-2">
                <div className="flex items-center gap-2 font-bold text-grey-900 mb-1">
                  <CreditCard size={20} className="text-primary" />
                  Thanh toán
                </div>
                <p className="text-grey-600">
                  <span className="text-grey-400">Phương thức: </span>
                  {booking.payment.method}
                </p>
                <p className="text-grey-600">
                  <span className="text-grey-400">Trạng thái: </span>
                  {PAYMENT_STATUS[booking.payment.status] ?? booking.payment.status}
                </p>
                {booking.payment.paid_at && (
                  <p className="text-grey-600">
                    <span className="text-grey-400">Thời điểm: </span>
                    {formatPaidAt(booking.payment.paid_at)}
                  </p>
                )}
              </div>
            )}

            <p className="text-xs text-grey-400">
              Mã tham chiếu: <span className="font-mono text-grey-600">{booking.id}</span>
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              {booking.status === 'PENDING' &&
                booking.payment?.status === 'PENDING' && (
                  <Link
                    href={`/booking/${booking.id}/payment`}
                    className="inline-flex items-center justify-center h-12 px-6 rounded-2xl bg-primary text-white font-bold text-sm hover:bg-primary-pressed transition-all duration-150 active:scale-[0.98]"
                  >
                    Thanh toán / tạo lại link
                  </Link>
                )}
              <Link
                href={`/branches/${booking.branch.id}`}
                className={
                  booking.status === 'PENDING' && booking.payment?.status === 'PENDING'
                    ? 'inline-flex items-center justify-center h-12 px-6 rounded-2xl border-2 border-grey-100 bg-white text-grey-800 font-bold text-sm shadow-xs hover:bg-grey-50 transition-all duration-150 active:scale-[0.98]'
                    : 'inline-flex items-center justify-center h-12 px-6 rounded-2xl bg-primary text-white font-bold text-sm hover:bg-primary-pressed transition-all duration-150 active:scale-[0.98]'
                }
              >
                Xem trang cơ sở
              </Link>
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setShowCancel(true)}
                  className="h-12 px-6 rounded-2xl border-2 border-error text-error font-bold text-sm hover:bg-error-light transition-all duration-150 active:scale-[0.98]"
                >
                  Hủy booking
                </button>
              )}
            </div>
          </div>

          {booking.review && (
            <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 md:p-8 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-grey-900">Đánh giá của bạn</h2>
              <div className="flex items-center gap-1" aria-label={`${booking.review.rating} sao`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    size={26}
                    weight={i < booking.review!.rating ? 'fill' : 'regular'}
                    className={i < booking.review!.rating ? 'text-amber-500' : 'text-grey-200'}
                  />
                ))}
              </div>
              {booking.review.comment && (
                <p className="text-sm text-grey-700 whitespace-pre-wrap leading-relaxed">{booking.review.comment}</p>
              )}
              {booking.review.images && booking.review.images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 mt-2">
                  {booking.review.images.map((img, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-grey-50">
                      <img src={img} alt={`Review photo ${i + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}
              <p className="text-xs text-grey-400">
                {new Date(booking.review.created_at).toLocaleString('vi-VN')}
              </p>
            </div>
          )}

          {canReview && (
            <form
              onSubmit={handleSubmitReview}
              className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 md:p-8 flex flex-col gap-5 relative overflow-hidden"
            >
              <div
                className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-primary-light/30 blur-2xl"
                aria-hidden
              />
              <div>
                <h2 className="text-lg font-bold text-grey-900 flex items-center gap-2">
                  <Sparkle size={22} className="text-primary" />
                  Đánh giá cơ sở
                </h2>
                <p className="text-sm text-grey-500 mt-2 leading-relaxed">
                  Chia sẻ trải nghiệm giúp người chơi khác chọn sân. Hoàn tất để nhận{' '}
                  <strong className="text-grey-800">+5 điểm</strong> tích lũy.
                </p>
              </div>

              <div>
                <p className="text-sm font-medium text-grey-400 mb-3">Số sao</p>
                <div className="flex gap-2 flex-wrap" role="group" aria-label="Chọn điểm đánh giá">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-1.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      aria-pressed={rating === n}
                      aria-label={`${n} sao`}
                    >
                      <Star
                        size={36}
                        weight={n <= rating ? 'fill' : 'regular'}
                        className={n <= rating ? 'text-amber-500' : 'text-grey-200'}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="review-comment" className="text-sm font-medium text-grey-400 block mb-2">
                  Nhận xét (tối đa 500 ký tự)
                </label>
                <textarea
                  id="review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, 500))}
                  rows={4}
                  className="w-full rounded-xl border border-grey-100 px-3 py-2.5 text-sm text-grey-900 placeholder:text-grey-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 resize-y min-h-[100px]"
                  placeholder="Ánh sáng, mặt sân, dịch vụ…"
                />
                <p className="text-xs text-grey-400 mt-1">{comment.length}/500</p>
              </div>

              <PhotoUploader
                label="Ảnh minh họa"
                value={images}
                onChange={setImages}
                maxPhotos={5}
                description="Tải lên tối đa 5 ảnh thực tế của sân"
              />

              <button
                type="submit"
                disabled={submitting}
                className="h-12 rounded-2xl bg-primary text-white font-bold text-base hover:bg-primary-pressed disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? <SpinnerGap className="w-5 h-5 animate-spin" /> : 'Gửi đánh giá'}
              </button>
            </form>
          )}
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-5">
          <div className="relative overflow-hidden rounded-2xl border border-grey-100 bg-gradient-to-b from-white to-grey-25 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary-light/25 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" aria-hidden />
            <div className="relative">
              <p className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Gợi ý</p>
              <p className="text-sm font-bold text-grey-900 leading-snug">Sân yêu thích?</p>
              <p className="text-sm text-grey-500 mt-2 leading-relaxed">
                Lưu cơ sở vào danh sách bằng cách xem trang chi tiết và đặt lại cho lần sau.
              </p>
              <div className="mt-4 flex gap-2">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-14 flex-1 rounded-xl bg-gradient-to-br from-primary-light/40 to-primary/15 border border-primary/10"
                    aria-hidden
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-grey-100 bg-white p-5 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]">
            <p className="text-xs text-grey-400 mb-1">Đặt lúc</p>
            <p className="text-sm font-semibold text-grey-900">
              {new Date(booking.created_at).toLocaleString('vi-VN')}
            </p>
          </div>

          <Link
            href="/account/points"
            className="flex items-center gap-3 rounded-2xl border border-grey-100 bg-white p-5 hover:border-primary/30 transition-all duration-150 active:scale-[0.98] shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]"
          >
            <span className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Star size={22} weight="fill" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-grey-900">Điểm tích lũy</p>
              <p className="text-xs text-grey-500">Xem lịch sử điểm & ưu đãi</p>
            </div>
          </Link>
        </aside>
      </div>

      {showCancel &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-none p-4">
            <button
              type="button"
              className="absolute inset-0 bg-grey-900/40 backdrop-blur-sm animate-fade-overlay"
              aria-label="Đóng"
              disabled={cancelling}
              onClick={() => !cancelling && setShowCancel(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cancel-dialog-title"
              className="relative z-[1] bg-white rounded-2xl border border-grey-100 shadow-lg max-w-md w-full p-6 flex flex-col gap-4 animate-scale-in"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="cancel-dialog-title" className="text-lg font-bold text-grey-900">
                Xác nhận hủy
              </h2>
              <p className="text-sm text-grey-600 leading-relaxed">
                Chính sách không hoàn tiền. Bạn có chắc chắn muốn hủy không?
              </p>
              <div className="flex gap-3 justify-end flex-wrap">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setShowCancel(false)}
                  className="h-11 px-5 rounded-xl border border-grey-100 font-semibold text-grey-700 hover:bg-grey-50 transition-all duration-150 active:scale-[0.98]"
                >
                  Không
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={confirmCancel}
                  className="h-11 px-5 rounded-xl bg-error text-white font-semibold hover:opacity-90 transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
                >
                  {cancelling ? 'Đang xử lý…' : 'Hủy booking'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
