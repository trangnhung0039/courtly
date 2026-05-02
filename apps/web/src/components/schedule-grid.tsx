'use client';

interface TimeSlot {
  start: string;
  end: string;
  status: 'available' | 'booked' | 'pending' | 'maintenance' | 'event';
  price?: number;
}

interface ScheduleGridProps {
  slots: TimeSlot[];
  onSlotClick?: (slot: TimeSlot) => void;
}

function formatVnd(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
}

const STATUS_CONFIG = {
  available: {
    wrapper: 'bg-success-light border-success/20',
    label: 'text-success',
    badge: 'bg-success/10 text-success',
    text: 'Có thể đặt',
  },
  booked: {
    wrapper: 'bg-grey-50 border-grey-100',
    label: 'text-grey-400',
    badge: 'bg-grey-100 text-grey-400',
    text: 'Đã đặt',
  },
  pending: {
    wrapper: 'bg-warning-light border-warning/20',
    label: 'text-warning',
    badge: 'bg-warning/10 text-warning',
    text: 'Đang chờ TT',
  },
  maintenance: {
    wrapper: 'bg-grey-50 border-grey-100',
    label: 'text-grey-400',
    badge: 'bg-grey-100 text-grey-400',
    text: 'Bảo trì',
  },
  event: {
    wrapper: 'bg-primary-light/30 border-primary/20',
    label: 'text-primary',
    badge: 'bg-primary/10 text-primary',
    text: 'Sự kiện',
  },
} as const;

export type { TimeSlot };

export function ScheduleGrid({ slots, onSlotClick }: ScheduleGridProps) {
  if (!Array.isArray(slots) || slots.length === 0) {
    return (
      <div className="py-10 text-center text-grey-400 text-sm">
        Không có lịch cho ngày này
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {slots.map((slot, idx) => {
        const config = STATUS_CONFIG[slot.status] ?? STATUS_CONFIG.maintenance;
        const clickable = slot.status === 'available' && onSlotClick;

        return (
          <button
            key={idx}
            type="button"
            disabled={!clickable}
            onClick={() => clickable && onSlotClick(slot)}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-all ${config.wrapper} ${
              clickable
                ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 hover:border-primary/40 active:scale-[0.97] active:ring-primary/50'
                : 'cursor-default'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${config.label}`}>
                {slot.start} – {slot.end}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${config.badge}`}>
                {config.text}
              </span>
            </div>
            {slot.status === 'available' && slot.price != null && (
              <span className="text-sm font-bold text-success">
                {formatVnd(slot.price)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
