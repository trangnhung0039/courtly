'use client';

const DAYS = [
  { value: 2, label: 'T2' },
  { value: 3, label: 'T3' },
  { value: 4, label: 'T4' },
  { value: 5, label: 'T5' },
  { value: 6, label: 'T6' },
  { value: 7, label: 'T7' },
  { value: 1, label: 'CN' },
];

interface WeekdayPickerProps {
  value: number[];
  onChange: (days: number[]) => void;
  label?: string;
}

export function WeekdayPicker({ value, onChange, label = 'Ngày trong tuần' }: WeekdayPickerProps) {
  function toggle(day: number) {
    if (value.includes(day)) {
      onChange(value.filter((d) => d !== day));
    } else {
      onChange([...value, day].sort((a, b) => a - b));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">{label}</label>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => {
          const selected = value.includes(day.value);
          return (
            <button
              key={day.value}
              type="button"
              onClick={() => toggle(day.value)}
              className={`w-11 h-10 rounded-xl text-sm font-medium transition-all active:scale-90 ${
                selected
                  ? 'bg-primary text-white shadow-[0_2px_8px_rgba(73,136,196,0.25)]'
                  : 'bg-grey-50 text-grey-700 hover:bg-grey-100'
              }`}
            >
              {day.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
