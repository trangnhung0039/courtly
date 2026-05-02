'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SpinnerGap, CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { formatDateLocalYMD } from '@/lib/date';
import { toast } from '@/hooks/use-toast';
import { ScheduleGrid, type Slot } from '@/components/schedule-grid';

/** GET .../schedule trả `{ slots: [{ start, end, status, price }] }`, không phải `/slots`. */
function mapScheduleToSlots(payload: unknown, dateStr: string): Slot[] {
  if (!payload || typeof payload !== 'object') return [];
  const o = payload as Record<string, unknown>;
  const raw = Array.isArray(o.slots)
    ? o.slots
    : Array.isArray(payload)
      ? (payload as unknown[])
      : [];
  return raw.map((item) => {
    const s = item as Record<string, unknown>;
    const start = String(s.start ?? s.start_time ?? '');
    const end = String(s.end ?? s.end_time ?? '');
    const rawStatus = String(s.status ?? 'available');
    const status: Slot['status'] =
      rawStatus === 'pending'
        ? 'booked'
        : rawStatus === 'available' ||
            rawStatus === 'booked' ||
            rawStatus === 'maintenance' ||
            rawStatus === 'break'
          ? rawStatus
          : 'available';
    const price = typeof s.price === 'number' ? s.price : undefined;
    return {
      id: `${dateStr}-${start}-${end}`,
      start_time: start,
      end_time: end,
      status,
      price,
    };
  });
}

interface Court {
  id: string;
  name: string;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function parseDateStr(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return { year: y!, month: (m ?? 1) - 1, day: d! };
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

function formatDate(date: Date): string {
  return formatDateLocalYMD(date);
}

function formatDateLabel(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export default function SchedulePage() {
  const { id: branchId } = useParams<{ id: string }>();
  const [courts, setCourts] = useState<Court[]>([]);
  const [selectedCourtId, setSelectedCourtId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingCourts, setLoadingCourts] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);

  const parsed = parseDateStr(selectedDate);
  const today = new Date();
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        calendarRef.current &&
        !calendarRef.current.contains(e.target as Node)
      ) {
        closeCalendar();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function openCalendar() {
    const p = parseDateStr(selectedDate);
    setViewYear(p.year);
    setViewMonth(p.month);
    setCalendarOpen(true);
    requestAnimationFrame(() => setCalendarVisible(true));
  }

  function closeCalendar() {
    setCalendarVisible(false);
    setTimeout(() => setCalendarOpen(false), 150);
  }

  function toggleCalendar() {
    if (calendarOpen) {
      closeCalendar();
    } else {
      openCalendar();
    }
  }

  function prevCalendarMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  }

  function nextCalendarMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  }

  function selectDay(day: number) {
    setSelectedDate(toDateStr(viewYear, viewMonth, day));
    closeCalendar();
  }

  useEffect(() => {
    async function fetchCourts() {
      try {
        const res = await api(`/api/v1/branches/${branchId}/courts`);
        const json = await res.json();
        if (res.ok) {
          const activeCourts: Court[] = (json.data ?? []).filter(
            (c: { status: string }) => c.status === 'ACTIVE',
          );
          setCourts(activeCourts);
          if (activeCourts.length > 0) {
            setSelectedCourtId(activeCourts[0]?.id ?? '');
          }
        } else {
          toast.error(json.error?.message || 'Không thể tải danh sách sân');
        }
      } catch {
        toast.error('Lỗi kết nối, thử lại sau');
      } finally {
        setLoadingCourts(false);
      }
    }
    void fetchCourts();
  }, [branchId]);

  useEffect(() => {
    if (!selectedCourtId || !selectedDate) return;
    void fetchSlots();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourtId, selectedDate]);

  async function fetchSlots() {
    setLoadingSlots(true);
    setSlots([]);
    try {
      const res = await api(
        `/api/v1/branches/${branchId}/courts/${selectedCourtId}/schedule?date=${selectedDate}`,
      );
      const json = await res.json();
      if (res.ok) {
        setSlots(mapScheduleToSlots(json.data, selectedDate));
      } else {
        toast.error(json.error?.message || 'Không thể tải lịch sân');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setLoadingSlots(false);
    }
  }

  async function handleMaintenanceToggle(slot: Slot) {
    const action = slot.status === 'available' ? 'add' : 'remove';
    setTogglingId(slot.id);
    try {
      const res = await api(
        `/api/v1/branches/${branchId}/courts/${selectedCourtId}/maintenance`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action,
            date: selectedDate,
            start_time: slot.start_time,
            end_time: slot.end_time,
          }),
        },
      );
      const json = await res.json();
      if (res.ok) {
        setSlots((prev) =>
          prev.map((s) =>
            s.id === slot.id
              ? { ...s, status: action === 'add' ? 'maintenance' : 'available' }
              : s,
          ),
        );
        toast.success(action === 'add' ? 'Đã đặt bảo trì' : 'Đã bỏ bảo trì');
      } else {
        toast.error(json.error?.message || 'Không thể thay đổi trạng thái slot');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setTogglingId(null);
    }
  }

  function prevDay() {
    const [year, month, day] = selectedDate.split('-').map(Number);
    if (!year || !month || !day) return;
    const d = new Date(year, month - 1, day - 1);
    setSelectedDate(formatDate(d));
  }

  function nextDay() {
    const [year, month, day] = selectedDate.split('-').map(Number);
    if (!year || !month || !day) return;
    const d = new Date(year, month - 1, day + 1);
    setSelectedDate(formatDate(d));
  }

  if (loadingCourts) {
    return (
      <div className="flex items-center justify-center py-20">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/branches/${branchId}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-grey-500 transition-colors hover:text-grey-900"
        >
          <CaretLeft size={16} />
          Quay lại cơ sở
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-grey-900">Lịch sân</h1>

      {/* Date picker row */}
      <div
        ref={calendarRef}
        className="relative flex items-center gap-3 bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-4"
      >
        <button
          type="button"
          onClick={prevDay}
          className="w-9 h-9 rounded-xl border border-grey-100 flex items-center justify-center text-grey-500 hover:bg-grey-50 transition-colors"
        >
          <CaretLeft size={16} />
        </button>

        <button
          type="button"
          onClick={toggleCalendar}
          className="flex-1 flex items-center justify-center gap-2 text-base font-bold text-grey-900 cursor-pointer hover:text-primary transition-colors"
        >
          <CalendarBlank size={18} className="text-grey-400" />
          {formatDateLabel(selectedDate)}
        </button>

        <button
          type="button"
          onClick={nextDay}
          className="w-9 h-9 rounded-xl border border-grey-100 flex items-center justify-center text-grey-500 hover:bg-grey-50 transition-colors"
        >
          <CaretRight size={16} />
        </button>

        {/* Calendar dropdown */}
        {calendarOpen && (
          <div
            className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 w-[296px] bg-white/85 backdrop-blur-xl border border-white/30 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.12)] p-4 origin-top transition-all duration-150 ${
              calendarVisible
                ? 'opacity-100 scale-100 translate-y-0'
                : 'opacity-0 scale-95 -translate-y-1'
            }`}
          >
            {/* Month/Year nav */}
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={prevCalendarMonth}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500"
              >
                <CaretLeft size={16} />
              </button>
              <span className="text-sm font-bold text-grey-900">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextCalendarMonth}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500"
              >
                <CaretRight size={16} />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="text-[11px] font-medium text-grey-400 text-center py-1"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7">
              {Array.from({
                length: getFirstDayOfWeek(viewYear, viewMonth),
              }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from(
                { length: getDaysInMonth(viewYear, viewMonth) },
                (_, i) => i + 1,
              ).map((day) => {
                const isSelected =
                  parsed.year === viewYear &&
                  parsed.month === viewMonth &&
                  parsed.day === day;
                const isToday =
                  today.getFullYear() === viewYear &&
                  today.getMonth() === viewMonth &&
                  today.getDate() === day;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => selectDay(day)}
                    className={`w-9 h-9 mx-auto rounded-xl text-sm flex items-center justify-center transition-all active:scale-90 ${
                      isSelected
                        ? 'bg-primary text-white font-bold shadow-[0_2px_8px_rgba(73,136,196,0.35)]'
                        : isToday
                          ? 'bg-primary/10 text-primary font-medium hover:bg-primary/20'
                          : 'text-grey-900 hover:bg-grey-50'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Today shortcut */}
            <div className="mt-3 pt-3 border-t border-grey-100/50">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(formatDate(today));
                  closeCalendar();
                }}
                className="w-full text-sm text-primary font-medium hover:underline"
              >
                Hôm nay
              </button>
            </div>
          </div>
        )}
      </div>

      {courts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2">
          <p className="text-grey-500">Không có sân hoạt động nào</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Court tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {courts.map((court) => (
              <button
                key={court.id}
                type="button"
                onClick={() => setSelectedCourtId(court.id)}
                className={`shrink-0 h-10 px-4 rounded-xl text-sm font-bold transition-colors ${
                  selectedCourtId === court.id
                    ? 'bg-primary text-white'
                    : 'bg-white border border-grey-100 text-grey-500 hover:bg-grey-50'
                }`}
              >
                {court.name}
              </button>
            ))}
          </div>

          {/* Slots */}
          <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5">
            {loadingSlots ? (
              <div className="flex items-center justify-center py-10">
                <SpinnerGap size={24} className="text-primary animate-spin" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm bg-emerald-200 border border-emerald-300" />
                    <span className="text-xs text-grey-500">Trống</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm bg-blue-200 border border-blue-300" />
                    <span className="text-xs text-grey-500">Đã đặt</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm bg-grey-200 border border-grey-300" />
                    <span className="text-xs text-grey-500">Bảo trì</span>
                  </div>
                </div>
                <ScheduleGrid
                  slots={slots}
                  editable={true}
                  togglingId={togglingId}
                  onMaintenanceToggle={handleMaintenanceToggle}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
