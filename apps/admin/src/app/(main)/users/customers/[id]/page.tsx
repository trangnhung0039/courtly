'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from '@/hooks/use-toast';

interface CustomerDetail {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: string;
  tier: string;
  lock_reason: string | null;
  created_at: string;
  customer_stats: {
    total_points: number;
    active_points: number;
    reputation_score: number;
    on_time_rate: number;
    cancellation_rate: number;
    total_completed: number;
    total_reviews: number;
  };
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function getInitials(name: string) {
  return name.split(' ').map((word) => word[0]).slice(0, 2).join('').toUpperCase();
}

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
    <div className="flex items-center gap-3 py-2.5 border-b border-[#EAF3FA] last:border-0">
      <span className="w-36 shrink-0 text-sm text-[#7393B0]">{label}</span>
      <span className="text-sm font-medium text-[#0F2854]">{value || '—'}</span>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#EAF3FA] bg-[#F8FBFE] p-4">
      <p className="text-xs uppercase tracking-wide text-[#7393B0]">{label}</p>
      <p className="mt-1 text-lg font-bold text-[#0F2854]">{value}</p>
    </div>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [lockReason, setLockReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchCustomer = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/customers/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCustomer(json.data);
    } catch {
      toast.error('Không thể tải thông tin khách hàng');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchCustomer();
  }, [fetchCustomer]);

  const doUnlock = useCallback(async () => {
    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/customers/${id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'unlock' }),
      });
      if (!res.ok) throw new Error();
      toast.success('Đã mở khóa tài khoản');
      setCustomer((prev) => (
        prev
          ? { ...prev, status: 'ACTIVE', lock_reason: null }
          : prev
      ));
    } catch {
      toast.error('Thao tác thất bại, vui lòng thử lại');
    } finally {
      setSubmitting(false);
      setUnlockDialogOpen(false);
    }
  }, [id]);

  const doLock = useCallback(async () => {
    const reason = lockReason.trim();
    if (!reason) {
      toast.error('Vui lòng nhập lý do khóa tài khoản');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/customers/${id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'lock', reason }),
      });
      if (!res.ok) throw new Error();
      toast.success('Đã khóa tài khoản');
      setCustomer((prev) => (
        prev
          ? { ...prev, status: 'LOCKED', lock_reason: reason }
          : prev
      ));
      setLockReason('');
    } catch {
      toast.error('Thao tác thất bại, vui lòng thử lại');
    } finally {
      setSubmitting(false);
      setLockDialogOpen(false);
    }
  }, [id, lockReason]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 rounded-xl bg-[#EAF3FA] w-52" />
        <div className="h-64 rounded-2xl bg-[#EAF3FA]" />
      </div>
    );
  }

  if (!customer) {
    return <p className="text-[#7393B0]">Không tìm thấy khách hàng</p>;
  }

  const isLocked = customer.status === 'LOCKED';

  return (
    <div className="space-y-6">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-[#7393B0] hover:text-[#0F2854] transition-colors"
      >
        <ArrowLeft size={16} />
        Quay lại
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2854]">Chi tiết khách hàng</h1>
          <p className="text-sm text-[#7393B0] mt-1">
            Theo dõi hạng, uy tín và lịch sử khóa tài khoản.
          </p>
        </div>
        <button
          onClick={() => (isLocked ? setUnlockDialogOpen(true) : setLockDialogOpen(true))}
          className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors ${
            isLocked
              ? 'bg-green-600 hover:bg-green-700'
              : 'bg-[#DF1C41] hover:bg-[#b81633]'
          }`}
        >
          {isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard title="Thông tin tài khoản">
          <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-full bg-[#D6E6F2] flex items-center justify-center text-xl font-bold text-[#4A6A8A]">
              {getInitials(customer.full_name)}
            </div>
            <div className="space-y-2">
              <p className="text-lg font-bold text-[#0F2854]">{customer.full_name}</p>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={customer.status} size="sm" />
                <StatusBadge status={customer.tier} size="sm" />
              </div>
            </div>
          </div>

          <InfoRow label="Email" value={customer.email} />
          <InfoRow label="Số điện thoại" value={customer.phone} />
          <InfoRow label="Ngày tạo" value={formatDate(customer.created_at)} />
          <InfoRow label="Lý do khóa" value={customer.lock_reason} />
        </SectionCard>

        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Uy tín"
            value={`${customer.customer_stats.reputation_score} điểm`}
          />
          <StatCard
            label="Điểm khả dụng"
            value={customer.customer_stats.active_points.toLocaleString('vi-VN')}
          />
          <StatCard
            label="Tổng booking"
            value={customer.customer_stats.total_completed.toLocaleString('vi-VN')}
          />
          <StatCard
            label="Đánh giá"
            value={customer.customer_stats.total_reviews.toLocaleString('vi-VN')}
          />
          <StatCard
            label="Điểm tích lũy"
            value={customer.customer_stats.total_points.toLocaleString('vi-VN')}
          />
          <StatCard
            label="Tỷ lệ đúng giờ"
            value={`${customer.customer_stats.on_time_rate.toFixed(1)}%`}
          />
          <StatCard
            label="Tỷ lệ hủy"
            value={`${customer.customer_stats.cancellation_rate.toFixed(1)}%`}
          />
          <StatCard label="Hạng thành viên" value={customer.tier} />
        </div>
      </div>

      <ConfirmDialog
        open={unlockDialogOpen}
        onClose={() => setUnlockDialogOpen(false)}
        onConfirm={doUnlock}
        title="Mở khóa tài khoản"
        description={`Bạn xác nhận mở khóa tài khoản của ${customer.full_name}?`}
        confirmLabel="Mở khóa"
        loading={submitting}
      />

      {lockDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30 transition-opacity"
            onClick={() => !submitting && setLockDialogOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-[#0F2854] mb-2">Khóa tài khoản</h2>
            <p className="text-sm text-[#4A6A8A] mb-4">
              Nhập lý do khóa để ghi nhận trong hồ sơ khách hàng.
            </p>
            <textarea
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="Lý do khóa..."
              rows={4}
              disabled={submitting}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#D6E6F2] mb-4 bg-[#F4F9FD]
                text-[#0F2854] outline-none resize-none focus:ring-2 focus:ring-[#4988C4]/30
                focus:border-[#4988C4]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setLockDialogOpen(false)}
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F4F9FD] text-[#0F2854]
                  border border-[#D6E6F2] hover:bg-[#EAF3FA] disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={doLock}
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#DF1C41]
                  hover:bg-[#b81633] disabled:opacity-50"
              >
                {submitting ? 'Đang xử lý...' : 'Khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
