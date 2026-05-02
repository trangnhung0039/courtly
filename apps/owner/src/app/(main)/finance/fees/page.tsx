'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle, Crown, SpinnerGap, Calculator, ArrowRight } from '@phosphor-icons/react'
import { OwnerSelect } from '@/components/owner-select'
import { api } from '@/lib/api'
import { toast } from '@/hooks/use-toast'
import {
  submitSePayCheckout,
  type SePayCheckoutPayload,
} from '@/lib/sepay-checkout'

type Plan = {
  tier: string
  monthly_fee: number
  base_platform_fee_percent: number
  payment_fee_percent: number
  benefits: string[]
}

type FeesData = {
  current_plan: string
  current_fee_percent?: number
  current_tier?: string
  wallet?: {
    available_balance: number
  }
  plans: Plan[]
}

type CalcResult = {
  gross_revenue: number
  monthly_fee: number
  platform_fee: number
  payment_fee: number
  net_revenue: number
  profit_margin: number
}

const TIER_ORDER = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE']

const TIER_LABELS: Record<string, string> = {
  STARTER: 'Starter',
  PARTNER: 'Partner',
  PREMIUM: 'Premium',
  ELITE: 'Elite',
}

function formatVND(n: number | null | undefined): string {
  const v = Number(n)
  const safe = Number.isFinite(v) ? v : 0
  return safe.toLocaleString('vi-VN') + ' đ'
}

/** API có thể trả camelCase (monthlyFee, key) hoặc snake_case như spec. */
function normalizeFeePlan(raw: Record<string, unknown>): Plan {
  const tier = String(raw.tier ?? raw.key ?? '')
  const monthly_fee = Number(raw.monthly_fee ?? raw.monthlyFee ?? 0)
  const base_platform_fee_percent = Number(
    raw.base_platform_fee_percent ?? raw.basePlatformFeePercent ?? 0,
  )
  const payment_fee_percent = Number(
    raw.payment_fee_percent ?? raw.paymentFeePercent ?? 0,
  )
  const benefits = Array.isArray(raw.benefits)
    ? raw.benefits.map((b) => String(b))
    : []
  return {
    tier,
    monthly_fee,
    base_platform_fee_percent,
    payment_fee_percent,
    benefits,
  }
}

function normalizeFeesPayload(raw: unknown): FeesData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.plans)) return null
  const plans = o.plans.map((p) =>
    normalizeFeePlan(p as Record<string, unknown>),
  )
  const current_plan = String(o.current_plan ?? 'STARTER')
  return {
    current_plan,
    current_fee_percent: Number(o.current_fee_percent ?? 0),
    current_tier: String(o.current_tier ?? current_plan),
    wallet:
      o.wallet && typeof o.wallet === 'object'
        ? {
            available_balance: Number(
              (o.wallet as Record<string, unknown>).available_balance ?? 0,
            ),
          }
        : undefined,
    plans,
  }
}

function normalizeCalcResult(raw: Record<string, unknown>): CalcResult {
  const gross =
    Number(raw.gross_revenue ?? raw.estimated_revenue ?? 0) || 0
  const margin = Number(raw.profit_margin ?? 0)
  return {
    gross_revenue: gross,
    monthly_fee: Number(raw.monthly_fee ?? 0) || 0,
    platform_fee: Number(raw.platform_fee ?? 0) || 0,
    payment_fee: Number(raw.payment_fee ?? 0) || 0,
    net_revenue: Number(raw.net_revenue ?? 0) || 0,
    profit_margin: Number.isFinite(margin) ? margin : 0,
  }
}

function tierIndex(tier: string): number {
  return TIER_ORDER.indexOf(tier)
}

const cardBase =
  'bg-white rounded-2xl border border-grey-100' +
  ' shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'

const inputClass =
  'h-12 w-full rounded-xl border border-grey-100 px-3' +
  ' text-base text-grey-900 placeholder:text-grey-300' +
  ' outline-none transition-shadow' +
  ' focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]'

const btnPrimary =
  'h-12 rounded-[14px] bg-primary text-white font-bold text-base' +
  ' hover:bg-primary-pressed transition-colors' +
  ' disabled:bg-grey-25 disabled:text-grey-300'

const metricCardBase =
  'rounded-xl border border-grey-100 bg-white px-4 py-3' +
  ' shadow-[0_1px_2px_rgba(13,13,18,0.06)]'

// ---------------------------------------------------------------------------
// PricingCard
// ---------------------------------------------------------------------------

function PricingCard({
  plan,
  currentTier,
  staggerIndex,
  onUpgrade,
  upgrading,
  stripEdge = 'none',
}: {
  plan: Plan
  currentTier: string
  staggerIndex: number
  onUpgrade: (tier: string) => void
  upgrading: string | null
  /** Bo góc khớp viền ngoài bảng (cột đầu / cuối). */
  stripEdge?: 'left' | 'right' | 'none'
}) {
  const isCurrent = plan.tier === currentTier
  const isElite = plan.tier === 'ELITE'
  const isHigher = tierIndex(plan.tier) > tierIndex(currentTier)
  const isLower = tierIndex(plan.tier) < tierIndex(currentTier)
  const isUpgrading = upgrading === plan.tier

  const colBg = isElite
    ? 'bg-primary-dark text-white'
    : 'bg-white text-grey-900'

  const textMuted = isElite ? 'text-white/60' : 'text-grey-400'
  const checkColor = isElite ? 'text-emerald-300' : 'text-emerald-500'
  const benefitText = isElite ? 'text-white/85' : 'text-grey-700'

  const edgeRadius =
    stripEdge === 'left'
      ? 'rounded-l-2xl'
      : stripEdge === 'right'
        ? 'rounded-r-2xl'
        : ''

  return (
    <div
      className={
        `animate-stagger-in relative flex h-full min-h-[320px] min-w-0 flex-col overflow-hidden md:min-h-[340px]` +
        ` ${colBg} ${edgeRadius}` +
        (isCurrent
          ? isElite
            ? ' z-[1] ring-2 ring-inset ring-primary-light/90'
            : ' z-[1] ring-2 ring-inset ring-primary'
          : '')
      }
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
    >
      {isCurrent && (
        <span
          className={
            'absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5' +
            ' py-0.5 text-[10px] font-bold uppercase tracking-wide' +
            (isElite
              ? ' bg-primary-light text-primary-dark'
              : ' bg-primary text-white')
          }
        >
          Gói hiện tại
        </span>
      )}

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-[2.25rem] md:px-5 md:pb-5">
        <div className="flex items-center gap-2.5">
          <div
            className={
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg' +
              (isElite
                ? ' bg-white/15'
                : isCurrent
                  ? ' bg-primary/12'
                  : ' bg-grey-25')
            }
          >
            {isElite ? (
              <Crown size={18} weight="fill" className="text-amber-400" />
            ) : (
              <span className="text-xs font-bold text-primary">
                {tierIndex(plan.tier) + 1}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3
              className={
                'text-base font-bold leading-tight tracking-tight' +
                (isElite ? ' text-white' : ' text-grey-900')
              }
            >
              {TIER_LABELS[plan.tier]}
            </h3>
            <p className={`text-xs ${textMuted}`}>
              Thanh toán {plan.payment_fee_percent}% · Nền tảng{' '}
              {plan.base_platform_fee_percent}%
            </p>
          </div>
        </div>

        <div
          className={
            'my-3 border-t border-dashed' +
            (isElite ? ' border-white/20' : ' border-grey-100')
          }
        />

        <div className="shrink-0">
          <p className={`text-[10px] font-semibold uppercase ${textMuted}`}>
            Phí / tháng
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
            <span
              className={
                'text-2xl font-bold leading-none tracking-tight tabular-nums' +
                (isElite ? ' text-white' : ' text-grey-900')
              }
            >
              {plan.monthly_fee === 0
                ? 'Miễn phí'
                : formatVND(plan.monthly_fee)}
            </span>
            {plan.monthly_fee > 0 && (
              <span className={`text-xs ${textMuted}`}>/tháng</span>
            )}
          </div>
        </div>

        <div
          className={
            'mt-3 flex min-h-0 flex-1 flex-col rounded-xl border px-3 py-2' +
            (isElite
              ? ' border-white/12 bg-black/15'
              : ' border-grey-100 bg-grey-25/80')
          }
        >
          <p
            className={
              'mb-1.5 shrink-0 text-[10px] font-bold uppercase tracking-wide' +
              (isElite ? ' text-white/45' : ' text-grey-400')
            }
          >
            Quyền lợi
          </p>
          <ul
            className={
              'min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-y-contain pr-0.5 text-xs leading-snug' +
              (isElite ? ' [scrollbar-color:rgba(255,255,255,0.25)_transparent]' : '')
            }
          >
            {plan.benefits.map((b, bi) => (
              <li
                key={`${plan.tier}-${bi}`}
                className="flex items-start gap-1.5"
              >
                <CheckCircle
                  size={14}
                  weight="fill"
                  className={`mt-0.5 shrink-0 ${checkColor}`}
                />
                <span className={benefitText}>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto shrink-0 pt-3">
          {isCurrent ? (
            <div
              className={
                'flex h-10 items-center justify-center rounded-xl' +
                ' border font-bold text-xs' +
                (isElite
                  ? ' border-white/35 text-white/75'
                  : ' border-primary/35 text-primary')
              }
            >
              Đang sử dụng
            </div>
          ) : isHigher ? (
            <button
              type="button"
              onClick={() => onUpgrade(plan.tier)}
              disabled={isUpgrading}
              className={
                isElite
                  ? 'flex h-10 w-full items-center justify-center gap-1.5 rounded-xl font-bold text-sm' +
                    ' bg-primary-light text-primary-dark shadow-[0_1px_2px_rgba(13,13,18,0.08)]' +
                    ' hover:bg-white transition-colors' +
                    ' disabled:bg-grey-25 disabled:text-grey-300'
                  : 'flex h-10 w-full items-center justify-center gap-1.5 rounded-xl font-bold text-sm' +
                    ' bg-primary text-white hover:bg-primary-pressed transition-colors' +
                    ' disabled:bg-grey-25 disabled:text-grey-300'
              }
            >
              {isUpgrading ? (
                <SpinnerGap
                  size={18}
                  className={
                    isElite
                      ? 'animate-spin text-primary-dark'
                      : 'animate-spin text-white'
                  }
                />
              ) : (
                <>
                  Nâng cấp
                  <ArrowRight
                    size={16}
                    weight="bold"
                    className={
                      isElite ? 'shrink-0 text-primary-dark' : 'shrink-0 text-white'
                    }
                  />
                </>
              )}
            </button>
          ) : isLower ? (
            <div
              className={
                'flex h-10 items-center justify-center rounded-xl text-xs' +
                ` ${textMuted}`
              }
            >
              Gói thấp hơn
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// FeeCalculator
// ---------------------------------------------------------------------------

function FeeCalculator({ plans }: { plans: Plan[] }) {
  const [revenue, setRevenue] = useState('')
  const [selectedPlan, setSelectedPlan] = useState(
    plans[0]?.tier ?? 'STARTER',
  )
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CalcResult | null>(null)

  const formatOnBlur = useCallback(() => {
    const num = parseInt(revenue.replace(/\D/g, ''), 10)
    if (!Number.isNaN(num) && num > 0) {
      setRevenue(num.toLocaleString('vi-VN'))
    }
  }, [revenue])

  const handleCalculate = useCallback(async () => {
    const num = parseInt(revenue.replace(/\D/g, ''), 10)
    if (!num || num <= 0) {
      toast.error('Vui lòng nhập doanh thu hợp lệ')
      return
    }

    setLoading(true)
    try {
      const res = await api('/api/v1/owner/finance/fees/calculate', {
        method: 'POST',
        body: JSON.stringify({
          estimated_revenue: num,
          plan: selectedPlan,
        }),
      })
      const json = await res.json()
      if (res.ok && json.data && typeof json.data === 'object') {
        setResult(normalizeCalcResult(json.data as Record<string, unknown>))
      } else {
        toast.error(json.error?.message || 'Không thể tính phí')
      }
    } catch {
      toast.error('Không thể tính phí. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [revenue, selectedPlan])

  return (
    <div className={cardBase}>
      <div className="border-b border-grey-100 bg-grey-25/80 px-6 py-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-[0_1px_2px_rgba(13,13,18,0.06)]">
            <Calculator size={22} className="text-primary" weight="duotone" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-grey-900">
              Công cụ tính phí
            </h2>
            <p className="text-sm text-grey-500">
              Nhập doanh thu ước tính để xem phí và doanh thu ròng.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label className="mb-1.5 block text-sm font-medium text-grey-400">
              Doanh thu ước tính/tháng
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="VD: 50.000.000"
              className={inputClass}
              value={revenue}
              onChange={(e) =>
                setRevenue(e.target.value.replace(/[^0-9.]/g, ''))
              }
              onBlur={formatOnBlur}
            />
          </div>

          <div className="lg:col-span-4">
            <label className="mb-1.5 block text-sm font-medium text-grey-400">
              Gói phí
            </label>
            <OwnerSelect
              value={selectedPlan}
              onChange={(v) => {
                setSelectedPlan(v)
                setResult(null)
              }}
              options={plans.map((p) => ({
                value: p.tier,
                label: `${TIER_LABELS[p.tier]} — ${p.base_platform_fee_percent}%`,
              }))}
              triggerClassName={`${inputClass} flex items-center justify-between gap-2`}
            />
          </div>

          <div className="lg:col-span-4">
            <button
              type="button"
              onClick={handleCalculate}
              disabled={loading}
              className={`${btnPrimary} flex w-full items-center justify-center gap-2`}
            >
              {loading ? (
                <SpinnerGap size={20} className="animate-spin" />
              ) : (
                'Tính phí'
              )}
            </button>
          </div>
        </div>

        {result && (
          <div className="mt-8 border-t border-grey-100 pt-8">
            <p className="mb-4 text-xs font-bold uppercase tracking-wide text-grey-400">
              Kết quả ước tính
            </p>
            <CalcResultGrid result={result} />
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// CalcResultGrid
// ---------------------------------------------------------------------------

function CalcResultGrid({ result }: { result: CalcResult }) {
  const deductions = [
    {
      label: 'Phí gói hàng tháng',
      display: `− ${formatVND(result.monthly_fee)}`,
    },
    {
      label: 'Phí nền tảng',
      display: `− ${formatVND(result.platform_fee)}`,
    },
    {
      label: 'Phí thanh toán',
      display: `− ${formatVND(result.payment_fee)}`,
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`${metricCardBase} sm:col-span-2 lg:col-span-1`}>
          <p className="text-xs font-medium text-grey-400">Doanh thu gộp</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-grey-900">
            {formatVND(result.gross_revenue)}
          </p>
        </div>
        {deductions.map((d) => (
          <div key={d.label} className={metricCardBase}>
            <p className="text-xs font-medium text-grey-400">{d.label}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-grey-700">
              {d.display}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div
          className={
            'rounded-2xl border-2 border-primary/25 bg-primary/5 px-5 py-4' +
            ' shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'
          }
        >
          <p className="text-xs font-bold uppercase tracking-wide text-primary">
            Doanh thu ròng
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-primary-dark">
            {formatVND(result.net_revenue)}
          </p>
        </div>
        <div
          className={
            'rounded-2xl border border-grey-100 bg-grey-25 px-5 py-4' +
            ' shadow-[0_1px_2px_rgba(13,13,18,0.06)]'
          }
        >
          <p className="text-xs font-bold uppercase tracking-wide text-grey-400">
            Tỷ suất lợi nhuận
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-grey-900">
            {Number(result.profit_margin).toFixed(1)}%
          </p>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function FeePlansPage() {
  const [data, setData] = useState<FeesData | null>(null)
  const [loading, setLoading] = useState(true)
  const [upgrading, setUpgrading] = useState<string | null>(null)
  const [walletUpgrading, setWalletUpgrading] = useState<string | null>(null)
  const [actionLoadingMessage, setActionLoadingMessage] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await api('/api/v1/owner/finance/fees')
        const json = await res.json()
        if (res.ok) {
          const normalized = normalizeFeesPayload(json.data)
          if (normalized) {
            setData(normalized)
          } else {
            toast.error('Dữ liệu gói phí không hợp lệ')
          }
        } else {
          toast.error(
            json.error?.message || 'Không thể tải thông tin gói phí',
          )
        }
      } catch {
        toast.error('Không thể tải thông tin gói phí')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const reloadFees = useCallback(async () => {
    const res = await api('/api/v1/owner/finance/fees')
    const json = await res.json()
    if (!res.ok) {
      throw new Error(json.error?.message || 'Không thể tải thông tin gói phí')
    }
    const normalized = normalizeFeesPayload(json.data)
    if (!normalized) {
      throw new Error('Dữ liệu gói phí không hợp lệ')
    }
    setData(normalized)
  }, [])

  const handleUpgrade = useCallback(
    async (tier: string) => {
      setUpgrading(tier)
      setActionLoadingMessage(`Đang tạo thanh toán gói ${TIER_LABELS[tier] ?? tier}...`)
      try {
        const res = await api('/api/v1/owner/finance/fees/upgrade', {
          method: 'POST',
          body: JSON.stringify({ plan: tier }),
        })
        const json = await res.json()
        if (res.ok) {
          const checkout = json.data?.checkout as
            | SePayCheckoutPayload
            | undefined
          if (
            checkout?.action
            && checkout.fields
            && Object.keys(checkout.fields).length > 0
          ) {
            requestAnimationFrame(() => {
              submitSePayCheckout(checkout)
            })
            return
          }
          const paymentUrl = json.data?.payment_url as string | undefined
          if (paymentUrl) {
            window.location.href = paymentUrl
            return
          }
          toast.error('Không nhận được thông tin cổng thanh toán')
          setUpgrading(null)
        } else {
          toast.error(json.error?.message || 'Nâng cấp thất bại')
          setUpgrading(null)
        }
      } catch {
        toast.error('Nâng cấp thất bại. Vui lòng thử lại.')
        setUpgrading(null)
      } finally {
        setActionLoadingMessage(null)
      }
    },
    [],
  )

  const handleWalletUpgrade = useCallback(
    async (tier: string) => {
      setWalletUpgrading(tier)
      setActionLoadingMessage(`Đang mua gói ${TIER_LABELS[tier] ?? tier} bằng số dư...`)
      try {
        const res = await api('/api/v1/owner/finance/fees/upgrade/wallet', {
          method: 'POST',
          body: JSON.stringify({ plan: tier }),
        })
        const json = await res.json()

        if (!res.ok) {
          throw new Error(json.error?.message || 'Không thể nâng cấp bằng số dư')
        }

        toast.success(json.data?.message || 'Đã nâng cấp gói thành công')
        await reloadFees()
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Không thể nâng cấp bằng số dư',
        )
      } finally {
        setWalletUpgrading(null)
        setActionLoadingMessage(null)
      }
    },
    [reloadFees],
  )

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <SpinnerGap
          size={28}
          className="text-primary animate-spin"
        />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-grey-400">
          Không thể tải dữ liệu. Vui lòng tải lại trang.
        </p>
      </div>
    )
  }

  return (
    <>
      {actionLoadingMessage && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-grey-900/25 backdrop-blur-[2px] px-4">
          <div className="flex min-w-[260px] max-w-sm items-center gap-3 rounded-2xl border border-white/40 bg-white/95 px-5 py-4 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.12)]">
            <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin shrink-0" />
            <p className="text-sm font-medium text-grey-900">{actionLoadingMessage}</p>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-8 pb-12">
      <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
        <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Finance studio
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Quản lý gói phí và mở khóa quyền lợi phù hợp với tốc độ tăng trưởng của sân
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
              So sánh gói, theo dõi số dư khả dụng, nâng cấp bằng ví hoặc cổng thanh toán và ước tính nhanh doanh thu ròng sau các loại phí.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Gói hiện tại</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">
                {TIER_LABELS[data.current_plan] ?? data.current_plan}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Phí nền tảng</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">
                {Number(data.current_fee_percent ?? 0)}%
              </p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Ví khả dụng</p>
              <p className="mt-1 break-words text-sm font-semibold leading-5 text-grey-900">
                {formatVND(data.wallet?.available_balance ?? 0)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#0F2854_0%,#1C4D8D_55%,#4988C4_100%)] p-6 text-white shadow-[0_8px_32px_-1px_rgba(0,0,0,0.08)]">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
              Wallet balance
            </p>
            <p className="mt-3 break-words text-3xl font-bold leading-tight md:text-4xl">
              {formatVND(data.wallet?.available_balance ?? 0)}
            </p>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
              Dùng số dư khả dụng để mua trực tiếp các gói Partner, Premium hoặc Elite mà không cần rời khỏi trang này.
            </p>
          </div>
          <div className={cardBase + ' p-5'}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Quyền lợi đang mở
            </p>
            <h2 className="mt-2 text-xl font-bold text-grey-900">
              {TIER_LABELS[data.current_plan] ?? data.current_plan}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-grey-700">
              {data.plans
                .find((plan) => plan.tier === data.current_plan)
                ?.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2">
                    <CheckCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-primary" />
                    <span>{benefit}</span>
                  </li>
                ))}
            </ul>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Pricing table
            </p>
            <h2 className="mt-2 text-2xl font-bold text-grey-900">Bảng gói dịch vụ</h2>
          </div>
        </div>
        <div
          className={
            'rounded-2xl border border-grey-100 bg-grey-100' +
            ' shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] overflow-hidden'
          }
        >
          <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
            <div className="grid min-w-[52rem] grid-cols-4 gap-px lg:min-w-0">
              {data.plans.map((plan, i) => {
                const last = i === data.plans.length - 1
                const stripEdge =
                  i === 0 ? 'left' : last ? 'right' : 'none'
                return (
                  <div key={plan.tier} className="flex h-full flex-col bg-transparent">
                    <PricingCard
                      plan={plan}
                      currentTier={data.current_plan}
                      staggerIndex={i}
                      onUpgrade={handleUpgrade}
                      upgrading={upgrading}
                      stripEdge={stripEdge}
                    />
                    {TIER_ORDER.indexOf(plan.tier) > TIER_ORDER.indexOf(data.current_plan) && (
                      <button
                        type="button"
                        onClick={() => handleWalletUpgrade(plan.tier)}
                        disabled={walletUpgrading === plan.tier}
                        className="mx-3 mb-3 mt-2 h-10 rounded-xl border border-primary/20 bg-white text-sm font-bold text-primary transition-colors hover:bg-primary/5 disabled:bg-grey-25 disabled:text-grey-300"
                      >
                        {walletUpgrading === plan.tier
                          ? 'Đang xử lý...'
                          : 'Mua bằng số dư'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Fee calculator
          </p>
          <h2 className="mt-2 text-2xl font-bold text-grey-900">Ước tính doanh thu ròng</h2>
        </div>
        <FeeCalculator plans={data.plans} />
      </section>
      </div>
    </>
  )
}
