'use client';

import { Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/booking-utils';

type Tab = 'upcoming' | 'completed' | 'cancelled';

interface BookingListItem {
  id: string;
  booking_type: string;
  branch_name: string;
  branch_image: string | null;
  court_name: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  total_amount: number;
  service_fee: number;
  discount_amount: number;
  final_amount: number;
  status: string;
  has_review: boolean;
  created_at: string;
  expires_at: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  HOURLY: 'Theo giờ',
  EVENT: 'Sự kiện',
  LONG_TERM: 'Dài hạn',
};

function statusLabel(status: string) {
  switch (status) {
    case 'PENDING':
      return 'Chờ thanh toán';
    case 'CONFIRMED':
      return 'Đã xác nhận';
    case 'COMPLETED':
      return 'Hoàn thành';
    case 'CANCELLED':
      return 'Đã hủy';
    default:
      return status;
  }
}

function statusBadgeClass(status: string) {
  switch (status) {
    case 'PENDING':
      return 'bg-amber-50 text-amber-800 border-amber-100';
    case 'CONFIRMED':
      return 'bg-primary-light/40 text-primary-dark border-primary/20';
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-100';
    case 'CANCELLED':
      return 'bg-grey-50 text-grey-500 border-grey-100';
    default:
      return 'bg-grey-50 text-grey-600 border-grey-100';
  }
}

function formatBookedAt(iso: string, compact?: boolean) {
  try {
    const d = new Date(iso);
    if (compact) {
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
      });
    }
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatExpiresAt(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

const TABS: { key: Tab; label: string; desc: string }[] = [
  { key: 'upcoming', label: 'Sắp tới', desc: 'Chờ chơi & đã xác nhận' },
  { key: 'completed', label: 'Hoàn thành', desc: 'Có thể đánh giá cơ sở' },
  { key: 'cancelled', label: 'Đã hủy', desc: 'Lịch sử hủy' },
];

function parseTab(raw: string | null): Tab {
  if (raw === 'completed' || raw === 'cancelled' || raw === 'upcoming') {
    return raw;
  }
  return 'upcoming';
}

function HistoryListInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = parseTab(searchParams.get('tab'));

  const [cache, setCache] = useState<Partial<Record<Tab, BookingListItem[]>>>({});
  const [loadingTab, setLoadingTab] = useState<Tab | null>(tab);

  useLayoutEffect(() => {
    setLoadingTab(tab);
  }, [tab]);

  const setTab = useCallback(
    (next: Tab) => {
      const q = new URLSearchParams(searchParams.toString());
      q.set('tab', next);
      router.replace(`/history?${q.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await api(`/api/v1/bookings/me?status=${tab}&page=1&limit=50`);
      const json = await res.json().catch(() => ({}));
      if (cancelled) return;
      if (res.ok) {
        const raw = (json.data ?? []) as Record<string, unknown>[];
        const normalized: BookingListItem[] = raw.map((row) => ({
          id: String(row.id),
          booking_type: String(row.booking_type ?? ''),
          branch_name: String(row.branch_name ?? ''),
          branch_image: row.branch_image != null ? String(row.branch_image) : null,
          court_name: String(row.court_name ?? ''),
          date: row.date != null ? String(row.date) : null,
          start_time: row.start_time != null ? String(row.start_time) : null,
          end_time: row.end_time != null ? String(row.end_time) : null,
          total_amount: Number(row.total_amount ?? row.final_amount ?? 0),
          service_fee: Number(row.service_fee ?? 0),
          discount_amount: Number(row.discount_amount ?? 0),
          final_amount: Number(row.final_amount ?? 0),
          status: String(row.status ?? ''),
          has_review: Boolean(row.has_review),
          created_at: String(row.created_at ?? ''),
          expires_at: row.expires_at != null ? String(row.expires_at) : null,
        }));
        setCache((c) => ({ ...c, [tab]: normalized }));
      } else {
        setCache((c) => ({ ...c, [tab]: [] }));
        toast.error(json.error?.message ?? 'Không tải được lịch sử');
      }
      setLoadingTab(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab]);

  const tabMeta = TABS.find((t) => t.key === tab)!;
  const items = cache[tab] ?? [];
  const hasCachedForTab = Object.prototype.hasOwnProperty.call(cache, tab);
  const loadingThisTab = loadingTab === tab;
  const showBlockingLoader = loadingThisTab && !hasCachedForTab;
  const showSoftRefresh = loadingThisTab && hasCachedForTab;

  return (
    <div className="flex flex-col gap-4 sm:gap-6 pb-4 w-full">
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-primary-dark via-[#1C4D8D] to-primary text-white shadow-md sm:shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 sm:h-64 sm:w-64 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-16 left-1/4 h-32 w-32 sm:h-48 sm:w-48 rounded-full bg-primary-light/25 blur-3xl"
          aria-hidden
        />
        <div className="relative z-[1] px-4 py-5 sm:px-8 sm:py-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-medium text-white/70 mb-1 sm:mb-2">Courtly</p>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">Lịch sử đặt sân</h1>
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm md:text-base text-white/80 leading-snug sm:leading-relaxed max-w-xl">
              Xem lại buổi chơi, thanh toán và đánh giá sau khi hoàn thành.
            </p>
          </div>
          <div className="flex shrink-0 gap-2 sm:gap-3">
            <div
              className={`rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 px-3 py-2 sm:px-4 sm:py-3 flex-1 sm:flex-none sm:min-w-[96px] transition-opacity duration-200 ${
                showSoftRefresh ? 'opacity-80' : 'opacity-100'
              }`}
            >
              <p className="text-[10px] sm:text-xs text-white/70">Đang xem</p>
              <p className="text-sm sm:text-lg font-bold truncate transition-opacity duration-200">{tabMeta.label}</p>
            </div>
            <div
              className={`rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 px-3 py-2 sm:px-4 sm:py-3 flex-1 sm:flex-none sm:min-w-[96px] transition-opacity duration-200 ${
                showSoftRefresh ? 'opacity-80' : 'opacity-100'
              }`}
            >
              <p className="text-[10px] sm:text-xs text-white/70">Số lượng</p>
              <p className="text-sm sm:text-lg font-bold tabular-nums min-h-[1.25rem] sm:min-h-[1.75rem] flex items-center">
                {hasCachedForTab ? items.length : loadingThisTab ? <span className="text-white/50">…</span> : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div
        className={`flex flex-col gap-2 sm:gap-3 -mx-1 sm:mx-0 transition-opacity duration-200 ${
          showSoftRefresh ? 'opacity-90' : 'opacity-100'
        }`}
      >
        <p className="text-xs sm:text-sm text-grey-500 px-1 transition-opacity duration-200">{tabMeta.desc}</p>
        <div className="overflow-x-auto pb-1 -mx-1 px-1 sm:overflow-visible sm:px-0 [scrollbar-width:thin]">
          <div className="flex gap-1.5 p-1 rounded-xl sm:rounded-2xl bg-grey-50 border border-grey-100 w-max sm:w-fit min-w-0">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`shrink-0 px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-[color,box-shadow,transform,background-color] duration-200 ease-out active:scale-[0.98] whitespace-nowrap ${
                  tab === key
                    ? 'bg-white text-grey-900 shadow-[0_2px_8px_-1px_rgba(10,10,10,0.08)]'
                    : 'text-grey-500 hover:text-grey-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative min-h-[12rem] sm:min-h-[14rem]">
        {showBlockingLoader ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-20 rounded-2xl border border-grey-100 bg-white">
            <SpinnerGap className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-spin mb-2" />
            <p className="text-xs sm:text-sm text-grey-500">Đang tải…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-grey-100 bg-white shadow-sm p-6 sm:p-8">
            <h2 className="text-base sm:text-lg font-bold text-grey-900">Chưa có booking</h2>
            <p className="mt-1.5 text-xs sm:text-sm text-grey-500 leading-relaxed">
              Đặt sân để xem lịch sử tại đây.
            </p>
            <Link
              href="/branches"
              className="inline-flex items-center justify-center mt-4 h-10 sm:h-11 px-4 rounded-xl bg-primary text-white font-bold text-xs sm:text-sm hover:bg-primary-pressed transition-all duration-150 active:scale-[0.98]"
            >
              Tìm sân
            </Link>
          </div>
        ) : (
          <ul
            className={`flex flex-col gap-2.5 sm:gap-3 transition-opacity duration-200 ${
              showSoftRefresh ? 'opacity-75 pointer-events-none' : 'opacity-100'
            }`}
          >
            {items.map((b) => {
              const timeStr =
                b.start_time && b.end_time ? `${b.start_time}–${b.end_time}` : '';
              const metaLine = [
                b.court_name,
                TYPE_LABELS[b.booking_type] ?? b.booking_type,
                b.date ?? null,
                timeStr || null,
              ]
                .filter(Boolean)
                .join(' · ');
              const expiresLabel = formatExpiresAt(b.expires_at);

              return (
                <li key={b.id}>
                  <div className="rounded-2xl bg-white border border-grey-100 shadow-[0_2px_8px_-2px_rgba(10,10,10,0.06)] overflow-hidden transition-[border-color,box-shadow] duration-150 hover:border-primary/20 hover:shadow-[0_4px_16px_-2px_rgba(0,0,0,0.06)]">
                    <Link
                      href={`/history/${b.id}`}
                      className="group flex flex-row gap-3 p-2.5 sm:p-3 active:bg-grey-25/80"
                    >
                      <div className="relative w-[4.5rem] h-[4.5rem] sm:w-[5.25rem] sm:h-[5.25rem] shrink-0 rounded-xl overflow-hidden bg-grey-25">
                        {b.branch_image ? (
                          <img
                            src={b.branch_image}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-grey-25 to-primary-light/20" />
                        )}
                        <span
                          className={`absolute bottom-1 left-1 right-1 text-center truncate text-[9px] sm:text-[10px] font-bold px-1 py-0.5 rounded-md border backdrop-blur-sm ${statusBadgeClass(b.status)}`}
                        >
                          {statusLabel(b.status)}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-sm sm:text-base font-bold text-grey-900 group-hover:text-primary transition-colors line-clamp-2 leading-tight">
                            {b.branch_name}
                          </h2>
                          <span className="shrink-0 text-xs sm:text-sm font-bold text-primary tabular-nums">
                            {formatVnd(b.final_amount)}
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-grey-500 line-clamp-2 leading-snug">{metaLine}</p>
                        <div className="flex items-center justify-between gap-2 mt-0.5 pt-1.5 border-t border-grey-50">
                          <p className="text-[10px] sm:text-xs text-grey-400 truncate min-w-0">
                            <span className="font-mono text-grey-500">#{b.id.slice(0, 8)}</span>
                            <span className="text-grey-300 mx-1">·</span>
                            <span className="sm:hidden">{formatBookedAt(b.created_at, true)}</span>
                            <span className="hidden sm:inline">{formatBookedAt(b.created_at)}</span>
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {b.status === 'COMPLETED' && !b.has_review && (
                              <span className="text-[10px] sm:text-xs font-semibold text-primary bg-primary-light/45 px-2 py-0.5 rounded-full whitespace-nowrap">
                                Đánh giá ngay
                              </span>
                            )}
                            {b.status === 'CONFIRMED' && !b.has_review && (
                                <span className="text-[10px] sm:text-xs font-semibold text-grey-500 bg-grey-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                                  Chờ đánh giá
                                </span>
                            )}
                            {b.has_review && (
                              <span className="text-[10px] sm:text-xs font-medium text-grey-600 whitespace-nowrap">
                                Đã đánh giá
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </Link>

                    {b.status === 'PENDING' && (
                      <div className="border-t border-grey-100 bg-grey-25/60 px-3 py-3 sm:px-4 sm:py-3.5 flex flex-col gap-3">
                        <p className="text-[11px] font-semibold text-grey-700 uppercase tracking-wide">
                          Thanh toán
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm">
                          <div className="flex justify-between gap-2">
                            <span className="text-grey-500">Tạm tính</span>
                            <span className="font-medium text-grey-900 tabular-nums">
                              {formatVnd(b.total_amount)}
                            </span>
                          </div>
                          {b.discount_amount > 0 && (
                            <div className="flex justify-between gap-2">
                              <span className="text-grey-500">Giảm giá và điểm</span>
                              <span className="font-medium text-grey-900 tabular-nums">
                                −{formatVnd(b.discount_amount)}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between gap-2">
                            <span className="text-grey-500">Phí dịch vụ</span>
                            <span className="font-medium text-grey-900 tabular-nums">
                              {b.service_fee > 0 ? formatVnd(b.service_fee) : 'Miễn phí'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 sm:col-span-2 pt-2 border-t border-grey-100">
                            <span className="font-bold text-grey-900">Cần thanh toán</span>
                            <span className="font-bold text-primary tabular-nums text-sm sm:text-base">
                              {formatVnd(b.final_amount)}
                            </span>
                          </div>
                        </div>
                        {expiresLabel && (
                          <p className="text-[11px] text-grey-500">
                            Giữ chỗ đến: <span className="text-grey-700 font-medium">{expiresLabel}</span>
                          </p>
                        )}
                        <Link
                          href={`/booking/${b.id}/payment`}
                          className="flex h-11 sm:h-12 w-full items-center justify-center rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-pressed transition-colors active:scale-[0.99]"
                        >
                          Thanh toán
                        </Link>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {showSoftRefresh && (
          <div
            className="pointer-events-none absolute inset-0 flex items-start justify-center pt-12 sm:pt-16"
            aria-hidden
          >
            <SpinnerGap className="w-7 h-7 sm:w-8 sm:h-8 text-primary animate-spin drop-shadow-sm" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <SpinnerGap className="w-10 h-10 text-primary animate-spin" />
        </div>
      }
    >
      <HistoryListInner />
    </Suspense>
  );
}
