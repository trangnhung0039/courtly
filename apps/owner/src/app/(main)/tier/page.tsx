'use client'

import { useEffect, useState } from 'react'
import { SpinnerGap, CalendarDots, Star, ChartPie, XCircle, ChatCircle, CheckCircle, Lock, ArrowUp, ArrowDown, Minus, Warning, Crown } from '@phosphor-icons/react'
import { api } from '@/lib/api'
import { toast } from '@/hooks/use-toast'

interface TierData {
  current_tier: string
  subscription_plan: string
  monthly_fee: number
  fee_percent: number
  stats: {
    monthly_bookings: number
    avg_rating: number
    fill_rate: number
    cancellation_rate: number
    response_rate: number
  }
  next_tier: string | null
  requirements_for_next: {
    bookings_needed: number
    min_rating: number
  } | null
  is_grace_month: boolean
  benefits: {
    fee_discount: string
    search_boost: string
    featured_slots: number
    promotions_tool: boolean
    branding: boolean
  }
  tier_roadmap: Array<{
    tier: string
    min_bookings: number
    min_rating: number
    base_fee: number
    monthly_fee: number
  }>
}

interface HistoryEntry {
  month: string
  bookings: number
  rating: number
  tier: string
  change: 'UP' | 'DOWN' | null
}

const TIER_ORDER = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE']

const TIER_COLORS: Record<string, { bg: string; text: string }> = {
  STARTER: { bg: 'bg-grey-50', text: 'text-grey-500' },
  PARTNER: { bg: 'bg-primary-light/50', text: 'text-primary-pressed' },
  PREMIUM: { bg: 'bg-primary/10', text: 'text-primary' },
  ELITE: { bg: 'bg-primary-dark/10', text: 'text-primary-dark' },
}

function formatVND(n: number): string {
  return n.toLocaleString('vi-VN') + ' đ'
}

function TierBadge({ tier }: { tier: string }) {
  const colors = TIER_COLORS[tier] ?? TIER_COLORS.STARTER
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-lg text-sm font-semibold ${colors.bg} ${colors.text}`}
    >
      {tier}
    </span>
  )
}

function cancellationTone(rate: number): 'ok' | 'warn' | 'bad' {
  if (rate < 5) return 'ok'
  if (rate <= 10) return 'warn'
  return 'bad'
}

const cardSurface =
  'rounded-2xl border border-grey-100 bg-white shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'

function HeroCard({ data }: { data: TierData }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_42%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
      <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
      <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Tier overview
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Hạng & quyền lợi của sân
            </h1>
            <TierBadge tier={data.current_tier} />
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
            Theo dõi vị trí hiện tại của bạn trong hệ thống, xem các điều kiện để lên hạng và những đặc quyền đã được mở khóa.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Gói hiện tại</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">{data.subscription_plan}</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Phí hàng tháng</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">{formatVND(data.monthly_fee)}</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Phí nền tảng</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">{data.fee_percent}%</p>
            </div>
          </div>
        </div>

        <div className="rounded-[24px] border border-white/80 bg-white/80 p-5 backdrop-blur-md">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Crown size={28} weight="fill" />
            </span>
            <div>
              <p className="text-sm font-semibold text-grey-900">Mục tiêu tiếp theo</p>
              {data.next_tier && data.requirements_for_next ? (
                <p className="mt-2 text-sm leading-6 text-grey-500">
                  Tiến đến <span className="font-semibold text-grey-900">{data.next_tier}</span> bằng cách bổ sung thêm{' '}
                  <span className="font-semibold text-grey-900">
                    {Math.max(
                      data.requirements_for_next.bookings_needed - data.stats.monthly_bookings,
                      0,
                    )} booking
                  </span>{' '}
                  và giữ rating tối thiểu <span className="font-semibold text-grey-900">{data.requirements_for_next.min_rating}</span>.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-grey-500">
                  Bạn đang ở hạng cao nhất và đã mở gần như toàn bộ đặc quyền trong hệ thống.
                </p>
              )}
            </div>
          </div>

          {data.is_grace_month && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-error/20 bg-error-light px-4 py-3">
              <Warning size={18} weight="bold" className="shrink-0 text-error" />
              <span className="text-sm font-medium text-grey-900">
                Tháng ân hạn — cần cải thiện chỉ số để giữ hạng hiện tại.
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function StatCards({ data }: { data: TierData }) {
  const { stats, requirements_for_next } = data
  const cancelTone = cancellationTone(stats.cancellation_rate)
  const cancelClass =
    cancelTone === 'ok'
      ? 'text-primary'
      : cancelTone === 'warn'
        ? 'text-primary-pressed'
        : 'text-error'

  const cards: Array<{
    label: string
    value: string
    sub: string | null
    icon: typeof CalendarDots
    valueClass?: string
  }> = [
    {
      label: 'Lượt đặt / tháng',
      value: stats.monthly_bookings.toString(),
      sub: requirements_for_next
        ? `/ ${requirements_for_next.bookings_needed}`
        : null,
      icon: CalendarDots,
    },
    {
      label: 'Rating TB',
      value: stats.avg_rating.toFixed(1),
      sub: requirements_for_next
        ? `/ ${requirements_for_next.min_rating}`
        : null,
      icon: Star,
    },
    {
      label: 'Tỷ lệ lấp đầy',
      value: `${stats.fill_rate}%`,
      sub: null,
      icon: ChartPie,
    },
    {
      label: 'Tỷ lệ hủy',
      value: `${stats.cancellation_rate}%`,
      sub: null,
      icon: XCircle,
      valueClass: cancelClass,
    },
    {
      label: 'Tỷ lệ phản hồi',
      value: `${stats.response_rate}%`,
      sub: null,
      icon: ChatCircle,
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex items-center gap-3 rounded-2xl border border-grey-100 bg-white p-4 shadow-md transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/40"
        >
          <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary shrink-0">
            <card.icon size={22} weight="fill" />
          </span>
          <span className="flex flex-col min-w-0">
            <span
              className={`text-lg font-bold leading-tight ${card.valueClass ?? 'text-grey-900'}`}
            >
              {card.value}
              {card.sub && (
                <span className="text-sm font-normal text-grey-400">
                  {' '}
                  {card.sub}
                </span>
              )}
            </span>
            <span className="text-xs text-grey-400 mt-0.5">{card.label}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

function TierRoadmap({
  roadmap,
  currentTier,
}: {
  roadmap: TierData['tier_roadmap']
  currentTier: string
}) {
  const currentIdx = TIER_ORDER.indexOf(currentTier)

  return (
    <div className={`${cardSurface} p-6 md:p-8`}>
      <h3 className="text-lg font-bold text-grey-900 mb-6">
        Lộ trình hạng
      </h3>
      <div className="flex items-start justify-between relative">
        {roadmap.map((step, i) => {
          const tierIdx = TIER_ORDER.indexOf(step.tier)
          const isCurrent = step.tier === currentTier
          const isPast = tierIdx < currentIdx
          const isFuture = tierIdx > currentIdx
          const colors = TIER_COLORS[step.tier] ?? TIER_COLORS.STARTER

          return (
            <div
              key={step.tier}
              className="flex flex-col items-center flex-1 relative"
            >
              {i < roadmap.length - 1 && (
                <div
                  className={`absolute top-4 left-[calc(50%+16px)] right-[calc(-50%+16px)] h-0.5 ${
                    isPast ? 'bg-primary' : 'border-t-2 border-dashed border-grey-300'
                  }`}
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                  isCurrent
                    ? `${colors.bg} border-current ${colors.text} ring-4 ring-primary/20`
                    : isPast
                      ? 'bg-primary/20 border-primary text-primary'
                      : 'bg-white border-grey-300 text-grey-300'
                }`}
              >
                {(isCurrent || isPast) && (
                  <CheckCircle size={18} weight="fill" />
                )}
                {isFuture && (
                  <span className="w-2.5 h-2.5 rounded-full bg-grey-300" />
                )}
              </div>
              <p
                className={`mt-2 text-sm font-semibold ${
                  isCurrent ? colors.text : isPast ? 'text-grey-900' : 'text-grey-400'
                }`}
              >
                {step.tier}
              </p>
              <p className="mt-1 text-xs text-grey-400 text-center">
                ≥{step.min_bookings} booking
              </p>
              <p className="text-xs text-grey-400 text-center">
                Rating ≥{step.min_rating}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function BenefitsCard({ benefits }: { benefits: TierData['benefits'] }) {
  const items = [
    {
      label: 'Giảm phí giao dịch',
      value: benefits.fee_discount,
      active: benefits.fee_discount !== '0%',
    },
    {
      label: 'Ưu tiên tìm kiếm',
      value: benefits.search_boost,
      active: benefits.search_boost !== '×1',
    },
    {
      label: 'Slot nổi bật',
      value: `${benefits.featured_slots} slot`,
      active: benefits.featured_slots > 0,
    },
    {
      label: 'Công cụ khuyến mãi',
      value: benefits.promotions_tool ? 'Có' : 'Không',
      active: benefits.promotions_tool,
    },
    {
      label: 'Thương hiệu riêng',
      value: benefits.branding ? 'Có' : 'Không',
      active: benefits.branding,
    },
  ]

  return (
    <div className={`${cardSurface} p-6 md:p-8`}>
      <h3 className="text-lg font-bold text-grey-900 mb-4">
        Quyền lợi hiện tại
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-[border-color,box-shadow] duration-150 ease-out ${
              item.active
                ? 'border-primary/35 bg-primary-light/30 shadow-sm'
                : 'border-grey-100 bg-grey-50'
            }`}
          >
            {item.active ? (
              <CheckCircle
                size={22}
                weight="fill"
                className="text-primary shrink-0"
              />
            ) : (
              <Lock
                size={22}
                weight="duotone"
                className="text-grey-400 shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-grey-900">
                {item.label}
              </p>
              <p
                className={`text-xs ${item.active ? 'text-primary-pressed' : 'text-grey-400'}`}
              >
                {item.value}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function HistoryTable({ history }: { history: HistoryEntry[] }) {
  if (history.length === 0) {
    return (
      <div className={`${cardSurface} p-6 md:p-8`}>
        <h3 className="text-lg font-bold text-grey-900 mb-4">
          Lịch sử hạng
        </h3>
        <div className="rounded-2xl border border-dashed border-grey-100 bg-grey-25 px-4 py-8 text-center text-sm text-grey-500">
          Chưa có dữ liệu lịch sử hạng để hiển thị.
        </div>
      </div>
    )
  }

  return (
    <div className={`${cardSurface} p-6 md:p-8`}>
      <h3 className="text-lg font-bold text-grey-900 mb-4">
        Lịch sử hạng
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-grey-100 text-left text-grey-400">
              <th className="pb-3 font-medium">Tháng</th>
              <th className="pb-3 font-medium">Booking</th>
              <th className="pb-3 font-medium">Rating</th>
              <th className="pb-3 font-medium">Hạng</th>
              <th className="pb-3 font-medium">Thay đổi</th>
            </tr>
          </thead>
          <tbody>
            {history.map((entry) => (
              <tr
                key={entry.month}
                className="border-b border-grey-50 last:border-0"
              >
                <td className="py-3 text-grey-900 font-medium">
                  {entry.month}
                </td>
                <td className="py-3 text-grey-900">{entry.bookings}</td>
                <td className="py-3 text-grey-900">
                  {entry.rating.toFixed(1)}
                </td>
                <td className="py-3">
                  <TierBadge tier={entry.tier} />
                </td>
                <td className="py-3">
                  <ChangeIndicator change={entry.change} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ChangeIndicator({ change }: { change: 'UP' | 'DOWN' | null }) {
  if (change === 'UP') {
    return (
      <span className="inline-flex items-center gap-1 text-primary">
        <ArrowUp size={16} weight="bold" />
        <span className="text-xs font-medium">Lên hạng</span>
      </span>
    )
  }
  if (change === 'DOWN') {
    return (
      <span className="inline-flex items-center gap-1 text-error">
        <ArrowDown size={16} weight="bold" />
        <span className="text-xs font-medium">Xuống hạng</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-grey-400">
      <Minus size={16} />
      <span className="text-xs font-medium">Không đổi</span>
    </span>
  )
}

export default function TierPage() {
  const [tierData, setTierData] = useState<TierData | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      try {
        const [tierRes, historyRes] = await Promise.all([
          api('/api/v1/owner/tier'),
          api('/api/v1/owner/tier/history'),
        ])
        const tierJson = await tierRes.json()
        const historyJson = await historyRes.json()
        if (tierRes.ok) setTierData(tierJson.data)
        if (historyRes.ok) {
          const hData = historyJson.data
          setHistory(
            Array.isArray(hData?.history)
              ? hData.history
              : Array.isArray(hData)
                ? hData
                : [],
          )
        }
      } catch {
        toast.error(
          'Không thể tải thông tin hạng. Vui lòng thử lại.'
        )
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    )
  }

  if (!tierData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <p className="text-grey-500">
          Không thể tải dữ liệu. Vui lòng thử lại.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <HeroCard data={tierData} />
      <StatCards data={tierData} />
      <TierRoadmap
        roadmap={tierData.tier_roadmap}
        currentTier={tierData.current_tier}
      />
      <BenefitsCard benefits={tierData.benefits} />
      <HistoryTable history={history} />
    </div>
  )
}
