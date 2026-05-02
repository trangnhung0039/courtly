'use client';

import { useEffect, useRef, useState } from 'react';
import { Tag, SpinnerGap, X, WarningCircle, CaretDown } from '@phosphor-icons/react'
import { api } from '@/lib/api';

interface VoucherResult {
  valid: boolean;
  code: string;
  name?: string;
  discountAmount: number;
  message: string;
}

interface VoucherInputProps {
  bookingId: string;
  onApply: (result: VoucherResult) => void;
  onRemove: () => void;
  applied: VoucherResult | null;
}

interface AvailableVoucher {
  code: string;
  name: string;
  description?: string | null;
  discount_amount: number;
  message: string;
}

export function VoucherInput({ bookingId, onApply, onRemove, applied }: VoucherInputProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [availableVouchers, setAvailableVouchers] = useState<AvailableVoucher[]>([]);

  useEffect(() => {
    let mounted = true;

    async function loadAvailableVouchers() {
      setLoadingOptions(true);
      try {
        const res = await api(`/api/v1/payments/${bookingId}/vouchers`);
        const json = await res.json();
        if (!mounted) return;
        setAvailableVouchers(json.data?.vouchers ?? []);
      } catch {
        if (!mounted) return;
        setAvailableVouchers([]);
      } finally {
        if (mounted) setLoadingOptions(false);
      }
    }

    loadAvailableVouchers();

    return () => {
      mounted = false;
    };
  }, [bookingId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleApply(nextCode = code) {
    const trimmed = nextCode.trim().toUpperCase();
    if (!trimmed) return;

    setLoading(true);
    setError('');

    try {
      const res = await api('/api/v1/payments/vouchers/validate', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed, booking_id: bookingId }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error?.message ?? 'Mã voucher không hợp lệ');
        setLoading(false);
        return;
      }

      const data = json.data;
      if (!data.valid) {
        setError(data.message);
        setLoading(false);
        return;
      }

      onApply({
        valid: true,
        code: data.code,
        name: data.name,
        discountAmount: data.discount_amount,
        message: data.message,
      });
      setCode(data.code);
      setOpen(false);
    } catch {
      setError('Đã xảy ra lỗi. Vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  }

  const filteredVouchers = availableVouchers.filter((voucher) => {
    const keyword = code.trim().toLowerCase();
    if (!keyword) return true;

    return (
      voucher.code.toLowerCase().includes(keyword)
      || voucher.name.toLowerCase().includes(keyword)
    );
  });

  function handleVoucherPick(voucherCode: string) {
    setCode(voucherCode);
    void handleApply(voucherCode);
  }

  if (applied) {
    return (
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Mã giảm giá</label>
        <div className="flex items-center gap-2 bg-success-light border border-success/20 rounded-xl px-3 py-2.5">
          <Tag size={16} className="text-success shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-sm font-medium text-success">{applied.code}</span>
            <span className="text-xs text-success/70 ml-2">{applied.message}</span>
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="shrink-0 w-6 h-6 rounded-full hover:bg-success/10 flex items-center justify-center transition-colors"
          >
            <X size={14} className="text-success" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-2 relative">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Mã giảm giá</label>
        <span className="text-xs text-grey-400">
          {loadingOptions ? 'Đang tải voucher…' : `${availableVouchers.length} voucher khả dụng`}
        </span>
      </div>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            value={code}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleApply();
              }
            }}
            placeholder="Nhập hoặc chọn voucher"
            className="min-w-0 w-full h-11 rounded-xl border border-grey-100 px-3 pr-9 text-sm outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-grey-400 hover:text-grey-600"
            aria-label="Mở danh sách voucher"
          >
            <CaretDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => { void handleApply(); }}
          disabled={!code.trim() || loading}
          className="h-11 px-3 rounded-xl bg-primary/10 text-sm font-medium text-primary hover:bg-primary/20 transition-colors disabled:text-grey-300 disabled:bg-grey-50 disabled:cursor-not-allowed shrink-0"
        >
          {loading ? <SpinnerGap className="w-4 h-4 animate-spin" /> : 'Áp dụng'}
        </button>
      </div>
      {open && (
        <div className="overflow-hidden rounded-xl border border-grey-100 bg-white shadow-lg">
          <div className="border-b border-grey-50 px-3 py-2 text-xs text-grey-400">
            Chọn nhanh voucher đang có hoặc tiếp tục nhập mã thủ công.
          </div>
          {loadingOptions ? (
            <div className="flex items-center gap-2 px-3 py-3 text-sm text-grey-500">
              <SpinnerGap className="w-4 h-4 animate-spin" />
              Đang tải danh sách voucher...
            </div>
          ) : filteredVouchers.length === 0 ? (
            <div className="px-3 py-3 text-sm text-grey-500">
              Không có voucher phù hợp cho booking này.
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto">
              {filteredVouchers.map((voucher) => (
                <button
                  key={voucher.code}
                  type="button"
                  onClick={() => handleVoucherPick(voucher.code)}
                  className="flex w-full flex-col gap-1 border-b border-grey-50 px-3 py-3 text-left last:border-b-0 hover:bg-grey-25"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-grey-900">
                        {voucher.code}
                      </p>
                      <p className="truncate text-xs text-grey-500">
                        {voucher.name}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-success">
                      -{voucher.discount_amount.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                  <p className="text-xs text-grey-500">{voucher.message}</p>
                  {voucher.description && (
                    <p className="line-clamp-2 text-xs text-grey-400">{voucher.description}</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {!loadingOptions && availableVouchers.length > 0 && (
        <p className="text-xs text-grey-400">
          Bạn hiện có {availableVouchers.length} voucher áp dụng được cho đơn này.
        </p>
      )}
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-error">
          <WarningCircle size={14} className="shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
