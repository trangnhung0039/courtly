'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, MapPin } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from '@/hooks/use-toast';

/** Khớp GET /api/v1/admin/approvals/owners/:id */
interface OwnerVerificationDetail {
  id: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  owner_name: string;
  phone: string;
  email: string;
  id_type: string;
  id_card_number: string;
  id_card_issued_date: string;
  id_card_issued_place: string;
  id_card_front_url: string | null;
  id_card_back_url: string | null;
  court_photo_overview: string | null;
  court_photo_signage: string | null;
  court_photo_playing: string | null;
  court_photo_exterior: string | null;
  branch_name: string;
  address: string;
  district: string;
  city: string;
  google_maps_link: string | null;
  agreed_terms: boolean;
  agreed_accuracy: boolean;
  avatar_url: string | null;
  user_email: string;
  user_created_at: string;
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

type DialogType = 'approve' | 'reject' | null;

export default function OwnerApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [detail, setDetail] = useState<OwnerVerificationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<DialogType>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/approvals/owners/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setDetail(json.data);
      setNote(json.data.admin_note ?? '');
    } catch {
      toast.error('Không thể tải thông tin hồ sơ');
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
      const res = await api(`/api/v1/admin/approvals/owners/${id}`, {
        method: 'POST',
        body: JSON.stringify({ action, note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error();

      const labels: Record<string, string> = {
        APPROVE: 'Đã duyệt hồ sơ thành công',
        REJECT: 'Đã từ chối hồ sơ',
        REQUEST_REVISION: 'Đã yêu cầu bổ sung',
      };
      toast.success(labels[action]);
      router.push('/approvals/owners');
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
    return <p className="text-[#7393B0]">Không tìm thấy hồ sơ</p>;
  }

  const isPending = detail.status === 'PENDING';

  const facilityPhotos = [
    detail.court_photo_overview,
    detail.court_photo_signage,
    detail.court_photo_playing,
    detail.court_photo_exterior,
  ].filter(Boolean) as string[];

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

      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Chi tiết hồ sơ xác minh</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Thông tin chủ sân">
            <div className="space-y-3">
              <InfoRow label="Họ tên" value={detail.owner_name} />
              <InfoRow label="Số điện thoại" value={detail.phone} />
              <InfoRow label="Email (hồ sơ)" value={detail.email} />
              <InfoRow label="Email tài khoản" value={detail.user_email} />
              <InfoRow label="Ngày tạo TK" value={formatDate(detail.user_created_at)} />
            </div>
          </SectionCard>

          <SectionCard title="Giấy tờ tùy thân">
            <div className="space-y-3">
              <InfoRow label="Loại giấy tờ" value={detail.id_type} />
              <InfoRow label="Số" value={detail.id_card_number} />
              <InfoRow label="Ngày cấp" value={formatDate(detail.id_card_issued_date)} />
              <InfoRow label="Nơi cấp" value={detail.id_card_issued_place} />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {[detail.id_card_front_url, detail.id_card_back_url].map((url, i) => (
                url ? (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={i === 0 ? 'Mặt trước' : 'Mặt sau'}
                      className="w-full h-36 object-cover rounded-xl border border-[#D6E6F2]
                        hover:opacity-90 transition-opacity"
                    />
                    <p className="text-xs text-center text-[#7393B0] mt-1">
                      {i === 0 ? 'Mặt trước' : 'Mặt sau'}
                    </p>
                  </a>
                ) : (
                  <div key={i} className="h-36 bg-[#EAF3FA] rounded-xl flex items-center
                    justify-center text-xs text-[#7393B0]">
                    Chưa có ảnh
                  </div>
                )
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Ảnh cơ sở">
            {facilityPhotos.length === 0 ? (
              <p className="text-sm text-[#7393B0]">Chưa có ảnh</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {facilityPhotos.map((url, i) => (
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

          <SectionCard title="Thông tin cơ sở">
            <div className="space-y-3">
              <InfoRow label="Tên cơ sở" value={detail.branch_name} />
              <InfoRow label="Địa chỉ" value={detail.address} />
              <InfoRow label="Quận/Huyện" value={detail.district} />
              <InfoRow label="Thành phố" value={detail.city} />
            </div>
            {detail.google_maps_link && (
              <a
                href={detail.google_maps_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium
                  text-[#4988C4] hover:text-[#1C4D8D] transition-colors"
              >
                <MapPin size={14} />
                Xem trên bản đồ
              </a>
            )}
            <div className="mt-4 space-y-1 text-sm text-[#4A6A8A]">
              <p>Đồng ý điều khoản: {detail.agreed_terms ? 'Có' : 'Không'}</p>
              <p>Xác nhận thông tin chính xác: {detail.agreed_accuracy ? 'Có' : 'Không'}</p>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 space-y-4">
              <div>
                <p className="text-xs text-[#7393B0] mb-1.5">Trạng thái</p>
                <StatusBadge status={detail.status} />
              </div>
              <div className="space-y-2">
                <InfoRow label="Ngày nộp" value={formatDate(detail.created_at)} />
                {detail.reviewed_at && (
                  <InfoRow label="Ngày duyệt" value={formatDate(detail.reviewed_at)} />
                )}
              </div>

              <div>
                <label className="text-xs text-[#7393B0] block mb-1.5">Ghi chú admin</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú cho owner..."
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
                    Duyệt hồ sơ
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
        title="Duyệt hồ sơ"
        description="Bạn xác nhận duyệt hồ sơ xác minh này?"
        confirmLabel="Duyệt"
        loading={submitting}
      />

      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('REJECT')}
        title="Từ chối hồ sơ"
        description="Hành động này không thể hoàn tác. Owner sẽ nhận thông báo từ chối."
        confirmLabel="Từ chối"
        destructive
        loading={submitting}
      />
    </div>
  );
}
