'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { SpinnerGap } from '@phosphor-icons/react'
import { io, type Socket } from 'socket.io-client';
import { api, API_URL } from '@/lib/api';

interface TimeSlot {
  start: string;
  end: string;
  status: 'available' | 'booked' | 'pending' | 'maintenance' | 'event';
  price?: number;
}

interface MiniScheduleGridProps {
  branchId: string;
  courtId: string | null;
  date: string;
  selectedStart: string;
  selectedEnd: string;
  onSelectRange: (start: string, end: string) => void;
}

function formatVnd(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m ?? 0);
}

const STATUS_LABEL: Record<string, string> = {
  booked: 'Đã đặt',
  pending: 'Chờ TT',
  maintenance: 'Bảo trì',
  event: 'Sự kiện',
};

export function MiniScheduleGrid({
  branchId, courtId, date, selectedStart, selectedEnd, onSelectRange,
}: MiniScheduleGridProps) {
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const fetchSchedule = useCallback(() => {
    if (!courtId || !date) { setSlots([]); return; }
    setLoading(true);
    api(`/api/v1/branches/${branchId}/courts/${courtId}/schedule?date=${date}`)
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        setSlots(json.data?.slots ?? json.data ?? []);
      })
      .catch(() => setSlots([]))
      .finally(() => setLoading(false));
  }, [branchId, courtId, date]);

  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  useEffect(() => {
    if (!courtId) return;
    const socket = io(API_URL, { transports: ['websocket'] });
    socketRef.current = socket;
    socket.emit('join', `court:${courtId}`);
    socket.on('court:schedule_update', (payload: { courtId: string; date: string }) => {
      if (payload.courtId === courtId && payload.date === date) {
        fetchSchedule();
      }
    });
    return () => {
      socket.emit('leave', `court:${courtId}`);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [courtId, date, fetchSchedule]);

  function isInRange(slot: TimeSlot): boolean {
    if (!selectedStart || !selectedEnd) return false;
    const slotMin = timeToMinutes(slot.start);
    return slotMin >= timeToMinutes(selectedStart) && slotMin < timeToMinutes(selectedEnd);
  }

  function handleSlotClick(slot: TimeSlot) {
    if (slot.status !== 'available') return;

    if (!selectedStart) {
      onSelectRange(slot.start, slot.end);
      return;
    }

    // Click same → deselect
    if (slot.start === selectedStart && slot.end === selectedEnd) {
      onSelectRange('', '');
      return;
    }

    const clickMin = timeToMinutes(slot.start);
    const startMin = timeToMinutes(selectedStart);
    const endMin = timeToMinutes(selectedEnd);

    // Extend forward
    if (clickMin === endMin) {
      onSelectRange(selectedStart, slot.end);
      return;
    }

    // Extend backward
    if (timeToMinutes(slot.end) === startMin) {
      onSelectRange(slot.start, selectedEnd);
      return;
    }

    // Shrink if clicking within range
    if (clickMin >= startMin && clickMin < endMin) {
      onSelectRange(slot.start, slot.end);
      return;
    }

    // New selection
    onSelectRange(slot.start, slot.end);
  }

  if (!courtId) {
    return <p className="text-sm text-grey-400 py-4 text-center">Chọn sân để xem lịch</p>;
  }

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <SpinnerGap className="w-5 h-5 text-primary animate-spin" />
      </div>
    );
  }

  if (!Array.isArray(slots) || slots.length === 0) {
    return <p className="text-sm text-grey-400 py-4 text-center">Không có lịch cho ngày này</p>;
  }

  const totalHours = selectedStart && selectedEnd
    ? (timeToMinutes(selectedEnd) - timeToMinutes(selectedStart)) / 60
    : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Chọn giờ</label>
        {totalHours > 0 && (
          <span className="text-xs font-medium text-primary">
            {selectedStart} – {selectedEnd} ({totalHours}h)
          </span>
        )}
      </div>
      <p className="text-[11px] text-grey-400 -mt-1">Click để chọn, click slot liền kề để mở rộng</p>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
        {slots.map((slot, idx) => {
          const isAvailable = slot.status === 'available';
          const isPending = slot.status === 'pending';
          const inRange = isInRange(slot);

          const cellClass =
            inRange
              ? 'bg-primary text-white'
              : isAvailable
                ? 'bg-white border border-grey-100 hover:border-primary/40 cursor-pointer active:scale-95'
                : isPending
                  ? 'bg-primary-light/45 border border-primary/30 cursor-not-allowed'
                  : 'bg-grey-25 border border-grey-50 cursor-not-allowed';

          const timeClass = inRange
            ? 'text-white'
            : isAvailable
              ? 'text-grey-900'
              : isPending
                ? 'text-primary-pressed'
                : 'text-grey-300';

          return (
            <button
              key={idx}
              type="button"
              disabled={!isAvailable}
              onClick={() => handleSlotClick(slot)}
              className={`relative rounded-xl px-2 py-3 text-center transition-all ${cellClass}`}
            >
              <span className={`text-sm font-medium block ${timeClass}`}>
                {slot.start}
              </span>
              {isAvailable && slot.price != null && (
                <span className={`text-[10px] block mt-0.5 ${inRange ? 'text-white/70' : 'text-grey-400'}`}>
                  {formatVnd(slot.price)}
                </span>
              )}
              {!isAvailable && (
                <span
                  className={`text-[10px] block mt-0.5 ${
                    isPending ? 'text-primary' : 'text-grey-300'
                  }`}
                >
                  {STATUS_LABEL[slot.status] ?? slot.status}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
