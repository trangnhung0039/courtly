'use client';

import { useEffect, useState, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, SpinnerGap, Clock, CalendarCheck } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { formatVnd } from '@/lib/booking-utils';

type Status = 'polling' | 'success' | 'timeout';

interface BookingDetail {
  id: string;
  branch: { name: string };
  court: { name: string };
  date: string | null;
  start_time: string;
  end_time: string;
  final_amount: number;
  booking_type: string;
  long_term?: { start_date: string } | null;
}

export default function SuccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();
  const [status, setStatus] = useState<Status>('polling');
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const pollCount = useRef(0);

  useEffect(() => {
    const interval = setInterval(async () => {
      pollCount.current += 1;

      try {
        const res = await api(`/api/v1/payments/${bookingId}/status`);
        const json = await res.json();

        if (json.data?.payment_status === 'COMPLETED') {
          clearInterval(interval);
          const bRes = await api(`/api/v1/bookings/${bookingId}`);
          const bJson = await bRes.json();
          setBooking(bJson.data);
          setStatus('success');
          return;
        }
      } catch {
        // keep polling
      }

      if (pollCount.current >= 15) {
        clearInterval(interval);
        setStatus('timeout');
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [bookingId]);

  if (status === 'polling') {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 max-w-sm mx-auto text-center px-4">
        <SpinnerGap className="w-10 h-10 text-primary animate-spin" />
        <p className="text-grey-500 text-sm">Đang xác nhận thanh toán...</p>
        <p className="text-grey-400 text-xs">
          Đang đợi SePay gửi kết quả về hệ thống. Thường chỉ vài giây; vui lòng không đóng trang.
        </p>
      </div>
    );
  }

  if (status === 'timeout') {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 max-w-md mx-auto text-center">
        <h2 className="text-xl font-bold text-grey-900">Thanh toán đang được xử lý</h2>
        <p className="text-sm text-grey-500">
          Bạn sẽ nhận thông báo khi hoàn tất.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm justify-center">
          <a
            href={`/booking/${bookingId}/payment`}
            className="h-12 px-6 rounded-[14px] border-2 border-primary text-primary font-bold text-sm flex items-center justify-center hover:bg-primary-light/30 transition-all active:scale-[0.97]"
          >
            Thử thanh toán lại
          </a>
          <a
            href="/history"
            className="h-12 px-6 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-all active:scale-[0.97]"
          >
            Xem lịch sử đặt sân
          </a>
        </div>
      </div>
    );
  }

  const displayDate = booking?.date ?? booking?.long_term?.start_date ?? '';

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-6 max-w-md mx-auto text-center animate-scale-in">
      <CheckCircle size={64} weight="fill" className="text-success" />
      <h2 className="text-2xl font-bold text-grey-900">Đặt sân thành công!</h2>

      {booking && (
        <div className="w-full bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3 text-left">
          <p className="text-xs text-grey-400">
            Mã: {bookingId.slice(0, 8).toUpperCase()}
          </p>
          <div className="flex items-center gap-2 text-sm">
            <CalendarCheck size={18} className="text-primary shrink-0" />
            <span className="font-medium text-grey-900">{booking.branch.name}</span>
          </div>
          <div className="flex flex-col gap-1.5 text-sm text-grey-500 pl-[26px]">
            <p>Sân: <span className="text-grey-900">{booking.court.name}</span></p>
            <p>Ngày: <span className="text-grey-900">{formatDateVn(displayDate)}</span></p>
            <p>Giờ: <span className="text-grey-900">{booking.start_time} – {booking.end_time}</span></p>
            <p>Thanh toán: <span className="text-grey-900 font-medium">{formatVnd(booking.final_amount)}</span></p>
          </div>
        </div>
      )}

      <div className="flex gap-3 w-full">
        <a
          href={`/history/${bookingId}`}
          className="flex-1 h-12 rounded-[14px] border border-grey-100 text-grey-700 font-bold text-sm flex items-center justify-center hover:bg-grey-50 transition-all active:scale-[0.97]"
        >
          Xem chi tiết booking
        </a>
        <a
          href="/branches"
          className="flex-1 h-12 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-all active:scale-[0.97]"
        >
          Đặt sân tiếp
        </a>
      </div>
    </div>
  );
}

function formatDateVn(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
