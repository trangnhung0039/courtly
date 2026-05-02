'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SpinnerGap } from '@phosphor-icons/react'
import {
  AMENITY_LABELS,
  COURT_TYPE_LABELS,
  SURFACE_TYPE_LABELS,
} from '@courtly/shared/constants';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface BranchData {
  id: string;
  name: string;
  brand_name?: string;
  description?: string;
  amenities?: string[];
  address?: string;
  city?: string;
  district?: string;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  opening_hour?: string;
  closing_hour?: string;
  slot_duration?: number;
  default_price?: number;
  peak_price?: number;
  off_peak_price?: number;
  operating_days?: number[];
  courts?: Array<{
    name: string;
    court_type: string;
    surface_type: string;
    has_lighting: boolean;
  }>;
}

const DAY_LABELS: Record<number, string> = {
  1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 7: 'CN',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs font-bold text-grey-400 uppercase tracking-wide">{title}</h3>
      <div className="bg-grey-25 rounded-xl p-4 flex flex-col gap-2">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-grey-400">{label}</span>
      <span className="text-grey-900 font-medium text-right">{value ?? '—'}</span>
    </div>
  );
}

function formatPrice(p?: number) {
  if (!p) return undefined;
  return p.toLocaleString('vi-VN') + ' VNĐ';
}

interface StepConfirmProps {
  branchId: string;
  onBack: () => void;
}

export function StepConfirm({ branchId, onBack }: StepConfirmProps) {
  const router = useRouter();
  const [branch, setBranch] = useState<BranchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchDraft() {
      try {
        const res = await api(`/api/v1/branches/${branchId}/draft`);
        const json = await res.json();
        if (res.ok) {
          setBranch(json.data);
        } else {
          toast.error(json.error?.message || 'Không thể tải thông tin cơ sở');
        }
      } catch {
        toast.error('Lỗi kết nối, thử lại sau');
      } finally {
        setLoading(false);
      }
    }
    void fetchDraft();
  }, [branchId]);

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const res = await api(`/api/v1/branches/${branchId}/submit`, { method: 'PATCH' });
      const json = await res.json();
      if (res.ok) {
        toast.success('Đã gửi hồ sơ, chờ duyệt!');
        router.push('/branches');
      } else {
        toast.error(json.error?.message || 'Không thể gửi hồ sơ');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSaveDraft() {
    router.push('/branches');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  if (!branch) return null;

  const amenityLabels = (branch.amenities ?? [])
    .map((a) => AMENITY_LABELS[a as keyof typeof AMENITY_LABELS])
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-bold text-grey-900">Xem lại thông tin</h2>

      <Section title="Thông tin cơ sở">
        <Row label="Tên cơ sở" value={branch.name} />
        {branch.brand_name && <Row label="Tên thương hiệu" value={branch.brand_name} />}
        {branch.description && <Row label="Mô tả" value={branch.description} />}
        {amenityLabels.length > 0 && (
          <div className="flex justify-between gap-2 text-sm">
            <span className="text-grey-400">Tiện ích</span>
            <div className="flex flex-wrap gap-1 justify-end">
              {amenityLabels.map((label, i) => (
                <span key={i} className="bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full">
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Địa chỉ">
        <Row label="Địa chỉ" value={branch.address} />
        <Row label="Quận/Huyện" value={branch.district} />
        <Row label="Thành phố" value={branch.city} />
        <Row label="Tên liên hệ" value={branch.contact_name} />
        <Row label="Điện thoại" value={branch.contact_phone} />
        <Row label="Email" value={branch.contact_email} />
      </Section>

      {branch.courts && branch.courts.length > 0 && (
        <Section title="Sân">
          {branch.courts.map((court, i) => (
            <div key={i} className="text-sm">
              <span className="font-medium text-grey-900">{court.name}</span>
              <span className="text-grey-400 ml-2">
                {COURT_TYPE_LABELS[court.court_type as keyof typeof COURT_TYPE_LABELS]} ·{' '}
                {SURFACE_TYPE_LABELS[court.surface_type as keyof typeof SURFACE_TYPE_LABELS]} ·{' '}
                {court.has_lighting ? 'Có đèn' : 'Không đèn'}
              </span>
            </div>
          ))}
        </Section>
      )}

      <Section title="Giá & Lịch">
        <Row label="Giờ mở cửa" value={`${branch.opening_hour ?? '—'} – ${branch.closing_hour ?? '—'}`} />
        <Row label="Slot" value={branch.slot_duration ? `${branch.slot_duration} phút` : undefined} />
        <Row label="Giá mặc định" value={formatPrice(branch.default_price)} />
        {branch.peak_price && <Row label="Giá cao điểm" value={formatPrice(branch.peak_price)} />}
        {branch.off_peak_price && <Row label="Giá thấp điểm" value={formatPrice(branch.off_peak_price)} />}
        {branch.operating_days && branch.operating_days.length > 0 && (
          <div className="flex justify-between gap-2 text-sm">
            <span className="text-grey-400">Ngày hoạt động</span>
            <span className="text-grey-900 font-medium">
              {branch.operating_days.map((d) => DAY_LABELS[d]).join(', ')}
            </span>
          </div>
        )}
      </Section>

      <div className="flex justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="border border-grey-100 text-grey-500 hover:bg-grey-50 h-12 rounded-xl font-bold px-6 transition-colors"
        >
          Quay lại
        </button>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="border border-grey-100 text-grey-500 hover:bg-grey-50 h-12 rounded-xl font-bold px-6 transition-colors"
          >
            Lưu nháp
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold px-6 transition-colors disabled:opacity-50"
          >
            {submitting && <SpinnerGap size={18} className="animate-spin" />}
            {submitting ? 'Đang gửi...' : 'Gửi duyệt'}
          </button>
        </div>
      </div>
    </div>
  );
}
