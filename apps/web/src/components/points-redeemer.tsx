'use client';

import { Coins, WarningCircle } from '@phosphor-icons/react'
import { formatVnd } from '@/lib/booking-utils';

interface PointsRedeemerProps {
  availablePoints: number;
  maxRedeemable: number;
  value: number;
  onChange: (points: number) => void;
  error?: string;
}

const POINTS_TO_VND = 100;

export function PointsRedeemer({
  availablePoints, maxRedeemable, value, onChange, error,
}: PointsRedeemerProps) {
  if (availablePoints <= 0) return null;

  const maxUsable = Math.min(availablePoints, maxRedeemable);
  const vndValue = value * POINTS_TO_VND;
  const percent = maxUsable > 0 ? (value / maxUsable) * 100 : 0;

  return (
    <div className="flex flex-col gap-3">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">
        Điểm tích lũy
      </label>
      <div className="flex items-center gap-2 text-sm text-grey-500">
        <Coins size={16} className="text-star" />
        <span>Bạn có <strong className="text-grey-900">{availablePoints}</strong> điểm (tương đương {formatVnd(availablePoints * POINTS_TO_VND)})</span>
      </div>

      {/* Slider with filled track */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <div className="absolute top-1/2 -translate-y-1/2 left-0 h-1.5 rounded-full bg-primary/30 pointer-events-none transition-all duration-150" style={{ width: `${percent}%` }} />
          <input
            type="range"
            min={0}
            max={maxUsable}
            step={10}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full relative z-10"
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-grey-400">0</span>
          <span className="text-[11px] text-grey-400">{maxUsable} điểm</span>
        </div>
      </div>

      {/* Points input + discount display */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            max={maxUsable}
            step={10}
            value={value}
            onChange={(e) => {
              const v = Math.min(maxUsable, Math.max(0, Number(e.target.value)));
              onChange(v);
            }}
            className="w-20 h-9 rounded-lg border border-grey-100 px-2 text-sm text-center outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(28,77,141,0.2),0_0_0_2px_white,0_0_0_1px_var(--color-primary)]"
          />
          <span className="text-xs text-grey-400">điểm</span>
        </div>
        <span className={`text-sm font-medium transition-all duration-200 ${value > 0 ? 'text-success' : 'text-grey-300'}`}>
          {value > 0 ? `-${formatVnd(vndValue)}` : '0đ'}
        </span>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-error">
          <WarningCircle size={14} className="shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
