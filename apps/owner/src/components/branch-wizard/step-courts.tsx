'use client';

import { useState } from 'react';
import { Plus, Trash, SpinnerGap } from '@phosphor-icons/react'
import {
  SURFACE_TYPES,
  SURFACE_TYPE_LABELS,
  SLOT_DURATIONS,
} from '@courtly/shared/constants';
import { OwnerSelect } from '@/components/owner-select';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

const INPUT_CLASS =
  'w-full h-12 rounded-xl px-3 border border-grey-100 bg-white text-grey-900 ' +
  'placeholder:text-grey-400 focus:outline-none focus:ring-2 focus:ring-primary/30 ' +
  'focus:border-primary transition-colors';

const SELECT_TRIGGER_CLASS = `${INPUT_CLASS} flex cursor-pointer items-center justify-between gap-2`;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-sm font-medium text-grey-500 mb-1.5 block">{children}</label>;
}

function FieldErr({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red mt-1">{message}</p>;
}

const DAYS = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 7, label: 'CN' },
];

interface CourtRow {
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
}

interface PeakRange {
  start: string;
  end: string;
}

interface CourtsForm {
  courts: CourtRow[];
  opening_hour: string;
  closing_hour: string;
  has_break: boolean;
  break_start: string;
  break_end: string;
  operating_days: number[];
  slot_duration: number;
  default_price: string;
  peak_price: string;
  off_peak_price: string;
  peak_hours: PeakRange[];
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <div
        className={`w-9 h-6 rounded-full transition-colors relative ${
          checked ? 'bg-primary' : 'bg-grey-100'
        }`}
        onClick={() => onChange(!checked)}
      >
        <div
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </div>
      <span className="text-sm font-medium text-grey-900">{label}</span>
    </label>
  );
}

interface StepCourtsProps {
  branchId: string;
  onComplete: () => void;
  onBack: () => void;
}

export function StepCourts({ branchId, onComplete, onBack }: StepCourtsProps) {
  const [form, setForm] = useState<CourtsForm>({
    courts: [{ name: 'Sân 1', court_type: 'double', surface_type: 'pvc', has_lighting: true }],
    opening_hour: '06:00',
    closing_hour: '22:00',
    has_break: false,
    break_start: '12:00',
    break_end: '13:00',
    operating_days: [1, 2, 3, 4, 5, 6, 7],
    slot_duration: 60,
    default_price: '',
    peak_price: '',
    off_peak_price: '',
    peak_hours: [{ start: '18:00', end: '21:00' }],
  });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function updateForm<K extends keyof CourtsForm>(key: K, value: CourtsForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateCourt(index: number, field: keyof CourtRow, value: string | boolean) {
    setForm((prev) => ({
      ...prev,
      courts: prev.courts.map((c, i) => (i === index ? { ...c, [field]: value } : c)),
    }));
  }

  function addCourt() {
    setForm((prev) => ({
      ...prev,
      courts: [
        ...prev.courts,
        {
          name: `Sân ${prev.courts.length + 1}`,
          court_type: 'double',
          surface_type: 'pvc',
          has_lighting: true,
        },
      ],
    }));
  }

  function removeCourt(index: number) {
    setForm((prev) => ({
      ...prev,
      courts: prev.courts.filter((_, i) => i !== index),
    }));
  }

  function toggleDay(day: number) {
    setForm((prev) => ({
      ...prev,
      operating_days: prev.operating_days.includes(day)
        ? prev.operating_days.filter((d) => d !== day)
        : [...prev.operating_days, day].sort(),
    }));
  }

  function validate() {
    const errs: Record<string, string> = {};
    if (form.courts.length === 0) errs.courts = 'Vui lòng thêm ít nhất một sân';
    form.courts.forEach((c, i) => {
      if (!c.name.trim()) errs[`court_name_${i}`] = 'Vui lòng nhập tên sân';
    });
    if (!form.opening_hour) errs.opening_hour = 'Vui lòng nhập giờ mở cửa';
    if (!form.closing_hour) errs.closing_hour = 'Vui lòng nhập giờ đóng cửa';
    if (form.operating_days.length === 0) errs.operating_days = 'Vui lòng chọn ít nhất một ngày';
    if (!form.default_price) errs.default_price = 'Vui lòng nhập giá mặc định';
    if (
      form.peak_price
      && form.peak_hours.filter((range) => range.start && range.end && range.start < range.end).length === 0
    ) {
      errs.peak_hours = 'Vui lòng thêm ít nhất một khung giờ cao điểm hợp lệ';
    }
    return errs;
  }

  async function handleSubmit() {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        courts: form.courts,
        opening_hour: form.opening_hour,
        closing_hour: form.closing_hour,
        operating_days: form.operating_days,
        slot_duration: form.slot_duration,
        default_price: parseInt(form.default_price, 10),
      };

      if (form.has_break) {
        payload.break_start = form.break_start;
        payload.break_end = form.break_end;
      }

      if (form.peak_price) {
        payload.peak_price = parseInt(form.peak_price, 10);
        payload.peak_hours = form.peak_hours
          .filter((range) => range.start && range.end && range.start < range.end)
          .slice(0, 3);
      }

      if (form.off_peak_price) {
        payload.off_peak_price = parseInt(form.off_peak_price, 10);
      }

      const res = await api(`/api/v1/branches/${branchId}?step=3`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error?.message || 'Không thể lưu thông tin sân');
        return;
      }
      onComplete();
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-bold text-grey-900">Sân & Giá</h2>

      {/* Courts list */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <FieldLabel>Danh sách sân</FieldLabel>
          <button
            type="button"
            onClick={addCourt}
            className="flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-pressed transition-colors"
          >
            <Plus size={16} weight="bold" />
            Thêm sân
          </button>
        </div>
        {errors.courts && <FieldErr message={errors.courts} />}
        <div className="flex flex-col gap-3">
          {form.courts.map((court, i) => (
            <div key={i} className="bg-grey-25 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-grey-900">Sân {i + 1}</span>
                {form.courts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCourt(i)}
                    className="text-grey-400 hover:text-red transition-colors"
                  >
                    <Trash size={16} />
                  </button>
                )}
              </div>
              <div className="flex flex-col">
                <FieldLabel>Tên sân</FieldLabel>
                <input
                  type="text"
                  value={court.name}
                  onChange={(e) => updateCourt(i, 'name', e.target.value)}
                  placeholder="Sân 1"
                  className={INPUT_CLASS}
                />
                <FieldErr message={errors[`court_name_${i}`]} />
              </div>
              <div className="flex flex-col">
                <p className="rounded-xl bg-grey-50 px-3 py-2 text-xs text-grey-500">
                  Loại sân được ẩn khỏi bước này. Hệ thống sẽ dùng cấu hình mặc định để tạo sân.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col">
                  <FieldLabel>Bề mặt</FieldLabel>
                  <OwnerSelect
                    value={court.surface_type}
                    onChange={(v) => updateCourt(i, 'surface_type', v)}
                    options={SURFACE_TYPES.map((s: string) => ({
                      value: s,
                      label: SURFACE_TYPE_LABELS[s as keyof typeof SURFACE_TYPE_LABELS],
                    }))}
                    triggerClassName={SELECT_TRIGGER_CLASS}
                  />
                </div>
              </div>
              <Toggle
                checked={court.has_lighting}
                onChange={(v) => updateCourt(i, 'has_lighting', v)}
                label="Có đèn chiếu sáng"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Operating hours */}
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-bold text-grey-900">Giờ hoạt động</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col">
            <FieldLabel>Giờ mở cửa *</FieldLabel>
            <input
              type="time"
              value={form.opening_hour}
              onChange={(e) => updateForm('opening_hour', e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldErr message={errors.opening_hour} />
          </div>
          <div className="flex flex-col">
            <FieldLabel>Giờ đóng cửa *</FieldLabel>
            <input
              type="time"
              value={form.closing_hour}
              onChange={(e) => updateForm('closing_hour', e.target.value)}
              className={INPUT_CLASS}
            />
            <FieldErr message={errors.closing_hour} />
          </div>
        </div>
        <Toggle
          checked={form.has_break}
          onChange={(v) => updateForm('has_break', v)}
          label="Có giờ nghỉ trưa"
        />
        {form.has_break && (
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col">
              <FieldLabel>Nghỉ từ</FieldLabel>
              <input
                type="time"
                value={form.break_start}
                onChange={(e) => updateForm('break_start', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col">
              <FieldLabel>Đến</FieldLabel>
              <input
                type="time"
                value={form.break_end}
                onChange={(e) => updateForm('break_end', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>

      {/* Operating days */}
      <div className="flex flex-col gap-2">
        <FieldLabel>Ngày hoạt động *</FieldLabel>
        <div className="flex gap-2 flex-wrap">
          {DAYS.map((d) => {
            const active = form.operating_days.includes(d.value);
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => toggleDay(d.value)}
                className={`w-10 h-10 rounded-xl text-sm font-bold transition-colors ${
                  active
                    ? 'bg-primary text-white'
                    : 'bg-grey-50 text-grey-500 hover:bg-grey-100'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
        <FieldErr message={errors.operating_days} />
      </div>

      {/* Slot duration */}
      <div className="flex flex-col">
        <FieldLabel>Thời lượng slot</FieldLabel>
        <OwnerSelect
          value={String(form.slot_duration)}
          onChange={(v) => updateForm('slot_duration', Number(v))}
          options={SLOT_DURATIONS.map((d) => ({
            value: String(d),
            label: `${d} phút`,
          }))}
          triggerClassName={SELECT_TRIGGER_CLASS}
        />
      </div>

      {/* Pricing */}
      <div className="flex flex-col gap-4">
        <h3 className="text-base font-bold text-grey-900">Giá thuê sân</h3>
        <div className="flex flex-col">
          <FieldLabel>Giá mặc định (VNĐ/slot) *</FieldLabel>
          <input
            type="number"
            min="0"
            value={form.default_price}
            onChange={(e) => updateForm('default_price', e.target.value)}
            placeholder="80000"
            className={INPUT_CLASS}
          />
          <FieldErr message={errors.default_price} />
        </div>
        <div className="flex flex-col">
          <FieldLabel>Giá giờ cao điểm (tùy chọn)</FieldLabel>
          <input
            type="number"
            min="0"
            value={form.peak_price}
            onChange={(e) => updateForm('peak_price', e.target.value)}
            placeholder="120000"
            className={INPUT_CLASS}
          />
        </div>
        {form.peak_price && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <FieldLabel>Khung giờ cao điểm</FieldLabel>
              {form.peak_hours.length < 3 && (
                <button
                  type="button"
                  onClick={() =>
                    updateForm('peak_hours', [
                      ...form.peak_hours,
                      { start: '18:00', end: '21:00' },
                    ])
                  }
                  className="text-sm font-medium text-primary hover:text-primary-pressed transition-colors"
                >
                  Thêm khung giờ
                </button>
              )}
            </div>
            {form.peak_hours.map((range, index) => (
              <div key={`${index}-${range.start}-${range.end}`} className="grid grid-cols-[1fr_1fr_auto] gap-3">
                <input
                  type="time"
                  value={range.start}
                  onChange={(e) =>
                    updateForm(
                      'peak_hours',
                      form.peak_hours.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, start: e.target.value } : item,
                      ),
                    )
                  }
                  className={INPUT_CLASS}
                />
                <input
                  type="time"
                  value={range.end}
                  onChange={(e) =>
                    updateForm(
                      'peak_hours',
                      form.peak_hours.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, end: e.target.value } : item,
                      ),
                    )
                  }
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateForm(
                      'peak_hours',
                      form.peak_hours.length === 1
                        ? [{ start: '18:00', end: '21:00' }]
                        : form.peak_hours.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                  className="h-12 rounded-xl border border-grey-100 px-3 text-sm font-medium text-grey-500 transition-colors hover:bg-grey-50"
                >
                  Xóa
                </button>
              </div>
            ))}
            <FieldErr message={errors.peak_hours} />
          </div>
        )}
        <div className="flex flex-col">
          <FieldLabel>Giá giờ thấp điểm (tùy chọn)</FieldLabel>
          <input
            type="number"
            min="0"
            value={form.off_peak_price}
            onChange={(e) => updateForm('off_peak_price', e.target.value)}
            placeholder="60000"
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-xs text-grey-400">
            Giá thấp điểm sẽ tự áp dụng cho mọi khung giờ ngoài cao điểm.
          </p>
        </div>
      </div>

      <div className="flex justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="border border-grey-100 text-grey-500 hover:bg-grey-50 h-12 rounded-xl font-bold px-6 transition-colors"
        >
          Quay lại
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold px-6 transition-colors disabled:opacity-50"
        >
          {submitting && <SpinnerGap size={18} className="animate-spin" />}
          {submitting ? 'Đang lưu...' : 'Tiếp tục'}
        </button>
      </div>
    </div>
  );
}
