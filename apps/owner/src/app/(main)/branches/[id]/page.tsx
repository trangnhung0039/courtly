'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { SpinnerGap, PencilSimple, Calendar, Trash, MapPin, Star, Warning, CheckCircle, Clock, XCircle, Buildings, FloppyDisk, X, Globe, Timer, Images } from '@phosphor-icons/react'
import {
  AMENITIES,
  AMENITY_LABELS,
  COURT_TYPE_LABELS,
  SURFACE_TYPE_LABELS,
  SLOT_DURATIONS,
} from '@courtly/shared/constants';
import { OwnerSelect } from '@/components/owner-select';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface Court {
  id: string;
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
  status: string;
}

interface PeakRange {
  start: string;
  end: string;
}

interface Branding {
  tagline?: string | null;
  color?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  announcement?: string | null;
  website?: string | null;
  facebook?: string | null;
  instagram?: string | null;
}

interface RecentReview {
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
  brand_name?: string | null;
  description?: string | null;
  status: string;
  amenities?: string[];
  address?: string | null;
  city?: string | null;
  district?: string | null;
  lat?: number | null;
  lng?: number | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  opening_hour?: string | null;
  closing_hour?: string | null;
  slot_duration?: number | null;
  default_price?: number | null;
  peak_price?: number | null;
  off_peak_price?: number | null;
  peak_hours?: PeakRange[];
  has_break?: boolean;
  break_start?: string | null;
  break_end?: string | null;
  operating_days?: number[];
  avg_rating?: number;
  total_courts?: number;
  total_reviews?: number;
  total_bookings?: number;
  images?: string[];
  admin_note?: string | null;
  courts?: Court[];
  branding?: Branding;
  recent_reviews?: RecentReview[];
  wizard_step?: number;
  created_at?: string;
  updated_at?: string;
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-grey-50 text-grey-500',
  PENDING: 'bg-amber-50 text-amber-600',
  ACTIVE: 'bg-emerald-50 text-emerald-600',
  INACTIVE: 'bg-slate-100 text-slate-600',
  REJECTED: 'bg-red-50 text-red-600',
  REVISION_REQUESTED: 'bg-orange-50 text-orange-600',
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  REJECTED: 'Từ chối',
  REVISION_REQUESTED: 'Cần chỉnh sửa',
};

const DAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

const inputClass =
  'h-11 w-full rounded-xl border border-grey-100 px-3 text-base text-grey-900' +
  ' placeholder:text-grey-300 outline-none transition-shadow' +
  ' focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]';

const labelClass = 'block text-xs font-medium text-grey-400 mb-1';

const cardClass =
  'bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]';

/** Cố định khung icon để chữ trên các nút thẳng hàng */
const actionIconClass =
  'inline-flex size-[18px] shrink-0 items-center justify-center [&_svg]:shrink-0';

function StatusBanner({ status, note }: { status: string; note?: string | null }) {
  if (status === 'ACTIVE') return null;

  const configs: Record<
    string,
    { icon: React.ReactNode; bg: string; text: string; label: string }
  > = {
    PENDING: {
      icon: <Clock size={18} />,
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-700',
      label: 'Đang chờ admin xét duyệt',
    },
    REJECTED: {
      icon: <XCircle size={18} />,
      bg: 'bg-red-50 border-red-200',
      text: 'text-red-700',
      label: 'Hồ sơ bị từ chối',
    },
    REVISION_REQUESTED: {
      icon: <Warning size={18} />,
      bg: 'bg-orange-50 border-orange-200',
      text: 'text-orange-700',
      label: 'Cần chỉnh sửa và nộp lại',
    },
    DRAFT: {
      icon: <PencilSimple size={18} />,
      bg: 'bg-grey-50 border-grey-200',
      text: 'text-grey-600',
      label: 'Đang soạn nháp',
    },
    INACTIVE: {
      icon: <Clock size={18} />,
      bg: 'bg-slate-50 border-slate-200',
      text: 'text-slate-700',
      label: 'Cơ sở đang ngừng hoạt động',
    },
  };

  const config = configs[status];
  if (!config) return null;

  return (
    <div className={`flex flex-col gap-1 p-4 rounded-xl border ${config.bg}`}>
      <div className={`flex items-center gap-2 font-medium ${config.text}`}>
        {config.icon}
        {config.label}
      </div>
      {note && (
        <p className={`text-sm ml-6 ${config.text} opacity-80`}>{note}</p>
      )}
    </div>
  );
}

function InfoSection({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className={`${cardClass} p-5 flex flex-col gap-4`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-grey-900">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | number | null }) {
  const display =
    value === null || value === undefined || value === '' ? '—' : String(value);
  return (
    <div className="flex justify-between gap-3 text-sm py-1.5 border-b border-grey-50 last:border-0">
      <span className="text-grey-400 shrink-0">{label}</span>
      <span className="text-grey-900 font-medium text-right break-words">{display}</span>
    </div>
  );
}

function formatMoney(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return '—';
  return `${n.toLocaleString('vi-VN')} VNĐ`;
}

function formatDateTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

type FormState = {
  name: string;
  brand_name: string;
  description: string;
  address: string;
  city: string;
  district: string;
  lat: string;
  lng: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  default_price: string;
  peak_price: string;
  off_peak_price: string;
  opening_hour: string;
  closing_hour: string;
  slot_duration: number;
  operating_days: number[];
  has_break: boolean;
  break_start: string;
  break_end: string;
  amenities: string[];
  peak_hours: PeakRange[];
  images: string[];
};

function branchToForm(b: Branch): FormState {
  return {
    name: b.name ?? '',
    brand_name: b.brand_name ?? '',
    description: b.description ?? '',
    address: b.address ?? '',
    city: b.city ?? '',
    district: b.district ?? '',
    lat: b.lat != null ? String(b.lat) : '',
    lng: b.lng != null ? String(b.lng) : '',
    contact_name: b.contact_name ?? '',
    contact_phone: b.contact_phone ?? '',
    contact_email: b.contact_email ?? '',
    default_price: b.default_price != null ? String(b.default_price) : '',
    peak_price: b.peak_price != null ? String(b.peak_price) : '',
    off_peak_price: b.off_peak_price != null ? String(b.off_peak_price) : '',
    opening_hour: b.opening_hour ?? '',
    closing_hour: b.closing_hour ?? '',
    slot_duration: b.slot_duration ?? 60,
    operating_days: [...(b.operating_days ?? [])].sort((a, c) => a - c),
    has_break: Boolean(b.has_break),
    break_start: b.break_start ?? '',
    break_end: b.break_end ?? '',
    amenities: [...(b.amenities ?? [])],
    peak_hours:
      b.peak_hours && b.peak_hours.length > 0
        ? b.peak_hours.map((p) => ({ ...p }))
        : [],
    images: [...(b.images ?? [])],
  };
}

function parseIntField(s: string): number | undefined {
  const n = parseInt(s.replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function buildPatchBody(f: FormState): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: f.name.trim(),
    brand_name: f.brand_name.trim() || null,
    description: f.description.trim() || null,
    address: f.address.trim(),
    city: f.city.trim(),
    district: f.district.trim(),
    contact_name: f.contact_name.trim(),
    contact_phone: f.contact_phone.trim(),
    contact_email: f.contact_email.trim(),
    amenities: f.amenities,
    operating_days: f.operating_days,
    slot_duration: f.slot_duration,
    has_break: f.has_break,
  };

  if (f.lat.trim()) body.lat = Number(f.lat.replace(',', '.'));
  if (f.lng.trim()) body.lng = Number(f.lng.replace(',', '.'));

  const def = parseIntField(f.default_price);
  if (def) body.default_price = def;

  const peak = parseIntField(f.peak_price);
  if (peak) body.peak_price = peak;
  else body.peak_price = null;

  const off = parseIntField(f.off_peak_price);
  if (off) body.off_peak_price = off;
  else body.off_peak_price = null;

  if (f.opening_hour) body.opening_hour = f.opening_hour;
  if (f.closing_hour) body.closing_hour = f.closing_hour;

  if (f.has_break) {
    if (f.break_start) body.break_start = f.break_start;
    if (f.break_end) body.break_end = f.break_end;
  } else {
    body.break_start = null;
    body.break_end = null;
  }

  const peaks = f.peak_hours
    .filter((p) => p.start && p.end && p.start < p.end)
    .slice(0, 3);
  body.peak_hours = peaks;

  body.images = f.images.slice(0, 10);

  return body;
}

export default function BranchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [pendingImages, setPendingImages] = useState<File[]>([]);

  const loadBranch = useCallback(async () => {
    const res = await api(`/api/v1/branches/${id}`);
    const json = await res.json();
    if (res.ok) {
      setBranch(json.data);
      return json.data as Branch;
    }
    toast.error(json.error?.message || 'Không thể tải thông tin cơ sở');
    return null;
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const b = await loadBranch();
      if (!cancelled && b) setForm(branchToForm(b));
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, loadBranch]);

  const startEdit = () => {
    if (branch) setForm(branchToForm(branch));
    setPendingImages([]);
    setEditing(true);
  };

  const cancelEdit = () => {
    if (branch) setForm(branchToForm(branch));
    setPendingImages([]);
    setEditing(false);
  };

  async function handleSave() {
    if (!form) return;
    if (!form.name.trim()) {
      toast.error('Vui lòng nhập tên cơ sở');
      return;
    }
    if (!parseIntField(form.default_price)) {
      toast.error('Vui lòng nhập giá mặc định (VNĐ, số dương)');
      return;
    }
    if (!form.opening_hour || !form.closing_hour) {
      toast.error('Vui lòng chọn giờ mở cửa và đóng cửa');
      return;
    }
    if (form.opening_hour >= form.closing_hour) {
      toast.error('Giờ mở cửa phải trước giờ đóng cửa');
      return;
    }
    if (form.operating_days.length < 1) {
      toast.error('Chọn ít nhất một ngày hoạt động trong tuần');
      return;
    }
    if (form.images.length + pendingImages.length > 10) {
      toast.error('Tối đa 10 ảnh (đang có ảnh đã lưu + ảnh chọn thêm)');
      return;
    }
    if (form.has_break && (!form.break_start || !form.break_end)) {
      toast.error('Nhập giờ nghỉ giữa ngày hoặc tắt tùy chọn nghỉ');
      return;
    }
    setSaving(true);
    try {
      const body = buildPatchBody(form);
      const res = await api(`/api/v1/branches/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (res.ok) {
        if (pendingImages.length > 0) {
          const fd = new FormData();
          pendingImages.forEach((f) => fd.append('images', f));
          const up = await api(`/api/v1/branches/${id}/images`, {
            method: 'POST',
            body: fd,
          });
          const upJson = await up.json();
          if (!up.ok) {
            toast.error(upJson.error?.message || 'Không thể upload ảnh mới');
            const b = await loadBranch();
            if (b) setForm(branchToForm(b));
            return;
          }
        }
        toast.success('Đã cập nhật thông tin cơ sở');
        const b = await loadBranch();
        if (b) setForm(branchToForm(b));
        setPendingImages([]);
        setEditing(false);
      } else {
        toast.error(json.error?.message || 'Không thể lưu');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm('Bạn có chắc muốn xóa cơ sở này không?')) return;
    setDeleting(true);
    try {
      const res = await api(`/api/v1/branches/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Đã xóa cơ sở');
        router.push('/branches');
      } else {
        const json = await res.json();
        toast.error(json.error?.message || 'Không thể xóa cơ sở');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setDeleting(false);
    }
  }

  async function handleBranchStatusToggle(nextStatus: 'ACTIVE' | 'INACTIVE') {
    const confirmMessage = nextStatus === 'INACTIVE'
      ? 'Ngừng hoạt động cơ sở này? Cơ sở sẽ bị ẩn khỏi khách hàng mới.'
      : 'Mở lại hoạt động cho cơ sở này?';

    if (!confirm(confirmMessage)) return;

    setTogglingStatus(true);
    try {
      const res = await api(`/api/v1/branches/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error?.message || 'Không thể cập nhật trạng thái cơ sở');
        return;
      }

      toast.success(json.data?.message || 'Đã cập nhật trạng thái cơ sở');
      await loadBranch();
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setTogglingStatus(false);
    }
  }

  const amenityLabels = useMemo(
    () =>
      (branch?.amenities ?? [])
        .map((a) => AMENITY_LABELS[a as keyof typeof AMENITY_LABELS])
        .filter(Boolean),
    [branch?.amenities],
  );

  const draftEditHref =
    branch?.status === 'DRAFT' || branch?.status === 'REVISION_REQUESTED'
      ? `/branches/new?draft=${id}`
      : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  if (!branch || !form) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Buildings size={40} className="text-grey-300" />
        <p className="text-grey-500">Không tìm thấy cơ sở</p>
        <Link href="/branches" className="text-sm text-primary font-medium">
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  const toggleDay = (d: number) => {
    setForm((prev) => {
      if (!prev) return prev;
      const has = prev.operating_days.includes(d);
      const operating_days = has
        ? prev.operating_days.filter((x) => x !== d)
        : [...prev.operating_days, d].sort((a, b) => a - b);
      return { ...prev, operating_days };
    });
  };

  const toggleAmenity = (key: string) => {
    setForm((prev) => {
      if (!prev) return prev;
      const has = prev.amenities.includes(key);
      const amenities = has
        ? prev.amenities.filter((a) => a !== key)
        : [...prev.amenities, key];
      return { ...prev, amenities };
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Header + gallery */}
      <div className={`${cardClass} overflow-hidden`}>
        {branch.images && branch.images.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-grey-100">
            {branch.images.slice(0, 4).map((url, i) => (
              <div
                key={i}
                className="aspect-[21/9] sm:aspect-video bg-grey-25 relative"
              >
                <img
                  src={url}
                  alt={`${branch.name} — ảnh ${i + 1}`}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="h-32 sm:h-40 bg-gradient-to-br from-primary/15 to-primary-light/30" />
        )}

        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold text-grey-900 tracking-tight">
                  {branch.name}
                </h1>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_BADGE[branch.status] ?? 'bg-grey-50 text-grey-500'}`}
                >
                  {STATUS_LABEL[branch.status] ?? branch.status}
                </span>
              </div>
              {branch.brand_name && (
                <p className="text-sm text-grey-500 mt-1 font-medium">
                  {branch.brand_name}
                </p>
              )}
              {branch.address && (
                <div className="flex items-start gap-2 text-sm text-grey-400 mt-2">
                  <MapPin size={16} className="shrink-0 mt-0.5" />
                  <span>
                    {branch.address}
                    {branch.district || branch.city
                      ? `, ${branch.district ?? ''}${branch.district && branch.city ? ', ' : ''}${branch.city ?? ''}`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-start gap-2 lg:justify-end">
              {!editing ? (
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex shrink-0 items-center gap-2 h-11 rounded-xl bg-primary text-white font-bold px-4 text-sm hover:bg-primary-pressed transition-colors"
                >
                  <span className={actionIconClass} aria-hidden>
                    <PencilSimple size={18} weight="bold" />
                  </span>
                  Sửa thông tin
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="inline-flex shrink-0 items-center gap-2 h-11 rounded-xl bg-primary text-white font-bold px-4 text-sm hover:bg-primary-pressed disabled:opacity-50"
                  >
                    <span className={actionIconClass} aria-hidden>
                      {saving ? (
                        <SpinnerGap size={18} weight="bold" className="animate-spin" />
                      ) : (
                        <FloppyDisk size={18} weight="bold" />
                      )}
                    </span>
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={saving}
                    className="inline-flex shrink-0 items-center gap-2 h-11 rounded-xl border border-grey-100 text-grey-700 font-bold px-4 text-sm hover:bg-grey-50"
                  >
                    <span className={actionIconClass} aria-hidden>
                      <X size={18} weight="bold" />
                    </span>
                    Hủy
                  </button>
                </>
              )}
              {draftEditHref && (
                <Link
                  href={draftEditHref}
                  className="inline-flex shrink-0 items-center gap-2 border border-grey-100 text-grey-600 hover:bg-grey-50 h-11 rounded-xl font-bold px-4 text-sm transition-colors"
                >
                  <span className={actionIconClass} aria-hidden>
                    <PencilSimple size={18} weight="bold" />
                  </span>
                  Wizard nháp
                </Link>
              )}
              {branch.status === 'ACTIVE' && (
                <Link
                  href={`/branches/${id}/schedule`}
                  className="inline-flex shrink-0 items-center gap-2 border border-grey-100 text-grey-600 hover:bg-grey-50 h-11 rounded-xl font-bold px-4 text-sm transition-colors"
                >
                  <span className={actionIconClass} aria-hidden>
                    <Calendar size={18} weight="bold" />
                  </span>
                  Lịch sân
                </Link>
              )}
              {(branch.status === 'ACTIVE' || branch.status === 'INACTIVE') && (
                <button
                  type="button"
                  onClick={() =>
                    void handleBranchStatusToggle(
                      branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                    )
                  }
                  disabled={togglingStatus}
                  className="inline-flex shrink-0 items-center gap-2 border border-grey-100 text-grey-600 hover:bg-grey-50 h-11 rounded-xl font-bold px-4 text-sm transition-colors disabled:opacity-50"
                >
                  <span className={actionIconClass} aria-hidden>
                    {togglingStatus ? (
                      <SpinnerGap size={18} weight="bold" className="animate-spin" />
                    ) : (
                      <Clock size={18} weight="bold" />
                    )}
                  </span>
                  {branch.status === 'ACTIVE' ? 'Ngừng hoạt động' : 'Mở lại hoạt động'}
                </button>
              )}
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex shrink-0 items-center gap-2 border border-red/30 text-red hover:bg-red-50 h-11 rounded-xl font-bold px-4 text-sm transition-colors disabled:opacity-50"
              >
                <span className={actionIconClass} aria-hidden>
                  {deleting ? (
                    <SpinnerGap size={18} weight="bold" className="animate-spin" />
                  ) : (
                    <Trash size={18} weight="bold" />
                  )}
                </span>
                Xóa
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-grey-25 border border-grey-100 px-4 py-3">
              <p className="text-xs text-grey-400 font-medium">Đánh giá TB</p>
              <p className="text-lg font-bold text-grey-900 flex items-center gap-1 mt-1">
                <Star size={20} weight="fill" className="text-amber-400" />
                {branch.avg_rating != null && branch.avg_rating > 0
                  ? branch.avg_rating.toFixed(1)
                  : '—'}
              </p>
              <p className="text-[11px] text-grey-400 mt-0.5">
                {branch.total_reviews ?? 0} lượt
              </p>
            </div>
            <div className="rounded-xl bg-grey-25 border border-grey-100 px-4 py-3">
              <p className="text-xs text-grey-400 font-medium">Sân hoạt động</p>
              <p className="text-lg font-bold text-grey-900 mt-1">
                {branch.courts?.length ?? branch.total_courts ?? 0}
              </p>
              <Link
                href={`/branches/${id}/courts`}
                className="text-[11px] text-primary font-medium hover:underline mt-0.5 inline-block"
              >
                Quản lý sân
              </Link>
            </div>
            <div className="rounded-xl bg-grey-25 border border-grey-100 px-4 py-3">
              <p className="text-xs text-grey-400 font-medium">Tổng booking</p>
              <p className="text-lg font-bold text-grey-900 mt-1">
                {(branch.total_bookings ?? 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl bg-grey-25 border border-grey-100 px-4 py-3">
              <p className="text-xs text-grey-400 font-medium">Cập nhật</p>
              <p className="text-sm font-bold text-grey-900 mt-1 leading-snug">
                {formatDateTime(branch.updated_at)}
              </p>
              <p className="text-[11px] text-grey-400 mt-1">
                Tạo: {formatDateTime(branch.created_at)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <StatusBanner status={branch.status} note={branch.admin_note} />

      {editing ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InfoSection title="Thông tin chung">
            <div>
              <label className={labelClass}>Tên cơ sở</label>
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Thương hiệu (tuỳ chọn)</label>
              <input
                className={inputClass}
                value={form.brand_name}
                onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Mô tả</label>
              <textarea
                className={`${inputClass} min-h-[100px] py-2 resize-y`}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <span className={labelClass}>Ảnh cơ sở (tối đa 10, JPG/PNG)</span>
              <p className="text-xs text-grey-400 mb-2">
                Gỡ ảnh cũ hoặc chọn ảnh mới, sau đó bấm Lưu.
              </p>
              <div className="flex flex-wrap gap-2">
                {form.images.map((url, i) => (
                  <div
                    key={`${url}-${i}`}
                    className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-grey-100 bg-grey-25"
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      title="Gỡ ảnh"
                      className="absolute right-1 top-1 rounded-lg bg-grey-900/75 p-1 text-white hover:bg-grey-900"
                      onClick={() =>
                        setForm({
                          ...form,
                          images: form.images.filter((_, idx) => idx !== i),
                        })
                      }
                    >
                      <X size={14} weight="bold" aria-hidden />
                    </button>
                  </div>
                ))}
                {pendingImages.map((file, i) => (
                  <div
                    key={`${file.name}-${i}`}
                    className="relative flex h-20 w-28 shrink-0 flex-col justify-end overflow-hidden rounded-xl border border-dashed border-primary/40 bg-primary/5 p-1"
                  >
                    <span className="line-clamp-2 text-[10px] leading-tight text-grey-600">
                      {file.name}
                    </span>
                    <button
                      type="button"
                      title="Bỏ chọn"
                      className="absolute right-1 top-1 rounded-lg bg-grey-900/75 p-1 text-white hover:bg-grey-900"
                      onClick={() =>
                        setPendingImages((prev) => prev.filter((_, idx) => idx !== i))
                      }
                    >
                      <X size={14} weight="bold" aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-grey-100 px-3 py-2 text-sm font-medium text-grey-700 hover:bg-grey-25">
                <span className={actionIconClass} aria-hidden>
                  <Images size={18} weight="bold" />
                </span>
                Thêm ảnh
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/jpg"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    const room = Math.max(
                      0,
                      10 - form.images.length - pendingImages.length,
                    );
                    setPendingImages((prev) => [...prev, ...files].slice(0, room));
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <div>
              <span className={labelClass}>Tiện ích</span>
              <div className="flex flex-wrap gap-2">
                {(AMENITIES as readonly string[]).map((key) => (
                  <label
                    key={key}
                    className={`inline-flex items-center gap-2 text-sm px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                      form.amenities.includes(key)
                        ? 'border-primary bg-primary/10 text-primary-dark font-medium'
                        : 'border-grey-100 text-grey-600 hover:bg-grey-25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={form.amenities.includes(key)}
                      onChange={() => toggleAmenity(key)}
                    />
                    {AMENITY_LABELS[key as keyof typeof AMENITY_LABELS]}
                  </label>
                ))}
              </div>
            </div>
          </InfoSection>

          <InfoSection title="Địa chỉ & liên hệ">
            <div>
              <label className={labelClass}>Địa chỉ</label>
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Quận/Huyện</label>
                <input
                  className={inputClass}
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Tỉnh/Thành phố</label>
                <input
                  className={inputClass}
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Vĩ độ (tuỳ chọn)</label>
                <input
                  className={inputClass}
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                  placeholder="10.772"
                />
              </div>
              <div>
                <label className={labelClass}>Kinh độ (tuỳ chọn)</label>
                <input
                  className={inputClass}
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: e.target.value })}
                  placeholder="106.698"
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Người liên hệ</label>
              <input
                className={inputClass}
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Điện thoại</label>
              <input
                className={inputClass}
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                className={inputClass}
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              />
            </div>
          </InfoSection>

          <InfoSection title="Giá & khung giờ">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Giá mặc định (VNĐ)</label>
                <input
                  className={inputClass}
                  value={form.default_price}
                  onChange={(e) => setForm({ ...form, default_price: e.target.value })}
                  inputMode="numeric"
                />
              </div>
              <div>
                <label className={labelClass}>Giá cao điểm</label>
                <input
                  className={inputClass}
                  value={form.peak_price}
                  onChange={(e) => setForm({ ...form, peak_price: e.target.value })}
                  inputMode="numeric"
                  placeholder="Tuỳ chọn"
                />
              </div>
              <div>
                <label className={labelClass}>Giá thấp điểm</label>
                <input
                  className={inputClass}
                  value={form.off_peak_price}
                  onChange={(e) => setForm({ ...form, off_peak_price: e.target.value })}
                  inputMode="numeric"
                  placeholder="Tuỳ chọn"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Mở cửa</label>
                <input
                  type="time"
                  className={inputClass}
                  value={form.opening_hour}
                  onChange={(e) => setForm({ ...form, opening_hour: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Đóng cửa</label>
                <input
                  type="time"
                  className={inputClass}
                  value={form.closing_hour}
                  onChange={(e) => setForm({ ...form, closing_hour: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Độ dài slot</label>
                <OwnerSelect
                  value={String(form.slot_duration)}
                  onChange={(v) =>
                    setForm({ ...form, slot_duration: Number(v) })
                  }
                  options={SLOT_DURATIONS.map((m) => ({
                    value: String(m),
                    label: `${m} phút`,
                  }))}
                  triggerClassName={`${inputClass} flex items-center justify-between gap-2`}
                />
              </div>
            </div>
            <div>
              <span className={labelClass}>Ngày hoạt động trong tuần</span>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`h-10 w-10 rounded-xl text-sm font-bold transition-colors ${
                      form.operating_days.includes(d)
                        ? 'bg-primary text-white'
                        : 'bg-grey-25 text-grey-500 border border-grey-100'
                    }`}
                  >
                    {DAY_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-grey-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.has_break}
                onChange={(e) => setForm({ ...form, has_break: e.target.checked })}
                className="rounded border-grey-300"
              />
              Nghỉ giữa ngày
            </label>
            {form.has_break && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Bắt đầu nghỉ</label>
                  <input
                    type="time"
                    className={inputClass}
                    value={form.break_start}
                    onChange={(e) => setForm({ ...form, break_start: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Kết thúc nghỉ</label>
                  <input
                    type="time"
                    className={inputClass}
                    value={form.break_end}
                    onChange={(e) => setForm({ ...form, break_end: e.target.value })}
                  />
                </div>
              </div>
            )}
            <div>
              <span className={labelClass}>Khung giờ cao điểm (tối đa 3)</span>
              <div className="flex flex-col gap-2">
                {form.peak_hours.length === 0 && (
                  <p className="text-sm text-grey-400">Chưa có khung cao điểm</p>
                )}
                {form.peak_hours.map((ph, idx) => (
                  <div key={idx} className="flex flex-wrap items-end gap-2">
                    <input
                      type="time"
                      className={`${inputClass} w-[130px]`}
                      value={ph.start}
                      onChange={(e) => {
                        const peak_hours = [...form.peak_hours];
                        peak_hours[idx] = { ...peak_hours[idx]!, start: e.target.value };
                        setForm({ ...form, peak_hours });
                      }}
                    />
                    <span className="text-grey-400 pb-2">→</span>
                    <input
                      type="time"
                      className={`${inputClass} w-[130px]`}
                      value={ph.end}
                      onChange={(e) => {
                        const peak_hours = [...form.peak_hours];
                        peak_hours[idx] = { ...peak_hours[idx]!, end: e.target.value };
                        setForm({ ...form, peak_hours });
                      }}
                    />
                    <button
                      type="button"
                      className="text-xs text-red font-medium px-2 py-1"
                      onClick={() =>
                        setForm({
                          ...form,
                          peak_hours: form.peak_hours.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      Xóa
                    </button>
                  </div>
                ))}
                {form.peak_hours.length < 3 && (
                  <button
                    type="button"
                    className="text-sm text-primary font-medium"
                    onClick={() =>
                      setForm({
                        ...form,
                        peak_hours: [
                          ...form.peak_hours,
                          { start: '17:00', end: '20:00' },
                        ],
                      })
                    }
                  >
                    + Thêm khung cao điểm
                  </button>
                )}
              </div>
            </div>
          </InfoSection>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InfoSection title="Thông tin cơ sở">
            <Row label="Tên" value={branch.name} />
            <Row label="Thương hiệu" value={branch.brand_name} />
            {amenityLabels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {amenityLabels.map((label, i) => (
                  <span
                    key={i}
                    className="bg-primary/10 text-primary text-xs px-2.5 py-1 rounded-full font-medium"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-grey-400">Chưa chọn tiện ích</p>
            )}
          </InfoSection>

          <InfoSection title="Địa chỉ & liên hệ">
            <Row label="Địa chỉ" value={branch.address} />
            <Row label="Quận/Huyện" value={branch.district} />
            <Row label="Thành phố" value={branch.city} />
            <Row
              label="Tọa độ"
              value={
                branch.lat != null && branch.lng != null
                  ? `${branch.lat}, ${branch.lng}`
                  : undefined
              }
            />
            <div className="border-t border-grey-100 pt-3 mt-1 space-y-0">
              <Row label="Liên hệ" value={branch.contact_name} />
              <Row label="Điện thoại" value={branch.contact_phone} />
              <Row label="Email" value={branch.contact_email} />
            </div>
          </InfoSection>

          <InfoSection title="Giá & lịch hoạt động">
            <Row label="Giá mặc định" value={formatMoney(branch.default_price)} />
            <Row label="Giá cao điểm" value={formatMoney(branch.peak_price)} />
            <Row label="Giá thấp điểm" value={formatMoney(branch.off_peak_price)} />
            <Row
              label="Giờ mở – đóng"
              value={
                branch.opening_hour && branch.closing_hour
                  ? `${branch.opening_hour} – ${branch.closing_hour}`
                  : undefined
              }
            />
            <Row
              label="Độ dài slot"
              value={branch.slot_duration ? `${branch.slot_duration} phút` : undefined}
            />
            {branch.has_break && (branch.break_start || branch.break_end) ? (
              <Row
                label="Nghỉ giữa ngày"
                value={`${branch.break_start ?? '—'} – ${branch.break_end ?? '—'}`}
              />
            ) : (
              <Row label="Nghỉ giữa ngày" value="Không" />
            )}
            {(branch.peak_hours?.length ?? 0) > 0 ? (
              <div className="pt-1">
                <p className="text-xs text-grey-400 mb-1.5">Khung cao điểm</p>
                <ul className="text-sm text-grey-900 space-y-1">
                  {branch.peak_hours!.map((p, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <Timer size={14} className="text-primary" />
                      {p.start} – {p.end}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {branch.operating_days && branch.operating_days.length > 0 ? (
              <Row
                label="Ngày trong tuần"
                value={branch.operating_days.map((d) => DAY_LABELS[d]).join(', ')}
              />
            ) : null}
          </InfoSection>

          <InfoSection
            title={`Sân (${branch.courts?.length ?? branch.total_courts ?? 0})`}
          >
            {branch.courts && branch.courts.length > 0 ? (
              <div className="flex flex-col gap-2">
                {branch.courts.map((court) => (
                  <div
                    key={court.id}
                    className="flex items-center justify-between text-sm p-3 rounded-xl bg-grey-25 border border-grey-50"
                  >
                    <div>
                      <p className="font-bold text-grey-900">{court.name}</p>
                      <p className="text-xs text-grey-400 mt-0.5">
                        {COURT_TYPE_LABELS[court.court_type as keyof typeof COURT_TYPE_LABELS]}{' '}
                        ·{' '}
                        {
                          SURFACE_TYPE_LABELS[
                            court.surface_type as keyof typeof SURFACE_TYPE_LABELS
                          ]
                        }
                        {court.has_lighting ? ' · Có đèn' : ''}
                      </p>
                    </div>
                    {court.status === 'ACTIVE' ? (
                      <CheckCircle size={18} className="text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle size={18} className="text-grey-300 shrink-0" />
                    )}
                  </div>
                ))}
                {branch.status === 'ACTIVE' && (
                  <Link
                    href={`/branches/${id}/courts`}
                    className="text-sm text-primary font-bold text-center py-2 hover:underline"
                  >
                    Quản lý sân →
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-sm text-grey-400 text-center py-4">Chưa có sân</p>
            )}
          </InfoSection>

          {branch.branding && (
            <InfoSection title="Thương hiệu (Elite)">
              <Row label="Tagline" value={branch.branding.tagline} />
              <Row label="Thông báo" value={branch.branding.announcement} />
              {branch.branding.website && (
                <div className="flex items-center gap-2 text-sm text-primary">
                  <Globe size={16} />
                  <a href={branch.branding.website} className="hover:underline break-all">
                    {branch.branding.website}
                  </a>
                </div>
              )}
              <Link href="/branding" className="text-sm text-primary font-medium hover:underline">
                Chỉnh sửa branding →
              </Link>
            </InfoSection>
          )}

          {branch.recent_reviews && branch.recent_reviews.length > 0 && (
            <div className="w-full lg:col-span-2">
            <InfoSection title={`Đánh giá gần đây (${branch.recent_reviews.length})`}>
              <div className="flex flex-col gap-3">
                {branch.recent_reviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-grey-25 border border-grey-50 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-grey-900">{r.customer_name}</span>
                        {r.court_name ? (
                          <p className="text-xs text-grey-400 mt-0.5 truncate">
                            Sân: {r.court_name}
                          </p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-center gap-0.5 text-amber-600 font-bold">
                        <Star size={14} weight="fill" />
                        {r.rating}
                      </span>
                    </div>
                    {r.comment && (
                      <p className="text-grey-600 mt-2 leading-relaxed">{r.comment}</p>
                    )}
                    <p className="text-[11px] text-grey-400 mt-2">
                      {formatDateTime(r.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            </InfoSection>
            </div>
          )}
        </div>
      )}

      {!editing && branch.description && (
        <div className={`${cardClass} p-5`}>
          <h2 className="font-bold text-grey-900 mb-3">Mô tả & giới thiệu</h2>
          <p className="text-sm text-grey-600 leading-relaxed whitespace-pre-wrap">
            {branch.description}
          </p>
        </div>
      )}
    </div>
  );
}
