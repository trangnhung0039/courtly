'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, CheckCircle, XCircle, PencilSimple, SpinnerGap, ArrowRight, ClipboardText } from '@phosphor-icons/react'
import { api } from '@/lib/api';

const POLL_INTERVAL_MS = 30_000;

type VerificationStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVISION_REQUESTED';

interface Verification {
  id: string;
  status: VerificationStatus;
  admin_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

interface StatusConfig {
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  label: string;
}

const STATUS_CONFIG: Record<VerificationStatus, StatusConfig> = {
  PENDING: {
    icon: <Clock size={48} weight="fill" />,
    bgColor: 'bg-amber-50',
    textColor: 'text-amber-600',
    label: 'Đang chờ xét duyệt',
  },
  APPROVED: {
    icon: <CheckCircle size={48} weight="fill" />,
    bgColor: 'bg-green-50',
    textColor: 'text-green-600',
    label: 'Đã được duyệt',
  },
  REJECTED: {
    icon: <XCircle size={48} weight="fill" />,
    bgColor: 'bg-error-light',
    textColor: 'text-error',
    label: 'Hồ sơ bị từ chối',
  },
  REVISION_REQUESTED: {
    icon: <PencilSimple size={48} weight="fill" />,
    bgColor: 'bg-primary-light/30',
    textColor: 'text-primary',
    label: 'Cần bổ sung thông tin',
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function VerificationStatusPage() {
  const router = useRouter();
  const [verification, setVerification] = useState<Verification | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api('/api/v1/owner/verification');

      if (res.status === 404) {
        setNotFound(true);
        setVerification(null);
        return;
      }

      if (res.ok) {
        const json = await res.json();
        setVerification(json.data);
        setNotFound(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();

    pollRef.current = setInterval(() => {
      void fetchStatus();
    }, POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchStatus]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (notFound || !verification) {
    return (
      <div className="max-w-lg mx-auto flex flex-col items-center gap-6 py-16">
        <div className="w-20 h-20 rounded-2xl bg-grey-50 flex items-center justify-center">
          <ClipboardText size={40} className="text-grey-400" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-grey-900">Chưa có hồ sơ xác minh</h2>
          <p className="text-sm text-grey-400 mt-2">
            Nộp hồ sơ để bắt đầu nhận đặt sân trên Courtly
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/verification')}
          className="bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold px-6 transition-colors flex items-center gap-2"
        >
          Nộp hồ sơ xác minh
          <ArrowRight size={18} />
        </button>
      </div>
    );
  }

  const config = STATUS_CONFIG[verification.status];

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-grey-900">Trạng thái hồ sơ</h1>
        <p className="text-sm text-grey-400 mt-1">Cập nhật tự động mỗi 30 giây</p>
      </div>

      {/* Status Card */}
      <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-8 flex flex-col items-center gap-4 text-center">
        <div className={`w-20 h-20 rounded-2xl ${config.bgColor} flex items-center justify-center`}>
          <span className={config.textColor}>{config.icon}</span>
        </div>
        <div>
          <p className={`text-xl font-bold ${config.textColor}`}>{config.label}</p>
          {verification.status === 'PENDING' && (
            <p className="text-sm text-grey-400 mt-1">
              Hồ sơ đang được kiểm duyệt. Vui lòng chờ trong 1–3 ngày làm việc.
            </p>
          )}
          {verification.status === 'REJECTED' && (
            <p className="text-sm text-grey-400 mt-1">
              Hồ sơ không đạt yêu cầu. Vui lòng liên hệ hỗ trợ để biết thêm chi tiết.
            </p>
          )}
          {verification.status === 'REVISION_REQUESTED' && (
            <p className="text-sm text-grey-400 mt-1">
              Admin yêu cầu bổ sung thông tin. Vui lòng chỉnh sửa và nộp lại.
            </p>
          )}
          {verification.status === 'APPROVED' && (
            <p className="text-sm text-grey-400 mt-1">
              Cơ sở đã được xác minh. Bạn có thể bắt đầu nhận đặt sân.
            </p>
          )}
        </div>
      </div>

      {/* Admin Note */}
      {verification.admin_note && (
        <div className="bg-grey-25 rounded-xl border border-grey-100 p-4 flex flex-col gap-1.5">
          <p className="text-xs font-bold text-grey-400 uppercase tracking-wide">
            Ghi chú từ admin
          </p>
          <p className="text-sm text-grey-900">{verification.admin_note}</p>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5 flex flex-col gap-3">
        <p className="text-xs font-bold text-grey-400 uppercase tracking-wide">Lịch sử</p>
        <TimelineRow
          label="Ngày nộp hồ sơ"
          value={formatDate(verification.submitted_at)}
        />
        {verification.reviewed_at && (
          <TimelineRow
            label="Ngày xét duyệt"
            value={formatDate(verification.reviewed_at)}
          />
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-3">
        {verification.status === 'REVISION_REQUESTED' && (
          <button
            type="button"
            onClick={() => router.push('/verification')}
            className="w-full bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
          >
            <PencilSimple size={18} />
            Chỉnh sửa hồ sơ
          </button>
        )}
        {verification.status === 'APPROVED' && (
          <button
            type="button"
            onClick={() => router.push('/dashboard')}
            className="w-full bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
          >
            Vào trang quản lý
            <ArrowRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

function TimelineRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-grey-400">{label}</span>
      <span className="text-grey-900 font-medium">{value}</span>
    </div>
  );
}
