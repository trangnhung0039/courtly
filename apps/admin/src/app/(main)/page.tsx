'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardText, Buildings, Bank, ArrowsClockwise, Users, UserCircle, WarningCircle, Ticket, ChartLineUp, Coins, GearSix, Medal, LockSimple, Star } from '@phosphor-icons/react'
import type { ColumnDef } from '@tanstack/react-table';
import { api } from '@/lib/api';
import { AdminSortableTable, SortableHeader } from '@/components/admin-sortable-table';
import { DashboardCard } from '@/components/dashboard-card';
import { formatVnd, toIsoDateInput } from '@/lib/money';
import { toast } from '@/hooks/use-toast';

interface DashboardData {
  pending_approvals: {
    owners: number;
    branches: number;
    bank_accounts: number;
  };
}

interface RevenueOwnerRow {
  owner_id: string;
  owner_name: string;
  total_revenue: number;
  total_bookings: number;
  total_platform_fee: number;
  total_payment_fee: number;
}

interface RevenueSlice {
  total_revenue: number;
  total_bookings: number;
  total_platform_fee: number;
  by_owner?: RevenueOwnerRow[];
}

interface IncomeSlice {
  total_service_fees: number;
  total_revenue: number;
  transaction_count: number;
}

interface IncomeTopOwnerRow {
  branch_id: string;
  branch_name: string | null;
  owner_id: string | null;
  owner_name: string | null;
  total_fees: number;
  booking_count: number;
}

interface IncomeRecentTxRow {
  booking_id: string;
  service_fee: number;
  final_amount: number;
  completed_at: string | null;
  branch: { id: string; name: string };
  customer: { id: string; full_name: string };
}

interface CompareMetricRow {
  id: string;
  label: string;
  current: number;
  previous: number;
  valueKind: 'vnd' | 'count';
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/** 30 ngày gần nhất (bao gồm hôm nay) và 30 ngày liền trước đó */
function rolling30Ranges() {
  const curTo = endOfDay(new Date());
  const curFrom = startOfDay(new Date());
  curFrom.setDate(curFrom.getDate() - 29);

  const prevTo = new Date(curFrom);
  prevTo.setDate(prevTo.getDate() - 1);
  const prevFrom = new Date(prevTo);
  prevFrom.setDate(prevFrom.getDate() - 29);

  return {
    current: {
      from: toIsoDateInput(curFrom),
      to: toIsoDateInput(curTo),
      fromIso: startOfDay(curFrom).toISOString(),
      toIso: curTo.toISOString(),
    },
    previous: {
      from: toIsoDateInput(prevFrom),
      to: toIsoDateInput(prevTo),
      fromIso: startOfDay(prevFrom).toISOString(),
      toIso: endOfDay(prevTo).toISOString(),
    },
  };
}

const EMPTY_REV: RevenueSlice = {
  total_revenue: 0,
  total_bookings: 0,
  total_platform_fee: 0,
  by_owner: [],
};
const EMPTY_INC: IncomeSlice = { total_service_fees: 0, total_revenue: 0, transaction_count: 0 };

function pctDelta(cur: number, prev: number): { pct: number; up: boolean } {
  if (prev === 0) {
    return { pct: cur > 0 ? 100 : 0, up: cur >= prev };
  }
  const raw = ((cur - prev) / prev) * 100;
  const pct = Math.round(raw * 10) / 10;
  return { pct: Math.abs(pct), up: cur >= prev };
}

function formatCompareValue(kind: CompareMetricRow['valueKind'], n: number) {
  return kind === 'vnd' ? formatVnd(n) : n.toLocaleString('vi-VN');
}

/** Đường nối 2 điểm: trái = kỳ trước, phải = kỳ hiện tại (lên nếu tăng). */
function SparklineTwoPoint({ prev, cur }: { prev: number; cur: number }) {
  const w = 100;
  const h = 44;
  const padX = 12;
  const padY = 10;
  const minV = Math.min(prev, cur, 0);
  const maxV = Math.max(prev, cur, minV + 1e-9);
  const span = Math.max(maxV - minV, 1e-9);
  const yAt = (v: number) => padY + (h - 2 * padY) * (1 - (v - minV) / span);
  const x0 = padX;
  const x1 = w - padX;
  const y0 = yAt(prev);
  const y1 = yAt(cur);
  const up = cur >= prev;
  const stroke = up ? '#059669' : '#e11d48';
  return (
    <div className="flex flex-col items-start gap-0.5">
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="shrink-0 text-[#7393B0]"
        aria-hidden
      >
        <line
          x1={x0}
          y1={y0}
          x2={x1}
          y2={y1}
          stroke={stroke}
          strokeWidth="2.25"
          strokeLinecap="round"
        />
        <circle cx={x0} cy={y0} r={3.5} fill="#94a3b8" />
        <circle cx={x1} cy={y1} r={3.5} fill={stroke} />
      </svg>
      <span className="text-[10px] uppercase tracking-wide text-[#A3BFDB] whitespace-nowrap">
        Trước → Hiện tại
      </span>
    </div>
  );
}

function formatDtShort(iso: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const revenueByOwnerColumns: ColumnDef<RevenueOwnerRow>[] = [
  {
    accessorKey: 'owner_name',
    header: ({ column }) => <SortableHeader column={column}>Chủ sân</SortableHeader>,
    cell: ({ getValue }) => <span className="font-medium">{String(getValue() ?? '')}</span>,
  },
  {
    accessorKey: 'total_revenue',
    header: ({ column }) => <SortableHeader column={column}>Doanh thu</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums text-[#0F2854]">{formatVnd(Number(getValue()))}</span>
    ),
  },
  {
    accessorKey: 'total_bookings',
    header: ({ column }) => <SortableHeader column={column}>Booking</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums">{Number(getValue()).toLocaleString('vi-VN')}</span>
    ),
  },
  {
    accessorKey: 'total_platform_fee',
    header: ({ column }) => <SortableHeader column={column}>Phí nền tảng</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums text-[#4A6A8A]">{formatVnd(Number(getValue()))}</span>
    ),
  },
];

const incomeTopBranchColumns: ColumnDef<IncomeTopOwnerRow>[] = [
  {
    accessorKey: 'branch_name',
    header: ({ column }) => <SortableHeader column={column}>Chi nhánh</SortableHeader>,
    cell: ({ getValue }) => String(getValue() ?? '—'),
  },
  {
    accessorKey: 'owner_name',
    header: ({ column }) => <SortableHeader column={column}>Chủ sân</SortableHeader>,
    cell: ({ getValue }) => String(getValue() ?? '—'),
  },
  {
    accessorKey: 'total_fees',
    header: ({ column }) => <SortableHeader column={column}>Tổng phí</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums font-medium text-[#4988C4]">{formatVnd(Number(getValue()))}</span>
    ),
  },
  {
    accessorKey: 'booking_count',
    header: ({ column }) => <SortableHeader column={column}>Số booking</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums">{Number(getValue()).toLocaleString('vi-VN')}</span>
    ),
  },
];

const recentTxColumns: ColumnDef<IncomeRecentTxRow>[] = [
  {
    accessorKey: 'completed_at',
    header: ({ column }) => <SortableHeader column={column}>Thời điểm</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="text-[#4A6A8A] whitespace-nowrap tabular-nums">
        {formatDtShort(getValue() as string | null)}
      </span>
    ),
  },
  {
    id: 'branch',
    accessorFn: (r) => r.branch.name,
    header: ({ column }) => <SortableHeader column={column}>Chi nhánh</SortableHeader>,
  },
  {
    id: 'customer',
    accessorFn: (r) => r.customer.full_name,
    header: ({ column }) => <SortableHeader column={column}>Khách</SortableHeader>,
  },
  {
    accessorKey: 'service_fee',
    header: ({ column }) => <SortableHeader column={column}>Phí DV</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums">{formatVnd(Number(getValue()))}</span>
    ),
  },
  {
    accessorKey: 'final_amount',
    header: ({ column }) => <SortableHeader column={column}>Tổng bill</SortableHeader>,
    cell: ({ getValue }) => (
      <span className="tabular-nums font-medium">{formatVnd(Number(getValue()))}</span>
    ),
  },
];

const compare30Columns: ColumnDef<CompareMetricRow>[] = [
  {
    accessorKey: 'label',
    header: ({ column }) => <SortableHeader column={column}>Chỉ số</SortableHeader>,
    cell: ({ getValue }) => <span className="font-medium text-[#0F2854]">{String(getValue())}</span>,
    sortingFn: 'alphanumeric',
  },
  {
    id: 'current',
    accessorFn: (r) => r.current,
    header: ({ column }) => <SortableHeader column={column}>Kỳ hiện tại (30 ngày)</SortableHeader>,
    cell: ({ row }) => (
      <span className="tabular-nums font-semibold text-[#0F2854]">
        {formatCompareValue(row.original.valueKind, row.original.current)}
      </span>
    ),
  },
  {
    id: 'previous',
    accessorFn: (r) => r.previous,
    header: ({ column }) => <SortableHeader column={column}>Kỳ trước (30 ngày)</SortableHeader>,
    cell: ({ row }) => (
      <span className="tabular-nums text-[#4A6A8A]">
        {formatCompareValue(row.original.valueKind, row.original.previous)}
      </span>
    ),
  },
  {
    id: 'deltaPct',
    accessorFn: (r) => pctDelta(r.current, r.previous).pct,
    header: ({ column }) => <SortableHeader column={column}>% so với kỳ trước</SortableHeader>,
    cell: ({ row }) => {
      const { pct, up } = pctDelta(row.original.current, row.original.previous);
      return (
        <span className={`tabular-nums text-sm font-semibold ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
          {up ? '↑' : '↓'} {pct}%
        </span>
      );
    },
  },
  {
    id: 'spark',
    header: () => <span className="font-bold text-[#4A6A8A]">Xu hướng</span>,
    enableSorting: false,
    cell: ({ row }) => (
      <SparklineTwoPoint prev={row.original.previous} cur={row.original.current} />
    ),
  },
];

const shortcutBtn =
  'inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium \
   border border-[#D6E6F2] bg-white text-[#0F2854] hover:bg-[#F4F9FD] hover:border-[#4988C4]/40 \
   transition-colors shadow-sm';

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [extLoading, setExtLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [customersTotal, setCustomersTotal] = useState(0);
  const [ownersTotal, setOwnersTotal] = useState(0);
  const [pendingReports, setPendingReports] = useState(0);
  const [activeVouchers, setActiveVouchers] = useState(0);
  const [revCur, setRevCur] = useState<RevenueSlice>(EMPTY_REV);
  const [revPrev, setRevPrev] = useState<RevenueSlice>(EMPTY_REV);
  const [incCur, setIncCur] = useState<IncomeSlice>(EMPTY_INC);
  const [incPrev, setIncPrev] = useState<IncomeSlice>(EMPTY_INC);
  const [incomeTopOwners, setIncomeTopOwners] = useState<IncomeTopOwnerRow[]>([]);
  const [incomeRecentTx, setIncomeRecentTx] = useState<IncomeRecentTxRow[]>([]);

  const fetchCore = useCallback(async () => {
    try {
      const res = await api('/api/v1/admin/dashboard');
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data);
    } catch {
      toast.error('Không tải được tổng quan chờ duyệt');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchExtended = useCallback(async () => {
    setExtLoading(true);
    const { current, previous } = rolling30Ranges();

    try {
      const [
        custRes,
        ownRes,
        repRes,
        vouRes,
        revCR,
        revPR,
        incCR,
        incPR,
      ] = await Promise.all([
        api('/api/v1/admin/customers?page=1&limit=1'),
        api('/api/v1/admin/owners?page=1&limit=1'),
        api('/api/v1/admin/reports?status=PENDING&page=1&limit=1'),
        api('/api/v1/admin/vouchers?status=ACTIVE&page=1&limit=1'),
        api(`/api/v1/admin/revenue?from=${current.from}&to=${current.to}`),
        api(`/api/v1/admin/revenue?from=${previous.from}&to=${previous.to}`),
        api(
          `/api/v1/admin/income-stats?page=1&limit=12&from=${encodeURIComponent(current.fromIso)}&to=${encodeURIComponent(current.toIso)}`,
        ),
        api(
          `/api/v1/admin/income-stats?page=1&limit=1&from=${encodeURIComponent(previous.fromIso)}&to=${encodeURIComponent(previous.toIso)}`,
        ),
      ]);

      if (custRes.ok) {
        const j = await custRes.json();
        setCustomersTotal(j.meta?.total ?? 0);
      }
      if (ownRes.ok) {
        const j = await ownRes.json();
        setOwnersTotal(j.meta?.total ?? 0);
      }
      if (repRes.ok) {
        const j = await repRes.json();
        setPendingReports(j.meta?.total ?? 0);
      }
      if (vouRes.ok) {
        const j = await vouRes.json();
        setActiveVouchers(j.meta?.total ?? 0);
      }
      if (revCR.ok) {
        const j = await revCR.json();
        setRevCur(j.data);
      } else setRevCur(EMPTY_REV);
      if (revPR.ok) {
        const j = await revPR.json();
        setRevPrev(j.data);
      } else setRevPrev(EMPTY_REV);
      if (incCR.ok) {
        const j = await incCR.json();
        const d = j.data;
        setIncCur({
          total_service_fees: d.total_service_fees,
          total_revenue: d.total_revenue,
          transaction_count: d.transaction_count,
        });
        setIncomeTopOwners(Array.isArray(d.top_owners) ? d.top_owners : []);
        setIncomeRecentTx(Array.isArray(d.recent_transactions) ? d.recent_transactions : []);
      } else {
        setIncCur(EMPTY_INC);
        setIncomeTopOwners([]);
        setIncomeRecentTx([]);
      }
      if (incPR.ok) {
        const j = await incPR.json();
        setIncPrev(j.data);
      } else setIncPrev(EMPTY_INC);
    } catch {
      toast.error('Một số số liệu mở rộng không tải được');
    } finally {
      setExtLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchCore();
    void fetchExtended();
    const interval = setInterval(fetchCore, 30_000);
    return () => clearInterval(interval);
  }, [fetchCore, fetchExtended]);

  const onRefreshAll = () => {
    setRefreshing(true);
    void fetchCore();
    void fetchExtended();
  };

  const approvals = data?.pending_approvals;
  const { current: curRange } = rolling30Ranges();

  const compare30Rows = useMemo(
    (): CompareMetricRow[] => [
      {
        id: 'rev_booking',
        label: 'Doanh thu booking (30 ngày)',
        current: revCur.total_revenue,
        previous: revPrev.total_revenue,
        valueKind: 'vnd',
      },
      {
        id: 'rev_bookings_count',
        label: 'Số booking hoàn thành',
        current: revCur.total_bookings,
        previous: revPrev.total_bookings,
        valueKind: 'count',
      },
      {
        id: 'platform_fee',
        label: 'Phí nền tảng (ước tính kỳ)',
        current: revCur.total_platform_fee,
        previous: revPrev.total_platform_fee,
        valueKind: 'vnd',
      },
      {
        id: 'service_fees',
        label: 'Tổng phí dịch vụ (income-stats)',
        current: incCur.total_service_fees,
        previous: incPrev.total_service_fees,
        valueKind: 'vnd',
      },
      {
        id: 'inc_revenue',
        label: 'Doanh thu ghi nhận (income-stats)',
        current: incCur.total_revenue,
        previous: incPrev.total_revenue,
        valueKind: 'vnd',
      },
      {
        id: 'tx_count',
        label: 'Số giao dịch hoàn thành',
        current: incCur.transaction_count,
        previous: incPrev.transaction_count,
        valueKind: 'count',
      },
    ],
    [revCur, revPrev, incCur, incPrev],
  );

  return (
    <div className="space-y-10 w-full max-w-none">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2854] tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-[#7393B0] max-w-3xl">
            Tổng quan chờ duyệt, người dùng và so sánh doanh thu / phí trong{' '}
            <strong className="text-[#4A6A8A]">30 ngày gần nhất</strong> với 30 ngày liền trước (
            {curRange.from} → {curRange.to}).
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={refreshing || extLoading}
          className="inline-flex items-center justify-center gap-2 self-start px-4 py-2.5 rounded-xl text-sm
            font-semibold text-white bg-[#4988C4] hover:bg-[#1C4D8D] shadow-md disabled:opacity-50 transition-colors"
        >
          <ArrowsClockwise size={18} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Đang cập nhật...' : 'Làm mới số liệu'}
        </button>
      </div>

      <section>
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#4988C4] mb-3">Lối tắt</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={shortcutBtn} onClick={() => router.push('/approvals/owners')}>
            <ClipboardText size={18} className="text-[#4988C4] shrink-0" />
            Duyệt owner
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/approvals/branches')}>
            <Buildings size={18} className="text-[#4988C4] shrink-0" />
            Duyệt chi nhánh
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/approvals/banks')}>
            <Bank size={18} className="text-[#4988C4] shrink-0" />
            Duyệt TK ngân hàng
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/users/customers')}>
            <Users size={18} className="text-[#4988C4] shrink-0" />
            Khách hàng
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/users/owners')}>
            <UserCircle size={18} className="text-[#4988C4] shrink-0" />
            Chủ sân
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/reports')}>
            <WarningCircle size={18} className="text-[#4988C4] shrink-0" />
            Báo cáo vi phạm
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/finance/revenue')}>
            <ChartLineUp size={18} className="text-[#4988C4] shrink-0" />
            Doanh thu chi tiết
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/finance/income')}>
            <Coins size={18} className="text-[#4988C4] shrink-0" />
            Thu nhập hệ thống
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/config/loyalty')}>
            <GearSix size={18} className="text-[#4988C4] shrink-0" />
            Cấu hình Loyalty
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/config/fees')}>
            <Coins size={18} className="text-[#4988C4] shrink-0" />
            Phí nền tảng
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/config/vouchers')}>
            <Ticket size={18} className="text-[#4988C4] shrink-0" />
            Voucher
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/rankings/customers')}>
            <Medal size={18} className="text-[#4988C4] shrink-0" />
            Xếp hạng khách
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/rankings/owners')}>
            <Medal size={18} className="text-[#4988C4] shrink-0" />
            Xếp hạng chủ sân
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/courts')}>
            <LockSimple size={18} className="text-[#4988C4] shrink-0" />
            Quản lý sân
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/reviews')}>
            <Star size={18} className="text-[#4988C4] shrink-0" />
            Đánh giá
          </button>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#4988C4] mb-3">Chờ xử lý</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-6 shadow-md border border-[#D6E6F2] animate-pulse h-28"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard
              icon={ClipboardText}
              count={approvals?.owners ?? 0}
              label="Hồ sơ owner chờ duyệt"
              onClick={() => router.push('/approvals/owners')}
            />
            <DashboardCard
              icon={Buildings}
              count={approvals?.branches ?? 0}
              label="Chi nhánh chờ duyệt"
              onClick={() => router.push('/approvals/branches')}
            />
            <DashboardCard
              icon={Bank}
              count={approvals?.bank_accounts ?? 0}
              label="TK ngân hàng chờ duyệt"
              onClick={() => router.push('/approvals/banks')}
            />
            <DashboardCard
              icon={WarningCircle}
              count={pendingReports}
              label="Báo cáo đang chờ"
              onClick={() => router.push('/ops/reports')}
            />
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#4988C4] mb-3">Tài khoản &amp; voucher</h2>
        {extLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#EAF3FA] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <DashboardCard
              icon={Users}
              count={customersTotal}
              label="Tổng khách hàng"
              onClick={() => router.push('/users/customers')}
            />
            <DashboardCard
              icon={UserCircle}
              count={ownersTotal}
              label="Tổng chủ sân"
              onClick={() => router.push('/users/owners')}
            />
            <DashboardCard
              icon={Ticket}
              count={activeVouchers}
              label="Voucher hệ thống đang ACTIVE"
              onClick={() => router.push('/config/vouchers')}
            />
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#4988C4] mb-1">
          So sánh 30 ngày
        </h2>
        <p className="text-xs text-[#7393B0] mb-4">
          Doanh thu booking hoàn thành (API revenue) và phí / giao dịch (income-stats). Cột xu hướng: đoạn
          thẳng từ kỳ trước (trái) sang kỳ hiện tại (phải) — đi lên nếu tăng, đi xuống nếu giảm.
        </p>
        {extLoading ? (
          <div className="h-64 rounded-2xl bg-[#EAF3FA] animate-pulse" />
        ) : (
          <AdminSortableTable<CompareMetricRow>
            caption="Bảng so sánh hai kỳ liên tiếp (mỗi hàng một chỉ số)"
            data={compare30Rows}
            columns={compare30Columns}
            emptyMessage="Chưa có dữ liệu so sánh"
          />
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#4988C4]">
            Bảng số liệu (30 ngày gần nhất)
          </h2>
          <p className="text-xs text-[#7393B0] mt-1">
            Sắp xếp cột bằng TanStack Table — bấm tiêu đề cột để đổi thứ tự.
          </p>
        </div>
        {extLoading ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="h-64 rounded-2xl bg-[#EAF3FA] animate-pulse" />
            <div className="h-64 rounded-2xl bg-[#EAF3FA] animate-pulse" />
            <div className="xl:col-span-2 h-72 rounded-2xl bg-[#EAF3FA] animate-pulse" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <AdminSortableTable<RevenueOwnerRow>
                caption="Doanh thu theo chủ sân (từ báo cáo revenue)"
                data={revCur.by_owner ?? []}
                columns={revenueByOwnerColumns}
                emptyMessage="Chưa có dữ liệu owner trong kỳ"
              />
              <AdminSortableTable<IncomeTopOwnerRow>
                caption="Top chi nhánh theo phí dịch vụ"
                data={incomeTopOwners}
                columns={incomeTopBranchColumns}
                emptyMessage="Chưa có chi nhánh trong kỳ"
              />
            </div>
            <AdminSortableTable<IncomeRecentTxRow>
              caption="Giao dịch hoàn thành gần đây"
              data={incomeRecentTx}
              columns={recentTxColumns}
              emptyMessage="Chưa có giao dịch trong kỳ"
            />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#D6E6F2] bg-white p-5 shadow-md">
        <h2 className="text-sm font-bold text-[#0F2854] mb-3">Thao tác nhanh thêm</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={shortcutBtn} onClick={() => router.push('/finance/revenue')}>
            Mở báo cáo doanh thu (lọc ngày)
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/finance/income')}>
            Xem top chi nhánh theo phí
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/config/loyalty')}>
            Sửa điểm &amp; tier
          </button>
          <button type="button" className={shortcutBtn} onClick={() => router.push('/ops/reports')}>
            Xử lý hàng chờ báo cáo
          </button>
        </div>
      </section>
    </div>
  );
}
