'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';

export type ReportReason = 'WRONG_INFO' | 'LOW_QUALITY' | 'INAPPROPRIATE' | 'OTHER';

const REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: 'WRONG_INFO', label: 'Thông tin sai lệch' },
  { value: 'LOW_QUALITY', label: 'Chất lượng sân / dịch vụ kém' },
  { value: 'INAPPROPRIATE', label: 'Hành vi / nội dung không phù hợp' },
  { value: 'OTHER', label: 'Khác' },
];

const SUCCESS_COPY = 'Báo cáo đã được gửi đến quản trị viên để xem xét';

export interface BranchReportDialogProps {
  branchId: string;
  branchName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (message: string) => void;
}

export function BranchReportDialog({
  branchId,
  branchName,
  open,
  onOpenChange,
  onSuccess,
}: BranchReportDialogProps) {
  const [reason, setReason] = useState<ReportReason>('WRONG_INFO');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setReason('WRONG_INFO');
      setDescription('');
      setFormError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onOpenChange(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onOpenChange]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const trimmed = description.trim();
      const res = await api('/api/v1/reports', {
        method: 'POST',
        body: JSON.stringify({
          branch_id: branchId,
          reason,
          ...(trimmed ? { description: trimmed } : {}),
        }),
      });
      let json: { error?: { code?: string; message?: string }; data?: { message?: string } } = {};
      try {
        json = await res.json();
      } catch {
        /* empty */
      }
      if (!res.ok) {
        const msg =
          json.error?.message ||
          (res.status === 401
            ? 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'
            : 'Không gửi được báo cáo. Vui lòng thử lại.');
        setFormError(msg);
        return;
      }
      const msg = json.data?.message || SUCCESS_COPY;
      onOpenChange(false);
      onSuccess?.(msg);
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto overscroll-none p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="branch-report-dialog-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-grey-900/40 backdrop-blur-sm"
        onClick={() => !submitting && onOpenChange(false)}
        aria-label="Đóng"
      />
      <div
        className="relative w-full max-w-md rounded-2xl border border-white/30 bg-white/90 backdrop-blur-xl shadow-lg p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="branch-report-dialog-title" className="text-lg font-bold text-grey-900 tracking-tight pr-8">
          Báo cáo cơ sở
        </h2>
        <p className="text-sm text-grey-500 mt-1 mb-5">{branchName}</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-grey-400">Lý do</span>
            <div className="flex flex-col gap-2">
              {REASON_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-start gap-3 cursor-pointer rounded-xl border border-grey-100 px-3 py-2.5 has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={opt.value}
                    checked={reason === opt.value}
                    onChange={() => setReason(opt.value)}
                    className="mt-1 size-4 shrink-0 accent-primary"
                  />
                  <span className="text-sm text-grey-700">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-description" className="text-sm font-medium text-grey-400">
              Mô tả thêm (không bắt buộc)
            </label>
            <textarea
              id="report-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Mô tả ngắn gọn để quản trị viên xử lý…"
              className="w-full rounded-xl border border-grey-100 bg-white px-3 py-2.5 text-sm text-grey-900 placeholder:text-grey-400 resize-y min-h-[100px] focus:outline-none focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_#fff,0_0_0_1px_#4988C4]"
            />
            <span className="text-xs text-grey-400 text-right">{description.length}/1000</span>
          </div>

          {formError && (
            <p className="text-sm text-red" role="alert">
              {formError}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-1">
            <button
              type="button"
              onClick={() => !submitting && onOpenChange(false)}
              className="h-11 rounded-[14px] border border-grey-100 bg-white text-sm font-bold text-grey-700 shadow-xs hover:bg-grey-50 transition-colors disabled:opacity-50 sm:px-5"
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-[14px] bg-primary text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary-pressed transition-colors disabled:opacity-60 min-w-[140px]"
            >
              {submitting ? <SpinnerGap className="w-5 h-5 animate-spin" /> : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
