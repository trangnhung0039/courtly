'use client';

import { Suspense, useEffect, useState, useCallback, useRef, type TransitionEvent } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlass, SlidersHorizontal, X } from '@phosphor-icons/react'
import { API_URL } from '@/lib/api';
import { BranchCard } from '@/components/branch-card';
import { BranchFilters, FilterState } from '@/components/branch-filters';
import { BranchViewModeTabs } from '@/components/branch-view-mode-tabs';
import {
  MAX_COMPARE_BRANCHES,
  MIN_COMPARE_BRANCHES,
  useCompareBranchesStore,
} from '@/stores/compare-branches-store';
import { useAuthStore } from '@/stores/auth-store';

const BranchMapExplorer = dynamic(
  () =>
    import('@/components/branch-map-explorer').then((m) => ({ default: m.BranchMapExplorer })),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[480px] rounded-2xl border border-grey-100 bg-grey-50 animate-pulse" />
    ),
  },
);

interface Branch {
  id: string;
  name: string;
  address: string;
  images: string[];
  default_price: number;
  avg_rating: number | null;
  total_reviews: number;
  total_courts: number;
  amenities: string[];
}

interface LocationData {
  city: string;
  districts: string[];
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

const LIMIT = 20;

function filtersFromParams(params: URLSearchParams): FilterState {
  return {
    city: params.get('city') ?? '',
    district: params.get('district') ?? '',
    min_price: params.get('min_price') ?? '',
    max_price: params.get('max_price') ?? '',
    min_rating: Number(params.get('min_rating') ?? 0),
    amenities: params.get('amenities') ? params.get('amenities')!.split(',') : [],
    sort: params.get('sort') ?? '',
  };
}

function buildQuery(search: string, filters: FilterState, page: number): string {
  const p = new URLSearchParams();
  if (search) p.set('search', search);
  if (filters.city) p.set('city', filters.city);
  if (filters.district) p.set('district', filters.district);
  if (filters.min_price) p.set('min_price', filters.min_price);
  if (filters.max_price) p.set('max_price', filters.max_price);
  if (filters.min_rating > 0) p.set('min_rating', String(filters.min_rating));
  if (filters.amenities.length > 0) p.set('amenities', filters.amenities.join(','));
  if (filters.sort) p.set('sort', filters.sort);
  p.set('page', String(page));
  p.set('limit', String(LIMIT));
  return p.toString();
}

export default function BranchesPage() {
  return (
    <Suspense fallback={<SkeletonGrid />}>
      <BranchesContent />
    </Suspense>
  );
}

function BranchesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewMap = searchParams.get('view') === 'map';

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [filters, setFilters] = useState<FilterState>(() => filtersFromParams(searchParams));
  const [page, setPage] = useState(() =>
    Math.max(1, Number(searchParams.get('page') ?? 1) || 1),
  );

  const [branches, setBranches] = useState<Branch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [filterSheetMounted, setFilterSheetMounted] = useState(false);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [filterPortalReady, setFilterPortalReady] = useState(false);

  useEffect(() => {
    setFilterPortalReady(true);
  }, []);

  useEffect(() => {
    if (!filterSheetMounted) return;
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setFilterSheetVisible(true));
    });
    return () => cancelAnimationFrame(id);
  }, [filterSheetMounted]);

  // Đồng bộ số trang khi URL đổi (back/forward, link có ?page=)
  useEffect(() => {
    if (viewMap) return;
    const p = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
    setPage((cur) => (cur !== p ? p : cur));
  }, [searchParams, viewMap]);

  const compareMode = useCompareBranchesStore((s) => s.compareMode);
  const setCompareMode = useCompareBranchesStore((s) => s.setCompareMode);
  const compareIds = useCompareBranchesStore((s) => s.ids);
  const toggleCompareId = useCompareBranchesStore((s) => s.toggleId);
  const isCompareSelected = useCompareBranchesStore((s) => s.isSelected);
  const clearCompareIds = useCompareBranchesStore((s) => s.clearIds);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef(search);
  searchRef.current = search;

  // Fetch locations once
  useEffect(() => {
    fetch(`${API_URL}/api/v1/branches/locations`)
      .then((r) => r.json())
      .then((json) => setLocations(json.data ?? []))
      .catch(() => {});
  }, []);

  const fetchBranches = useCallback(async (q: string, f: FilterState, p: number) => {
    setLoading(true);
    try {
      const query = buildQuery(q, f, p);
      const res = await fetch(`${API_URL}/api/v1/branches?${query}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setBranches(json.data ?? []);
      const m = json.meta ?? null;
      setMeta(m);
      if (m && m.total_pages >= 1 && p > m.total_pages) {
        setPage(m.total_pages);
      }
    } catch {
      setBranches([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Sync URL và fetch danh sách (chế độ danh sách)
  useEffect(() => {
    if (viewMap) return;
    const query = buildQuery(search, filters, page);
    router.replace(`/branches?${query}`, { scroll: false });
    fetchBranches(search, filters, page);
  }, [filters, page, viewMap]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce search input
  function handleSearchChange(value: string) {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      const query = buildQuery(value, filters, 1);
      router.replace(`/branches?${query}`, { scroll: false });
      fetchBranches(value, filters, 1);
    }, 300);
  }

  function handleFiltersChange(next: FilterState) {
    setFilters(next);
    setPage(1);
  }

  const totalPages = meta?.total_pages ?? 1;

  useEffect(() => {
    if (!filterSheetMounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filterSheetMounted]);

  function closeFilterSheet() {
    setFilterSheetVisible(false);
  }

  function handleFilterSheetOverlayTransitionEnd(e: TransitionEvent<HTMLDivElement>) {
    if (e.propertyName !== 'opacity') return;
    if (e.target !== e.currentTarget) return;
    if (!filterSheetVisible) setFilterSheetMounted(false);
  }

  function toggleFilterSheet() {
    if (!filterSheetMounted) {
      setFilterSheetMounted(true);
    } else if (filterSheetVisible) {
      setFilterSheetVisible(false);
    } else {
      setFilterSheetVisible(true);
    }
  }

  return (
    <div
      className={`flex flex-col gap-5 sm:gap-6 ${compareMode && !viewMap ? 'pb-36 md:pb-28' : ''}`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <h1 className="text-2xl sm:text-[32px] font-bold text-grey-900 tracking-tight m-0 leading-tight">
            Tìm kiếm sân
          </h1>
          <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:items-center sm:justify-end sm:max-w-none w-full sm:w-auto">
            {compareIds.length >= MIN_COMPARE_BRANCHES && (
              <Link
                href={`/branches/compare?ids=${compareIds.join(',')}`}
                className="h-11 sm:h-10 px-4 rounded-xl bg-primary text-white text-sm font-bold flex items-center justify-center hover:bg-primary-pressed transition-colors transition-transform duration-150 active:scale-[0.98] w-full sm:w-auto min-w-0"
              >
                So sánh ({compareIds.length})
              </Link>
            )}
            {!viewMap && (
              <button
                type="button"
                onClick={() => setCompareMode(!compareMode)}
                className={`h-11 sm:h-10 px-4 rounded-xl text-sm font-semibold border transition-colors active:scale-[0.98] w-full sm:w-auto ${
                  compareMode
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-grey-100 bg-white text-grey-700 hover:bg-grey-50'
                }`}
              >
                {compareMode ? 'Đang chọn so sánh' : 'Chọn để so sánh'}
              </button>
            )}
            <div className="w-full sm:w-auto min-w-0 flex sm:justify-end">
              <Suspense
                fallback={
                  <div className="h-11 sm:h-10 w-full max-w-[220px] rounded-xl bg-grey-50 animate-pulse" aria-hidden />
                }
              >
                <BranchViewModeTabs className="w-full sm:w-auto" />
              </Suspense>
            </div>
          </div>
        </div>
        {compareMode && !viewMap && (
          <p className="text-sm text-grey-500 m-0">
            Chọn từ {MIN_COMPARE_BRANCHES} đến {MAX_COMPARE_BRANCHES} cơ sở, sau đó nhấn &quot;Xem bảng so sánh&quot;.
          </p>
        )}

        {!viewMap && (
          <>
            <div className="flex gap-2 items-stretch">
              <div className="relative flex-1 min-w-0">
                <MagnifyingGlass
                  size={20}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-grey-400 pointer-events-none"
                />
                <input
                  type="search"
                  enterKeyHint="search"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Tìm theo tên cơ sở, địa chỉ..."
                  className={`w-full h-12 rounded-xl border border-grey-100 pl-10 text-base text-grey-900 placeholder:text-grey-300 outline-none bg-white transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] ${search ? 'pr-10' : 'pr-4'}`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-grey-400 hover:text-grey-700 transition-colors"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={toggleFilterSheet}
                aria-expanded={filterSheetVisible}
                className="md:hidden shrink-0 h-12 px-3.5 rounded-xl border border-grey-100 bg-white flex items-center gap-2 text-sm font-semibold text-grey-700 hover:bg-grey-50 transition-all active:scale-[0.97]"
              >
                <SlidersHorizontal size={18} />
                Lọc
              </button>
            </div>
          </>
        )}
      </div>

      {viewMap ? (
        <BranchMapExplorer />
      ) : (
        <>
          {filterPortalReady &&
            filterSheetMounted &&
            createPortal(
              <div
                className={`md:hidden fixed inset-0 z-[200] flex flex-col justify-end bg-grey-900/50 transition-opacity duration-150 ease-out ${
                  filterSheetVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                role="dialog"
                aria-modal="true"
                aria-label="Bộ lọc tìm sân"
                onTransitionEnd={handleFilterSheetOverlayTransitionEnd}
              >
                <button
                  type="button"
                  className="flex-1 min-h-[15vh] w-full cursor-default touch-manipulation"
                  aria-label="Đóng lớp phủ"
                  onClick={closeFilterSheet}
                />
                <div
                  className={`bg-white rounded-t-2xl border border-grey-100 border-b-0 shadow-[0_-8px_32px_-1px_rgba(0,0,0,0.08)] max-h-[min(88dvh,36rem)] flex flex-col w-full max-w-full min-h-0 origin-bottom transition-[transform,opacity] duration-150 ease-out ${
                    filterSheetVisible
                      ? 'translate-y-0 scale-100 opacity-100'
                      : 'translate-y-3 scale-95 opacity-0'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 border-b border-grey-100 shrink-0">
                    <p className="text-base font-bold text-grey-900 m-0">Bộ lọc</p>
                    <button
                      type="button"
                      onClick={closeFilterSheet}
                      className="h-11 w-11 rounded-xl flex items-center justify-center text-grey-500 hover:bg-grey-50 hover:text-grey-900 transition-colors touch-manipulation"
                      aria-label="Đóng bộ lọc"
                    >
                      <X size={22} />
                    </button>
                  </div>
                  <div className="overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] min-h-0 flex-1">
                    <BranchFilters
                      filters={filters}
                      onChange={handleFiltersChange}
                      locations={locations}
                      hideHeader
                    />
                    <button
                      type="button"
                      onClick={closeFilterSheet}
                      className="mt-4 w-full h-12 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-pressed transition-colors touch-manipulation"
                    >
                      Xem kết quả
                    </button>
                  </div>
                </div>
              </div>,
              document.body,
            )}

          <div className="flex gap-6 lg:gap-8 items-start">
            <aside className="hidden md:block sticky top-20 lg:top-24 self-start w-[260px] lg:w-[280px] shrink-0">
              <div className="bg-white rounded-2xl border border-grey-100 p-5">
                <BranchFilters
                  filters={filters}
                  onChange={handleFiltersChange}
                  locations={locations}
                />
              </div>
            </aside>

            <div className="flex-1 min-w-0 flex flex-col gap-6">
              {!loading && meta && (
                <p className="text-sm text-grey-400">
                  {meta.total === 0
                    ? 'Không tìm thấy cơ sở nào'
                    : `${meta.total} cơ sở`}
                </p>
              )}

              {loading ? (
                <SkeletonGrid />
              ) : (
                <>
                  <div key={page} className="animate-fade-up">
                    {branches.length === 0 ? (
                      <EmptyState />
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {branches.map((b) => (
                          <BranchCard
                            key={b.id}
                            branch={b}
                            compareMode={compareMode}
                            compareSelected={isCompareSelected(b.id)}
                            compareDisabled={
                              compareIds.length >= MAX_COMPARE_BRANCHES && !isCompareSelected(b.id)
                            }
                            onCompareToggle={toggleCompareId}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  {totalPages > 1 && (
                    <Pagination
                      page={page}
                      totalPages={totalPages}
                      onPageChange={(p) => {
                        setPage(p);
                        if (typeof window !== 'undefined') {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {compareMode && !viewMap && (
        <div
          className={`fixed inset-x-0 z-50 border-t border-grey-100 bg-white/80 backdrop-blur-xl shadow-[0_-8px_32px_-1px_rgba(0,0,0,0.06)] max-md:rounded-t-2xl max-md:border-x max-md:border-t animate-toast-in-mobile ${
            isAuthenticated
              ? 'bottom-0 max-md:bottom-[calc(1rem+3.5rem+env(safe-area-inset-bottom,0px))]'
              : 'bottom-0'
          }`}
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 sm:py-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-grey-700 m-0">
              Đã chọn <span className="font-bold text-grey-900">{compareIds.length}</span> /{' '}
              {MAX_COMPARE_BRANCHES} cơ sở
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => clearCompareIds()}
                className="h-11 px-4 rounded-xl border border-grey-100 bg-white text-sm font-medium text-grey-700 hover:bg-grey-50"
              >
                Xóa chọn
              </button>
              <button
                type="button"
                onClick={() => setCompareMode(false)}
                className="h-11 px-4 rounded-xl border border-grey-100 bg-white text-sm font-medium text-grey-700 hover:bg-grey-50"
              >
                Đóng chế độ
              </button>
              <Link
                href={`/branches/compare?ids=${compareIds.join(',')}`}
                className={`h-11 px-5 rounded-xl text-sm font-bold flex items-center justify-center transition-colors transition-transform duration-150 active:scale-[0.98] ${
                  compareIds.length >= MIN_COMPARE_BRANCHES
                    ? 'bg-primary text-white hover:bg-primary-pressed'
                    : 'bg-grey-100 text-grey-400 pointer-events-none cursor-not-allowed'
                }`}
                aria-disabled={compareIds.length < MIN_COMPARE_BRANCHES}
              >
                Xem bảng so sánh
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-grey-100 overflow-hidden animate-pulse">
          <div className="h-44 bg-grey-50" />
          <div className="p-4 flex flex-col gap-3">
            <div className="h-4 bg-grey-50 rounded-lg w-3/4" />
            <div className="h-3 bg-grey-50 rounded-lg w-full" />
            <div className="h-3 bg-grey-50 rounded-lg w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="py-20 text-center flex flex-col items-center gap-3">
      <MagnifyingGlass size={48} className="text-grey-300" />
      <p className="text-grey-500 font-medium">Không tìm thấy cơ sở nào phù hợp</p>
      <p className="text-sm text-grey-400">Thử thay đổi từ khóa hoặc bộ lọc</p>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  const pages = buildPageList(page, totalPages);

  return (
    <>
      <div className="flex sm:hidden items-stretch gap-3 pt-2 w-full max-w-md mx-auto">
        <PageBtn
          label="Trước"
          wide
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        />
        <div className="flex-1 flex items-center justify-center px-2 rounded-xl border border-grey-100 bg-grey-25 min-h-11">
          <span className="text-sm font-semibold text-grey-800 tabular-nums">
            {page} / {totalPages}
          </span>
        </div>
        <PageBtn
          label="Sau"
          wide
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
      <div className="hidden sm:flex items-center justify-center gap-1.5 pt-2 flex-wrap">
        <PageBtn
          label="‹"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        />
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`ellipsis-${i}`} className="min-w-11 h-11 flex items-center justify-center text-sm text-grey-400">
              …
            </span>
          ) : (
            <PageBtn
              key={p}
              label={String(p)}
              active={p === page}
              onClick={() => onPageChange(p as number)}
            />
          ),
        )}
        <PageBtn
          label="›"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </>
  );
}

function buildPageList(current: number, total: number): Array<number | '…'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const result: Array<number | '…'> = [1];
  if (current > 3) result.push('…');

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) result.push(i);

  if (current < total - 2) result.push('…');
  result.push(total);
  return result;
}

function PageBtn({
  label,
  active,
  disabled,
  wide,
  onClick,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  wide?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl text-sm font-semibold flex items-center justify-center transition-colors active:scale-[0.98] ${
        wide ? 'flex-1 min-h-11 px-3' : 'min-w-11 h-11'
      } ${
        active
          ? 'bg-primary text-white'
          : disabled
            ? 'text-grey-300 cursor-not-allowed bg-grey-50 border border-grey-100'
            : 'text-grey-700 hover:bg-grey-50 border border-grey-100 bg-white'
      }`}
    >
      {label}
    </button>
  );
}
