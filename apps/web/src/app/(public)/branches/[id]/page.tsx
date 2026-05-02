'use client';

import { useEffect, useState, use } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Star, Phone, Clock, Buildings, SpinnerGap, CaretLeft, CaretRight, CheckSquare, CurrencyCircleDollar, Images, Car, TShirt, Shower, Lightbulb, Snowflake, WifiHigh, Racquet, ForkKnife, Lockers, Drop, CalendarBlank, Users, Trophy, Lightning, EnvelopeSimple, NavigationArrow, Flag, Crown, Sparkle } from '@phosphor-icons/react'
import { AMENITY_LABELS, COURT_TYPE_LABELS, SURFACE_TYPE_LABELS } from '@courtly/shared/constants';
import { API_URL } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { MAX_COMPARE_BRANCHES, MIN_COMPARE_BRANCHES, useCompareBranchesStore } from '@/stores/compare-branches-store';
import { BranchReportDialog } from '@/components/branch-report-dialog';

const AMENITY_ICONS: Record<string, React.ReactNode> = {
  parking: <Car size={20} />,
  changing_room: <TShirt size={20} />,
  shower: <Shower size={20} />,
  lighting: <Lightbulb size={20} />,
  air_conditioning: <Snowflake size={20} />,
  wifi: <WifiHigh size={20} />,
  pro_shop: <Racquet size={20} />,
  canteen: <ForkKnife size={20} />,
  locker: <Lockers size={20} />,
  water_dispenser: <Drop size={20} />,
};

interface Court {
  id: string;
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
  status: string;
}

interface Review {
  id: string;
  customer_name: string;
  court_name?: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
}

interface Branch {
  id: string;
  name: string;
  brand_name: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  description: string | null;
  images: string[];
  avg_rating: number;
  total_reviews: number;
  total_bookings: number;
  total_courts: number;
  amenities: string[];
  opening_hour: string | null;
  closing_hour: string | null;
  operating_days: number[];
  courts: Court[];
  default_price: number | null;
  peak_price: number | null;
  off_peak_price: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  lat: number | null;
  lng: number | null;
  slot_duration: number;
  has_break: boolean;
  break_start: string | null;
  break_end: string | null;
  recent_reviews: Review[];
  branding?: {
    tagline: string | null;
    color: string | null;
    logo_url: string | null;
    banner_url: string | null;
    announcement: string | null;
    show_rating: boolean;
    show_booking_count: boolean;
    website: string | null;
    facebook: string | null;
    instagram: string | null;
    phone: string | null;
  };
  vip?: {
    tier: string;
    is_featured: boolean;
    search_boost: string;
    featured_slots: number;
    promotions_tool: boolean;
    branding: boolean;
  };
}

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

const DAY_LABELS: Record<number, string> = { 1: 'CN', 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T5', 6: 'T6', 7: 'T7' };

export default function BranchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const compareIds = useCompareBranchesStore((s) => s.ids);
  const toggleCompareBranch = useCompareBranchesStore((s) => s.toggleId);
  const compareSelected = compareIds.includes(id);

  function handleCompareToggle() {
    if (compareSelected) {
      toggleCompareBranch(id);
      toast.info('Đã bỏ cơ sở khỏi danh sách so sánh.');
      return;
    }
    if (compareIds.length >= MAX_COMPARE_BRANCHES) {
      toast.warning('Chỉ được chọn tối đa 4 cơ sở để so sánh.');
      return;
    }
    toggleCompareBranch(id);
    toast.success('Đã thêm vào danh sách so sánh.');
  }

  useEffect(() => {
    fetch(`${API_URL}/api/v1/branches/${id}`)
      .then(async (res) => {
        if (res.status === 404) { setNotFound(true); return; }
        if (!res.ok) throw new Error();
        const json = await res.json();
        setBranch(json.data);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  function goBooking() {
    const url = `/booking/${id}`;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(url)}`);
      return;
    }
    router.push(url);
  }

  function openReport() {
    const url = `/branches/${id}`;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(url)}`);
      return;
    }
    setReportOpen(true);
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (notFound || !branch) {
    return (
      <div className="py-20 text-center">
        <Buildings size={48} className="text-grey-300 mx-auto mb-3" />
        <p className="text-grey-500 font-medium">Không tìm thấy cơ sở</p>
      </div>
    );
  }

  const images = branch.images;
  const reviews = branch.recent_reviews ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* Back */}
      <a href="/branches" className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit">
        <CaretLeft size={16} /> Quay lại tìm kiếm
      </a>

      {/* ── Image Gallery — Bento Grid ── */}
      {images.length > 0 ? (
        <div className="-mx-4 md:-mx-8">
          <div className="relative overflow-hidden rounded-2xl mx-4 md:mx-8">
            {branch.vip?.branding && branch.branding && (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4 md:p-6">
                <div
                  className="overflow-hidden rounded-2xl border bg-white/92 shadow-lg backdrop-blur-md"
                  style={{ borderColor: `${branch.branding.color ?? '#4988C4'}26` }}
                >
                  <div className="p-4 md:p-5">
                    <div className="flex flex-wrap items-start gap-3">
                      {branch.branding.logo_url && (
                        <img
                          src={branch.branding.logo_url}
                          alt={branch.name}
                          className="h-14 w-14 rounded-2xl border border-grey-100 object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold"
                            style={{
                              backgroundColor: `${branch.branding.color ?? '#4988C4'}14`,
                              color: branch.branding.color ?? '#4988C4',
                            }}
                          >
                            Elite branding
                          </span>
                          {branch.vip.promotions_tool && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2.5 py-1 text-xs font-medium text-primary">
                              <Sparkle size={12} weight="fill" />
                              Có ưu đãi dành cho thành viên
                            </span>
                          )}
                        </div>
                        {branch.branding.tagline && (
                          <p className="mt-2 text-sm font-medium text-grey-900">
                            {branch.branding.tagline}
                          </p>
                        )}
                        {branch.branding.announcement && (
                          <p className="mt-2 text-sm leading-6 text-grey-500">
                            {branch.branding.announcement}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {images.length === 1 ? (
              <button type="button" onClick={() => { setImageIndex(0); setLightboxOpen(true); }} className="w-full h-64 md:h-[420px] block">
                <img src={images[0]} alt={branch.name} className="w-full h-full object-cover" />
              </button>
            ) : images.length === 2 ? (
              <div className="grid grid-cols-2 gap-1 h-64 md:h-[420px]">
                {images.slice(0, 2).map((img, i) => (
                  <button key={i} type="button" onClick={() => { setImageIndex(i); setLightboxOpen(true); }} className="overflow-hidden">
                    <img src={img} alt={`${branch.name} ${i + 1}`} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 grid-rows-2 gap-1 h-64 md:h-[420px]">
                <button type="button" onClick={() => { setImageIndex(0); setLightboxOpen(true); }} className="col-span-2 row-span-2 overflow-hidden">
                  <img src={images[0]} alt={branch.name} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                </button>
                {images.slice(1, 5).map((img, i) => (
                  <button key={i} type="button" onClick={() => { setImageIndex(i + 1); setLightboxOpen(true); }} className="overflow-hidden relative">
                    <img src={img} alt={`${branch.name} ${i + 2}`} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                    {i === 3 && images.length > 5 && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <span className="text-white font-bold text-lg">+{images.length - 5}</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
            {images.length > 1 && (
              <button type="button" onClick={() => { setImageIndex(0); setLightboxOpen(true); }}
                className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm text-grey-900 text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-white transition-colors shadow-lg">
                <Images size={18} />
                Xem tất cả {images.length} ảnh
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl h-48 bg-grey-50 flex items-center justify-center">
          <Buildings size={64} className="text-grey-300" />
        </div>
      )}

      {/* Lightbox */}
      {lightboxOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-none bg-black/90"
            onClick={() => setLightboxOpen(false)}
          >
            <button type="button" onClick={() => setLightboxOpen(false)} className="absolute top-4 right-4 text-white/80 hover:text-white text-3xl font-light z-10">&times;</button>
            <button type="button" onClick={(e) => { e.stopPropagation(); setImageIndex((imageIndex - 1 + images.length) % images.length); }}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors">
              <CaretLeft size={24} />
            </button>
            <img src={images[imageIndex]} alt={branch.name} className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
            <button type="button" onClick={(e) => { e.stopPropagation(); setImageIndex((imageIndex + 1) % images.length); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors">
              <CaretRight size={24} />
            </button>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/70 text-sm">{imageIndex + 1} / {images.length}</div>
          </div>,
          document.body,
        )}

      {/* ── Header + Highlights Bar ── */}
      <div className="flex flex-col gap-3">
        {branch.brand_name && <p className="text-sm font-medium text-primary">{branch.brand_name}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-bold text-grey-900 tracking-tight">{branch.name}</h1>
          {branch.vip?.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-dark px-3 py-1 text-xs font-bold text-white">
              <Crown size={14} weight="fill" />
              Sân {branch.vip.tier}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-grey-500">
          <span className="flex items-center gap-1.5"><MapPin size={16} className="shrink-0" />{branch.address}{branch.district ? `, ${branch.district}` : ''}{branch.city ? `, ${branch.city}` : ''}</span>
        </div>
        {/* Rating */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={18} weight={s <= Math.round(branch.avg_rating) ? 'fill' : 'regular'}
                className={s <= Math.round(branch.avg_rating) ? 'text-star' : 'text-grey-300'} />
            ))}
          </div>
          <span className="text-sm font-bold text-grey-900">{branch.avg_rating.toFixed(1)}</span>
          <span className="text-sm text-grey-400">({branch.total_reviews} đánh giá)</span>
        </div>
      </div>

      {/* ── Mobile CTA ── */}
      <div className="lg:hidden bg-white rounded-2xl border border-grey-100 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-2xl font-bold text-grey-900">{branch.default_price ? formatVnd(branch.default_price) : '—'}<span className="text-sm text-grey-400 font-normal">/h</span></span>
            {branch.off_peak_price != null && (
              <span className="text-xs text-success">Từ {formatVnd(branch.off_peak_price)}/h giờ thấp điểm</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Star size={16} weight="fill" className="text-star" />
            <span className="text-sm font-bold text-grey-900">{branch.avg_rating.toFixed(1)}</span>
            <span className="text-xs text-grey-400">({branch.total_reviews})</span>
          </div>
        </div>
        <button type="button" onClick={goBooking}
          className="h-14 rounded-2xl bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-all active:scale-[0.97] w-full ">
          Đặt sân ngay
        </button>
        <button
          type="button"
          onClick={handleCompareToggle}
          className={`h-12 rounded-2xl w-full text-sm font-bold border transition-all active:scale-[0.97] ${
            compareSelected
              ? 'border-primary bg-primary-light text-primary-dark'
              : 'border-grey-100 bg-white text-grey-700 hover:bg-grey-50'
          }`}
        >
          {compareSelected ? 'Đã chọn so sánh' : 'Thêm vào so sánh'}
        </button>
        {compareIds.length >= MIN_COMPARE_BRANCHES && (
          <Link
            href={`/branches/compare?ids=${compareIds.join(',')}`}
            className="text-center text-sm font-semibold text-primary hover:underline"
          >
            Xem bảng so sánh ({compareIds.length} cơ sở)
          </Link>
        )}
        <button
          type="button"
          onClick={openReport}
          className="h-12 w-full rounded-2xl border border-grey-100 bg-grey-25 text-sm font-semibold text-grey-700 flex items-center justify-center gap-2 hover:bg-grey-50 hover:border-grey-100 transition-colors active:scale-[0.99] touch-manipulation"
        >
          <Flag size={20} className="text-primary shrink-0" />
          Báo cáo cơ sở
        </button>
        <p className="text-[11px] text-grey-400 text-center">Đặt dài hạn giảm đến 20%</p>
      </div>

      {/* ── Highlights Bar ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { icon: <Trophy size={22} />, label: 'Đánh giá', value: `${branch.avg_rating.toFixed(1)}/5`, sub: `${branch.total_reviews} reviews` },
          { icon: <Buildings size={22} />, label: 'Số sân', value: `${branch.total_courts} sân`, sub: `${branch.courts.filter(c => c.status === 'ACTIVE').length} hoạt động` },
          { icon: <CalendarBlank size={22} />, label: 'Lượt đặt', value: `${branch.total_bookings}+`, sub: 'tổng booking' },
          { icon: <Clock size={22} />, label: 'Giờ mở cửa', value: branch.opening_hour && branch.closing_hour ? `${branch.opening_hour}–${branch.closing_hour}` : '—', sub: branch.operating_days.length === 7 ? 'Mở cửa hàng ngày' : `${branch.operating_days.map(d => DAY_LABELS[d]).join(', ')}` },
        ].map((h, i) => (
          <div key={i} className="bg-white rounded-2xl border border-grey-100 p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">{h.icon}</div>
            <div className="flex flex-col">
              <span className="text-xs text-grey-400">{h.label}</span>
              <span className="text-sm font-bold text-grey-900">{h.value}</span>
              <span className="text-[11px] text-grey-400">{h.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Main content + Sidebar ── */}
      <div className="flex flex-col lg:flex-row gap-8 lg:items-start">
        <div className="flex-1 min-w-0 flex flex-col gap-6">

          {/* Description */}
          {branch.description && (
            <div className="bg-white rounded-2xl border border-grey-100 p-5">
              <h2 className="text-base font-bold text-grey-900 mb-3">Giới thiệu</h2>
              <p className="text-sm text-grey-500 leading-relaxed whitespace-pre-line">{branch.description}</p>
            </div>
          )}

          {/* Pricing */}
          <div className="bg-white rounded-2xl border border-grey-100 p-5">
            <h2 className="text-base font-bold text-grey-900 mb-4">Bảng giá</h2>
            <div className="flex flex-col gap-3">
              {branch.off_peak_price != null && (
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-grey-900">Giờ thấp điểm</p>
                    <p className="text-xs text-grey-400">06:00 – 16:00</p>
                  </div>
                  <span className="text-base font-bold text-grey-900">{formatVnd(branch.off_peak_price)}/h</span>
                </div>
              )}
              {branch.default_price != null && (
                <div className="flex items-center justify-between py-2 border-t border-grey-50">
                  <div>
                    <p className="text-sm font-medium text-grey-900">Giờ bình thường</p>
                    <p className="text-xs text-grey-400">Các khung còn lại</p>
                  </div>
                  <span className="text-base font-bold text-grey-900">{formatVnd(branch.default_price)}/h</span>
                </div>
              )}
              {branch.peak_price != null && (
                <div className="flex items-center justify-between py-2 border-t border-grey-50">
                  <div>
                    <p className="text-sm font-medium text-grey-900">Giờ cao điểm</p>
                    <p className="text-xs text-grey-400">17:00 – 21:00</p>
                  </div>
                  <span className="text-base font-bold text-grey-900">{formatVnd(branch.peak_price)}/h</span>
                </div>
              )}
            </div>
            <p className="text-[11px] text-grey-400 mt-3">* Đặt dài hạn được giảm đến 20%.</p>
          </div>

          {/* Courts Grid */}
          {branch.courts.length > 0 && (
            <div className="bg-white rounded-2xl border border-grey-100 p-5">
              <h2 className="text-base font-bold text-grey-900 mb-4">Các sân ({branch.courts.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {branch.courts.map((court) => (
                  <div key={court.id} className="rounded-xl border border-grey-100 p-4 flex flex-col gap-2 hover:border-primary/30 hover:shadow-sm transition-all">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-grey-900">{court.name}</span>
                      <span className={`text-xs rounded-lg px-2 py-0.5 font-medium ${
                        court.status === 'ACTIVE' ? 'bg-primary/10 text-primary' : 'bg-grey-50 text-grey-400'
                      }`}>{court.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngừng'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-primary/5 text-primary rounded-lg px-2 py-1">{COURT_TYPE_LABELS[court.court_type as keyof typeof COURT_TYPE_LABELS] ?? court.court_type}</span>
                      <span className="text-xs bg-primary/5 text-primary rounded-lg px-2 py-1">{SURFACE_TYPE_LABELS[court.surface_type as keyof typeof SURFACE_TYPE_LABELS] ?? court.surface_type}</span>
                      {court.has_lighting && <span className="text-xs bg-primary/5 text-primary rounded-lg px-2 py-1">Đèn chiếu sáng</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Amenities */}
          {branch.amenities.length > 0 && (
            <div className="bg-white rounded-2xl border border-grey-100 p-5">
              <h2 className="text-base font-bold text-grey-900 mb-4">Tiện ích</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {branch.amenities.map((key) => (
                  <div key={key} className="flex items-center gap-3 text-sm text-grey-700">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      {AMENITY_ICONS[key] ?? <Buildings size={20} />}
                    </div>
                    <span>{AMENITY_LABELS[key as keyof typeof AMENITY_LABELS] ?? key}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reviews */}
          <div className="bg-white rounded-2xl border border-grey-100 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 min-w-0">
                <h2 className="text-base font-bold text-grey-900">Đánh giá ({branch.total_reviews})</h2>
                <button
                  type="button"
                  onClick={openReport}
                  className="hidden lg:inline text-sm font-medium text-primary hover:underline w-fit text-left"
                >
                  Báo cáo cơ sở
                </button>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Star size={18} weight="fill" className="text-star" />
                <span className="text-lg font-bold text-grey-900">{branch.avg_rating.toFixed(1)}</span>
              </div>
            </div>
            {reviews.length > 0 ? (
              <div className="flex flex-col gap-4">
                {reviews.map((review) => (
                  <div key={review.id} className="flex flex-col gap-2 pb-4 border-b border-grey-50 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                          {review.customer_name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-grey-900">{review.customer_name}</p>
                          {review.court_name ? (
                            <p className="text-[11px] text-grey-500">Sân: {review.court_name}</p>
                          ) : null}
                          <p className="text-[11px] text-grey-400">{formatDate(review.created_at)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} size={14} weight={s <= review.rating ? 'fill' : 'regular'}
                            className={s <= review.rating ? 'text-star' : 'text-grey-300'} />
                        ))}
                      </div>
                    </div>
                    {review.comment && <p className="text-sm text-grey-500 leading-relaxed">{review.comment}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-8">
                <Star size={32} className="text-grey-300" />
                <p className="text-grey-400 text-sm">Chưa có đánh giá</p>
              </div>
            )}
          </div>

          {/* Contact & Location */}
          <div className="bg-white rounded-2xl border border-grey-100 p-5">
            <h2 className="text-base font-bold text-grey-900 mb-4">Thông tin liên hệ</h2>
            <div className="flex flex-col gap-3">
              {branch.contact_name && (
                <div className="flex items-center gap-2.5 text-sm text-grey-700">
                  <Users size={18} className="text-grey-400 shrink-0" />
                  <span>{branch.contact_name}</span>
                </div>
              )}
              {branch.contact_phone && (
                <div className="flex items-center gap-2.5 text-sm text-grey-700">
                  <Phone size={18} className="text-grey-400 shrink-0" />
                  <a href={`tel:${branch.contact_phone}`} className="hover:text-primary transition-colors">{branch.contact_phone}</a>
                </div>
              )}
              {branch.contact_email && (
                <div className="flex items-center gap-2.5 text-sm text-grey-700">
                  <EnvelopeSimple size={18} className="text-grey-400 shrink-0" />
                  <a href={`mailto:${branch.contact_email}`} className="hover:text-primary transition-colors">{branch.contact_email}</a>
                </div>
              )}
              {branch.opening_hour && branch.closing_hour && (
                <div className="flex items-center gap-2.5 text-sm text-grey-700">
                  <Clock size={18} className="text-grey-400 shrink-0" />
                  <span>
                    {branch.opening_hour} – {branch.closing_hour}
                    {branch.has_break && branch.break_start && branch.break_end && ` (nghỉ ${branch.break_start} – ${branch.break_end})`}
                    {' · '}{branch.operating_days.length === 7 ? 'Hàng ngày' : branch.operating_days.map(d => DAY_LABELS[d]).join(', ')}
                    {' · Slot '}{branch.slot_duration} phút
                  </span>
                </div>
              )}
              <div className="flex items-start gap-2.5 text-sm text-grey-700">
                <MapPin size={18} className="text-grey-400 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span>{branch.address}{branch.district ? `, ${branch.district}` : ''}{branch.city ? `, ${branch.city}` : ''}</span>
                  {branch.lat && branch.lng && (
                    <a
                      href={`https://www.google.com/maps?q=${branch.lat},${branch.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <NavigationArrow size={12} /> Xem trên Google Maps
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div className="hidden lg:block w-80 shrink-0">
          <div className="sticky top-24 flex flex-col gap-4">
            {/* Price highlight */}
            <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-grey-900">{branch.default_price ? formatVnd(branch.default_price) : '—'}</span>
                <span className="text-sm text-grey-400">/giờ</span>
              </div>
              {branch.off_peak_price != null && (
                <p className="text-xs text-success">Từ {formatVnd(branch.off_peak_price)}/h vào giờ thấp điểm</p>
              )}
              <button type="button" onClick={goBooking}
                className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-all active:scale-[0.97] w-full">
                 Đặt sân ngay
              </button>
              <button
                type="button"
                onClick={handleCompareToggle}
                className={`h-11 rounded-[14px] w-full text-sm font-bold border transition-all active:scale-[0.97] ${
                  compareSelected
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-grey-100 bg-white text-grey-700 hover:bg-grey-50'
                }`}
              >
                {compareSelected ? 'Đã chọn so sánh' : 'Thêm vào so sánh'}
              </button>
              {compareIds.length >= MIN_COMPARE_BRANCHES && (
                <Link
                  href={`/branches/compare?ids=${compareIds.join(',')}`}
                  className="text-center text-sm font-semibold text-primary hover:underline"
                >
                  Xem bảng so sánh ({compareIds.length} cơ sở)
                </Link>
              )}
              <p className="text-[11px] text-grey-400 text-center">Đặt dài hạn giảm đến 20%</p>
            </div>

            {/* Quick contact */}
            <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-grey-900">Liên hệ</h3>
              {branch.contact_phone && (
                <a href={`tel:${branch.contact_phone}`}
                  className="h-11 rounded-xl border border-grey-100 text-sm font-medium text-grey-700 flex items-center justify-center gap-2 hover:bg-grey-50 transition-all active:scale-[0.97]">
                  <Phone size={18} className="text-primary" /> {branch.contact_phone}
                </a>
              )}
              {branch.opening_hour && branch.closing_hour && (
                <div className="flex items-center gap-2 text-sm text-grey-500">
                  <Clock size={16} className="text-grey-400 shrink-0" />
                  <span>{branch.opening_hour} – {branch.closing_hour}</span>
                </div>
              )}
              <div className="flex items-start gap-2 text-sm text-grey-500">
                <MapPin size={16} className="text-grey-400 shrink-0 mt-0.5" />
                <span className="text-xs">{branch.address}</span>
              </div>
            </div>

            {/* Quick stats */}
            <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-grey-900">Thống kê</h3>
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between"><span className="text-grey-400">Đánh giá</span><span className="font-medium text-grey-900">{branch.avg_rating.toFixed(1)} ★ ({branch.total_reviews})</span></div>
                <div className="flex justify-between"><span className="text-grey-400">Lượt đặt</span><span className="font-medium text-grey-900">{branch.total_bookings}</span></div>
                <div className="flex justify-between"><span className="text-grey-400">Số sân</span><span className="font-medium text-grey-900">{branch.total_courts}</span></div>
                <div className="flex justify-between"><span className="text-grey-400">Tiện ích</span><span className="font-medium text-grey-900">{branch.amenities.length}</span></div>
              </div>
            </div>

            <button
              type="button"
              onClick={openReport}
              className="text-sm font-medium text-primary hover:underline text-left"
            >
              Báo cáo cơ sở
            </button>
          </div>
        </div>
      </div>

      <BranchReportDialog
        branchId={id}
        branchName={branch.name}
        open={reportOpen}
        onOpenChange={setReportOpen}
        onSuccess={(msg) => toast.success(msg)}
      />

    </div>
  );
}
