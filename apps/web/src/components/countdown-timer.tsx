'use client';

import { useState, useEffect } from 'react';

interface CountdownTimerProps {
  expiresAt: string;
  onExpired: () => void;
}

export function CountdownTimer({ expiresAt, onExpired }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(() => getRemaining(expiresAt));

  useEffect(() => {
    const interval = setInterval(() => {
      const r = getRemaining(expiresAt);
      setRemaining(r);
      if (r <= 0) {
        clearInterval(interval);
        onExpired();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  if (remaining <= 0) return null;

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const urgent = remaining <= 120;
  const progress = Math.min(100, (remaining / 600) * 100); // 600s = 10min

  return (
    <div
      className={`rounded-2xl border shadow-sm p-5 sm:p-6 flex flex-col gap-4 ${
        urgent ? 'border-error/25 bg-error-light' : 'border-grey-100 bg-white'
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div>
          <p className={`text-xs font-semibold uppercase tracking-wide ${urgent ? 'text-error' : 'text-grey-400'}`}>
            Thời gian giữ sân
          </p>
          <p className={`mt-1 text-sm font-medium ${urgent ? 'text-error' : 'text-grey-700'}`}>
            {urgent ? 'Sắp hết thời gian' : 'Hoàn tất thanh toán trong khung dưới'}
          </p>
        </div>
        <div className="flex items-center justify-center sm:justify-end gap-1.5 shrink-0">
          <TimeBox value={String(minutes).padStart(2, '0')} urgent={urgent} />
          <span className={`text-2xl font-bold tabular-nums leading-none pt-1 ${urgent ? 'text-error' : 'text-grey-400'}`}>
            :
          </span>
          <TimeBox value={String(seconds).padStart(2, '0')} urgent={urgent} />
        </div>
      </div>
      <div className="h-2 rounded-full bg-grey-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${urgent ? 'bg-error' : 'bg-primary'}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className={`text-xs leading-relaxed ${urgent ? 'text-error font-medium' : 'text-grey-500'}`}>
        {urgent
          ? 'Vui lòng hoàn tất thanh toán ngay để giữ chỗ.'
          : 'Sân được giữ tạm trong khoảng thời gian hiển thị; hết giờ booking sẽ hết hạn.'}
      </p>
    </div>
  );
}

function TimeBox({ value, urgent }: { value: string; urgent: boolean }) {
  return (
    <span
      className={`inline-flex min-w-[3rem] h-14 items-center justify-center rounded-xl text-2xl font-bold tabular-nums tracking-tight border ${
        urgent ? 'border-error/20 bg-white text-error' : 'border-grey-100 bg-grey-25 text-grey-900'
      }`}
    >
      {value}
    </span>
  );
}

function getRemaining(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.floor(diff / 1000));
}
