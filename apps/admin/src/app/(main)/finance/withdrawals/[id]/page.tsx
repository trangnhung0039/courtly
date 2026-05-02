'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/money';

interface WithdrawalDetail {
  id: string;
  amount: number;
  status: string;
  note: string | null;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  owner: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    tier: string;
    subscription_plan: string;
    fee_percent: number;
  };
  bank_account: {
    id: string;
    bank_name: string;
    account_number: string;
    account_holder: string;
    status: string;
  };
  reviewer: {
    id: string;
    full_name: string;
    email: string;
  } | null;
}

type DialogType = 'approve' | 'reject' | null;

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6">
      <h2 className="text-base font-semibold text-[#0F2854] mb-4">{title}</h2>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex gap-3 py-2.5 border-b border-[#EAF3FA] last:border-0">
      <span className="w-40 shrink-0 text-sm text-[#7393B0]">{label}</span>
      <span className="text-sm font-medium text-[#0F2854]">{value || '—'}</span>
    </div>
  );
}

function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

export default function WithdrawalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [detail, setDetail] = useState<WithdrawalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<DialogType>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/finance/withdrawals/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setDetail(json.data);
      setNote(json.data.admin_note ?? '');
    } catch {
      toast.error('Không thể tải chi tiết yêu cầu rút tiền');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  const submitReview = useCallback(async (action: 'APPROVE' | 'REJECT') => {
    if (action === 'REJECT' && !note.trim()) {
      toast.error('Vui lòng nhập ghi chú khi từ chối');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/finance/withdrawals/${id}`, {
        method: 'POST',
        body: JSON.stringify({ action, note: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error();
      toast.success(action === 'APPROVE' ? 'Đã duyệt yêu cầu rút tiền' : 'Đã từ chối yêu cầu rút tiền');
      router.push('/finance/withdrawals');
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
        <div className="h-8 rounded-xl bg-[#EAF3FA] w-56" />
        <div className="h-56 rounded-2xl bg-[#EAF3FA]" />
      </div>
    );
  }

  if (!detail) {
    return <p className="text-[#7393B0]">Không tìm thấy yêu cầu rút tiền</p>;
  }

  const isPending = detail.status === 'PENDING';

  return (
    <div className="space-y-6">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-[#7393B0] hover:text-[#0F2854] transition-colors"
      >
        <ArrowLeft size={16} />
        Quay lại
      </button>

      <div>
        <h1 className="text-2xl font-bold text-[#0F2854]">Chi tiết yêu cầu rút tiền</h1>
        <p className="text-sm text-[#7393B0] mt-1">
          Kiểm tra thông tin owner, tài khoản nhận tiền và ghi chú xử lý.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Thông tin yêu cầu">
            <InfoRow label="Số tiền" value={formatVnd(detail.amount)} />
            <InfoRow label="Ghi chú chủ sân" value={detail.note} />
            <InfoRow label="Ngày tạo" value={formatDateTime(detail.created_at)} />
            <InfoRow label="Ngày duyệt" value={formatDateTime(detail.reviewed_at)} />
          </SectionCard>

          <SectionCard title="Thông tin chủ sân">
            <InfoRow label="Họ tên" value={detail.owner.full_name} />
            <InfoRow label="Email" value={detail.owner.email} />
            <InfoRow label="Số điện thoại" value={detail.owner.phone} />
            <div className="flex items-center gap-3 py-2.5 border-b border-[#EAF3FA]">
              <span className="w-40 shrink-0 text-sm text-[#7393B0]">Hạng owner</span>
              <StatusBadge status={detail.owner.tier} size="sm" />
            </div>
            <InfoRow label="Gói hiện tại" value={detail.owner.subscription_plan} />
            <InfoRow label="Phí nền tảng" value={`${detail.owner.fee_percent.toFixed(1)}%`} />
          </SectionCard>

          <SectionCard title="Tài khoản nhận tiền">
            <InfoRow label="Ngân hàng" value={detail.bank_account.bank_name} />
            <InfoRow label="Chủ tài khoản" value={detail.bank_account.account_holder} />
            <InfoRow label="Số tài khoản" value={detail.bank_account.account_number} />
            <div className="flex items-center gap-3 py-2.5">
              <span className="w-40 shrink-0 text-sm text-[#7393B0]">Trạng thái</span>
              <StatusBadge status={detail.bank_account.status} size="sm" />
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Trạng thái xử lý">
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[#7393B0] mb-1.5">Trạng thái hiện tại</p>
                <StatusBadge status={detail.status} />
              </div>
              <div>
                <label className="text-xs text-[#7393B0] block mb-1.5">Ghi chú admin</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={5}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#D6E6F2] bg-[#F4F9FD]
                    text-[#0F2854] outline-none resize-none focus:ring-2 focus:ring-[#4988C4]/30
                    focus:border-[#4988C4]"
                  placeholder="Ghi chú xử lý..."
                />
              </div>
              {detail.reviewer && (
                <div className="rounded-xl bg-[#F8FBFE] border border-[#EAF3FA] p-3">
                  <p className="text-xs uppercase tracking-wide text-[#7393B0]">Người duyệt</p>
                  <p className="text-sm font-semibold text-[#0F2854] mt-1">{detail.reviewer.full_name}</p>
                  <p className="text-xs text-[#7393B0] mt-1">{detail.reviewer.email}</p>
                </div>
              )}
              {isPending && (
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDialog('approve')}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 transition-colors"
                  >
                    Duyệt giải ngân
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog('reject')}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-[#DF1C41] hover:bg-[#b81633] transition-colors"
                  >
                    Từ chối yêu cầu
                  </button>
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('APPROVE')}
        title="Duyệt yêu cầu rút tiền"
        description="Xác nhận giải ngân cho chủ sân bằng tài khoản ngân hàng đã chọn."
        confirmLabel="Duyệt"
        loading={submitting}
      />

      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        onConfirm={() => submitReview('REJECT')}
        title="Từ chối yêu cầu rút tiền"
        description="Số dư giữ lại sẽ được hoàn trả về ví của chủ sân."
        confirmLabel="Từ chối"
        destructive
        loading={submitting}
      />
    </div>
  );
}
