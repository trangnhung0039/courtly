'use client';

import {
  calculatePrice, formatVnd, formatTimeRange,
  LONG_TERM_DISCOUNTS, type PriceBreakdown,
} from '@/lib/booking-utils';

interface BookingSummaryProps {
  branchName: string;
  courtName: string;
  bookingType: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  date: string;
  startTime: string;
  endTime: string;
  defaultPrice: number;
  peakPrice?: number | null;
  offPeakPrice?: number | null;
  numCourts?: number;
  weekdays?: number[];
  durationMonths?: number;
  // Payment page extras
  voucherDiscount?: number;
  pointsDiscount?: number;
  showSubmit?: boolean;
  submitLabel?: string;
  onSubmit?: () => void;
  submitting?: boolean;
}

const WEEKDAY_SHORT: Record<number, string> = {
  1: 'CN', 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T5', 6: 'T6', 7: 'T7',
};

const TYPE_LABELS: Record<string, string> = {
  HOURLY: 'Theo giờ',
  EVENT: 'Sự kiện',
  LONG_TERM: 'Dài hạn',
};

export function BookingSummary({
  branchName, courtName, bookingType, date, startTime, endTime,
  defaultPrice, peakPrice, offPeakPrice,
  numCourts = 1, weekdays = [], durationMonths = 1,
  voucherDiscount = 0, pointsDiscount = 0,
  showSubmit, submitLabel = 'Đặt sân', onSubmit, submitting,
}: BookingSummaryProps) {
  const canCalc = startTime && endTime && defaultPrice > 0;
  const breakdown: PriceBreakdown | null = canCalc
    ? calculatePrice({
        bookingType, startTime, endTime,
        defaultPrice, peakPrice, offPeakPrice,
        numCourts, weekdays, durationMonths,
      })
    : null;

  const totalDiscount = voucherDiscount + pointsDiscount;
  const finalAmount = breakdown ? Math.max(0, breakdown.total - totalDiscount) : 0;

  return (
    <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
      <h3 className="text-base font-bold text-grey-900">Tóm tắt đặt sân</h3>

      {/* Basic info */}
      <div className="flex flex-col gap-2 text-sm">
        <Row label="Cơ sở" value={branchName} />
        <Row label="Sân" value={courtName} />
        <Row label="Loại" value={TYPE_LABELS[bookingType]} />
        {bookingType === 'LONG_TERM' ? (
          <>
            <Row label="Bắt đầu" value={formatDate(date)} />
            <Row label="Các ngày" value={weekdays.map((d) => WEEKDAY_SHORT[d]).join(', ') || '—'} />
            <Row label="Thời hạn" value={`${durationMonths} tháng`} />
          </>
        ) : (
          <Row label="Ngày" value={formatDate(date)} />
        )}
        <Row label="Giờ" value={startTime && endTime ? formatTimeRange(startTime, endTime) : '—'} />
      </div>

      {/* Price breakdown */}
      {breakdown && (
        <>
          <div className="h-px bg-grey-100" />
          <div className="flex flex-col gap-2 text-sm">
            <Row
              label={`${formatVnd(breakdown.pricePerHour)}/giờ × ${breakdown.hours}h${
                bookingType === 'EVENT' && numCourts > 1 ? ` × ${numCourts} sân` : ''
              }${breakdown.totalSessions ? ` × ${breakdown.totalSessions} buổi` : ''}`}
              value={formatVnd(breakdown.subtotal)}
            />
            {breakdown.discount > 0 && (
              <Row
                label={`Giảm dài hạn (${(breakdown.discountPercent * 100).toFixed(0)}%)`}
                value={`-${formatVnd(breakdown.discount)}`}
                valueClass="text-success"
              />
            )}
            {voucherDiscount > 0 && (
              <Row label="Voucher" value={`-${formatVnd(voucherDiscount)}`} valueClass="text-success" />
            )}
            {pointsDiscount > 0 && (
              <Row label="Điểm tích lũy" value={`-${formatVnd(pointsDiscount)}`} valueClass="text-success" />
            )}
            <Row label="Phí dịch vụ" value="Miễn phí" valueClass="text-success" />
          </div>

          <div className="h-px bg-grey-100" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-grey-900">Tổng cộng</span>
            <span className="text-xl font-bold text-grey-900">{formatVnd(finalAmount)}</span>
          </div>
        </>
      )}

      {showSubmit && (
        <button
          type="button"
          disabled={!breakdown || submitting}
          onClick={onSubmit}
          className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-100 disabled:text-grey-300 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            submitLabel
          )}
        </button>
      )}
    </div>
  );
}

function Row({
  label, value, valueClass = 'text-grey-900',
}: {
  label: string; value: string; valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-grey-500">{label}</span>
      <span className={`font-medium text-right ${valueClass}`}>{value}</span>
    </div>
  );
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
