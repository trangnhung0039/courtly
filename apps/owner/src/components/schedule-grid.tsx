'use client';

import { SpinnerGap } from '@phosphor-icons/react'

export interface Slot {
  id: string;
  start_time: string;
  end_time: string;
  status: 'available' | 'booked' | 'maintenance' | 'break';
  price?: number;
}

interface ScheduleGridProps {
  slots: Slot[];
  editable: boolean;
  togglingId: string | null;
  onMaintenanceToggle: (slot: Slot) => void;
}

const STATUS_CONFIG = {
  available: {
    bg: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
    text: 'text-emerald-700',
    label: 'Trống',
  },
  booked: {
    bg: 'bg-blue-50 border-blue-200 cursor-default',
    text: 'text-blue-700',
    label: 'Đã đặt',
  },
  maintenance: {
    bg: 'bg-grey-100 border-grey-200 hover:bg-grey-150',
    text: 'text-grey-500',
    label: 'Bảo trì',
  },
  break: {
    bg: 'bg-grey-50 border-grey-100 cursor-default',
    text: 'text-grey-400',
    label: 'Nghỉ',
  },
};

export function ScheduleGrid({
  slots,
  editable,
  togglingId,
  onMaintenanceToggle,
}: ScheduleGridProps) {
  if (slots.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-grey-400 text-sm">
        Không có slot nào trong ngày này
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
      {slots.map((slot, i) => {
        const config = STATUS_CONFIG[slot.status] ?? STATUS_CONFIG.available;
        const isToggling = togglingId === slot.id;
        const canToggle = editable && (slot.status === 'available' || slot.status === 'maintenance');
        const actionTitle =
          slot.status === 'available' ? 'Đặt bảo trì' : 'Bỏ bảo trì';
        const hasPrice = slot.price != null && slot.price > 0;
        const showFooter = hasPrice || isToggling || canToggle;

        return (
          <button
            key={slot.id}
            type="button"
            title={canToggle ? actionTitle : undefined}
            disabled={!canToggle || isToggling}
            onClick={() => canToggle && onMaintenanceToggle(slot)}
            className={`
              animate-stagger-in w-full rounded-lg border px-2 py-1.5 text-left transition-colors
              flex flex-col gap-1 min-h-0
              ${config.bg}
              ${canToggle ? 'cursor-pointer' : 'cursor-default'}
              disabled:opacity-60
            `}
            style={{ '--stagger-index': i } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-1 min-w-0">
              <span
                className={`text-xs font-bold leading-none tabular-nums truncate ${config.text}`}
              >
                {slot.start_time}
                <span className="font-medium text-grey-400 mx-px">–</span>
                {slot.end_time}
              </span>
              <span
                className={`shrink-0 text-[10px] font-semibold leading-none px-1.5 py-0.5 rounded bg-white/65 ${config.text}`}
              >
                {config.label}
              </span>
            </div>
            {showFooter ? (
              <div className="flex items-center justify-between gap-1 border-t border-black/[0.06] pt-1">
                <span className="min-w-0 text-[10px] text-grey-500 tabular-nums truncate">
                  {hasPrice
                    ? `${slot.price!.toLocaleString('vi-VN')} đ`
                    : ''}
                </span>
                {isToggling ? (
                  <SpinnerGap
                    size={14}
                    className={`${config.text} animate-spin shrink-0`}
                  />
                ) : canToggle ? (
                  <span
                    className={`shrink-0 text-[10px] font-semibold ${config.text} opacity-80`}
                  >
                    {slot.status === 'available' ? 'Đặt BT' : 'Bỏ BT'}
                  </span>
                ) : null}
              </div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
