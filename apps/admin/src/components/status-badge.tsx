'use client';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const STATUS_MAP: Record<string, { bg: string; text: string; label: string }> = {
  PENDING: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Chờ duyệt' },
  APPROVED: { bg: 'bg-green-50', text: 'text-green-700', label: 'Đã duyệt' },
  VERIFIED: { bg: 'bg-green-50', text: 'text-green-700', label: 'Đã xác minh' },
  ACTIVE: { bg: 'bg-green-50', text: 'text-green-700', label: 'Hoạt động' },
  REJECTED: { bg: 'bg-[#FFF0F3]', text: 'text-[#DF1C41]', label: 'Từ chối' },
  REVISION_REQUESTED: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'Yêu cầu bổ sung' },
  LOCKED: { bg: 'bg-[#EAF3FA]', text: 'text-[#4A6A8A]', label: 'Đã khóa' },
  RESOLVED: { bg: 'bg-green-50', text: 'text-green-700', label: 'Đã xử lý' },
  DISMISSED: { bg: 'bg-[#EAF3FA]', text: 'text-[#4A6A8A]', label: 'Đã bỏ qua' },
  PAUSED: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Tạm dừng' },
  EXPIRED: { bg: 'bg-[#EAF3FA]', text: 'text-[#4A6A8A]', label: 'Hết hạn' },
  // Payment & Booking specific
  COMPLETED: { bg: 'bg-green-50', text: 'text-green-700', label: 'Đã thanh toán' },
  PENDING_PAYMENT: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Chưa thanh toán' },
  FAILED: { bg: 'bg-[#FFF0F3]', text: 'text-[#DF1C41]', label: 'Huỷ' },
  CANCELLED: { bg: 'bg-[#FFF0F3]', text: 'text-[#DF1C41]', label: 'Đã huỷ' },
  CONFIRMED: { bg: 'bg-green-50', text: 'text-green-700', label: 'Đã xác nhận' },
  BRONZE: { bg: 'bg-amber-50', text: 'text-amber-800', label: 'BRONZE' },
  SILVER: { bg: 'bg-slate-100', text: 'text-slate-700', label: 'SILVER' },
  GOLD: { bg: 'bg-yellow-50', text: 'text-yellow-800', label: 'GOLD' },
  PLATINUM: { bg: 'bg-violet-50', text: 'text-violet-800', label: 'PLATINUM' },
  STARTER: { bg: 'bg-sky-50', text: 'text-sky-800', label: 'STARTER' },
  PARTNER: { bg: 'bg-indigo-50', text: 'text-indigo-800', label: 'PARTNER' },
  PREMIUM: { bg: 'bg-purple-50', text: 'text-purple-800', label: 'PREMIUM' },
  ELITE: { bg: 'bg-rose-50', text: 'text-rose-800', label: 'ELITE' },
};

const FALLBACK = { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Không rõ' };

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const config = STATUS_MAP[status] ?? FALLBACK;
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${padding} ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}
