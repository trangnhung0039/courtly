'use client';

import { useState, useEffect } from 'react';
import { MapPin, Star } from '@phosphor-icons/react'
import { DatePicker } from '@/components/date-picker';
import { MiniScheduleGrid } from '@/components/mini-schedule-grid';

export type BookingType = 'HOURLY' | 'EVENT' | 'LONG_TERM';

export interface BookingFormData {
  bookingType: BookingType;
  courtId: string;
  courtName: string;
  date: string;
  startTime: string;
  endTime: string;
  eventName: string;
  numParticipants: number;
  numCourts: number;
  eventDescription: string;
  weekdays: number[];
  durationMonths: number;
}

interface Court {
  id: string;
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
  status: string;
}

interface BranchInfo {
  name: string;
  address: string | null;
  images: string[];
  avg_rating: number;
  total_reviews: number;
  opening_hour: string | null;
  closing_hour: string | null;
}

export interface EventData {
  eventName: string;
  numParticipants: number;
  numCourts: number;
  eventDescription: string;
}

export interface LongTermData {
  weekdays: number[];
  durationMonths: number;
}

interface BookingFormProps {
  branchId: string;
  branch: BranchInfo;
  initialCourtId?: string;
  initialDate?: string;
  initialStart?: string;
  initialEnd?: string;
  courts: Court[];
  eventData: EventData;
  longTermData: LongTermData;
  onChange: (data: BookingFormData) => void;
  hideExtras?: boolean;
}

const TYPE_TABS: { value: BookingType; label: string; desc: string }[] = [
  { value: 'HOURLY', label: 'Theo giờ', desc: 'Đặt 1 hoặc nhiều giờ liên tiếp' },
  { value: 'EVENT', label: 'Sự kiện', desc: 'Giải đấu, giao lưu nhóm' },
  { value: 'LONG_TERM', label: 'Dài hạn', desc: 'Đặt cố định hàng tuần, giảm đến 20%' },
];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function BookingForm({
  branchId, branch, initialCourtId, initialDate, initialStart, initialEnd,
  courts, eventData, longTermData, onChange, hideExtras,
}: BookingFormProps) {
  const activeCourts = courts.filter((c) => c.status === 'ACTIVE');

  const [bookingType, setBookingType] = useState<BookingType>('HOURLY');
  const [courtId, setCourtId] = useState(initialCourtId ?? activeCourts[0]?.id ?? '');
  const [date, setDate] = useState(initialDate ?? todayStr());
  const [startTime, setStartTime] = useState(initialStart ?? '');
  const [endTime, setEndTime] = useState(initialEnd ?? '');

  const courtName = activeCourts.find((c) => c.id === courtId)?.name ?? '';

  useEffect(() => {
    onChange({
      bookingType, courtId, courtName, date, startTime, endTime,
      ...eventData,
      ...longTermData,
    });
  }, [
    bookingType, courtId, courtName, date, startTime, endTime,
    eventData.eventName, eventData.numParticipants, eventData.numCourts, eventData.eventDescription,
    longTermData.weekdays, longTermData.durationMonths,
  ]);

  return (
    <div className="flex flex-col gap-6">
      {/* Branch info header */}
      <div className="flex items-center gap-4">
        {branch.images[0] && (
          <img src={branch.images[0]} alt={branch.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
        )}
        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="text-base font-bold text-grey-900 truncate">{branch.name}</h2>
          {branch.address && (
            <p className="text-xs text-grey-400 flex items-center gap-1 truncate">
              <MapPin size={12} className="shrink-0" /> {branch.address}
            </p>
          )}
          <div className="flex items-center gap-1.5">
            <Star size={12} weight="fill" className="text-star" />
            <span className="text-xs font-medium text-grey-700">{branch.avg_rating.toFixed(1)}</span>
            <span className="text-xs text-grey-400">({branch.total_reviews})</span>
            {branch.opening_hour && branch.closing_hour && (
              <>
                <span className="text-grey-300">·</span>
                <span className="text-xs text-grey-400">{branch.opening_hour}–{branch.closing_hour}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="h-px bg-grey-100" />

      {/* Booking type */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Loại đặt sân</label>
        <div className="flex flex-col sm:flex-row gap-2">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setBookingType(tab.value)}
              className={`flex-1 px-4 py-3 rounded-xl text-left transition-all active:scale-[0.97] ${
                bookingType === tab.value
                  ? 'bg-primary/10 border border-primary/20'
                  : 'bg-grey-25 border border-grey-100 hover:border-grey-300'
              }`}
            >
              <span className={`text-sm font-medium ${bookingType === tab.value ? 'text-primary' : 'text-grey-900'}`}>{tab.label}</span>
              <p className="text-[11px] text-grey-400 mt-0.5">{tab.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Court selector */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Chọn sân</label>
        <div className="flex flex-wrap gap-2">
          {activeCourts.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setCourtId(c.id); setStartTime(''); setEndTime(''); }}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all active:scale-95 ${
                courtId === c.id
                  ? 'bg-primary text-white'
                  : 'bg-grey-25 text-grey-700 border border-grey-100 hover:border-grey-300'
              }`}
            >
              {c.name}
              <span className={`text-[11px] ml-1.5 ${courtId === c.id ? 'text-white/70' : 'text-grey-400'}`}>
                {c.court_type}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Date */}
      <DatePicker
        label={bookingType === 'LONG_TERM' ? 'Ngày bắt đầu' : 'Ngày'}
        value={date}
        onChange={(d) => { setDate(d); setStartTime(''); setEndTime(''); }}
        minDate={todayStr()}
      />

      {/* Schedule timeline */}
      <MiniScheduleGrid
        branchId={branchId}
        courtId={courtId}
        date={date}
        selectedStart={startTime}
        selectedEnd={endTime}
        onSelectRange={(start, end) => { setStartTime(start); setEndTime(end); }}
      />

    </div>
  );
}
