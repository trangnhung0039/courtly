'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from '@/hooks/use-toast';

interface BankAccountDetail {
  id: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  verified_at: string | null;
  owner: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    avatar_url: string | null;
  };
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

export default function BankApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [detail, setDetail] = useState<BankAccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<DialogType>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/approvals/bank-accounts/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setDetail(json.data);
      setNote(json.data.admin_note ?? '');
    } catch {
      toast.error('Không thể tải thông tin tài khoản');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchDetail(); }, [fetchDetail]);

  const submitReview = useCallback(async (action: 'APPROVE' | 'REJECT') => {
    if (action === 'REJECT' && !note.trim()) {
      toast.error('Vui lòng nhập ghi chú trước khi từ chối');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/approvals/bank-accounts/${id}`, {
        method: 'POST',
        body: JSON.stringify({ action, note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error();

      const labels: Record<string, string> = {
        APPROVE: 'Đã xác minh tài khoản ngân hàng',
        REJECT: 'Đã từ chối tài khoản ngân hàng',
      };
      toast.success(labels[action]);
      router.push('/approvals/banks');
    } catch {
      toast.error('Thao tác thất bại, vui lòng thử lại');
    } finally {
      setSubmitting(false);
      setDialog(null);
    }
  }, [id, note, router]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-[#EAF3FA] rounded-xl w-48" />
        <div className="h-48 bg-[#EAF3FA] rounded-2xl" />
      </div>
    );
  }

  if (!detail) {
    return <p className="text-[#7393B0]">Không tìm thấy tài khoản</p>;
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

      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Chi tiết tài khoản ngân hàng</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Thông tin tài khoản">
            <div className="space-y-3">
              <InfoRow label="Ngân hàng" value={detail.bank_name} />
              <InfoRow label="Số tài khoản" value={detail.account_number} />
              <InfoRow label="Chủ tài khoản" value={detail.account_holder} />
            </div>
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
                {detail.verified_at && (
                  <InfoRow label="Ngày xác minh" value={formatDate(detail.verified_at)} />
                )}
              </div>

              <div>
                <label className="text-xs text-[#7393B0] block mb-1.5">Ghi chú admin</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú..."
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
                    Xác minh tài khoản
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
        title="Xác minh tài khoản"
        description="Bạn xác nhận tài khoản ngân hàng này hợp lệ?"
        confirmLabel="Xác minh"
        loading={submitting}
      />

      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('REJECT')}
        title="Từ chối tài khoản"
        description="Owner sẽ cần gửi lại thông tin tài khoản mới."
        confirmLabel="Từ chối"
        destructive
        loading={submitting}
      />
    </div>
  );
}
