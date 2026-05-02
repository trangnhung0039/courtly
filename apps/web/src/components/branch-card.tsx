'use client';

import Link from 'next/link';
import {
  MapPin,
  Buildings,
  Star,
  Car,
  TShirt,
  Shower,
  Lightbulb,
  Snowflake,
  WifiHigh,
  Racquet,
  ForkKnife,
  Lockers,
  Drop,
  Crown,
  Sparkle,
  type Icon,
} from '@phosphor-icons/react';
import { AMENITY_LABELS } from '@courtly/shared/constants';

const AMENITY_ICON_MAP: Record<string, Icon> = {
  parking: Car,
  changing_room: TShirt,
  shower: Shower,
  lighting: Lightbulb,
  air_conditioning: Snowflake,
  wifi: WifiHigh,
  pro_shop: Racquet,
  canteen: ForkKnife,
  locker: Lockers,
  water_dispenser: Drop,
};

function formatVnd(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
}

interface BranchCardProps {
  branch: {
    id: string;
    name: string;
    address: string;
    images: string[];
    default_price: number;
    avg_rating: number | null;
    total_reviews: number;
    total_courts: number;
    amenities: string[];
    vip?: {
      tier: string;
      is_featured: boolean;
      search_boost: string;
      featured_slots: number;
      promotions_tool: boolean;
      branding: boolean;
    };
  };
  compareMode?: boolean;
  compareSelected?: boolean;
  compareDisabled?: boolean;
  onCompareToggle?: (id: string) => void;
}

export function BranchCard({
  branch,
  compareMode = false,
  compareSelected = false,
  compareDisabled = false,
  onCompareToggle,
}: BranchCardProps) {
  const {
    id, name, address, images, default_price,
    avg_rating, total_reviews, amenities, vip,
  } = branch;

  const visibleAmenities = amenities.slice(0, 4);

  return (
    <div className="relative">
      {compareMode && (
        <label
          className={`absolute top-3 left-3 z-20 flex cursor-pointer items-center gap-2 rounded-xl border border-grey-100 bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur-sm ${
            compareDisabled ? 'cursor-not-allowed opacity-60' : ''
          }`}
        >
          <input
            type="checkbox"
            checked={compareSelected}
            disabled={compareDisabled}
            onChange={() => !compareDisabled && onCompareToggle?.(id)}
            className="h-4 w-4 rounded border-grey-100 text-primary focus:ring-primary"
          />
          <span className="text-xs font-medium text-grey-700">So sánh</span>
        </label>
      )}
      <Link
        href={`/branches/${id}`}
        className="group block bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] overflow-hidden hover:shadow-[0_8px_32px_-1px_rgba(0,0,0,0.06)] transition-shadow transition-transform duration-150 ease-out active:scale-[0.98]"
      >
      {/* Image */}
      <div className="relative h-44 bg-grey-50 overflow-hidden">
        {vip?.is_featured && (
          <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full bg-primary-dark/90 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
            <Crown size={12} weight="fill" />
            {vip.tier}
          </div>
        )}
        {images.length > 0 ? (
          <img
            src={images[0]}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Buildings size={48} className="text-grey-300" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-2.5">
        <h3 className="font-bold text-grey-900 text-base leading-snug line-clamp-1">{name}</h3>

        <div className="flex items-start gap-1.5 text-sm text-grey-500">
          <MapPin size={16} className="shrink-0 mt-0.5" />
          <span className="truncate">{address}</span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-1 text-grey-700">
            <Star size={14} weight="fill" className="text-amber-400" />
            <span className="font-medium">
              {avg_rating != null ? avg_rating.toFixed(1) : '—'}
            </span>
            <span className="text-grey-400">({total_reviews} đánh giá)</span>
          </div>
          <span className="font-bold text-primary">
            {formatVnd(default_price)}<span className="font-normal text-grey-400">/slot</span>
          </span>
        </div>

        {vip?.is_featured && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <Sparkle size={14} weight="fill" />
              Ưu tiên hiển thị {vip.search_boost}
            </span>
            {vip.promotions_tool && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-primary-light/60 px-2 py-0.5 text-xs font-medium text-primary-pressed">
                Có ưu đãi VIP
              </span>
            )}
          </div>
        )}

        {visibleAmenities.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {visibleAmenities.map((key) => {
              const IconComp = AMENITY_ICON_MAP[key] ?? Buildings;
              return (
                <span
                  key={key}
                  title={AMENITY_LABELS[key as keyof typeof AMENITY_LABELS]}
                  className="text-xs bg-grey-25 border border-grey-100 rounded-lg px-2 py-0.5 text-grey-500 flex items-center gap-1"
                >
                  <IconComp size={16} className="shrink-0 text-grey-500" />
                  <span>{AMENITY_LABELS[key as keyof typeof AMENITY_LABELS]}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </Link>
    </div>
  );
}
