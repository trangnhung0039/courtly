'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChartBar, CurrencyCircleDollar, FileXls, Funnel, HandCoins, Money, Receipt, SpinnerGap, Storefront } from '@phosphor-icons/react'
import { DatePicker } from '@/components/date-picker'
import { OwnerSelect } from '@/components/owner-select'
import { api } from '@/lib/api'
import { formatDateLocalYMD } from '@/lib/date'
import { toast } from '@/hooks/use-toast'

interface ReportSummary {
  total_revenue: number
  total_bookings: number
  platform_fee: number
  payment_fee: number
  net_revenue: number
}

interface BranchRevenue {
  branch_id: string
  branch_name: string
  revenue: number
  bookings: number
}

interface TrendPoint {
  date: string
  revenue: number
  bookings: number
}

interface ReportData {
  summary: ReportSummary
  by_branch: BranchRevenue[]
  trend: TrendPoint[]
}

interface Branch {
  id: string
  name: string
}

function formatVND(n: number): string {
  return n.toLocaleString('vi-VN') + ' đ'
}

function formatDateLabel(dateStr: string): string {
  const [, month, day] = dateStr.split('-')
  return `${day}/${month}`
}

function toInputDate(d: Date): string {
  return formatDateLocalYMD(d)
}

function normalizeFinanceReport(raw: unknown): ReportData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const summaryObj = o.summary
  if (!summaryObj || typeof summaryObj !== 'object') return null
  const s = summaryObj as Record<string, unknown>
  const summary: ReportSummary = {
    total_revenue: Number(s.total_revenue ?? 0) || 0,
    total_bookings: Number(s.total_bookings ?? 0) || 0,
    platform_fee: Number(s.platform_fee ?? 0) || 0,
    payment_fee: Number(s.payment_fee ?? 0) || 0,
    net_revenue: Number(s.net_revenue ?? 0) || 0,
  }
  const rawBranches = Array.isArray(o.by_branch) ? o.by_branch : []
  const by_branch: BranchRevenue[] = rawBranches.map((item) => {
    const b = item as Record<string, unknown>
    return {
      branch_id: String(b.branch_id ?? ''),
      branch_name: String(b.branch_name ?? ''),
      revenue: Number(b.revenue ?? b.total_revenue ?? 0) || 0,
      bookings: Number(b.bookings ?? b.total_bookings ?? 0) || 0,
    }
  })
  const trendSource = Array.isArray(o.trend)
    ? o.trend
    : Array.isArray(o.daily)
      ? o.daily
      : []
  const trend: TrendPoint[] = trendSource.map((item) => {
    const t = item as Record<string, unknown>
    return {
      date: String(t.date ?? ''),
      revenue: Number(t.revenue ?? 0) || 0,
      bookings: Number(t.bookings ?? 0) || 0,
    }
  })
  return { summary, by_branch, trend }
}

function getDefaultFrom(): string {
  const now = new Date()
  return toInputDate(new Date(now.getFullYear(), now.getMonth(), 1))
}

function getDefaultTo(): string {
  return toInputDate(new Date())
}

const CARD =
  'bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'
const INPUT =
  'h-12 rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]'
const BTN_PRIMARY =
  'h-10 rounded-xl bg-primary px-4 text-sm text-white font-bold hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300'
const BTN_SECONDARY =
  'h-10 rounded-xl border border-grey-100 px-4 text-sm font-bold text-grey-700 hover:bg-grey-50 transition-colors'

const STAT_CONFIG = [
  {
    key: 'total_revenue' as const,
    label: 'Tổng doanh thu',
    icon: Money,
    format: formatVND,
  },
  {
    key: 'total_bookings' as const,
    label: 'Lượt đặt',
    icon: Receipt,
    format: (n: number) => n.toLocaleString('vi-VN'),
  },
  {
    key: 'platform_fee' as const,
    label: 'Phí nền tảng',
    icon: HandCoins,
    format: formatVND,
  },
  {
    key: 'payment_fee' as const,
    label: 'Phí thanh toán',
    icon: CurrencyCircleDollar,
    format: formatVND,
  },
  {
    key: 'net_revenue' as const,
    label: 'Doanh thu ròng',
    icon: ChartBar,
    format: formatVND,
  },
]

function StatCard({
  label,
  value,
  icon: Icon,
  index,
}: {
  label: string
  value: string
  icon: React.ElementType
  index: number
}) {
  return (
    <div
      className={`${CARD} p-5 animate-stagger-in`}
      style={{ '--stagger-index': index } as React.CSSProperties}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
        <Icon size={20} className="text-primary" weight="duotone" />
      </div>
      <p className="text-sm text-grey-400">{label}</p>
      <p className="mt-1 text-xl font-bold text-grey-900">{value}</p>
    </div>
  )
}

function BranchTable({
  branches,
}: {
  branches: BranchRevenue[]
}) {
  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="flex items-center gap-2 border-b border-grey-100 px-6 py-4">
        <Storefront size={20} className="text-primary" weight="duotone" />
        <h2 className="text-lg font-bold text-grey-900">Theo cơ sở</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-grey-100 text-grey-400">
              <th className="px-6 py-3 font-medium">Cơ sở</th>
              <th className="px-6 py-3 text-right font-medium">Doanh thu</th>
              <th className="px-6 py-3 text-right font-medium">Lượt đặt</th>
            </tr>
          </thead>
          <tbody>
            {branches.map((b, i) => (
              <tr
                key={b.branch_id}
                className={i % 2 === 1 ? 'bg-grey-25' : 'bg-white'}
              >
                <td className="px-6 py-3 font-medium text-grey-900">
                  {b.branch_name}
                </td>
                <td className="px-6 py-3 text-right text-grey-700">
                  {formatVND(b.revenue)}
                </td>
                <td className="px-6 py-3 text-right text-grey-700">
                  {b.bookings.toLocaleString('vi-VN')}
                </td>
              </tr>
            ))}
            {branches.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className="px-6 py-8 text-center text-grey-400"
                >
                  Không có dữ liệu
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function TrendChart({ trend }: { trend: TrendPoint[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const maxRevenue = useMemo(
    () => Math.max(...trend.map((t) => t.revenue), 1),
    [trend],
  )

  return (
    <div className={`${CARD} overflow-visible`}>
      <div className="flex items-center gap-2 border-b border-grey-100 px-6 py-4">
        <ChartBar size={20} className="text-primary" weight="duotone" />
        <h2 className="text-lg font-bold text-grey-900">
          Xu hướng doanh thu
        </h2>
      </div>
      {/* pt-14: chừa chỗ cho tooltip phía trên cột — overflow-x-auto sẽ cắt overflow theo trục dọc */}
      <div className="overflow-x-auto px-6 py-6">
        <div className="pt-14 pb-1">
          <div
            className="flex items-end gap-1.5"
            style={{ minWidth: Math.max(trend.length * 32, 100), height: 200 }}
          >
            {trend.map((point, i) => {
              const heightPct = (point.revenue / maxRevenue) * 100
              return (
                <div
                  key={point.date}
                  className="relative flex min-h-0 min-w-[24px] flex-1 flex-col items-center"
                  style={{ height: '100%' }}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                    {hoveredIndex === i && (
                      <div
                        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-grey-900 px-3 py-1.5 text-left text-xs text-white shadow-lg"
                        role="tooltip"
                      >
                        <p className="font-medium">
                          {formatDateLabel(point.date)}
                        </p>
                        <p>{formatVND(point.revenue)}</p>
                      </div>
                    )}
                    <div
                      className="w-full max-w-[20px] rounded-t-md bg-primary transition-all hover:bg-primary-pressed"
                      style={{
                        height: `${Math.max(heightPct, 2)}%`,
                        minHeight: 4,
                      }}
                    />
                  </div>
                  <span className="mt-2 shrink-0 text-[10px] text-grey-400">
                    {formatDateLabel(point.date)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        {trend.length === 0 && (
          <p className="py-8 text-center text-grey-400">Không có dữ liệu</p>
        )}
      </div>
    </div>
  )
}

export default function RevenueReportPage() {
  const [from, setFrom] = useState(getDefaultFrom)
  const [to, setTo] = useState(getDefaultTo)
  const [branchId, setBranchId] = useState('')
  const [branches, setBranches] = useState<Branch[]>([])
  const [report, setReport] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  const fetchBranches = useCallback(async () => {
    try {
      const res = await api('/api/v1/branches/me')
      const json = await res.json()
      if (res.ok) {
        setBranches(json.data ?? [])
      } else {
        toast.error(json.error?.message || 'Không tải được danh sách cơ sở')
      }
    } catch {
      toast.error('Không tải được danh sách cơ sở')
    }
  }, [])

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ from, to })
      if (branchId) params.set('branch_id', branchId)
      const res = await api(
        `/api/v1/owner/finance/report?${params.toString()}`,
      )
      const json = await res.json()
      if (res.ok) {
        setReport(normalizeFinanceReport(json.data))
      } else {
        toast.error(json.error?.message || 'Không tải được báo cáo')
      }
    } catch {
      toast.error('Không tải được báo cáo')
    } finally {
      setLoading(false)
    }
  }, [from, to, branchId])

  const handleExport = useCallback(async () => {
    setExporting(true)
    try {
      const params = new URLSearchParams({ from, to })
      if (branchId) params.set('branch_id', branchId)
      const res = await api(
        `/api/v1/owner/finance/report/export?${params.toString()}`,
      )
      if (res.ok) {
        toast.success(
          'Đang xuất báo cáo. Bạn sẽ nhận thông báo khi hoàn tất.',
        )
      } else {
        const json = await res.json()
        toast.error(json.error?.message || 'Không thể xuất báo cáo')
      }
    } catch {
      toast.error('Không thể xuất báo cáo')
    } finally {
      setExporting(false)
    }
  }, [from, to, branchId])

  useEffect(() => {
    fetchBranches()
  }, [fetchBranches])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-grey-900">
          Báo cáo doanh thu
        </h1>
        <button
          type="button"
          className={`${BTN_SECONDARY} flex items-center gap-2`}
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? (
            <SpinnerGap size={16} className="animate-spin" />
          ) : (
            <FileXls size={16} weight="duotone" />
          )}
          Xuất Excel
        </button>
      </div>

      {/* Filters — full width row, date + branch fields giãn theo container */}
      <div
        className={`${CARD} overflow-visible w-full max-w-[1200px] p-4 sm:p-5 xl:max-w-none`}
      >
        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2.2fr)_auto] xl:items-end xl:gap-5">
          <DatePicker
            label="Từ ngày"
            value={from}
            onChange={setFrom}
            placeholder="Chọn ngày"
            className="min-w-0"
          />
          <DatePicker
            label="Đến ngày"
            value={to}
            onChange={setTo}
            placeholder="Chọn ngày"
            className="min-w-0"
          />
          <div className="flex min-w-0 flex-col gap-1 sm:col-span-2 xl:col-span-1">
            <label className="text-sm font-medium text-grey-400">
              Cơ sở
            </label>
            <OwnerSelect
              value={branchId}
              onChange={setBranchId}
              options={[
                { value: '', label: 'Tất cả cơ sở' },
                ...branches.map((b) => ({ value: b.id, label: b.name })),
              ]}
              triggerClassName={`${INPUT} w-full min-w-0 flex items-center justify-between gap-2`}
            />
          </div>
          <div className="flex sm:col-span-2 xl:col-span-1 xl:justify-end">
            <button
              type="button"
              className={`${BTN_PRIMARY} flex h-12 min-w-[7.5rem] items-center justify-center gap-2`}
              onClick={fetchReport}
              disabled={loading}
            >
              {loading ? (
                <SpinnerGap size={16} className="animate-spin" />
              ) : (
                <Funnel size={16} weight="bold" />
              )}
              Lọc
            </button>
          </div>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <SpinnerGap size={28} className="text-primary animate-spin" />
        </div>
      )}

      {/* Content */}
      {!loading && report && (
        <div className="space-y-6">
          {/* Summary stats */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {STAT_CONFIG.map((stat, i) => (
              <StatCard
                key={stat.key}
                label={stat.label}
                value={stat.format(report.summary[stat.key])}
                icon={stat.icon}
                index={i}
              />
            ))}
          </div>

          {/* Branch breakdown */}
          <BranchTable branches={report.by_branch} />

          {/* Trend chart */}
          <TrendChart trend={report.trend ?? []} />
        </div>
      )}
    </div>
  )
}
