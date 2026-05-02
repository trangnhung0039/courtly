'use client';

import { useEffect, useRef, useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';

export type AdminSelectOption = { value: string; label: string };

const defaultButtonClass =
  'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm text-left ' +
  'text-[#0F2854] bg-white border border-[#D6E6F2] outline-none transition ' +
  'hover:border-[#4988C4]/40 ' +
  'focus:ring-2 focus:ring-[#4988C4]/30 focus:border-[#4988C4] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export function AdminSelect({
  value,
  options,
  onChange,
  placeholder = 'Chọn…',
  disabled = false,
  className = '',
  buttonClassName,
  id,
  'aria-label': ariaLabel,
}: {
  value: string;
  options: AdminSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Nếu truyền, thay toàn bộ style nút (ví dụ khớp `inputClass` form). */
  buttonClassName?: string;
  id?: string;
  'aria-label'?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const selected = options.find((o) => o.value === value);
  const display = selected?.label ?? placeholder;
  const btn = buttonClassName
    ? `flex items-center justify-between gap-2 ${buttonClassName}`.trim()
    : defaultButtonClass;

  return (
    <div ref={ref} className={`relative ${className}`.trim()}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={btn}
      >
        <span className={selected ? 'text-[#0F2854]' : 'text-[#7393B0]'}>{display}</span>
        <CaretDown
          size={16}
          className={`text-[#7393B0] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute z-50 mt-1.5 w-full min-w-[8rem] max-h-60 overflow-auto rounded-xl border border-[#D6E6F2] bg-white py-1 shadow-lg"
        >
          {options.map((opt) => (
            <li key={opt.value === '' ? '__empty' : opt.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={opt.value === value}
                className={`w-full px-3 py-2 text-left text-sm transition-colors ${
                  opt.value === value
                    ? 'bg-[#4988C4]/10 text-[#1C4D8D] font-medium'
                    : 'text-[#0F2854] hover:bg-[#F4F9FD]'
                }`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                {opt.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
