'use client';

import { useState, useRef, useEffect } from 'react';
import { CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS = [
  'Th?ng 1',
  'Th?ng 2',
  'Th?ng 3',
  'Th?ng 4',
  'Th?ng 5',
  'Th?ng 6',
  'Th?ng 7',
  'Th?ng 8',
  'Th?ng 9',
  'Th?ng 10',
  'Th?ng 11',
  'Th?ng 12',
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
  /** className cho wrapper ngo?i (vd: min-w-0, w-full) */
  className?: string;
  /** className b? sung cho n?t m? l?ch */
  triggerClassName?: string;
}

export function DatePicker({
  label,
  value,
  onChange,
  placeholder = 'DD/MM/YYYY',
  className = '',
  triggerClassName = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const today = new Date();
  const parsed = value ? parseDateStr(value) : null;
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.getMonth());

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
    <div
      ref={ref}
      className={`relative flex min-w-0 w-full flex-col gap-1.5 ${className}`}
    >
      <label className="text-sm font-medium text-grey-400">{label}</label>
      <button
        type="button"
        onClick={() => (open ? closePicker() : openPicker())}
        className={
          'h-12 w-full min-w-0 rounded-xl border border-grey-100 px-3 text-base text-left outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] flex items-center justify-between ' +
          triggerClassName
        }
      >
        <span className={displayValue ? 'text-grey-900' : 'text-grey-300'}>
          {displayValue || placeholder}
        </span>
        <CalendarBlank size={20} className="text-grey-400 shrink-0" />
      </button>

      {open && (
        <div
          className={`absolute top-full left-0 z-[100] mt-1.5 w-[296px] origin-top rounded-2xl border border-white/30 bg-white/85 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] backdrop-blur-xl transition-all duration-150 ${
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
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500"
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
              onClick={() => selectDay(today.getDate())}
              className="w-full text-sm text-primary font-medium hover:underline"
            >
              H?m nay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
