'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, MapPin } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from '@/hooks/use-toast';

interface BranchDetail {
  id: string;
  name: string;
  brand_name: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  description: string | null;
  amenities: string[];
  images: string[];
  opening_hour: string | null;
  closing_hour: string | null;
  slot_duration: number;
  operating_days: number[];
  default_price: number | null;
  peak_price: number | null;
  off_peak_price: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  owner: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_url: string | null;
  };
  courts: {
    id: string;
    name: string;
    court_type: string;
    surface_type: string;
    has_lighting: boolean;
    status: string;
  }[];
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6">
      <h3 className="text-base font-semibold text-[#0F2854] mb-4">{title}</h3>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex gap-2">
      <span className="text-sm text-[#7393B0] w-40 shrink-0">{label}</span>
      <span className="text-sm text-[#0F2854] font-medium">{value || '—'}</span>
    </div>
  );
}

function formatDate(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });
  } catch { return iso; }
}

function formatPrice(price?: number | null) {
  if (price == null) return '—';
  return price.toLocaleString('vi-VN') + 'đ';
}

const DAY_LABELS: Record<number, string> = {
  0: 'CN', 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7',
};

type DialogType = 'approve' | 'reject' | null;

export default function BranchApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [detail, setDetail] = useState<BranchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<DialogType>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/approvals/branches/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setDetail(json.data);
      setNote(json.data.admin_note ?? '');
    } catch {
      toast.error('Không thể tải thông tin chi nhánh');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchDetail(); }, [fetchDetail]);

  const submitReview = useCallback(async (action: 'APPROVE' | 'REJECT' | 'REQUEST_REVISION') => {
    if ((action === 'REJECT' || action === 'REQUEST_REVISION') && !note.trim()) {
      toast.error('Vui lòng nhập ghi chú trước khi thực hiện');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/approvals/branches/${id}`, {
        method: 'POST',
        body: JSON.stringify({ action, note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error();

      const labels: Record<string, string> = {
        APPROVE: 'Đã duyệt chi nhánh thành công',
        REJECT: 'Đã từ chối chi nhánh',
        REQUEST_REVISION: 'Đã yêu cầu bổ sung',
      };
      toast.success(labels[action]);
      router.push('/approvals/branches');
    } catch {
      toast.error('Thao tác thất bại, vui lòng thử lại');
    } finally {
      setSubmitting(false);
      setDialog(null);
    }
  }, [id, note, router]);

  const handleRevision = useCallback(async () => {
    await submitReview('REQUEST_REVISION');
  }, [submitReview]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-[#EAF3FA] rounded-xl w-48" />
        <div className="h-48 bg-[#EAF3FA] rounded-2xl" />
      </div>
    );
  }

  if (!detail) {
    return <p className="text-[#7393B0]">Không tìm thấy chi nhánh</p>;
  }

  const isPending = detail.status === 'PENDING';

  return (
    <div>
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-[#7393B0] hover:text-[#0F2854]
          transition-colors mb-6"
      >
        <ArrowLeft size={16} />
        Quay lại
      </button>

      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Chi tiết chi nhánh</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Thông tin cơ bản">
            <div className="space-y-3">
              <InfoRow label="Tên chi nhánh" value={detail.name} />
              <InfoRow label="Thương hiệu" value={detail.brand_name} />
              <InfoRow label="Địa chỉ" value={detail.address} />
              <InfoRow label="Quận/Huyện" value={detail.district} />
              <InfoRow label="Thành phố" value={detail.city} />
              {detail.description && (
                <div>
                  <span className="text-sm text-[#7393B0] block mb-1">Mô tả</span>
                  <p className="text-sm text-[#0F2854]">{detail.description}</p>
                </div>
              )}
            </div>
            {detail.lat && detail.lng && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${detail.lat}&mlon=${detail.lng}&zoom=16`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium
                  text-[#4988C4] hover:text-[#1C4D8D] transition-colors"
              >
                <MapPin size={14} />
                Xem trên bản đồ
              </a>
            )}
          </SectionCard>

          <SectionCard title="Ảnh cơ sở">
            {detail.images.length === 0 ? (
              <p className="text-sm text-[#7393B0]">Chưa có ảnh</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {detail.images.slice(0, 6).map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={`Ảnh cơ sở ${i + 1}`}
                      className="w-full h-32 object-cover rounded-xl border border-[#D6E6F2]
                        hover:opacity-90 transition-opacity"
                    />
                  </a>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Lịch hoạt động & giá">
            <div className="space-y-3">
              <InfoRow label="Giờ mở cửa" value={detail.opening_hour} />
              <InfoRow label="Giờ đóng cửa" value={detail.closing_hour} />
              <InfoRow label="Thời lượng slot" value={`${detail.slot_duration} phút`} />
              <InfoRow
                label="Ngày hoạt động"
                value={detail.operating_days.map((d) => DAY_LABELS[d] ?? d).join(', ')}
              />
              <InfoRow label="Giá mặc định" value={formatPrice(detail.default_price)} />
              <InfoRow label="Giá giờ cao điểm" value={formatPrice(detail.peak_price)} />
              <InfoRow label="Giá giờ thấp điểm" value={formatPrice(detail.off_peak_price)} />
            </div>
          </SectionCard>

          <SectionCard title="Liên hệ">
            <div className="space-y-3">
              <InfoRow label="Người liên hệ" value={detail.contact_name} />
              <InfoRow label="SĐT" value={detail.contact_phone} />
              <InfoRow label="Email" value={detail.contact_email} />
            </div>
          </SectionCard>

          <SectionCard title={`Sân (${detail.courts.length})`}>
            {detail.courts.length === 0 ? (
              <p className="text-sm text-[#7393B0]">Chưa có sân nào</p>
            ) : (
              <div className="space-y-3">
                {detail.courts.map((court) => (
                  <div
                    key={court.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FD] border border-[#EAF3FA]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0F2854]">{court.name}</p>
                      <p className="text-xs text-[#7393B0]">
                        {court.court_type} · {court.surface_type}
                        {court.has_lighting ? ' · Có đèn' : ''}
                      </p>
                    </div>
                    <StatusBadge status={court.status} size="sm" />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Chủ sân">
            <div className="space-y-3">
              <InfoRow label="Họ tên" value={detail.owner.full_name} />
              <InfoRow label="Email" value={detail.owner.email} />
              <InfoRow label="SĐT" value={detail.owner.phone} />
            </div>
          </SectionCard>
        </div>

        {/* Right: sticky panel */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 space-y-4">
              <div>
                <p className="text-xs text-[#7393B0] mb-1.5">Trạng thái</p>
                <StatusBadge status={detail.status} />
              </div>
              <div className="space-y-2">
                <InfoRow label="Ngày tạo" value={formatDate(detail.created_at)} />
                {detail.reviewed_at && (
                  <InfoRow label="Ngày duyệt" value={formatDate(detail.reviewed_at)} />
                )}
              </div>

              <div>
                <label className="text-xs text-[#7393B0] block mb-1.5">Ghi chú admin</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú cho chi nhánh..."
                  rows={4}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D6E6F2]
                    bg-[#F4F9FD] placeholder:text-[#A3BFDB] text-[#0F2854] outline-none resize-none
                    focus:ring-2 focus:ring-[#4988C4]/30 focus:border-[#4988C4] transition"
                />
              </div>

              {isPending && (
                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => setDialog('approve')}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white
                      bg-green-600 hover:bg-green-700 transition-colors"
                  >
                    Duyệt chi nhánh
                  </button>
                  <button
                    onClick={handleRevision}
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold
                      text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors
                      disabled:opacity-50"
                  >
                    Yêu cầu bổ sung
                  </button>
                  <button
                    onClick={() => setDialog('reject')}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white
                      bg-[#DF1C41] hover:bg-[#b81633] transition-colors"
                  >
                    Từ chối
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('APPROVE')}
        title="Duyệt chi nhánh"
        description="Bạn xác nhận duyệt chi nhánh này? Chi nhánh sẽ hiển thị cho khách hàng."
        confirmLabel="Duyệt"
        loading={submitting}
      />

      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('REJECT')}
        title="Từ chối chi nhánh"
        description="Hành động này không thể hoàn tác. Owner sẽ nhận thông báo từ chối."
        confirmLabel="Từ chối"
        destructive
        loading={submitting}
      />
    </div>
  );
}
