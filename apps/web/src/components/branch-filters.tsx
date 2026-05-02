'use client';

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Star, X, CaretDown, Check } from '@phosphor-icons/react'
import { AMENITIES, AMENITY_LABELS } from '@courtly/shared/constants';

export interface FilterState {
  city: string;
  district: string;
  min_price: string;
  max_price: string;
  min_rating: number;
  amenities: string[];
  sort: string;
}

interface LocationData {
  city: string;
  districts: string[];
}

interface BranchFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  locations: LocationData[];
  /** Ẩn tiêu đề + nút xóa (dùng trong sheet mobile đã có header riêng) */
  hideHeader?: boolean;
}

const SORT_OPTIONS = [
  { value: '', label: 'Mặc định' },
  { value: 'rating_desc', label: 'Rating cao nhất' },
  { value: 'price_asc', label: 'Giá thấp nhất' },
  { value: 'price_desc', label: 'Giá cao nhất' },
];

export function BranchFilters({ filters, onChange, locations, hideHeader = false }: BranchFiltersProps) {
  const cityData = locations.find((l) => l.city === filters.city);
  const districts = cityData?.districts ?? [];

  function set<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    onChange({ ...filters, [key]: value });
  }

  function toggleAmenity(key: string) {
    const next = filters.amenities.includes(key)
      ? filters.amenities.filter((a) => a !== key)
      : [...filters.amenities, key];
    set('amenities', next);
  }

  function reset() {
    onChange({
      city: '',
      district: '',
      min_price: '',
      max_price: '',
      min_rating: 0,
      amenities: [],
      sort: '',
    });
  }

  const hasActiveFilters =
    filters.city ||
    filters.district ||
    filters.min_price ||
    filters.max_price ||
    filters.min_rating > 0 ||
    filters.amenities.length > 0 ||
    filters.sort;

  const cityOptions = [
    { value: '', label: 'Tất cả' },
    ...locations.map((l) => ({ value: l.city, label: l.city })),
  ];

  const districtOptions = [
    { value: '', label: 'Tất cả' },
    ...districts.map((d) => ({ value: d, label: d })),
  ];

  return (
    <div className="w-full min-w-0 max-w-full flex flex-col gap-3">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
          <h2 className="font-bold text-grey-900 text-base m-0 truncate">Bộ lọc</h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={reset}
              className="flex items-center gap-1 text-sm text-grey-400 hover:text-primary transition-colors shrink-0"
            >
              <X size={14} />
              Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {hideHeader && hasActiveFilters && (
        <div className="flex justify-end shrink-0">
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 text-sm text-grey-400 hover:text-primary transition-colors"
          >
            <X size={14} />
            Xóa bộ lọc
          </button>
        </div>
      )}

      <CollapsibleSection id="filter-sort" title="Sắp xếp" defaultOpen>
        <FilterSelect
          value={filters.sort}
          options={SORT_OPTIONS}
          onChange={(v) => set('sort', v)}
          placeholder="Mặc định"
        />
      </CollapsibleSection>

      <CollapsibleSection id="filter-city" title="Tỉnh / Thành phố" defaultOpen>
        <FilterSelect
          value={filters.city}
          options={cityOptions}
          onChange={(v) => onChange({ ...filters, city: v, district: '' })}
          placeholder="Tất cả"
        />
      </CollapsibleSection>

      <CollapsibleSection id="filter-district" title="Quận / Huyện" defaultOpen>
        <FilterSelect
          value={filters.district}
          options={districtOptions}
          onChange={(v) => set('district', v)}
          placeholder="Tất cả"
          disabled={!filters.city}
        />
      </CollapsibleSection>

      <CollapsibleSection id="filter-price" title="Khoảng giá (VNĐ/slot)" defaultOpen>
        <div className="flex flex-wrap gap-2 items-center min-w-0">
          <input
            type="number"
            placeholder="Từ"
            value={filters.min_price}
            onChange={(e) => set('min_price', e.target.value)}
            min={0}
            className="min-w-0 flex-1 basis-[calc(50%-0.25rem)] min-h-10 rounded-xl border border-grey-100 px-3 text-sm text-grey-900 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
          <span className="text-grey-400 shrink-0 w-4 text-center">–</span>
          <input
            type="number"
            placeholder="Đến"
            value={filters.max_price}
            onChange={(e) => set('max_price', e.target.value)}
            min={0}
            className="min-w-0 flex-1 basis-[calc(50%-0.25rem)] min-h-10 rounded-xl border border-grey-100 px-3 text-sm text-grey-900 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection id="filter-rating" title="Đánh giá tối thiểu" defaultOpen>
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => set('min_rating', filters.min_rating === star ? 0 : star)}
              className="transition-transform active:scale-90 p-0.5 rounded-lg focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(73,136,196,0.32)]"
              aria-label={`Tối thiểu ${star} sao`}
            >
              <Star
                size={24}
                weight={star <= filters.min_rating ? 'fill' : 'regular'}
                className={star <= filters.min_rating ? 'text-amber-400' : 'text-grey-300'}
              />
            </button>
          ))}
          {filters.min_rating > 0 && (
            <span className="text-sm text-grey-400 ml-1 w-full sm:w-auto">{filters.min_rating}+ sao</span>
          )}
        </div>
      </CollapsibleSection>

      <CollapsibleSection id="filter-amenities" title="Tiện ích" defaultOpen>
        <div className="flex flex-col gap-2 min-w-0">
          {AMENITIES.map((key) => {
            const checked = filters.amenities.includes(key);
            const id = `amenity-${key}`;
            return (
              <label
                key={key}
                htmlFor={id}
                className="flex items-start gap-2.5 cursor-pointer group rounded-lg p-1 -m-1 hover:bg-grey-50 min-w-0"
              >
                <input
                  id={id}
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAmenity(key)}
                  className="sr-only"
                />
                <span
                  className={`mt-0.5 w-5 h-5 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                    checked ? 'bg-grey-900 border-grey-900' : 'border-grey-300 group-hover:border-grey-500'
                  }`}
                  aria-hidden
                >
                  {checked && (
                    <Check size={12} weight="bold" className="text-white" />
                  )}
                </span>
                <span className="text-sm text-grey-700 select-none leading-snug pt-0.5">
                  {AMENITY_LABELS[key as keyof typeof AMENITY_LABELS]}
                </span>
              </label>
            );
          })}
        </div>
      </CollapsibleSection>
    </div>
  );
}

function CollapsibleSection({
  id,
  title,
  defaultOpen = true,
  children,
}: {
  id: string;
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `${id}-panel`;
  const headingId = `${id}-heading`;

  return (
    <div className="rounded-xl border border-grey-100 bg-grey-25/40 min-w-0 overflow-hidden">
      <button
        type="button"
        id={headingId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full min-w-0 items-center justify-between gap-2 px-3 py-2.5 text-left bg-white/80 hover:bg-white transition-colors"
      >
        <span className="text-xs font-semibold text-grey-700 uppercase tracking-wide truncate">{title}</span>
        <CaretDown
          size={16}
          className={`shrink-0 text-grey-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          className="px-3 pb-3 pt-0 border-t border-grey-100 bg-white min-w-0"
        >
          <div className="pt-3 min-w-0 space-y-2">{children}</div>
        </div>
      )}
    </div>
  );
}

interface FilterSelectProps {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

function FilterSelect({ value, options, onChange, placeholder = 'Chọn...', disabled }: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuRect, setMenuRect] = useState<{ top: number; left: number; width: number; maxH: number } | null>(
    null,
  );

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const maxH = Math.max(120, Math.min(224, window.innerHeight - r.bottom - 12));
    setMenuRect({
      top: r.bottom + 6,
      left: r.left,
      width: r.width,
      maxH,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuRect(null);
      return;
    }
    updateMenuPosition();
  }, [open, updateMenuPosition, visible]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updateMenuPosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    function handlePointer(e: MouseEvent | TouchEvent) {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      closeDrop();
    }
    if (!open) return;
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('touchstart', handlePointer);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('touchstart', handlePointer);
    };
  }, [open]);

  function openDrop() {
    if (disabled) return;
    setOpen(true);
    requestAnimationFrame(() => setVisible(true));
  }

  function closeDrop() {
    setVisible(false);
    setTimeout(() => {
      setOpen(false);
      setMenuRect(null);
    }, 150);
  }

  function toggle() {
    if (open) closeDrop();
    else openDrop();
  }

  function select(v: string) {
    onChange(v);
    closeDrop();
  }

  const selectedLabel = options.find((o) => o.value === value)?.label;

  const menu =
    open &&
    menuRect &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        ref={menuRef}
        className={`fixed z-[10000] bg-white/95 backdrop-blur-xl border border-grey-100 rounded-xl shadow-lg py-1 overflow-y-auto origin-top transition-[opacity,transform] duration-150 ease-out ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-1'
        }`}
        style={{
          top: menuRect.top,
          left: menuRect.left,
          width: menuRect.width,
          maxHeight: menuRect.maxH,
        }}
      >
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value || '__empty'}
              type="button"
              onClick={() => select(opt.value)}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm text-left transition-colors min-w-0 ${
                selected ? 'text-primary font-medium bg-primary/5' : 'text-grey-900 hover:bg-grey-50'
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {selected && <Check size={14} className="text-primary shrink-0 ml-2" />}
            </button>
          );
        })}
      </div>,
      document.body,
    );

  return (
    <>
      <div ref={triggerRef} className="relative w-full min-w-0">
        <button
          type="button"
          onClick={toggle}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`w-full min-h-10 rounded-xl border border-grey-100 px-3 text-sm text-left outline-none transition-shadow flex items-center justify-between gap-2 min-w-0 ${
            disabled
              ? 'bg-grey-50 text-grey-300 cursor-not-allowed'
              : 'bg-white text-grey-900 hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]'
          }`}
        >
          <span className={`truncate min-w-0 ${selectedLabel && value ? '' : 'text-grey-300'}`}>
            {selectedLabel || placeholder}
          </span>
          <CaretDown
            size={14}
            className={`shrink-0 transition-transform duration-200 ${
              disabled ? 'text-grey-300' : 'text-grey-400'
            } ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {menu}
    </>
  );
}
