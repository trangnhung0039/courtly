'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function parseDateStr(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

const btnClass =
  'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm text-left ' +
  'text-[#0F2854] bg-[#F4F9FD] border border-[#D6E6F2] outline-none transition ' +
  'hover:border-[#4988C4]/40 ' +
  'focus:ring-2 focus:ring-[#4988C4]/30 focus:border-[#4988C4]';

export function AdminDatePicker({
  label,
  value,
  onChange,
  placeholder = 'DD/MM/YYYY',
  minDate,
  className = '',
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  minDate?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const today = new Date();
  const parsed = value ? parseDateStr(value) : null;
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.getMonth());

  const minParsed = minDate ? parseDateStr(minDate) : null;

  function isBeforeMin(day: number): boolean {
    if (!minParsed) return false;
    const d = new Date(viewYear, viewMonth, day);
    const min = new Date(minParsed.year, minParsed.month, minParsed.day);
    return d < min;
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closePicker();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function openPicker() {
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    } else {
      setViewYear(today.getFullYear());
      setViewMonth(today.getMonth());
    }
    setOpen(true);
    requestAnimationFrame(() => setVisible(true));
  }

  function closePicker() {
    setVisible(false);
    setTimeout(() => setOpen(false), 150);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDay(day: number) {
    onChange(toDateStr(viewYear, viewMonth, day));
    closePicker();
  }

  function goToday() {
    const t = new Date();
    onChange(toDateStr(t.getFullYear(), t.getMonth(), t.getDate()));
    closePicker();
  }

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
  const displayValue = parsed
    ? `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year}`
    : '';

  const prevDisabled = minParsed
    ? viewYear < minParsed.year || (viewYear === minParsed.year && viewMonth <= minParsed.month)
    : false;

  return (
    <div ref={ref} className={`relative flex flex-col gap-1 ${className}`.trim()}>
      {label ? (
        <span className="text-sm text-[#7393B0] block">{label}</span>
      ) : null}
      <button
        type="button"
        onClick={() => (open ? closePicker() : openPicker())}
        className={btnClass}
      >
        <span className={displayValue ? 'text-[#0F2854]' : 'text-[#7393B0]'}>
          {displayValue || placeholder}
        </span>
        <CalendarBlank size={16} className="text-[#7393B0] shrink-0" aria-hidden />
      </button>

      {open && (
        <div
          className={`absolute top-full left-0 z-50 mt-1.5 w-[296px] bg-white border border-[#D6E6F2] rounded-2xl shadow-lg p-4 origin-top transition-all duration-150 ${
            visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-1'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={prevMonth}
              disabled={prevDisabled}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#F4F9FD] text-[#4A6A8A] disabled:text-[#A3BFDB] disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <CaretLeft size={16} aria-hidden />
            </button>
            <span className="text-sm font-bold text-[#0F2854]">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#F4F9FD] text-[#4A6A8A]"
            >
              <CaretRight size={16} aria-hidden />
            </button>
          </div>

          <div className="grid grid-cols-7 mb-1">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-[11px] font-medium text-[#7393B0] text-center py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const isSelected =
                parsed &&
                parsed.year === viewYear &&
                parsed.month === viewMonth &&
                parsed.day === day;
              const isToday =
                today.getFullYear() === viewYear &&
                today.getMonth() === viewMonth &&
                today.getDate() === day;
              const disabled = isBeforeMin(day);

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  onClick={() => !disabled && selectDay(day)}
                  className={`w-9 h-9 mx-auto rounded-xl text-sm flex items-center justify-center transition-all ${
                    disabled
                      ? 'text-[#A3BFDB] cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#4988C4] text-white font-bold shadow-md'
                        : isToday
                          ? 'bg-[#4988C4]/15 text-[#1C4D8D] font-medium hover:bg-[#4988C4]/25'
                          : 'text-[#0F2854] hover:bg-[#F4F9FD]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-[#D6E6F2]">
            <button
              type="button"
              onClick={goToday}
              className="w-full text-sm text-[#4988C4] font-medium hover:underline"
            >
              Hôm nay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
