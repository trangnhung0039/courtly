'use client';

import { useState } from 'react';
import { SpinnerGap, Images } from '@phosphor-icons/react'
import { AMENITIES, AMENITY_LABELS } from '@courtly/shared/constants';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

const INPUT_CLASS =
  'w-full h-12 rounded-xl px-3 border border-grey-100 bg-white text-grey-900 ' +
  'placeholder:text-grey-400 focus:outline-none focus:ring-2 focus:ring-primary/30 ' +
  'focus:border-primary transition-colors';

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-sm font-medium text-grey-500 mb-1.5 block">{children}</label>;
}

function FieldErr({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red mt-1">{message}</p>;
}

interface StepBasicProps {
  branchId: string | null;
  onComplete: (id: string) => void;
}

export function StepBasic({ branchId, onComplete }: StepBasicProps) {
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Vui lòng nhập tên cơ sở';
    return errs;
  }

  function toggleAmenity(key: string) {
    setSelectedAmenities((prev) =>
      prev.includes(key) ? prev.filter((a) => a !== key) : [...prev, key],
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setImageFiles((prev) => [...prev, ...files].slice(0, 10));
    e.target.value = '';
  }

  function removeFile(index: number) {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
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
      let id = branchId;

      if (!id) {
        const res = await api('/api/v1/branches', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            brand_name: brandName.trim() || undefined,
            description: description.trim() || undefined,
            amenities: selectedAmenities,
            status: 'DRAFT',
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error?.message || 'Không thể tạo cơ sở');
          return;
        }
        id = json.data.id as string;
      } else {
        const res = await api(`/api/v1/branches/${id}?step=1`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            brand_name: brandName.trim() || undefined,
            description: description.trim() || undefined,
            amenities: selectedAmenities,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error?.message || 'Không thể cập nhật cơ sở');
          return;
        }
      }

      if (imageFiles.length > 0) {
        const formData = new FormData();
        imageFiles.forEach((f) => formData.append('images', f));
        await api(`/api/v1/branches/${id}/images`, { method: 'POST', body: formData });
      }

      onComplete(id);
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Thông tin cơ sở</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col min-w-0">
          <FieldLabel>Tên cơ sở *</FieldLabel>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sân Cầu Lông ABC"
            className={INPUT_CLASS}
          />
          <FieldErr message={errors.name} />
        </div>
        <div className="flex flex-col min-w-0">
          <FieldLabel>Tên thương hiệu</FieldLabel>
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="ABC Sport"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-col">
        <FieldLabel>Mô tả</FieldLabel>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Giới thiệu về cơ sở của bạn..."
          rows={4}
          className={INPUT_CLASS + ' h-auto py-3 resize-none'}
        />
      </div>

      <div className="flex flex-col gap-2 w-full">
        <FieldLabel>Tiện ích</FieldLabel>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 w-full">
          {AMENITIES.map((key: string) => {
            const checked = selectedAmenities.includes(key);
            return (
              <label
                key={key}
                className="flex items-start gap-2.5 cursor-pointer p-3 rounded-xl border border-grey-100 hover:border-primary/30 hover:bg-primary/5 transition-colors min-w-0"
              >
                <div
                  className={`w-5 h-5 rounded-[5px] border-2 flex items-center justify-center shrink-0 transition-colors ${
                    checked ? 'bg-grey-900 border-grey-900' : 'bg-white border-grey-100'
                  }`}
                  onClick={() => toggleAmenity(key)}
                >
                  {checked && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path
                        d="M1 4L3.5 6.5L9 1"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
                <span
                  className="text-sm text-grey-900 select-none leading-snug min-w-0"
                  onClick={() => toggleAmenity(key)}
                >
                  {AMENITY_LABELS[key as keyof typeof AMENITY_LABELS]}
                </span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAmenity(key)}
                  className="sr-only"
                />
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <FieldLabel>Ảnh cơ sở (tối đa 10 ảnh)</FieldLabel>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {imageFiles.map((file, i) => (
            <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-grey-100">
              <img
                src={URL.createObjectURL(file)}
                alt={`Ảnh ${i + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeFile(i)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/80 backdrop-blur-sm border border-grey-100 flex items-center justify-center text-grey-500 hover:text-grey-900 text-xs"
              >
                ×
              </button>
            </div>
          ))}
          {imageFiles.length < 10 && (
            <label className="aspect-square rounded-xl border-2 border-dashed border-grey-100 bg-grey-25 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors">
              <Images size={20} className="text-grey-400" />
              <span className="text-xs text-grey-400">Thêm ảnh</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      <div className="flex justify-end pt-2">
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
