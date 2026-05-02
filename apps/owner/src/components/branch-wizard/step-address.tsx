'use client';

import { useEffect, useRef, useState } from 'react';
import { MagnifyingGlass, SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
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

interface GeoResult {
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    state?: string;
    suburb?: string;
    district?: string;
    road?: string;
    house_number?: string;
  };
}

interface AddressForm {
  address: string;
  city: string;
  district: string;
  lat: string;
  lng: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
}

interface StepAddressProps {
  branchId: string;
  onComplete: () => void;
  onBack: () => void;
}

export function StepAddress({ branchId, onComplete, onBack }: StepAddressProps) {
  const { user } = useAuthStore();
  const [form, setForm] = useState<AddressForm>({
    address: '',
    city: '',
    district: '',
    lat: '',
    lng: '',
    contact_name: user?.full_name ?? '',
    contact_phone: '',
    contact_email: user?.email ?? '',
  });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim()) {
      setResults([]);
      setShowDropdown(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      void searchAddress(value);
    }, 400);
  }

  async function searchAddress(q: string) {
    setSearching(true);
    try {
      const res = await api(`/api/v1/branches/geocode/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (res.ok) {
        setResults(json.data ?? []);
        setShowDropdown(true);
      }
    } catch {
      // ignore search errors
    } finally {
      setSearching(false);
    }
  }

  function selectResult(result: GeoResult) {
    const addr = result.address;
    const road = addr?.road ?? '';
    const houseNumber = addr?.house_number ?? '';
    const streetAddress = [houseNumber, road].filter(Boolean).join(' ');

    setForm((prev) => ({
      ...prev,
      address: streetAddress || result.display_name,
      city: addr?.city ?? addr?.town ?? addr?.state ?? '',
      district: addr?.suburb ?? addr?.district ?? '',
      lat: result.lat,
      lng: result.lon,
    }));
    setQuery(result.display_name);
    setShowDropdown(false);
    setResults([]);
  }

  function update(field: keyof AddressForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.address.trim()) errs.address = 'Vui lòng nhập địa chỉ';
    if (!form.city.trim()) errs.city = 'Vui lòng nhập thành phố';
    if (!form.district.trim()) errs.district = 'Vui lòng nhập quận/huyện';
    if (!form.contact_name.trim()) errs.contact_name = 'Vui lòng nhập tên liên hệ';
    if (!form.contact_phone.trim()) errs.contact_phone = 'Vui lòng nhập số điện thoại';
    if (!form.contact_email.trim()) errs.contact_email = 'Vui lòng nhập email liên hệ';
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
      const res = await api(`/api/v1/branches/${branchId}?step=2`, {
        method: 'PATCH',
        body: JSON.stringify({
          address: form.address.trim(),
          city: form.city.trim(),
          district: form.district.trim(),
          lat: form.lat ? parseFloat(form.lat) : undefined,
          lng: form.lng ? parseFloat(form.lng) : undefined,
          contact_name: form.contact_name.trim(),
          contact_phone: form.contact_phone.trim(),
          contact_email: form.contact_email.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error?.message || 'Không thể lưu địa chỉ');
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
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-grey-900">Địa chỉ cơ sở</h2>

      {/* Address search */}
      <div className="flex flex-col">
        <FieldLabel>Tìm kiếm địa chỉ</FieldLabel>
        <div className="relative" ref={dropdownRef}>
          <div className="relative">
            <MagnifyingGlass
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-grey-400"
            />
            {searching && (
              <SpinnerGap
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-grey-400 animate-spin"
              />
            )}
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Nhập địa chỉ để tìm kiếm..."
              className={INPUT_CLASS + ' pl-9'}
            />
          </div>
          {showDropdown && results.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-10 mt-1 bg-white rounded-xl border border-grey-100 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.06)] overflow-hidden">
              {results.slice(0, 6).map((result, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => selectResult(result)}
                  className="w-full text-left px-4 py-3 text-sm text-grey-900 hover:bg-grey-25 border-b border-grey-50 last:border-0 transition-colors"
                >
                  {result.display_name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        <FieldLabel>Địa chỉ *</FieldLabel>
        <input
          type="text"
          value={form.address}
          onChange={(e) => update('address', e.target.value)}
          placeholder="123 Đường Lê Lợi"
          className={INPUT_CLASS}
        />
        <FieldErr message={errors.address} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col">
          <FieldLabel>Quận/Huyện *</FieldLabel>
          <input
            type="text"
            value={form.district}
            onChange={(e) => update('district', e.target.value)}
            placeholder="Quận 1"
            className={INPUT_CLASS}
          />
          <FieldErr message={errors.district} />
        </div>
        <div className="flex flex-col">
          <FieldLabel>Tỉnh/Thành phố *</FieldLabel>
          <input
            type="text"
            value={form.city}
            onChange={(e) => update('city', e.target.value)}
            placeholder="TP. Hồ Chí Minh"
            className={INPUT_CLASS}
          />
          <FieldErr message={errors.city} />
        </div>
      </div>

      <div className="border-t border-grey-100 pt-5">
        <h3 className="text-base font-bold text-grey-900 mb-4">Thông tin liên hệ</h3>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col">
            <FieldLabel>Tên liên hệ *</FieldLabel>
            <input
              type="text"
              value={form.contact_name}
              onChange={(e) => update('contact_name', e.target.value)}
              placeholder="Nguyễn Văn A"
              className={INPUT_CLASS}
            />
            <FieldErr message={errors.contact_name} />
          </div>
          <div className="flex flex-col">
            <FieldLabel>Số điện thoại *</FieldLabel>
            <input
              type="tel"
              value={form.contact_phone}
              onChange={(e) => update('contact_phone', e.target.value)}
              placeholder="0901234567"
              className={INPUT_CLASS}
            />
            <FieldErr message={errors.contact_phone} />
          </div>
          <div className="flex flex-col">
            <FieldLabel>Email liên hệ *</FieldLabel>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) => update('contact_email', e.target.value)}
              placeholder="email@example.com"
              className={INPUT_CLASS}
            />
            <FieldErr message={errors.contact_email} />
          </div>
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
