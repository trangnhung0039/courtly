'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

function listHrefFrom(params: URLSearchParams) {
  const p = new URLSearchParams(params.toString());
  p.delete('view');
  const s = p.toString();
  return s ? `/branches?${s}` : '/branches';
}

function mapHrefFrom(params: URLSearchParams) {
  const p = new URLSearchParams(params.toString());
  p.set('view', 'map');
  return `/branches?${p.toString()}`;
}

export function BranchViewModeTabs({ className = '' }: { className?: string }) {
  const searchParams = useSearchParams();
  const isMap = searchParams.get('view') === 'map';

  const listHref = useMemo(() => listHrefFrom(searchParams), [searchParams]);
  const mapHref = useMemo(() => mapHrefFrom(searchParams), [searchParams]);

  const base =
    'rounded-lg px-4 py-2 text-sm font-semibold transition-colors transition-transform duration-150 ease-out outline-none focus-visible:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] flex-1 sm:flex-initial text-center justify-center active:scale-[0.98]';
  const active = 'bg-white text-grey-900 shadow-xs';
  const idle = 'text-grey-500 hover:text-grey-700';

  return (
    <div
      className={`flex w-full sm:inline-flex rounded-xl border border-grey-100 bg-grey-25 p-1 gap-0.5 ${className}`}
      role="tablist"
      aria-label="Chế độ xem tìm sân"
    >
      <Link
        href={listHref}
        className={`${base} ${!isMap ? active : idle} flex items-center`}
        role="tab"
        aria-selected={!isMap}
        scroll={false}
      >
        Danh sách
      </Link>
      <Link
        href={mapHref}
        className={`${base} ${isMap ? active : idle} flex items-center`}
        role="tab"
        aria-selected={isMap}
        scroll={false}
      >
        Bản đồ
      </Link>
    </div>
  );
}
