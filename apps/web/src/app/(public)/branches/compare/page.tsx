'use client';

import type { ReactNode } from 'react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Buildings, CaretLeft, Check, SpinnerGap, X } from '@phosphor-icons/react'
import { AMENITIES, AMENITY_LABELS } from '@courtly/shared/constants';
import { API_URL } from '@/lib/api';
import {
  MAX_COMPARE_BRANCHES,
  MIN_COMPARE_BRANCHES,
  useCompareBranchesStore,
} from '@/stores/compare-branches-store';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function formatVnd(n: number | null | undefined) {
  if (n == null) return '—';
  return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}

interface CompareBranch {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  district: string | null;
  default_price: number | null;
  peak_price: number | null;
  off_peak_price: number | null;
  avg_rating: number;
  total_reviews: number;
  total_courts: number;
  amenities: string[];
  opening_hour: string | null;
  closing_hour: string | null;
  operating_days: number[];
  slot_duration: number;
  contact_phone: string | null;
  images: string[];
}

const DAY_LABELS: Record<number, string> = {
  1: 'CN',
  2: 'T2',
  3: 'T3',
  4: 'T4',
  5: 'T5',
  6: 'T6',
  7: 'T7',
};

function parseIdsParam(raw: string | null): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (!UUID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_COMPARE_BRANCHES) break;
  }
  return out;
}

function formatDays(days: number[]) {
  if (!days?.length) return '—';
  if (days.length === 7) return 'Hàng ngày';
  return days.map((d) => DAY_LABELS[d] ?? d).join(', ');
}

function normalizeBranch(raw: CompareBranch | null): CompareBranch | null {
  if (!raw) return null;
  return {
    ...raw,
    images: Array.isArray(raw.images) ? raw.images : [],
    amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
    operating_days: Array.isArray(raw.operating_days) ? raw.operating_days : [],
  };
}

function CompareImageLightbox({
  open,
  onClose,
  images,
  title,
}: {
  open: boolean;
  onClose: () => void;
  images: string[];
  title: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!mounted || !open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-grey-900/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh ${title}`}
      onClick={onClose}
    >
      <div className="flex shrink-0 justify-end pb-2">
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/90 text-grey-700 shadow-lg border border-white/30 hover:bg-white transition-colors"
          aria-label="Đóng"
        >
          <X size={22} />
        </button>
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-center text-sm font-medium text-white/90 mb-3 px-2">{title}</p>
        <div className="flex flex-col gap-3 pb-6 max-w-lg mx-auto w-full">
          {images.map((src, i) => (
            <img
              key={`${src}-${i}`}
              src={src}
              alt={`${title} — ảnh ${i + 1}`}
              className="w-full rounded-xl bg-black/20 object-contain max-h-[min(70vh,520px)]"
              loading="lazy"
            />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function BranchCompareGallery({
  images,
  name,
  compact,
}: {
  images: string[];
  name: string;
  compact?: boolean;
}) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const main = images[0];
  const extra = images.length - 1;
  const hasMore = extra > 0;

  const frameClass = compact
    ? 'h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-grey-50 ring-1 ring-grey-100'
    : 'h-20 w-[5.5rem] shrink-0 overflow-hidden rounded-xl bg-grey-50 ring-1 ring-grey-100';

  if (!main) {
    return (
      <div className={`flex items-center justify-center ${frameClass}`}>
        <Buildings size={compact ? 28 : 32} className="text-grey-300" aria-hidden />
      </div>
    );
  }

  const inner = (
    <>
      <img src={main} alt={name} className="h-full w-full object-cover" loading="lazy" />
      {hasMore && (
        <span className="absolute bottom-1 right-1 rounded-md bg-grey-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
          +{extra}
        </span>
      )}
    </>
  );

  if (hasMore) {
    return (
      <>
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className={`group relative block ${frameClass} text-left outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`}
          aria-label={`Xem thêm ${extra} ảnh của ${name}`}
        >
          {inner}
          <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-inset ring-transparent group-hover:ring-2 group-hover:ring-primary/40" />
        </button>
        <CompareImageLightbox
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          images={images}
          title={name}
        />
      </>
    );
  }

  return <div className={`relative ${frameClass}`}>{inner}</div>;
}

function useSpecRows() {
  return useMemo(() => {
    const base: { label: string; value: (b: CompareBranch) => ReactNode }[] = [
      {
        label: 'Địa chỉ',
        value: (b) => (
          <span className="text-sm text-grey-600">{[b.address, b.district, b.city].filter(Boolean).join(', ') || '—'}</span>
        ),
      },
      {
        label: 'Giá / giờ (bình thường)',
        value: (b) => (
          <span className="text-sm font-semibold text-grey-900">{formatVnd(b.default_price)}</span>
        ),
      },
      {
        label: 'Giờ cao điểm',
        value: (b) => <span className="text-sm text-grey-700">{formatVnd(b.peak_price)}</span>,
      },
      {
        label: 'Giờ thấp điểm',
        value: (b) => <span className="text-sm text-grey-700">{formatVnd(b.off_peak_price)}</span>,
      },
      {
        label: 'Đánh giá',
        value: (b) => (
          <span className="text-sm text-grey-700">
            {b.avg_rating.toFixed(1)} / 5 ({b.total_reviews} đánh giá)
          </span>
        ),
      },
      {
        label: 'Số sân',
        value: (b) => <span className="text-sm text-grey-700">{b.total_courts}</span>,
      },
      {
        label: 'Độ dài slot',
        value: (b) => <span className="text-sm text-grey-700">{b.slot_duration} phút</span>,
      },
      {
        label: 'Giờ mở cửa',
        value: (b) => (
          <span className="text-sm text-grey-700">
            {b.opening_hour && b.closing_hour ? `${b.opening_hour} – ${b.closing_hour}` : '—'}
          </span>
        ),
      },
      {
        label: 'Ngày hoạt động',
        value: (b) => <span className="text-sm text-grey-700">{formatDays(b.operating_days)}</span>,
      },
      {
        label: 'Điện thoại',
        value: (b) =>
          b.contact_phone ? (
            <a href={`tel:${b.contact_phone}`} className="text-sm text-primary hover:underline">
              {b.contact_phone}
            </a>
          ) : (
            <span className="text-sm text-grey-700">—</span>
          ),
      },
    ];

    for (const key of AMENITIES) {
      const label = AMENITY_LABELS[key as keyof typeof AMENITY_LABELS];
      base.push({
        label,
        value: (b) => (
          <span className="flex sm:justify-center">
            {b.amenities.includes(key) ? (
              <Check size={20} className="text-primary" weight="bold" aria-label="Có" />
            ) : (
              <span className="text-grey-300 text-sm">—</span>
            )}
          </span>
        ),
      });
    }

    return base;
  }, []);
}

export default function BranchComparePage() {
  return (
    <Suspense fallback={<Loading />}>
      <BranchCompareContent />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="flex justify-center py-20">
      <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
    </div>
  );
}

function BranchCompareContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clearIds = useCompareBranchesStore((s) => s.clearIds);
  const storeIds = useCompareBranchesStore((s) => s.ids);

  const urlIds = useMemo(
    () => parseIdsParam(searchParams.get('ids')),
    [searchParams],
  );

  const idsToFetch = useMemo(() => {
    if (urlIds.length >= MIN_COMPARE_BRANCHES) return urlIds;
    if (storeIds.length >= MIN_COMPARE_BRANCHES) {
      return storeIds.slice(0, MAX_COMPARE_BRANCHES);
    }
    return urlIds.length > 0 ? urlIds : storeIds;
  }, [urlIds, storeIds]);

  const [branches, setBranches] = useState<CompareBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);

  useEffect(() => {
    if (idsToFetch.length < MIN_COMPARE_BRANCHES) {
      setBranches([]);
      setLoading(false);
      setFetchFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFetchFailed(false);

    (async () => {
      try {
        const results = await Promise.all(
          idsToFetch.map(async (id) => {
            const res = await fetch(`${API_URL}/api/v1/branches/${id}`);
            if (!res.ok) return null;
            const json = await res.json();
            return normalizeBranch(json.data as CompareBranch | null);
          }),
        );
        if (cancelled) return;
        const ok = results.filter(Boolean) as CompareBranch[];
        setBranches(ok);
        setFetchFailed(ok.length < MIN_COMPARE_BRANCHES);
      } catch {
        if (!cancelled) {
          setFetchFailed(true);
          setBranches([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [idsToFetch.join(',')]);

  const specRows = useSpecRows();

  if (loading) {
    return <Loading />;
  }

  if (
    fetchFailed &&
    branches.length === 0 &&
    idsToFetch.length >= MIN_COMPARE_BRANCHES
  ) {
    return (
      <div className="py-20 text-center">
        <p className="text-grey-500 font-medium">Không tải được dữ liệu so sánh.</p>
        <Link href="/branches" className="text-sm text-primary mt-2 inline-block hover:underline">
          Quay lại tìm kiếm
        </Link>
      </div>
    );
  }

  if (
    idsToFetch.length >= MIN_COMPARE_BRANCHES &&
    branches.length > 0 &&
    branches.length < MIN_COMPARE_BRANCHES
  ) {
    return (
      <div className="flex flex-col gap-6 max-w-2xl mx-auto py-8">
        <Link
          href="/branches"
          className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
        >
          <CaretLeft size={16} /> Quay lại tìm kiếm
        </Link>
        <div className="bg-white rounded-2xl border border-grey-100 p-8 text-center flex flex-col gap-3">
          <p className="text-grey-700 font-medium">
            Không tải đủ cơ sở để so sánh (một số mã không còn hợp lệ).
          </p>
          <Link
            href="/branches"
            className="mt-2 inline-flex h-12 items-center justify-center rounded-[14px] bg-primary px-6 text-base font-bold text-white hover:bg-primary-pressed transition-colors"
          >
            Đi tới tìm sân
          </Link>
        </div>
      </div>
    );
  }

  if (idsToFetch.length < MIN_COMPARE_BRANCHES || branches.length < MIN_COMPARE_BRANCHES) {
    return (
      <div className="flex flex-col gap-6 max-w-2xl mx-auto py-8">
        <Link
          href="/branches"
          className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
        >
          <CaretLeft size={16} /> Quay lại tìm kiếm
        </Link>
        <div className="bg-white rounded-2xl border border-grey-100 p-8 text-center flex flex-col gap-3">
          <Buildings size={48} className="text-grey-300 mx-auto" />
          <p className="text-grey-700 font-medium">
            Chọn ít nhất {MIN_COMPARE_BRANCHES} cơ sở để so sánh (tối đa {MAX_COMPARE_BRANCHES}).
          </p>
          <p className="text-sm text-grey-400">
            Bật &quot;Chọn để so sánh&quot; trên trang tìm sân, chọn các cơ sở rồi nhấn So sánh.
          </p>
          <Link
            href="/branches"
            className="mt-2 inline-flex h-12 items-center justify-center rounded-[14px] bg-primary px-6 text-base font-bold text-white hover:bg-primary-pressed transition-colors"
          >
            Đi tới tìm sân
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-8 md:pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/branches"
            className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
          >
            <CaretLeft size={16} /> Quay lại tìm kiếm
          </Link>
          <h1 className="text-[26px] sm:text-[32px] font-bold text-grey-900 tracking-tight m-0">
            So sánh cơ sở
          </h1>
          <p className="text-xs text-grey-400 m-0 md:hidden">
            Ảnh đại diện: bấm vào để xem thêm nếu có nhiều ảnh. Trên màn hình lớn có thể kéo ngang bảng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearIds();
            router.replace('/branches/compare');
          }}
          className="h-11 px-4 rounded-xl border border-grey-100 bg-white text-sm font-medium text-grey-700 hover:bg-grey-50 transition-colors self-start sm:self-center"
        >
          Xóa danh sách so sánh
        </button>
      </div>

      {/* Mobile: một thẻ / cơ sở */}
      <div className="flex flex-col gap-5 md:hidden">
        {branches.map((b) => (
          <article
            key={b.id}
            className="overflow-hidden rounded-2xl border border-grey-100 bg-white shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]"
          >
            <div className="p-4 pb-0">
              <BranchCompareGallery images={b.images} name={b.name} />
            </div>
            <div className="flex flex-col gap-3 p-4 pt-3">
              <div>
                <Link
                  href={`/branches/${b.id}`}
                  className="text-lg font-bold text-grey-900 hover:text-primary transition-colors line-clamp-2"
                >
                  {b.name}
                </Link>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link
                  href={`/booking/${b.id}`}
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white hover:bg-primary-pressed transition-colors"
                >
                  Đặt sân
                </Link>
                <Link
                  href={`/branches/${b.id}`}
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-grey-100 bg-white text-sm font-semibold text-grey-700 hover:bg-grey-50 transition-colors"
                >
                  Chi tiết
                </Link>
              </div>
              <dl className="flex flex-col gap-0 divide-y divide-grey-50 border-t border-grey-100 pt-1">
                {specRows.map((row) => (
                  <div key={`${b.id}-${row.label}`} className="flex gap-3 py-3 first:pt-3">
                    <dt className="w-[42%] shrink-0 text-xs font-semibold uppercase tracking-wide text-grey-400">
                      {row.label}
                    </dt>
                    <dd className="min-w-0 flex-1 text-left">{row.value(b)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        ))}
      </div>

      {/* Desktop: bảng + ảnh đầu cột */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-grey-100 bg-white shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-grey-100 align-top">
              <th className="sticky left-0 z-20 w-40 min-w-[148px] border-r border-grey-100 bg-white p-4 text-left text-xs font-semibold uppercase tracking-wide text-grey-400">
                Tiêu chí
              </th>
              {branches.map((b) => (
                <th key={b.id} className="min-w-[168px] max-w-[220px] p-4">
                  <div className="flex flex-col gap-3">
                    <BranchCompareGallery images={b.images} name={b.name} compact />
                    <Link
                      href={`/branches/${b.id}`}
                      className="font-bold text-base text-grey-900 hover:text-primary transition-colors line-clamp-2 text-left"
                    >
                      {b.name}
                    </Link>
                    <Link
                      href={`/booking/${b.id}`}
                      className="inline-flex h-9 w-full items-center justify-center rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-pressed transition-colors"
                    >
                      Đặt sân
                    </Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {specRows.map((row) => (
              <tr key={row.label} className="border-b border-grey-50 last:border-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white p-4 text-sm font-medium text-grey-700 border-r border-grey-100"
                >
                  {row.label}
                </th>
                {branches.map((b) => (
                  <td key={b.id} className="p-4 align-top">
                    {row.value(b)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
