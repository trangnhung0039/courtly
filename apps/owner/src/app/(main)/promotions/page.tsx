'use client'

import { useCallback, useEffect, useState } from 'react'
import { Tag, Plus, SpinnerGap, Pause, Play, PencilSimple, Lightning, Trophy, Users, ChartLineUp, ArrowRight, X, Check } from '@phosphor-icons/react'
import { OwnerSelect } from '@/components/owner-select'
import { api } from '@/lib/api'
import { toast } from '@/hooks/use-toast'
import Link from 'next/link'

type Tier = 'PREMIUM' | 'ELITE' | 'FREE' | 'BASIC'
type PromotionStatus = 'ACTIVE' | 'PAUSED' | 'EXPIRED'
type PromotionType = 'PERCENT' | 'FIXED'
type FilterStatus = 'all' | 'active' | 'paused' | 'expired'

interface Branch {
  id: string
  name: string
}

interface Promotion {
  id: string
  code: string
  name: string
  description?: string
  type: PromotionType
  value: number
  target_tiers: string[]
  current_uses: number
  max_uses: number
  start_date: string
  end_date: string
  auto_apply: boolean
  status: PromotionStatus
  scope: 'CURRENT_BRANCH' | 'ALL_BRANCHES' | 'SPECIFIC_BRANCHES'
  branch_ids?: string[]
}

interface Stats {
  active: number
  total_uses: number
  auto_apply: number
}

interface CreateFormData {
  code: string
  name: string
  description: string
  type: PromotionType
  value: number
  target_tiers: string[]
  scope: 'CURRENT_BRANCH' | 'ALL_BRANCHES' | 'SPECIFIC_BRANCHES'
  branch_ids: string[]
  min_order_amount: number
  max_uses: number
  uses_per_user: number
  start_date: string
  end_date: string
  auto_apply: boolean
  combinable: boolean
}

const CARD = 'bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'
const INPUT = 'h-12 w-full rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)]'
const LABEL = 'block text-sm font-medium text-grey-400 mb-1.5'
const BTN_PRIMARY = 'h-12 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300'
const BTN_SECONDARY = 'h-10 rounded-xl border border-grey-100 text-sm font-bold text-grey-700 hover:bg-grey-50 transition-colors'

const TIERS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const

const TIER_COLORS: Record<string, string> = {
  BRONZE: 'bg-amber-100 text-amber-700',
  SILVER: 'bg-slate-100 text-slate-600',
  GOLD: 'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-violet-100 text-violet-700',
}

const STATUS_BADGE: Record<PromotionStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  PAUSED: 'bg-amber-100 text-amber-700',
  EXPIRED: 'bg-grey-100 text-grey-400',
}

const STATUS_LABEL: Record<PromotionStatus, string> = {
  ACTIVE: 'Hoạt động',
  PAUSED: 'Tạm dừng',
  EXPIRED: 'Hết hạn',
}

function formatVND(n: number): string {
  return n.toLocaleString('vi-VN') + ' đ'
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatDateShort(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  })
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`
        relative inline-flex h-6 w-9 shrink-0 cursor-pointer
        rounded-full transition-colors duration-200
        ${checked ? 'bg-[#0D0D12]' : 'bg-grey-50'}
      `}
    >
      <span
        className={`
          pointer-events-none inline-block h-4 w-4 rounded-full
          bg-white shadow-sm transition-transform duration-200
          ${checked ? 'translate-x-[18px]' : 'translate-x-1'}
          mt-1
        `}
      />
    </button>
  )
}

function TierGate() {
  const benefits = [
    {
      icon: Tag,
      title: 'Tạo mã giảm giá linh hoạt',
      description: 'Thiết lập voucher theo %, số tiền, thời gian và lượt sử dụng.',
    },
    {
      icon: Users,
      title: 'Nhắm đúng nhóm khách',
      description: 'Ưu đãi cho nhóm khách trung thành hoặc hạng thành viên cụ thể.',
    },
    {
      icon: Lightning,
      title: 'Tự động áp dụng',
      description: 'Giảm công thao tác, tăng tỉ lệ chốt booking trong các khung giờ trống.',
    },
    {
      icon: Trophy,
      title: 'Chiến dịch nổi bật hơn',
      description: 'Premium và Elite giúp sân của bạn trông chuyên nghiệp hơn khi chạy ưu đãi.',
    },
  ]

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_40%,#BDE8F5_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
        <div className="absolute -right-12 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute left-0 top-10 h-24 w-24 rounded-full bg-white/70 blur-2xl" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_360px] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/10 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <Tag size={14} weight="fill" />
              Premium promotions
            </div>
            <h1 className="mt-4 max-w-xl text-3xl font-bold leading-tight text-grey-900 md:text-4xl">
              Tạo khuyến mãi đẹp, rõ ràng và đúng khách hàng bạn muốn giữ chân
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-grey-500 md:text-base">
              Tính năng Promotions dành cho gói Premium và Elite, giúp bạn chạy ưu đãi linh hoạt,
              tự động hơn và biến những khung giờ trống thành lượt đặt thực tế.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/finance/fees"
                className="inline-flex h-12 items-center justify-center rounded-[14px] bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-pressed"
              >
                Mở khóa Promotions
              </Link>
              <span className="inline-flex h-12 items-center justify-center rounded-[14px] border border-primary/10 bg-white px-5 text-sm font-medium text-grey-700">
                Hỗ trợ voucher, auto apply, phân nhóm khách
              </span>
            </div>
          </div>

          <div className="rounded-[24px] border border-white/80 bg-white/80 p-4 backdrop-blur-md">
            <div className="rounded-[20px] border border-grey-100 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(15,40,84,0.12)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                    Campaign preview
                  </p>
                  <h2 className="mt-2 text-lg font-bold text-grey-900">
                    GIAM20T7
                  </h2>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">
                  Tự động áp dụng
                </span>
              </div>
              <p className="mt-3 rounded-2xl bg-primary/5 px-4 py-3 text-sm font-medium text-primary-pressed">
                Giảm 20% cho khách hàng Gold và Platinum hoặc toàn bộ khách nếu bạn không giới hạn nhóm áp dụng.
              </p>
              <div className="mt-4 grid gap-2 text-sm text-grey-600">
                <div className="flex items-center justify-between rounded-xl bg-grey-25 px-3 py-2">
                  <span>Nhóm áp dụng</span>
                  <span className="font-semibold text-grey-900">Gold • Platinum</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-grey-25 px-3 py-2">
                  <span>Giới hạn sử dụng</span>
                  <span className="font-semibold text-grey-900">150 lượt</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {benefits.map((item, index) => (
          <div
            key={item.title}
            className={`${CARD} p-5 animate-stagger-in`}
            style={{ '--stagger-index': index } as React.CSSProperties}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <item.icon size={22} weight="duotone" />
            </div>
            <h2 className="mt-4 text-base font-bold text-grey-900">{item.title}</h2>
            <p className="mt-2 text-sm leading-6 text-grey-500">{item.description}</p>
          </div>
        ))}
      </section>
    </div>
  )
}

function StatsHeader({ stats }: { stats: Stats }) {
  const items = [
    {
      label: 'Đang hoạt động',
      value: stats.active,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      icon: ChartLineUp,
    },
    {
      label: 'Tổng lượt dùng',
      value: stats.total_uses,
      color: 'text-primary',
      bg: 'bg-primary/10',
      icon: Users,
    },
    {
      label: 'Tự động áp dụng',
      value: stats.auto_apply,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      icon: Lightning,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={`${CARD} flex items-center gap-4 p-5 animate-stagger-in`}
          style={{ '--stagger-index': i } as React.CSSProperties}
        >
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.bg}`}
          >
            <item.icon size={22} className={item.color} weight="duotone" />
          </div>
          <div>
            <p className="text-sm text-grey-400">{item.label}</p>
            <p className={`text-2xl font-bold ${item.color}`}>
              {item.value}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

function StatusTabs({
  active,
  onChange,
}: {
  active: FilterStatus
  onChange: (s: FilterStatus) => void
}) {
  const tabs: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'active', label: 'Hoạt động' },
    { key: 'paused', label: 'Tạm dừng' },
    { key: 'expired', label: 'Hết hạn' },
  ]

  return (
    <div className="flex gap-1 border-b border-grey-100">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`
            px-4 py-2.5 text-sm font-medium transition-colors
            ${
              active === tab.key
                ? 'border-b-2 border-primary text-primary'
                : 'text-grey-400 hover:text-grey-700'
            }
          `}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

function PromotionCard({
  promo,
  onToggle,
  onEdit,
  index,
}: {
  promo: Promotion
  onToggle: (id: string, status: PromotionStatus) => void
  onEdit: (promo: Promotion) => void
  index: number
}) {
  const isActionable = promo.status !== 'EXPIRED'
  const discountText =
    promo.type === 'PERCENT'
      ? `Giảm ${promo.value}%`
      : `Giảm ${formatVND(promo.value)}`
  const dateRange = `${formatDateShort(promo.start_date)} — ${formatDate(promo.end_date)}`

  return (
    <div
      className={`${CARD} p-5 animate-stagger-in`}
      style={{ '--stagger-index': index } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <code className="text-lg font-bold uppercase tracking-wide text-grey-900">
            {promo.code}
          </code>
          <span
            className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[promo.status]}`}
          >
            {STATUS_LABEL[promo.status]}
          </span>
          {promo.auto_apply && (
            <span className="flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <Lightning size={12} weight="fill" />
              Tự động
            </span>
          )}
        </div>
        {isActionable && (
          <div className="flex gap-2">
            <button
              onClick={() =>
                onToggle(
                  promo.id,
                  promo.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                )
              }
              className={`${BTN_SECONDARY} flex items-center gap-1.5 px-3`}
            >
              {promo.status === 'ACTIVE' ? (
                <>
                  <Pause size={16} /> Tạm dừng
                </>
              ) : (
                <>
                  <Play size={16} /> Tiếp tục
                </>
              )}
            </button>
            <button
              onClick={() => onEdit(promo)}
              className={`${BTN_SECONDARY} flex items-center gap-1.5 px-3`}
            >
              <PencilSimple size={16} /> Sửa
            </button>
          </div>
        )}
      </div>

      <h3 className="mt-3 text-base font-bold text-grey-900">{promo.name}</h3>
      {promo.description && (
        <p className="mt-1 text-sm text-grey-400">{promo.description}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-grey-500">
        <span className="font-medium text-grey-900">{discountText}</span>
        <span>
          {promo.current_uses} / {promo.max_uses} lượt
        </span>
        <span>{dateRange}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-md bg-grey-50 px-2.5 py-1 text-xs font-medium text-grey-700">
          {promo.scope === 'ALL_BRANCHES' ? 'Tất cả sân của bạn' : 'Chỉ 1 sân'}
        </span>
        {promo.target_tiers.length > 0 ? (
          promo.target_tiers.map((tier) => (
            <span
              key={tier}
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${TIER_COLORS[tier] ?? 'bg-grey-50 text-grey-500'}`}
            >
              {tier}
            </span>
          ))
        ) : (
          <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            Áp dụng cho tất cả khách hàng
          </span>
        )}
      </div>
    </div>
  )
}

function CreateForm({
  branches,
  onClose,
  onCreated,
}: {
  branches: Branch[]
  onClose: () => void
  onCreated: () => void
}) {
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<CreateFormData>({
    code: '',
    name: '',
    description: '',
    type: 'PERCENT',
    value: 0,
    target_tiers: [],
    scope: 'ALL_BRANCHES',
    branch_ids: [],
    min_order_amount: 0,
    max_uses: 100,
    uses_per_user: 1,
    start_date: '',
    end_date: '',
    auto_apply: false,
    combinable: false,
  })

  function updateField<K extends keyof CreateFormData>(
    key: K,
    value: CreateFormData[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function toggleTier(tier: string) {
    setForm((prev) => ({
      ...prev,
      target_tiers: prev.target_tiers.includes(tier)
        ? prev.target_tiers.filter((t) => t !== tier)
        : [...prev.target_tiers, tier],
    }))
  }

  function toggleBranch(branchId: string) {
    setForm((prev) => ({
      ...prev,
      branch_ids: prev.branch_ids.includes(branchId)
        ? prev.branch_ids.filter((id) => id !== branchId)
        : [...prev.branch_ids, branchId],
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name || !form.start_date || !form.end_date) {
      toast.error('Vui lòng điền đầy đủ các trường bắt buộc.')
      return
    }
    if (form.scope === 'SPECIFIC_BRANCHES' && form.branch_ids.length === 0) {
      toast.error('Vui lòng chọn ít nhất một cơ sở áp dụng.')
      return
    }
    if (form.type === 'PERCENT' && (form.value < 1 || form.value > 50)) {
      toast.error('Phần trăm giảm giá phải từ 1% đến 50%.')
      return
    }
    setSubmitting(true)
    try {
      const body = {
        ...form,
        code: form.code || 'AUTO',
      }
      const res = await api('/api/v1/owner/promotions', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (res.ok) {
        toast.success('Tạo khuyến mãi thành công!')
        onCreated()
      } else {
        toast.error(
          json.error?.message || 'Không thể tạo khuyến mãi',
        )
      }
    } catch {
      toast.error('Không thể tạo khuyến mãi. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-grey-100 px-6 py-4">
        <h3 className="text-lg font-bold text-grey-900">Tạo khuyến mãi mới</h3>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-grey-400 hover:bg-grey-50 hover:text-grey-700 transition-colors"
        >
          <X size={20} />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        <CodeField
          code={form.code}
          onChange={(v) => updateField('code', v)}
        />
        <NameDescriptionFields
          name={form.name}
          description={form.description}
          onNameChange={(v) => updateField('name', v)}
          onDescChange={(v) => updateField('description', v)}
        />
        <TypeValueFields
          type={form.type}
          value={form.value}
          onTypeChange={(v) => updateField('type', v)}
          onValueChange={(v) => updateField('value', v)}
        />
        <div className="space-y-4">
          <div className="rounded-2xl border border-grey-100 bg-grey-25 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <p className="text-sm font-semibold text-grey-900">Phạm vi áp dụng</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateField('scope', 'ALL_BRANCHES')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      form.scope === 'ALL_BRANCHES'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-grey-700 border-grey-100 hover:border-grey-300'
                    }`}
                  >
                    Tất cả cơ sở
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField('scope', 'SPECIFIC_BRANCHES')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      form.scope === 'SPECIFIC_BRANCHES'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-grey-700 border-grey-100 hover:border-grey-300'
                    }`}
                  >
                    Chọn cơ sở cụ thể
                  </button>
                </div>
              </div>
            </div>

            {form.scope === 'SPECIFIC_BRANCHES' && (
              <div className="mt-4 pt-4 border-t border-grey-100">
                <p className="text-xs font-semibold text-grey-400 uppercase tracking-wider mb-2">Chọn các cơ sở áp dụng:</p>
                {branches.length === 0 ? (
                  <p className="text-sm text-grey-500 italic">Bạn chưa có cơ sở nào. Vui lòng tạo cơ sở trước.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {branches.map((branch) => {
                      const checked = form.branch_ids.includes(branch.id)
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => toggleBranch(branch.id)}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-sm transition-all ${
                            checked
                              ? 'border-primary bg-primary/5 text-primary'
                              : 'border-grey-50 bg-white text-grey-600 hover:border-grey-200'
                          }`}
                        >
                          <span className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked ? 'bg-primary border-primary text-white' : 'bg-white border-grey-300'
                          }`}>
                            {checked && <Check size={10} weight="bold" />}
                          </span>
                          <span className="truncate">{branch.name}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <TierCheckboxes
              selected={form.target_tiers}
              onToggle={toggleTier}
            />
            <p className="text-sm text-grey-500">
              Không chọn nhóm khách nào nghĩa là mã sẽ áp dụng cho tất cả khách hàng.
            </p>
          </div>
        </div>
        <AmountAndLimitFields
          minOrder={form.min_order_amount}
          maxUses={form.max_uses}
          usesPerUser={form.uses_per_user}
          onMinOrderChange={(v) => updateField('min_order_amount', v)}
          onMaxUsesChange={(v) => updateField('max_uses', v)}
          onUsesPerUserChange={(v) => updateField('uses_per_user', v)}
        />
        <DateFields
          start={form.start_date}
          end={form.end_date}
          onStartChange={(v) => updateField('start_date', v)}
          onEndChange={(v) => updateField('end_date', v)}
        />
        <ToggleFields
          autoApply={form.auto_apply}
          combinable={form.combinable}
          onAutoApplyChange={(v) => updateField('auto_apply', v)}
          onCombinableChange={(v) => updateField('combinable', v)}
        />
        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className={`${BTN_PRIMARY} flex items-center justify-center gap-2 px-8`}
          >
            {submitting ? (
              <SpinnerGap size={20} className="animate-spin" />
            ) : (
              'Tạo khuyến mãi'
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`${BTN_SECONDARY} px-6`}
          >
            Hủy
          </button>
        </div>
      </form>
    </div>
  )
}

function CodeField({
  code,
  onChange,
}: {
  code: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <label className={LABEL}>Mã khuyến mãi</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="VD: SUMMER2026"
          className={`${INPUT} flex-1 font-mono uppercase`}
        />
        <button
          type="button"
          onClick={() => onChange('AUTO')}
          className={`${BTN_SECONDARY} shrink-0 px-4`}
        >
          Tạo tự động
        </button>
      </div>
      {code === 'AUTO' && (
        <p className="mt-1 text-xs text-grey-400">
          Mã sẽ được tạo tự động khi lưu
        </p>
      )}
    </div>
  )
}

function NameDescriptionFields({
  name,
  description,
  onNameChange,
  onDescChange,
}: {
  name: string
  description: string
  onNameChange: (v: string) => void
  onDescChange: (v: string) => void
}) {
  return (
    <>
      <div>
        <label className={LABEL}>Tên khuyến mãi *</label>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="VD: Giảm giá mùa hè"
          className={INPUT}
          required
        />
      </div>
      <div>
        <label className={LABEL}>Mô tả</label>
        <textarea
          value={description}
          onChange={(e) => onDescChange(e.target.value)}
          placeholder="Mô tả ngắn về chương trình khuyến mãi..."
          rows={3}
          className={`${INPUT} h-auto py-3`}
        />
      </div>
    </>
  )
}

function TypeValueFields({
  type,
  value,
  onTypeChange,
  onValueChange,
}: {
  type: PromotionType
  value: number
  onTypeChange: (v: PromotionType) => void
  onValueChange: (v: number) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className={LABEL}>Loại giảm giá</label>
        <OwnerSelect
          value={type}
          onChange={(v) => onTypeChange(v as PromotionType)}
          options={[
            { value: 'PERCENT', label: 'Phần trăm (%)' },
            { value: 'FIXED', label: 'Số tiền cố định (đ)' },
          ]}
          triggerClassName={`${INPUT} flex items-center justify-between gap-2`}
        />
      </div>
      <div>
        <label className={LABEL}>
          Giá trị {type === 'PERCENT' ? '(tối đa 50%)' : '(VND)'}
        </label>
        <div className="relative">
          <input
            type="number"
            value={value || ''}
            onChange={(e) => onValueChange(Number(e.target.value))}
            min={1}
            max={type === 'PERCENT' ? 50 : undefined}
            placeholder={type === 'PERCENT' ? '15' : '50000'}
            className={`${INPUT} pr-10`}
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-grey-400">
            {type === 'PERCENT' ? '%' : 'd'}
          </span>
        </div>
      </div>
    </div>
  )
}

function TierCheckboxes({
  selected,
  onToggle,
}: {
  selected: string[]
  onToggle: (tier: string) => void
}) {
  return (
    <div>
      <label className={LABEL}>Hạng khách hàng áp dụng</label>
      <div className="flex flex-wrap gap-3 mt-1">
        {TIERS.map((tier) => {
          const checked = selected.includes(tier)
          return (
            <button
              key={tier}
              type="button"
              onClick={() => onToggle(tier)}
              className={`
                flex items-center gap-2 rounded-xl border px-4 py-2.5
                text-sm font-medium transition-all
                ${
                  checked
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-grey-100 text-grey-500 hover:border-grey-300'
                }
              `}
            >
              <span
                className={`
                  flex h-5 w-5 items-center justify-center rounded
                  border transition-colors
                  ${
                    checked
                      ? 'border-primary bg-primary'
                      : 'border-grey-300 bg-white'
                  }
                `}
              >
                {checked && (
                  <Check size={14} weight="bold" className="text-white" />
                )}
              </span>
              {tier}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function AmountAndLimitFields({
  minOrder,
  maxUses,
  usesPerUser,
  onMinOrderChange,
  onMaxUsesChange,
  onUsesPerUserChange,
}: {
  minOrder: number
  maxUses: number
  usesPerUser: number
  onMinOrderChange: (v: number) => void
  onMaxUsesChange: (v: number) => void
  onUsesPerUserChange: (v: number) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label className={LABEL}>Đơn tối thiểu (VND)</label>
        <input
          type="number"
          value={minOrder || ''}
          onChange={(e) => onMinOrderChange(Number(e.target.value))}
          placeholder="0"
          min={0}
          className={INPUT}
        />
      </div>
      <div>
        <label className={LABEL}>Tổng lượt dùng tối đa</label>
        <input
          type="number"
          value={maxUses || ''}
          onChange={(e) => onMaxUsesChange(Number(e.target.value))}
          placeholder="100"
          min={1}
          className={INPUT}
        />
      </div>
      <div>
        <label className={LABEL}>Lượt/người dùng</label>
        <input
          type="number"
          value={usesPerUser || ''}
          onChange={(e) => onUsesPerUserChange(Number(e.target.value))}
          placeholder="1"
          min={1}
          className={INPUT}
        />
      </div>
    </div>
  )
}

function DateFields({
  start,
  end,
  onStartChange,
  onEndChange,
}: {
  start: string
  end: string
  onStartChange: (v: string) => void
  onEndChange: (v: string) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className={LABEL}>Ngày bắt đầu *</label>
        <input
          type="date"
          value={start}
          onChange={(e) => onStartChange(e.target.value)}
          className={INPUT}
          required
        />
      </div>
      <div>
        <label className={LABEL}>Ngày kết thúc *</label>
        <input
          type="date"
          value={end}
          onChange={(e) => onEndChange(e.target.value)}
          className={INPUT}
          required
        />
      </div>
    </div>
  )
}

function ToggleFields({
  autoApply,
  combinable,
  onAutoApplyChange,
  onCombinableChange,
}: {
  autoApply: boolean
  combinable: boolean
  onAutoApplyChange: (v: boolean) => void
  onCombinableChange: (v: boolean) => void
}) {
  return (
    <div className="flex flex-wrap gap-6">
      <label className="flex items-center gap-3 cursor-pointer">
        <Toggle checked={autoApply} onChange={onAutoApplyChange} />
        <span className="text-sm font-medium text-grey-700">
          Tự động áp dụng
        </span>
      </label>
      <label className="flex items-center gap-3 cursor-pointer">
        <Toggle checked={combinable} onChange={onCombinableChange} />
        <span className="text-sm font-medium text-grey-700">
          Kết hợp với mã khác
        </span>
      </label>
    </div>
  )
}

export default function PromotionsPage() {
  const [loading, setLoading] = useState(true)
  const [tier, setTier] = useState<Tier | null>(null)
  const [branches, setBranches] = useState<Branch[]>([])
  const [stats, setStats] = useState<Stats>({
    active: 0,
    total_uses: 0,
    auto_apply: 0,
  })
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [filter, setFilter] = useState<FilterStatus>('all')
  const [showForm, setShowForm] = useState(false)

  const isPremiumOrAbove = tier === 'PREMIUM' || tier === 'ELITE'

  const fetchTier = useCallback(async () => {
    try {
      const res = await api('/api/v1/owner/tier')
      const json = await res.json()
      if (res.ok) {
        setTier(json.data.current_tier)
      } else {
        toast.error(
          json.error?.message ||
            'Không thể tải thông tin gói dịch vụ.',
        )
      }
    } catch {
      toast.error('Không thể tải thông tin gói dịch vụ.')
    }
  }, [])

  const fetchBranches = useCallback(async () => {
    try {
      const res = await api('/api/v1/branches/me')
      const json = await res.json()
      if (res.ok) {
        setBranches(json.data.map((b: any) => ({ id: b.id, name: b.name })))
      }
    } catch (e) {
      console.error('Failed to fetch branches', e)
    }
  }, [])

  const fetchPromotions = useCallback(async () => {
    try {
      const res = await api(
        `/api/v1/owner/promotions?status=${filter}`,
      )
      const json = await res.json()
      if (res.ok) {
        setStats(json.data.stats)
        setPromotions(json.data.promotions)
      } else {
        toast.error(
          json.error?.message ||
            'Không thể tải danh sách khuyến mãi.',
        )
      }
    } catch {
      toast.error('Không thể tải danh sách khuyến mãi.')
    }
  }, [filter])

  useEffect(() => {
    async function init() {
      setLoading(true)
      await Promise.all([fetchTier(), fetchBranches()])
      setLoading(false)
    }
    init()
  }, [fetchTier, fetchBranches])

  useEffect(() => {
    if (isPremiumOrAbove) {
      fetchPromotions()
    }
  }, [isPremiumOrAbove, fetchPromotions])

  async function handleToggleStatus(id: string, status: PromotionStatus) {
    try {
      const res = await api(`/api/v1/owner/promotions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      const json = await res.json()
      if (res.ok) {
        toast.success(
          status === 'PAUSED'
            ? 'Đã tạm dừng khuyến mãi'
            : 'Đã kích hoạt khuyến mãi',
        )
        fetchPromotions()
      } else {
        toast.error(
          json.error?.message || 'Không thể cập nhật trạng thái.',
        )
      }
    } catch {
      toast.error('Không thể cập nhật trạng thái.')
    }
  }

  function handleEdit(promo: Promotion) {
    toast.info(`Chỉnh sửa ${promo.code}: Tính năng đang phát triển.`)
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    )
  }

  if (!isPremiumOrAbove) {
    return <TierGate />
  }

  return (
    <div className="space-y-6 px-6 py-8">
      <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
        <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Promotions studio
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Quản lý ưu đãi và mã giảm giá cho khách hàng của bạn
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
              Tạo chiến dịch khuyến mãi theo nhóm khách, thời gian, số lượt dùng và theo dõi hiệu quả ngay trong một nơi.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowForm(true)}
              className={`${BTN_PRIMARY} flex items-center gap-2 px-5`}
            >
              <Plus size={18} weight="bold" />
              Tạo mã mới
            </button>
          </div>
        </div>
      </section>

      <StatsHeader stats={stats} />

      {showForm && (
        <CreateForm
          branches={branches}
          onClose={() => setShowForm(false)}
          onCreated={() => {
            setShowForm(false)
            fetchPromotions()
          }}
        />
      )}

      <StatusTabs active={filter} onChange={setFilter} />

      {promotions.length === 0 ? (
        <div className={`${CARD} p-12 text-center`}>
          <Tag size={40} className="mx-auto mb-3 text-grey-300" />
          <p className="text-base font-medium text-grey-400">
            Chưa có khuyến mãi nào
          </p>
          <p className="mt-1 text-sm text-grey-300">
            Tạo mã đầu tiên để bắt đầu chiến dịch ưu đãi cho khách hàng.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {promotions.map((promo, i) => (
            <PromotionCard
              key={promo.id}
              promo={promo}
              onToggle={handleToggleStatus}
              onEdit={handleEdit}
              index={i}
            />
          ))}
        </div>
      )}
    </div>
  )
}
