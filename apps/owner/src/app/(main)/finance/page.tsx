'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CurrencyDollar, CalendarDots, ArrowDown, CreditCard, Wallet, Bank, ChartBar, ArrowRight, SpinnerGap } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { formatDateLocalYMD } from '@/lib/date';
import { toast } from '@/hooks/use-toast';

interface FinanceSummary {
  total_revenue: number;
  total_bookings: number;
  platform_fee: number;
  payment_fee: number;
  net_revenue: number;
}

interface FinanceReport {
  summary: FinanceSummary;
  by_branch: unknown[];
}

interface WalletTransaction {
  id: string;
  type: 'BOOKING_EARNING' | 'WITHDRAWAL_REQUEST' | 'WITHDRAWAL_REJECT';
  amount: number;
  note: string | null;
  created_at: string;
}

interface WalletData {
  available_balance: number;
  pending_withdrawal: number;
  total_earned: number;
  total_withdrawn_or_locked: number;
  transactions: WalletTransaction[];
}

interface WithdrawalItem {
  id: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  note: string | null;
  created_at: string;
}

function formatVND(amount: number): string {
  return amount.toLocaleString('vi-VN') + ' đ';
}

function StatCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  highlighted,
  staggerIndex,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  highlighted?: boolean;
  staggerIndex: number;
}) {
  return (
    <div
      className={`
        bg-white rounded-2xl border border-grey-100
        shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]
        p-5 flex flex-col gap-3 animate-stagger-in
        ${highlighted ? 'col-span-2 sm:col-span-1 ring-1 ring-emerald-200' : ''}
      `}
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ backgroundColor: iconBg }}
      >
        <span style={{ color: iconColor }}>{icon}</span>
      </div>
      <div>
        <p className="text-sm text-grey-400">{label}</p>
        <p className={`font-bold ${highlighted ? 'text-2xl' : 'text-xl'} text-grey-900`}>
          {value}
        </p>
      </div>
    </div>
  );
}

function QuickLinkCard({
  href,
  icon,
  title,
  description,
  staggerIndex,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  staggerIndex: number;
}) {
  return (
    <Link
      href={href}
      className="
        bg-white rounded-2xl border border-grey-100
        shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]
        p-5 flex items-center gap-4
        hover:border-primary/30 hover:shadow-lg
        transition-all duration-200 animate-stagger-in
      "
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
    >
      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
        <span className="text-primary">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-grey-900">{title}</p>
        <p className="text-sm text-grey-400">{description}</p>
      </div>
      <ArrowRight size={20} className="text-grey-400 shrink-0" />
    </Link>
  );
}

export default function FinancePage() {
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [loading, setLoading] = useState(true);

  async function fetchFinance() {
    try {
      const now = new Date();
      const from = formatDateLocalYMD(
        new Date(now.getFullYear(), now.getMonth(), 1),
      );
      const to = formatDateLocalYMD(now);
      const [reportRes, walletRes, withdrawalRes] = await Promise.all([
        api(`/api/v1/owner/finance/report?from=${from}&to=${to}`),
        api('/api/v1/owner/finance/wallet'),
        api('/api/v1/owner/finance/withdrawals'),
      ]);
      const [reportJson, walletJson, withdrawalJson] = await Promise.all([
        reportRes.json(),
        walletRes.json(),
        withdrawalRes.json(),
      ]);

      if (reportRes.ok) {
        setReport(reportJson.data);
      } else {
        toast.error(reportJson.error?.message || 'Không thể tải dữ liệu tài chính');
      }

      if (walletRes.ok) {
        setWallet(walletJson.data);
      } else {
        toast.error(walletJson.error?.message || 'Không thể tải số dư');
      }

      if (withdrawalRes.ok) {
        setWithdrawals(withdrawalJson.data.withdrawals || []);
      } else {
        toast.error(withdrawalJson.error?.message || 'Không thể tải yêu cầu rút tiền');
      }
    } catch {
      toast.error('Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchFinance();
  }, []);

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(withdrawAmount);

    if (!Number.isInteger(amount) || amount < 1000) {
      toast.error('Số tiền rút tối thiểu là 1.000đ');
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const res = await api('/api/v1/owner/finance/withdrawals', {
        method: 'POST',
        body: JSON.stringify({
          amount,
          note: withdrawNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Không thể gửi yêu cầu rút tiền');
      }
      toast.success('Đã gửi yêu cầu rút tiền');
      setWithdrawAmount('');
      setWithdrawNote('');
      await fetchFinance();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể gửi yêu cầu rút tiền');
    } finally {
      setSubmittingWithdraw(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  const summary = report?.summary;

  return (
    <div className="space-y-8">
      <section
        className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10 animate-stagger-in"
        style={{ '--stagger-index': 0 } as React.CSSProperties}
      >
        <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Finance overview
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Theo dõi dòng tiền, số dư và các thao tác tài chính của sân trong một nơi
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
              Xem doanh thu tháng này, kiểm tra ví khả dụng, gửi yêu cầu rút tiền và truy cập nhanh tới ngân hàng, báo cáo và gói phí.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Doanh thu ròng</p>
              <p className="mt-1 break-words text-sm font-semibold text-grey-900">
                {formatVND(summary?.net_revenue ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Ví khả dụng</p>
              <p className="mt-1 break-words text-sm font-semibold text-grey-900">
                {formatVND(wallet?.available_balance ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Đang chờ rút</p>
              <p className="mt-1 break-words text-sm font-semibold text-grey-900">
                {formatVND(wallet?.pending_withdrawal ?? 0)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <StatCard
          icon={<CurrencyDollar size={20} weight="bold" />}
          iconBg="rgba(16,185,129,0.1)"
          iconColor="#10b981"
          label="Tổng doanh thu"
          value={formatVND(summary?.total_revenue ?? 0)}
          staggerIndex={1}
        />
        <StatCard
          icon={<CalendarDots size={20} weight="bold" />}
          iconBg="rgba(73,136,196,0.1)"
          iconColor="#4988C4"
          label="Lượt đặt sân"
          value={String(summary?.total_bookings ?? 0)}
          staggerIndex={2}
        />
        <StatCard
          icon={<ArrowDown size={20} weight="bold" />}
          iconBg="rgba(245,158,11,0.1)"
          iconColor="#f59e0b"
          label="Phí nền tảng"
          value={`-${formatVND(summary?.platform_fee ?? 0)}`}
          staggerIndex={3}
        />
        <StatCard
          icon={<CreditCard size={20} weight="bold" />}
          iconBg="rgba(249,115,22,0.1)"
          iconColor="#f97316"
          label="Phí thanh toán"
          value={`-${formatVND(summary?.payment_fee ?? 0)}`}
          staggerIndex={4}
        />
        <StatCard
          icon={<Wallet size={20} weight="bold" />}
          iconBg="rgba(5,150,105,0.1)"
          iconColor="#059669"
          label="Doanh thu ròng"
          value={formatVND(summary?.net_revenue ?? 0)}
          highlighted
          staggerIndex={5}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#0F2854_0%,#1C4D8D_55%,#4988C4_100%)] p-6 text-white shadow-[0_8px_32px_-1px_rgba(0,0,0,0.08)] animate-stagger-in"
          style={{ '--stagger-index': 6 } as React.CSSProperties}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">Wallet balance</p>
          <h2 className="mt-3 text-lg font-bold">Số dư khả dụng</h2>
          <p className="mt-2 break-words text-3xl font-bold leading-tight text-white md:text-4xl">
            {formatVND(wallet?.available_balance ?? 0)}
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-white/60">Tổng tiền đã cộng</p>
              <p className="mt-1 break-words text-sm font-semibold text-white">
                {formatVND(wallet?.total_earned ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-white/60">Đang chờ rút</p>
              <p className="mt-1 break-words text-sm font-semibold text-white">
                {formatVND(wallet?.pending_withdrawal ?? 0)}
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleWithdrawSubmit}
          className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 animate-stagger-in"
          style={{ '--stagger-index': 7 } as React.CSSProperties}
        >
          <h2 className="text-lg font-bold text-grey-900">Yêu cầu rút tiền</h2>
          <div className="mt-4 space-y-4">
            <input
              type="number"
              min={1000}
              step={1000}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="Nhập số tiền muốn rút"
              className="h-12 w-full rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
            />
            <textarea
              value={withdrawNote}
              onChange={(e) => setWithdrawNote(e.target.value)}
              rows={3}
              placeholder="Ghi chú (tuỳ chọn)"
              className="w-full rounded-xl border border-grey-100 px-3 py-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
            />
            <button
              type="submit"
              disabled={submittingWithdraw}
              className="h-12 w-full rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300"
            >
              {submittingWithdraw ? 'Đang gửi...' : 'Gửi yêu cầu rút tiền'}
            </button>
          </div>
        </form>
      </div>

      <div
        className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 animate-stagger-in"
        style={{ '--stagger-index': 8 } as React.CSSProperties}
      >
        <h2 className="text-lg font-bold text-grey-900">Yêu cầu rút tiền gần đây</h2>
        <div className="mt-4 space-y-3">
          {withdrawals.length === 0 ? (
            <p className="text-sm text-grey-400">Chưa có yêu cầu rút tiền nào.</p>
          ) : (
            withdrawals.slice(0, 5).map((item) => (
              <div key={item.id} className="rounded-xl border border-grey-100 p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-grey-900">{formatVND(item.amount)}</p>
                  <p className="text-sm text-grey-500">{new Date(item.created_at).toLocaleString('vi-VN')}</p>
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-grey-50 text-grey-700">
                  {item.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <div
          className="animate-stagger-in"
          style={{ '--stagger-index': 6 } as React.CSSProperties}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Quick actions</p>
          <h2 className="mt-2 text-2xl font-bold text-grey-900 mb-4">
            Truy cập nhanh
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <QuickLinkCard
            href="/finance/bank"
            icon={<Bank size={20} weight="bold" />}
            title="Ngân hàng"
            description="Quản lý tài khoản ngân hàng"
            staggerIndex={7}
          />
          <QuickLinkCard
            href="/finance/report"
            icon={<ChartBar size={20} weight="bold" />}
            title="Báo cáo"
            description="Xem báo cáo doanh thu chi tiết"
            staggerIndex={8}
          />
          <QuickLinkCard
            href="/finance/fees"
            icon={<CreditCard size={20} weight="bold" />}
            title="Gói phí"
            description="Xem gói phí nền tảng hiện tại"
            staggerIndex={9}
          />
        </div>
      </div>
    </div>
  );
}
