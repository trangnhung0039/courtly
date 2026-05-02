'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Eye } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/money';

interface OwnerDetail {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  status: string;
  tier: string;
  subscription_plan: string;
  lock_reason: string | null;
  created_at: string;
  verification?: {
    id: string;
    status: string;
    created_at: string;
    reviewed_at: string | null;
  };
  owner_stats: {
    monthly_bookings: number;
    avg_rating: number;
    fill_rate: number;
    cancellation_rate: number;
    fee_percent: number;
    branch_count: number;
    court_count: number;
  };
  bank_account: {
    id: string;
    bank_name: string;
    account_number: string;
    account_holder: string;
    status: string;
  } | null;
  branches: {
    id: string;
    name: string;
    status: string;
    address: string | null;
    city: string | null;
    district: string | null;
    total_courts: number;
    total_bookings: number;
    avg_rating: number;
    created_at: string;
    courts: {
      id: string;
      name: string;
      court_type: string;
      surface_type: string;
      status: string;
      lock_reason: string | null;
    }[];
  }[];
  reviews: {
    id: string;
    rating: number;
    comment: string | null;
    is_hidden: boolean;
    created_at: string;
    branch: {
      id: string;
      name: string;
    };
    customer: {
      id: string;
      full_name: string;
      email: string;
    };
  }[];
  withdrawals: {
    id: string;
    amount: number;
    status: string;
    note: string | null;
    admin_note: string | null;
    created_at: string;
    reviewed_at: string | null;
    bank_account: {
      id: string;
      bank_name: string;
      account_number: string;
      account_holder: string;
      status: string;
    };
  }[];
}

function formatDate(iso?: string | null) {
  if (!iso) return '—';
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

function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

function getInitials(name: string) {
  return name.split(' ').map((word) => word[0]).slice(0, 2).join('').toUpperCase();
}

function buildAddress(branch: OwnerDetail['branches'][number]) {
  return [branch.address, branch.district, branch.city].filter(Boolean).join(', ') || '—';
}

function SectionCard({
  title,
  children,
  className = '',
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 ${className}`.trim()}>
      <h2 className="text-base font-semibold text-[#0F2854] mb-4">{title}</h2>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-[#EAF3FA] last:border-0">
      <span className="w-40 shrink-0 text-sm text-[#7393B0]">{label}</span>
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

export default function OwnerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [owner, setOwner] = useState<OwnerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingCourtId, setSubmittingCourtId] = useState<string | null>(null);
  const [submittingReviewId, setSubmittingReviewId] = useState<string | null>(null);
  const [courtToLock, setCourtToLock] = useState<{ id: string; name: string } | null>(null);
  const [lockReason, setLockReason] = useState('');

  const fetchOwner = useCallback(async () => {
    try {
      const res = await api(`/api/v1/admin/owners/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setOwner(json.data);
    } catch {
      toast.error('Không thể tải thông tin chủ sân');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchOwner();
  }, [fetchOwner]);

  const toggleCourt = useCallback(async (courtId: string, action: 'lock' | 'unlock', reason?: string) => {
    setSubmittingCourtId(courtId);
    try {
      const res = await api(`/api/v1/admin/courts/${courtId}/lock`, {
        method: 'PATCH',
        body: JSON.stringify(
          action === 'lock'
            ? { action, reason }
            : { action },
        ),
      });
      if (!res.ok) throw new Error();
      toast.success(action === 'lock' ? 'Đã khóa sân' : 'Đã mở khóa sân');
      await fetchOwner();
    } catch {
      toast.error('Không thể cập nhật trạng thái sân');
    } finally {
      setSubmittingCourtId(null);
    }
  }, [fetchOwner]);

  const toggleReview = useCallback(async (reviewId: string, action: 'hide' | 'unhide') => {
    setSubmittingReviewId(reviewId);
    try {
      const res = await api(`/api/v1/admin/reviews/${reviewId}/hide`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error();
      toast.success(action === 'hide' ? 'Đã ẩn đánh giá' : 'Đã hiển thị lại đánh giá');
      await fetchOwner();
    } catch {
      toast.error('Không thể cập nhật đánh giá');
    } finally {
      setSubmittingReviewId(null);
    }
  }, [fetchOwner]);

  const confirmLockCourt = useCallback(async () => {
    const reason = lockReason.trim();
    if (!courtToLock || !reason) {
      toast.error('Vui lòng nhập lý do khóa sân');
      return;
    }

    await toggleCourt(courtToLock.id, 'lock', reason);
    setCourtToLock(null);
    setLockReason('');
  }, [courtToLock, lockReason, toggleCourt]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 rounded-xl bg-[#EAF3FA] w-48" />
        <div className="h-64 rounded-2xl bg-[#EAF3FA]" />
      </div>
    );
  }

  if (!owner) {
    return <p className="text-[#7393B0]">Không tìm thấy chủ sân</p>;
  }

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
        <h1 className="text-2xl font-bold text-[#0F2854]">Chi tiết chủ sân</h1>
        <p className="text-sm text-[#7393B0] mt-1">
          Theo dõi hạng, cơ sở, sân, đánh giá và lịch sử giải ngân tại một nơi.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard title="Thông tin chủ sân">
          <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-full bg-[#D6E6F2] flex items-center justify-center text-xl font-bold text-[#4A6A8A]">
              {getInitials(owner.full_name)}
            </div>
            <div className="space-y-2">
              <p className="text-lg font-bold text-[#0F2854]">{owner.full_name}</p>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={owner.status} size="sm" />
                <StatusBadge status={owner.tier} size="sm" />
              </div>
            </div>
          </div>

          <InfoRow label="Email" value={owner.email} />
          <InfoRow label="Số điện thoại" value={owner.phone} />
          <InfoRow label="Ngày tạo" value={formatDate(owner.created_at)} />
          <InfoRow label="Gói hiện tại" value={owner.subscription_plan} />
          <InfoRow label="Lý do khóa" value={owner.lock_reason} />
        </SectionCard>

        <SectionCard title="Thống kê owner" className="xl:col-span-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Cơ sở"
              value={owner.owner_stats.branch_count.toLocaleString('vi-VN')}
            />
            <StatCard
              label="Số sân"
              value={owner.owner_stats.court_count.toLocaleString('vi-VN')}
            />
            <StatCard
              label="Booking tháng"
              value={owner.owner_stats.monthly_bookings.toLocaleString('vi-VN')}
            />
            <StatCard
              label="Đánh giá TB"
              value={owner.owner_stats.avg_rating.toFixed(1)}
            />
            <StatCard
              label="Tỷ lệ lấp đầy"
              value={`${owner.owner_stats.fill_rate.toFixed(1)}%`}
            />
            <StatCard
              label="Tỷ lệ hủy"
              value={`${owner.owner_stats.cancellation_rate.toFixed(1)}%`}
            />
            <StatCard
              label="Phí nền tảng"
              value={`${owner.owner_stats.fee_percent.toFixed(1)}%`}
            />
            <StatCard label="Hạng owner" value={owner.tier} />
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard title="Hồ sơ xác minh">
          {owner.verification ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#7393B0]">Trạng thái</span>
                <StatusBadge status={owner.verification.status} size="sm" />
              </div>
              <InfoRow label="Ngày nộp" value={formatDate(owner.verification.created_at)} />
              <InfoRow label="Ngày duyệt" value={formatDate(owner.verification.reviewed_at)} />
              <Link
                href={`/approvals/owners/${owner.verification.id}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4988C4]
                  hover:text-[#1C4D8D] transition-colors pt-2"
              >
                <Eye size={14} />
                Xem hồ sơ xác minh
              </Link>
            </div>
          ) : (
            <p className="text-sm text-[#7393B0]">Chủ sân chưa nộp hồ sơ xác minh.</p>
          )}
        </SectionCard>

        <SectionCard title="Tài khoản ngân hàng" className="xl:col-span-2">
          {owner.bank_account ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoRow label="Ngân hàng" value={owner.bank_account.bank_name} />
              <InfoRow label="Chủ tài khoản" value={owner.bank_account.account_holder} />
              <InfoRow label="Số tài khoản" value={owner.bank_account.account_number} />
              <div className="flex items-center gap-3 py-2.5">
                <span className="w-40 shrink-0 text-sm text-[#7393B0]">Trạng thái</span>
                <StatusBadge status={owner.bank_account.status} size="sm" />
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#7393B0]">Chưa có tài khoản ngân hàng.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Cơ sở và sân">
        {owner.branches.length === 0 ? (
          <p className="text-sm text-[#7393B0]">Chủ sân chưa có cơ sở nào.</p>
        ) : (
          <div className="space-y-5">
            {owner.branches.map((branch) => (
              <div key={branch.id} className="rounded-2xl border border-[#EAF3FA] overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 bg-[#F8FBFE] px-5 py-4 border-b border-[#EAF3FA]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-[#0F2854]">{branch.name}</p>
                      <StatusBadge status={branch.status} size="sm" />
                    </div>
                    <p className="text-sm text-[#7393B0] mt-1">{buildAddress(branch)}</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-[#7393B0]">Số sân</p>
                      <p className="font-semibold text-[#0F2854]">{branch.total_courts}</p>
                    </div>
                    <div>
                      <p className="text-[#7393B0]">Booking</p>
                      <p className="font-semibold text-[#0F2854]">{branch.total_bookings}</p>
                    </div>
                    <div>
                      <p className="text-[#7393B0]">Đánh giá</p>
                      <p className="font-semibold text-[#0F2854]">{branch.avg_rating.toFixed(1)}</p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-white text-left text-xs uppercase tracking-wide text-[#7393B0]">
                        <th className="px-5 py-3">Sân</th>
                        <th className="px-5 py-3">Loại</th>
                        <th className="px-5 py-3">Trạng thái</th>
                        <th className="px-5 py-3">Lý do khóa</th>
                        <th className="px-5 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAF3FA]">
                      {branch.courts.map((court) => (
                        <tr key={court.id}>
                          <td className="px-5 py-3 font-medium text-[#0F2854]">{court.name}</td>
                          <td className="px-5 py-3 text-[#4A6A8A]">
                            {court.court_type} · {court.surface_type}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={court.status} size="sm" />
                          </td>
                          <td className="px-5 py-3 text-[#4A6A8A]">{court.lock_reason || '—'}</td>
                          <td className="px-5 py-3 text-right">
                            {court.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCourtToLock({ id: court.id, name: court.name });
                                  setLockReason('');
                                }}
                                disabled={submittingCourtId === court.id}
                                className="text-sm font-medium text-[#DF1C41] hover:text-[#b81633] disabled:opacity-50"
                              >
                                Khóa sân
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void toggleCourt(court.id, 'unlock')}
                                disabled={submittingCourtId === court.id}
                                className="text-sm font-medium text-green-700 hover:text-green-800 disabled:opacity-50"
                              >
                                Mở khóa
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Đánh giá tại mục quản lý chủ sân">
        {owner.reviews.length === 0 ? (
          <p className="text-sm text-[#7393B0]">Chưa có đánh giá nào cho chủ sân này.</p>
        ) : (
          <div className="space-y-4">
            {owner.reviews.map((review) => (
              <div key={review.id} className="rounded-2xl border border-[#EAF3FA] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#0F2854]">{review.customer.full_name}</p>
                      <span className="text-sm text-[#C58A00]">{'★'.repeat(review.rating)}</span>
                      {review.is_hidden && (
                        <span className="inline-flex rounded-full bg-[#FFF0F3] px-2 py-0.5 text-xs font-medium text-[#DF1C41]">
                          Đang ẩn
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#7393B0] mt-1">
                      {review.customer.email} · {review.branch.name} · {formatDateTime(review.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleReview(review.id, review.is_hidden ? 'unhide' : 'hide')}
                    disabled={submittingReviewId === review.id}
                    className={`text-sm font-medium ${
                      review.is_hidden
                        ? 'text-[#4988C4] hover:text-[#1C4D8D]'
                        : 'text-[#DF1C41] hover:text-[#b81633]'
                    } disabled:opacity-50`}
                  >
                    {review.is_hidden ? 'Hiện đánh giá' : 'Ẩn đánh giá'}
                  </button>
                </div>
                <p className="text-sm text-[#4A6A8A] mt-3">{review.comment || 'Không có nội dung đánh giá.'}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Lịch sử giải ngân / rút tiền">
        {owner.withdrawals.length === 0 ? (
          <p className="text-sm text-[#7393B0]">Chưa có yêu cầu giải ngân nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FBFE] text-left text-xs uppercase tracking-wide text-[#7393B0]">
                  <th className="px-4 py-3">Số tiền</th>
                  <th className="px-4 py-3">Ngân hàng</th>
                  <th className="px-4 py-3">Ghi chú</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Tạo lúc</th>
                  <th className="px-4 py-3">Duyệt lúc</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAF3FA]">
                {owner.withdrawals.map((withdrawal) => (
                  <tr key={withdrawal.id}>
                    <td className="px-4 py-3 font-semibold text-[#0F2854]">
                      {formatVnd(withdrawal.amount)}
                    </td>
                    <td className="px-4 py-3 text-[#4A6A8A]">
                      {withdrawal.bank_account.bank_name}
                      <div className="text-xs text-[#7393B0]">{withdrawal.bank_account.account_number}</div>
                    </td>
                    <td className="px-4 py-3 text-[#4A6A8A]">{withdrawal.note || withdrawal.admin_note || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={withdrawal.status} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-[#4A6A8A]">{formatDateTime(withdrawal.created_at)}</td>
                    <td className="px-4 py-3 text-[#4A6A8A]">{formatDateTime(withdrawal.reviewed_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/finance/withdrawals/${withdrawal.id}`}
                        className="text-sm font-medium text-[#4988C4] hover:text-[#1C4D8D]"
                      >
                        Xem
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {courtToLock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30"
            onClick={() => {
              if (!submittingCourtId) {
                setCourtToLock(null);
                setLockReason('');
              }
            }}
          />
          <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-[#0F2854] mb-2">Khóa sân {courtToLock.name}</h2>
            <p className="text-sm text-[#4A6A8A] mb-4">
              Nhập lý do để chủ sân nhìn thấy ngay trong phần quản lý cơ sở.
            </p>
            <textarea
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="Lý do khóa sân..."
              rows={4}
              disabled={submittingCourtId === courtToLock.id}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E6F2] bg-[#F4F9FD] text-sm
                text-[#0F2854] outline-none resize-none focus:ring-2 focus:ring-[#4988C4]/30
                focus:border-[#4988C4]"
            />
            <div className="flex justify-end gap-3 mt-4">
              <button
                type="button"
                onClick={() => {
                  setCourtToLock(null);
                  setLockReason('');
                }}
                disabled={submittingCourtId === courtToLock.id}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F4F9FD] text-[#0F2854]
                  border border-[#D6E6F2] hover:bg-[#EAF3FA] disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void confirmLockCourt()}
                disabled={submittingCourtId === courtToLock.id}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#DF1C41]
                  hover:bg-[#b81633] disabled:opacity-50"
              >
                {submittingCourtId === courtToLock.id ? 'Đang xử lý...' : 'Khóa sân'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
