'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { CountdownTimer } from '@/components/countdown-timer';

interface BookingInfo {
  id: string;
  status: string;
  expires_at: string;
  branch: { id: string };
}

export default function CancelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();

  const [booking, setBooking] = useState<BookingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [expired, setExpired] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await api(`/api/v1/bookings/${bookingId}`);
        if (!res.ok) return;
        const json = await res.json();
        const b = json.data;
        setBooking(b);

        if (b.status === 'CONFIRMED' || b.status === 'COMPLETED') {
          router.push(`/booking/${bookingId}/success`);
          return;
        }

        if (b.status === 'CANCELLED' || new Date(b.expires_at) < new Date()) {
          setExpired(true);
        }
      } catch (err) {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    void checkStatus();
    const timer = setInterval(() => void checkStatus(), 3000);
    return () => clearInterval(timer);
  }, [bookingId, router]);

  const handleExpired = useCallback(() => {
    setExpired(true);
  }, []);

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await api(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error?.message ?? 'Không thể hủy booking');
        setCancelling(false);
        return;
      }
      toast.success('Booking đã được hủy');
      router.push('/branches');
    } catch {
      toast.error('Đã xảy ra lỗi');
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (expired || !booking) {
    return (
      <div className="w-full max-w-xl mx-auto">
        <div className="rounded-2xl border border-grey-100 bg-white p-6 sm:p-8 shadow-md text-center">
          <p className="text-xs font-semibold text-grey-400 uppercase tracking-wide">Hết hạn</p>
          <h1 className="text-xl sm:text-2xl font-bold text-grey-900 mt-2">Phiên đặt sân đã hết hạn</h1>
          <p className="text-sm text-grey-500 mt-3 leading-relaxed">
            Slot đã được mở cho người khác. Bạn có thể chọn sân và khung giờ mới.
          </p>
          <a
            href="/branches"
            className="mt-6 inline-flex h-12 min-w-[200px] items-center justify-center rounded-2xl bg-primary px-6 text-white font-bold text-sm hover:bg-primary-pressed transition-colors active:scale-[0.98]"
          >
            Đặt sân mới
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-5 sm:gap-6">
      <div className="rounded-2xl border border-grey-100 bg-white p-6 sm:p-8 shadow-md">
        <p className="text-xs font-semibold text-primary uppercase tracking-wide">Thanh toán</p>
        <h1 className="text-xl sm:text-2xl font-bold text-grey-900 mt-2 tracking-tight">
          Thanh toán chưa hoàn tất
        </h1>
        <p className="text-sm text-grey-500 mt-3 leading-relaxed">
          Bạn có thể thử thanh toán lại hoặc hủy đặt sân nếu không tiếp tục.
        </p>
      </div>

      {booking.expires_at && (
        <CountdownTimer expiresAt={booking.expires_at} onExpired={handleExpired} />
      )}

      {showConfirm ? (
        <div className="rounded-2xl border border-error/25 bg-error-light p-5 sm:p-6">
          <p className="text-sm font-semibold text-error leading-snug">
            Theo chính sách, hủy tại bước này không hoàn tiền (nếu đã thanh toán). Bạn chắc chắn muốn hủy đặt sân?
          </p>
          <div className="mt-4 flex flex-col-reverse sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="h-12 flex-1 rounded-2xl border-2 border-grey-100 bg-white text-sm font-bold text-grey-800 hover:bg-grey-50 transition-colors"
            >
              Quay lại
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={cancelling}
              className="h-12 flex-1 rounded-2xl bg-error text-white text-sm font-bold hover:opacity-95 transition-opacity disabled:opacity-50"
            >
              {cancelling ? 'Đang hủy…' : 'Xác nhận hủy'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="h-12 flex-1 rounded-2xl border-2 border-grey-100 bg-white text-grey-800 font-bold text-sm shadow-xs hover:bg-grey-50 transition-colors active:scale-[0.98]"
          >
            Hủy đặt sân
          </button>
          <a
            href={`/booking/${bookingId}/payment`}
            className="h-12 flex-1 rounded-2xl bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-colors active:scale-[0.98]"
          >
            Thử thanh toán lại
          </a>
        </div>
      )}
    </div>
  );
}
