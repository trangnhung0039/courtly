'use client';

import { WeekdayPicker } from '@/components/weekday-picker';
import { DURATION_OPTIONS } from '@/lib/booking-utils';

interface EventFieldsProps {
  eventName: string;
  numParticipants: number;
  numCourts: number;
  eventDescription: string;
  onEventName: (v: string) => void;
  onNumParticipants: (v: number) => void;
  onNumCourts: (v: number) => void;
  onEventDescription: (v: string) => void;
}

export function EventFields({
  eventName, numParticipants, numCourts, eventDescription,
  onEventName, onNumParticipants, onNumCourts, onEventDescription,
}: EventFieldsProps) {
  return (
    <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
      <h3 className="text-sm font-bold text-grey-900">Thông tin sự kiện</h3>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-grey-400">Tên sự kiện</label>
        <input
          type="text"
          value={eventName}
          onChange={(e) => onEventName(e.target.value)}
          placeholder="VD: Giải đấu giao lưu Q1"
          className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-grey-400">Số người</label>
          <input
            type="number"
            min={1}
            value={numParticipants}
            onChange={(e) => onNumParticipants(Math.max(1, Number(e.target.value)))}
            className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-grey-400">Số sân</label>
          <input
            type="number"
            min={1}
            value={numCourts}
            onChange={(e) => onNumCourts(Math.max(1, Number(e.target.value)))}
            className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-grey-400">Mô tả (tùy chọn)</label>
        <textarea
          value={eventDescription}
          onChange={(e) => onEventDescription(e.target.value)}
          rows={2}
          className="rounded-xl border border-grey-100 px-3 py-2.5 text-sm outline-none transition-shadow resize-none focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
        />
      </div>
    </div>
  );
}

interface LongTermFieldsProps {
  weekdays: number[];
  durationMonths: number;
  onWeekdays: (v: number[]) => void;
  onDurationMonths: (v: number) => void;
}

export function LongTermFields({
  weekdays, durationMonths, onWeekdays, onDurationMonths,
}: LongTermFieldsProps) {
  return (
    <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
      <h3 className="text-sm font-bold text-grey-900">Thông tin dài hạn</h3>
      <WeekdayPicker value={weekdays} onChange={onWeekdays} />
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Thời hạn</label>
        <div className="flex flex-wrap gap-2">
          {DURATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onDurationMonths(opt.value)}
              className={`px-3 py-2 rounded-xl text-sm font-medium transition-all active:scale-95 ${
                durationMonths === opt.value
                  ? 'bg-primary text-white'
                  : 'bg-white text-grey-700 border border-grey-100 hover:bg-grey-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
