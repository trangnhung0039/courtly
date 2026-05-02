'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MagnifyingGlass, ArrowRight, MapPin, CalendarBlank, Star, Clock, CaretRight, Buildings, Racquet, ClockCounterClockwise, Gift, SpinnerGap } from '@phosphor-icons/react'
import { useAuthStore } from '@/stores/auth-store';
import { API_URL, api } from '@/lib/api';
import { formatVnd } from '@/lib/booking-utils';
import { HeroBanner } from '@/components/hero-banner';
import { BannerStrip } from '@/components/banner-strip';
import { CategoryGrid } from '@/components/category-grid';
import { BranchCard } from '@/components/branch-card';
import { FALLBACK_CTA, type WebHomePayload } from '@/lib/web-home';

interface Branch {
  id: string;
  name: string;
  address: string | null;
  images: string[];
  default_price: number | null;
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
}

interface BookingListItem {
  id: string;
  branch_name: string;
  branch_image: string | null;
  court_name: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  final_amount: number;
  status: string;
  has_review: boolean;
}

function branchForCard(b: Branch) {
  return {
    ...b,
    address: b.address ?? '',
    default_price: b.default_price ?? 0,
    amenities: b.amenities ?? [],
  };
}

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

export default function HomePage() {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <AuthenticatedHome />;
  }

  return <PublicHome />;
}

/* ─── Public Landing ─── */

function PublicHome() {
  const [featured, setFeatured] = useState<Branch[]>([]);
  const [topRated, setTopRated] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [homeCfg, setHomeCfg] = useState<WebHomePayload | null>(null);
  const [homeReady, setHomeReady] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [featuredRes, topRatedRes, homeRes] = await Promise.all([
          fetch(`${API_URL}/api/v1/branches?limit=4&sort=popular`),
          fetch(`${API_URL}/api/v1/branches?limit=4&sort=rating`),
          fetch(`${API_URL}/api/v1/branches/web-home`),
        ]);
        const fJson = featuredRes.ok ? await featuredRes.json() : {};
        const tJson = topRatedRes.ok ? await topRatedRes.json() : {};
        setFeatured(Array.isArray(fJson.data) ? fJson.data : []);
        setTopRated(Array.isArray(tJson.data) ? tJson.data : []);
        if (homeRes.ok) {
          const hJson = await homeRes.json();
          if (hJson?.data) setHomeCfg(hJson.data);
        }
      } catch {
        setFeatured([]);
        setTopRated([]);
      } finally {
        setLoading(false);
        setHomeReady(true);
      }
    }
    load();
  }, []);

  const cta = homeCfg?.cta ?? FALLBACK_CTA;

  return (
    <div className="flex flex-col gap-6 md:gap-8 home-stagger-sections">
      <HeroBanner slides={homeReady && homeCfg ? homeCfg.hero_slides : undefined} />
      <CategoryGrid categories={homeReady && homeCfg ? homeCfg.categories : undefined} />

      {(!homeReady ||
        !homeCfg ||
        (homeCfg.banner_public_single && homeCfg.banner_public_single.length > 0)) && (
        <BannerStrip
          columns={1}
          banners={
            homeReady && homeCfg && homeCfg.banner_public_single.length > 0
              ? homeCfg.banner_public_single
              : undefined
          }
        />
      )}

      <Section title="Sân nổi bật" href="/branches" linkText="Xem tất cả">
        {loading ? (
          <SkeletonGrid className="stagger-grid-cards" />
        ) : featured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-grid-cards">
            {featured.map((b) => (
              <BranchCard key={b.id} branch={branchForCard(b)} />
            ))}
          </div>
        ) : (
          <EmptyBranchesState />
        )}
      </Section>

      {(!homeReady ||
        !homeCfg ||
        (homeCfg.banner_public_double && homeCfg.banner_public_double.length > 0)) && (
        <BannerStrip
          columns={2}
          banners={
            homeReady && homeCfg && homeCfg.banner_public_double.length > 0
              ? homeCfg.banner_public_double
              : undefined
          }
        />
      )}

      <Section
        title="Đánh giá cao nhất"
        href="/branches?sort=rating"
        linkText="Xem tất cả"
      >
        {loading ? (
          <SkeletonGrid className="stagger-grid-cards" />
        ) : topRated.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-grid-cards">
            {topRated.map((b) => (
              <BranchCard key={b.id} branch={branchForCard(b)} />
            ))}
          </div>
        ) : (
          <EmptyBranchesState />
        )}
      </Section>

      {/* CTA */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-dark to-primary-pressed p-8 md:p-12 text-center">
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/[0.07]" />
        <div className="absolute -left-6 -bottom-8 w-28 h-28 rounded-full bg-white/[0.05]" />
        <div className="relative z-10">
          <h2 className="text-xl md:text-2xl font-bold text-white">{cta.title}</h2>
          <p className="text-sm md:text-base text-white/60 mt-2 max-w-md mx-auto">
            {cta.subtitle}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
            <Link
              href={cta.primary_href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-sm font-bold text-primary-dark hover:bg-white/90 transition-colors"
            >
              {cta.primary_label}
              <ArrowRight size={16} weight="bold" />
            </Link>
            <Link
              href={cta.secondary_href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl backdrop-blur-[2px] bg-white/15 border border-white/30 text-sm font-bold text-white hover:bg-white/25 transition-colors"
            >
              {cta.secondary_label}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Authenticated Home ─── */

function AuthenticatedHome() {
  const user = useAuthStore((s) => s.user);
  const firstName = user?.full_name?.split(' ').pop() || 'bạn';

  const [upcoming, setUpcoming] = useState<BookingListItem[]>([]);
  const [completed, setCompleted] = useState<BookingListItem[]>([]);
  const [nearbyBranches, setNearbyBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [homeCfg, setHomeCfg] = useState<WebHomePayload | null>(null);
  const [homeReady, setHomeReady] = useState(false);

  const h = new Date().getHours();
  const greeting =
    h < 12 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [upRes, doneRes, brRes, homeRes] = await Promise.all([
          api('/api/v1/bookings/me?status=upcoming&page=1&limit=5'),
          api('/api/v1/bookings/me?status=completed&page=1&limit=3'),
          fetch(`${API_URL}/api/v1/branches?limit=4&sort=popular`),
          fetch(`${API_URL}/api/v1/branches/web-home`),
        ]);
        const upJson = upRes.ok ? await upRes.json() : {};
        const doneJson = doneRes.ok ? await doneRes.json() : {};
        const brJson = brRes.ok ? await brRes.json() : {};
        if (cancelled) return;
        setUpcoming(Array.isArray(upJson.data) ? upJson.data : []);
        setCompleted(Array.isArray(doneJson.data) ? doneJson.data : []);
        setNearbyBranches(Array.isArray(brJson.data) ? brJson.data : []);
        if (homeRes.ok) {
          const hJson = await homeRes.json();
          if (hJson?.data) setHomeCfg(hJson.data);
        }
      } catch {
        if (!cancelled) {
          setUpcoming([]);
          setCompleted([]);
          setNearbyBranches([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setHomeReady(true);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-6 home-stagger-sections">
      {/* Greeting */}
      <div>
        <p className="text-sm text-grey-500">{greeting}</p>
        <h1 className="text-xl font-bold text-grey-900 mt-0.5">
          {firstName}{' '}
          <span className="font-normal text-grey-500">oi, chơi cầu không?</span>
        </h1>
      </div>

      {/* Search bar */}
      <Link
        href="/branches"
        className="group flex items-center gap-3 h-[52px] px-4 rounded-2xl bg-white border border-grey-100 shadow-[0_1px_2px_rgba(13,13,18,0.06)] hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] hover:border-grey-200 transition-all"
      >
        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <MagnifyingGlass size={18} weight="bold" className="text-primary" />
        </div>
        <span className="flex-1 text-[15px] text-grey-400">
          Tìm sân cầu lông gần bạn...
        </span>
        <CaretRight
          size={16}
          className="text-grey-300 group-hover:text-grey-500 transition-colors"
        />
      </Link>

      {/* Hero banner */}
      <HeroBanner
        height="h-[280px] md:h-[340px]"
        slides={homeReady && homeCfg ? homeCfg.hero_slides : undefined}
      />

      {/* Quick actions */}
      <div className="grid grid-cols-4 gap-2 stagger-grid-cards">
        <QuickAction href="/branches" label="Đặt sân" icon={Racquet} />
        <QuickAction href="/branches?view=map" label="Gần đây" icon={MapPin} />
        <QuickAction href="/history" label="Lịch sử" icon={ClockCounterClockwise} />
        <QuickAction href="/account/points" label="Ưu đãi" icon={Gift} />
      </div>

      {(!homeReady ||
        !homeCfg ||
        (homeCfg.banner_auth_single && homeCfg.banner_auth_single.length > 0)) && (
        <BannerStrip
          columns={1}
          banners={
            homeReady && homeCfg && homeCfg.banner_auth_single.length > 0
              ? homeCfg.banner_auth_single
              : undefined
          }
        />
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : (
        <>
          <Section title="Lịch sắp tới" href="/history" linkText="Xem tất cả">
            {upcoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-grey-200 bg-grey-25/50 p-8 flex flex-col items-center gap-2 text-center">
                <CalendarBlank size={32} weight="light" className="text-grey-300" />
                <p className="text-sm text-grey-500">Chưa có lịch đặt sân nào</p>
                <Link
                  href="/branches"
                  className="mt-1 text-sm font-bold text-primary hover:text-primary-pressed transition-colors"
                >
                  Đặt sân đầu tiên
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-3 stagger-list-items">
                {upcoming.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/history/${b.id}`}
                      className="flex gap-4 p-4 rounded-2xl bg-white border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] hover:border-grey-200 transition-colors"
                    >
                      <div className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-grey-50">
                        {b.branch_image ? (
                          <img
                            src={b.branch_image}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-grey-400 text-center px-1">
                            {b.branch_name.slice(0, 2)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-grey-900 truncate">{b.branch_name}</span>
                          <span className="text-xs font-medium text-grey-500 shrink-0">
                            {statusLabel(b.status)}
                          </span>
                        </div>
                        <p className="text-sm text-grey-500">
                          {b.court_name}
                          {b.date ? ` · ${b.date}` : ''}
                          {b.start_time && b.end_time ? ` · ${b.start_time}–${b.end_time}` : ''}
                        </p>
                        <span className="text-sm font-bold text-primary">{formatVnd(b.final_amount)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {(!homeReady ||
            !homeCfg ||
            (homeCfg.banner_auth_double && homeCfg.banner_auth_double.length > 0)) && (
            <BannerStrip
              columns={2}
              banners={
                homeReady && homeCfg && homeCfg.banner_auth_double.length > 0
                  ? homeCfg.banner_auth_double
                  : undefined
              }
            />
          )}

          <Section title="Sân gần bạn" href="/branches?view=map" linkText="Xem trên bản đồ">
            {nearbyBranches.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-grid-cards">
                {nearbyBranches.map((b) => (
                  <BranchCard key={b.id} branch={branchForCard(b)} />
                ))}
              </div>
            ) : (
              <EmptyBranchesState />
            )}
          </Section>

          <Section title="Hoạt động gần đây" href="/history?tab=completed" linkText="Xem tất cả">
            {completed.length === 0 ? (
              <div className="flex items-center gap-4 rounded-2xl border border-grey-100 bg-white p-4 shadow-[0_1px_2px_rgba(13,13,18,0.06)]">
                <div className="w-10 h-10 rounded-full bg-grey-50 flex items-center justify-center shrink-0">
                  <Clock size={20} className="text-grey-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-grey-500">Bạn chưa có hoạt động nào</p>
                  <p className="text-xs text-grey-400 mt-0.5">
                    Đặt sân để bắt đầu tích điểm và nhận ưu đãi
                  </p>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-3 stagger-list-items">
                {completed.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/history/${b.id}`}
                      className="flex gap-4 p-4 rounded-2xl bg-white border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] hover:border-grey-200 transition-colors"
                    >
                      <div className="relative w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-grey-50">
                        {b.branch_image ? (
                          <img
                            src={b.branch_image}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-grey-400">
                            {b.branch_name.slice(0, 2)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-grey-900 truncate">{b.branch_name}</span>
                        <p className="text-xs text-grey-500">
                          {b.date ?? ''}
                          {b.start_time && b.end_time ? ` · ${b.start_time}–${b.end_time}` : ''}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-sm font-bold text-primary">{formatVnd(b.final_amount)}</span>
                          {b.has_review ? (
                            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-grey-500">
                              <Star size={14} weight="fill" className="text-amber-500" />
                              Đã đánh giá
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-primary">Chưa đánh giá</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

/* ─── Shared UI ─── */

function EmptyBranchesState() {
  return (
    <div className="rounded-2xl border border-dashed border-grey-200 bg-grey-25/50 p-8 flex flex-col items-center gap-2 text-center">
      <Buildings size={32} weight="light" className="text-grey-300" />
      <p className="text-sm text-grey-500">Chưa có cơ sở để hiển thị</p>
      <Link
        href="/branches"
        className="mt-1 text-sm font-bold text-primary hover:text-primary-pressed transition-colors"
      >
        Tìm sân
      </Link>
    </div>
  );
}

function Section({
  title,
  href,
  linkText,
  children,
}: {
  title: string;
  href: string;
  linkText: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-grey-900">{title}</h2>
        {linkText ? (
          <Link
            href={href}
            className="text-sm text-primary hover:text-primary-pressed transition-colors flex items-center gap-1"
          >
            {linkText}
            <ArrowRight size={14} />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function QuickAction({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-1.5 py-3 rounded-2xl hover:bg-grey-50 active:scale-[0.97] transition-all"
    >
      <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
        <Icon size={24} className="text-primary" />
      </div>
      <span className="text-xs font-medium text-grey-900">{label}</span>
    </Link>
  );
}

function SkeletonGrid({ className = '' }: { className?: string }) {
  return (
    <div
      className={['grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4', className].filter(Boolean).join(' ')}
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-grey-100 overflow-hidden animate-pulse"
        >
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
