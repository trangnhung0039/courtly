'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { Buildings, MapPin, Racquet, Star, UsersThree } from '@phosphor-icons/react'
import type { MapBranch } from '@/components/branch-map-view';

const BranchMapView = dynamic(
  () =>
    import('@/components/branch-map-view').then((m) => ({ default: m.BranchMapView })),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full min-h-[min(58vh,680px)] h-[58vh] max-h-[720px] rounded-2xl border border-grey-100 bg-grey-50 animate-pulse"
        aria-hidden
      />
    ),
  },
);

function formatVnd(n: number | null) {
  if (n == null) return '—';
  return `${new Intl.NumberFormat('vi-VN').format(n)} đ`;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function BranchMapListCard({
  branch,
  selected,
  distanceKm,
  distanceLabel,
  onSelect,
  onFly,
}: {
  branch: MapBranch;
  selected: boolean;
  distanceKm: number | null;
  distanceLabel: string;
  onSelect: () => void;
  onFly: () => void;
}) {
  const thumb = branch.images?.[0];
  const loc =
    [branch.district, branch.city].filter(Boolean).join(', ') || branch.address || '';

  return (
    <button
      type="button"
      onClick={() => {
        onSelect();
        onFly();
      }}
      className={`w-full text-left rounded-2xl border overflow-hidden transition-all shadow-md hover:shadow-lg outline-none focus-visible:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] ${
        selected
          ? 'border-primary ring-2 ring-primary/25 bg-primary-light/20'
          : 'border-grey-100 bg-white'
      }`}
    >
      <div className="relative h-40 bg-grey-50 shrink-0">
        {thumb ? (
          <Image
            src={thumb}
            alt={branch.name}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-grey-25 to-grey-50">
            <Buildings size={40} className="text-grey-200" weight="duotone" />
          </div>
        )}
        {distanceKm != null && (
          <span className="absolute bottom-2 left-2 rounded-lg bg-grey-900/75 text-white text-xs font-semibold px-2 py-1 backdrop-blur-sm">
            {distanceLabel}{' '}
            {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}
          </span>
        )}
      </div>
      <div className="p-3.5 flex flex-col gap-2">
        <h3 className="font-bold text-grey-900 text-[15px] leading-snug line-clamp-2 m-0">
          {branch.name}
        </h3>
        {loc ? (
          <p className="text-xs text-grey-500 m-0 flex items-start gap-1 line-clamp-2">
            <MapPin size={14} className="shrink-0 mt-0.5 text-grey-400" />
            {loc}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-grey-600">
          <span className="inline-flex items-center gap-1">
            <Star size={14} weight="fill" className="text-amber-400" />
            <span className="font-medium text-grey-800">
              {branch.avg_rating != null && !Number.isNaN(branch.avg_rating)
                ? branch.avg_rating.toFixed(1)
                : '—'}
            </span>
            <span className="text-grey-400">({branch.total_reviews})</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Racquet size={14} className="text-primary" />
            {branch.total_courts} sân
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-grey-900">
            {formatVnd(branch.default_price)}
          </span>
        </div>
        <span className="text-xs font-semibold text-primary">Xem trên bản đồ →</span>
      </div>
    </button>
  );
}

export function BranchMapExplorer() {
  const [branches, setBranches] = useState<MapBranch[]>([]);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [userGeo, setUserGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<{ id: string; lat: number; lng: number } | null>(null);

  const handleFlyComplete = useCallback(() => {
    setFlyTo(null);
  }, []);

  const onBranchesLoaded = useCallback(
    (p: { branches: MapBranch[]; radiusKm: number; center: { lat: number; lng: number } }) => {
      setBranches(p.branches);
      setRadiusKm(p.radiusKm);
      setMapCenter(p.center);
    },
    [],
  );

  const distanceLabel = userGeo ? 'Cách bạn ~' : '~';

  const distances = useMemo(() => {
    const m = new Map<string, number>();
    const refPt = userGeo ?? mapCenter;
    if (!refPt) return m;
    for (const b of branches) {
      m.set(b.id, haversineKm(refPt.lat, refPt.lng, b.lat, b.lng));
    }
    return m;
  }, [branches, mapCenter, userGeo]);

  return (
    <div className="flex flex-col gap-5">
      {/* Bản đồ lớn phía trên — tự căn theo GPS khi được cấp quyền */}
      <BranchMapView
        className="min-h-[min(58vh,680px)] h-[min(58vh,720px)] max-h-[720px]"
        onBranchesLoaded={onBranchesLoaded}
        onUserLocation={setUserGeo}
        onSelectBranchId={setSelectedId}
        flyTo={flyTo}
        onFlyComplete={handleFlyComplete}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-xl border border-grey-100 bg-white px-4 py-2.5 shadow-xs text-sm">
          <UsersThree size={20} className="text-primary shrink-0" />
          <span className="text-grey-700">
            <strong className="text-grey-900">{branches.length}</strong> cơ sở
            {radiusKm != null && (
              <span className="text-grey-500 font-normal"> · vùng ~{radiusKm} km</span>
            )}
          </span>
        </div>
        <Link
          href="/branches"
          className="inline-flex items-center rounded-xl border border-grey-100 bg-white px-4 py-2.5 text-grey-700 font-medium text-sm shadow-xs hover:bg-grey-50 transition-colors shrink-0"
        >
          Chế độ danh sách và lọc
        </Link>
      </div>

      <section aria-labelledby="branch-map-cards-heading">
        <h2
          id="branch-map-cards-heading"
          className="text-base font-bold text-grey-900 m-0 mb-3"
        >
          Cơ sở gần đây
        </h2>
        {branches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-grey-200 bg-grey-25/80 p-10 text-center">
            <MapPin size={40} className="mx-auto text-grey-300 mb-3" />
            <p className="text-sm text-grey-500 m-0">
              Di chuyển hoặc zoom bản đồ phía trên để tải cơ sở trong vùng nhìn thấy.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {branches.map((b) => (
              <BranchMapListCard
                key={b.id}
                branch={b}
                selected={selectedId === b.id}
                distanceKm={distances.get(b.id) ?? null}
                distanceLabel={distanceLabel}
                onSelect={() => setSelectedId(b.id)}
                onFly={() => setFlyTo({ id: b.id, lat: b.lat, lng: b.lng })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
