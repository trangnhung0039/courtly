'use client';

import { useState, useRef, useEffect } from 'react';
import { CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react'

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
  return { year: y, month: m - 1, day: d };
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

interface DatePickerProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  minDate?: string;
}

export function DatePicker({ label, value, onChange, placeholder = 'DD/MM/YYYY', minDate }: DatePickerProps) {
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
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  }

  function selectDay(day: number) {
    onChange(toDateStr(viewYear, viewMonth, day));
    closePicker();
  }

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
  const displayValue = parsed
    ? `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year}`
    : '';

  return (
    <div ref={ref} className="relative flex flex-col gap-1.5">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">{label}</label>
      <button
        type="button"
        onClick={() => (open ? closePicker() : openPicker())}
        className="h-10 rounded-xl border border-grey-100 bg-white px-3 text-sm text-left outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] flex items-center justify-between gap-2"
      >
        <span className={displayValue ? 'text-grey-900' : 'text-grey-300'}>
          {displayValue || placeholder}
        </span>
        <CalendarBlank size={16} className="text-grey-400 shrink-0" />
      </button>

      {open && (
        <div
          className={`absolute top-full left-0 mt-1.5 z-50 w-[296px] bg-white/85 backdrop-blur-xl border border-white/30 rounded-2xl shadow-lg p-4 origin-top transition-all duration-150 ${
            visible
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-95 -translate-y-1'
          }`}
        >
          {/* Month/Year nav */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={prevMonth}
              disabled={minParsed ? viewYear < minParsed.year || (viewYear === minParsed.year && viewMonth <= minParsed.month) : false}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500 disabled:text-grey-300 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <CaretLeft size={16} />
            </button>
            <span className="text-sm font-bold text-grey-900">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500"
            >
              <CaretRight size={16} />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 mb-1">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-[11px] font-medium text-grey-400 text-center py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Days grid */}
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
                      ? 'text-grey-300 cursor-not-allowed'
                      : isSelected
                        ? 'bg-primary text-white font-bold shadow-[0_2px_8px_rgba(73,136,196,0.35)] active:scale-90'
                        : isToday
                          ? 'bg-primary/10 text-primary font-medium hover:bg-primary/20 active:scale-90'
                          : 'text-grey-900 hover:bg-grey-50 active:scale-90'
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
              onClick={() => selectDay(today.getDate())}
              className="w-full text-sm text-primary font-medium hover:underline"
            >
              Hôm nay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
