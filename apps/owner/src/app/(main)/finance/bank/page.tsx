'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bank, CheckCircle, Clock, Info, PencilSimple, SpinnerGap, XCircle } from '@phosphor-icons/react'
import { OwnerSelect } from '@/components/owner-select'
import { api } from '@/lib/api'
import { toast } from '@/hooks/use-toast'

const VIETNAMESE_BANKS = [
  'Vietcombank',
  'VietinBank',
  'BIDV',
  'Agribank',
  'Techcombank',
  'MB Bank',
  'ACB',
  'TPBank',
  'VPBank',
  'Sacombank',
  'HDBank',
  'SHB',
  'VIB',
  'MSB',
  'OCB',
  'LienVietPostBank',
  'SeABank',
  'Eximbank',
  'ABBANK',
  'BacABank',
  'NamABank',
  'NCB',
] as const

interface BankAccount {
  id: string
  bank_name: string
  account_number: string
  account_holder: string
  status: 'PENDING' | 'VERIFIED' | 'REJECTED'
  verified_at: string | null
}

const STATUS_CONFIG = {
  PENDING: {
    label: 'Chờ xác minh',
    className: 'bg-amber-50 text-amber-700 border border-amber-200',
    icon: Clock,
  },
  VERIFIED: {
    label: 'Đã xác minh',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    icon: CheckCircle,
  },
  REJECTED: {
    label: 'Từ chối',
    className: 'bg-red-50 text-red-700 border border-red-200',
    icon: XCircle,
  },
} as const

function maskAccountNumber(num: string): string {
  if (num.length <= 4) return num
  return '*'.repeat(num.length - 4) + num.slice(-4)
}

function InputField({
  label,
  id,
  value,
  onChange,
  placeholder,
  inputMode,
  disabled,
}: {
  label: string
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  inputMode?: 'numeric' | 'text'
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-grey-400">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="h-12 rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] disabled:bg-grey-50 disabled:text-grey-300"
      />
    </div>
  )
}

function SelectField({
  label,
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  label: string
  id: string
  value: string
  onChange: (v: string) => void
  options: readonly string[]
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-grey-400">
        {label}
      </label>
      <OwnerSelect
        id={id}
        value={value}
        onChange={onChange}
        options={options.map((opt) => ({ value: opt, label: opt }))}
        placeholder={placeholder ?? 'Chọn...'}
        disabled={disabled}
      />
    </div>
  )
}

function BankAccountCard({
  account,
  onEdit,
}: {
  account: BankAccount
  onEdit: () => void
}) {
  const statusCfg = STATUS_CONFIG[account.status]
  const StatusIcon = statusCfg.icon

  return (
    <div
      className="animate-stagger-in rounded-[28px] border border-grey-100 bg-white p-6 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)]"
      style={{ '--stagger-index': 0 } as React.CSSProperties}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <Bank size={24} className="text-primary" weight="duotone" />
          </div>
          <div>
            <p className="text-base font-bold text-grey-900">
              {account.bank_name}
            </p>
            <p className="text-sm text-grey-500">
              {maskAccountNumber(account.account_number)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${statusCfg.className}`}
          >
            <StatusIcon size={14} weight="bold" />
            {statusCfg.label}
          </span>
          <button
            onClick={onEdit}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-grey-100 text-grey-500 transition-colors hover:bg-grey-50 hover:text-grey-900"
            title="Chỉnh sửa"
          >
            <PencilSimple size={18} />
          </button>
        </div>
      </div>
      <div className="mt-4 rounded-xl bg-grey-25 px-4 py-3">
        <p className="text-xs font-medium text-grey-400">
          Chủ tài khoản
        </p>
        <p className="text-sm font-semibold text-grey-900">
          {account.account_holder}
        </p>
      </div>
    </div>
  )
}

function BankAccountForm({
  initial,
  onSuccess,
  onCancel,
  staggerIndex,
}: {
  initial?: BankAccount | null
  onSuccess: () => void
  onCancel?: () => void
  staggerIndex: number
}) {
  const [bankName, setBankName] = useState(initial?.bank_name ?? '')
  const [accountNumber, setAccountNumber] = useState(
    initial?.account_number ?? '',
  )
  const [accountHolder, setAccountHolder] = useState(
    initial?.account_holder ?? '',
  )
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!bankName || !accountNumber || !accountHolder) {
      toast.error('Vui lòng điền đầy đủ thông tin')
      return
    }

    setSubmitting(true)
    try {
      const res = await api('/api/v1/owner/finance/bank-account', {
        method: 'POST',
        body: JSON.stringify({
          bank_name: bankName,
          account_number: accountNumber,
          account_holder: accountHolder.toUpperCase(),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error?.message || 'Loi')
      toast.success(
        'Tài khoản ngân hàng đã được gửi xác minh',
      )
      onSuccess()
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể lưu tài khoản. Vui lòng thử lại.'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-stagger-in rounded-[28px] border border-grey-100 bg-white p-6 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)]"
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        Bank account form
      </p>
      <h2 className="mt-2 text-2xl font-bold text-grey-900 mb-2">
        {initial ? 'Cập nhật tài khoản' : 'Thêm tài khoản ngân hàng'}
      </h2>
      <p className="mb-5 text-sm leading-6 text-grey-500">
        Tài khoản này sẽ được dùng khi bạn gửi yêu cầu rút tiền từ ví owner.
      </p>
      <div className="flex flex-col gap-4">
        <SelectField
          label="Ngân hàng"
          id="bank_name"
          value={bankName}
          onChange={setBankName}
          options={VIETNAMESE_BANKS}
          placeholder="Chọn ngân hàng"
          disabled={submitting}
        />
        <InputField
          label="Số tài khoản"
          id="account_number"
          value={accountNumber}
          onChange={(v) => setAccountNumber(v.replace(/\D/g, ''))}
          placeholder="VD: 0123456789"
          inputMode="numeric"
          disabled={submitting}
        />
        <InputField
          label="Tên chủ tài khoản"
          id="account_holder"
          value={accountHolder}
          onChange={(v) => setAccountHolder(v.toUpperCase())}
          placeholder="NGUYEN VAN A"
          disabled={submitting}
        />
      </div>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting || !bankName || !accountNumber || !accountHolder}
          className="h-12 flex-1 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <SpinnerGap size={22} className="text-white animate-spin" />
          ) : (
            'Lưu tài khoản'
          )}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="h-12 rounded-[14px] border border-grey-100 px-5 text-sm font-bold text-grey-500 transition-colors hover:bg-grey-50 disabled:opacity-50"
          >
            Hủy
          </button>
        )}
      </div>
    </form>
  )
}

export default function BankAccountPage() {
  const [account, setAccount] = useState<BankAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)

  const fetchAccount = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api('/api/v1/owner/finance/bank-account')
      if (res.status === 404) {
        setAccount(null)
        setEditing(false)
        return
      }
      const json = await res.json()
      setAccount(json.data)
      setEditing(false)
    } catch {
      setAccount(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAccount()
  }, [fetchAccount])

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    )
  }

  const showForm = !account || editing

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-0">
      <section
        className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10 animate-stagger-in"
        style={{ '--stagger-index': 0 } as React.CSSProperties}
      >
        <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Bank setup
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Cấu hình tài khoản ngân hàng để rút tiền nhanh và chính xác
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
              Quản lý tài khoản nhận tiền, theo dõi trạng thái xác minh và cập nhật lại thông tin khi cần để việc rút tiền luôn diễn ra thuận lợi.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Trạng thái</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">
                {account ? STATUS_CONFIG[account.status].label : 'Chưa cấu hình'}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Ngân hàng</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">
                {account?.bank_name ?? 'Chưa có'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-6">
          {account && !editing && (
            <BankAccountCard
              account={account}
              onEdit={() => setEditing(true)}
            />
          )}

          {showForm && (
            <BankAccountForm
              initial={editing ? account : null}
              onSuccess={fetchAccount}
              onCancel={editing ? () => setEditing(false) : undefined}
              staggerIndex={account ? 1 : 1}
            />
          )}
        </div>

        <div
          className="animate-stagger-in rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#0F2854_0%,#1C4D8D_55%,#4988C4_100%)] p-6 text-white shadow-[0_8px_32px_-1px_rgba(0,0,0,0.08)]"
          style={{ '--stagger-index': 2 } as React.CSSProperties}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
            Withdrawal guide
          </p>
          <h2 className="mt-3 text-2xl font-bold">
            Tài khoản dùng để nhận tiền rút từ ví owner
          </h2>
          <p className="mt-3 text-sm leading-6 text-white/75">
            Hãy cấu hình tài khoản ngân hàng chính xác. Khi gửi yêu cầu rút tiền,
            hệ thống sẽ dùng tài khoản ngân hàng gần nhất bạn đã lưu.
          </p>

          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-white/60">Bước 1</p>
              <p className="mt-1 text-sm font-semibold text-white">Chọn ngân hàng và nhập số tài khoản</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-white/60">Bước 2</p>
              <p className="mt-1 text-sm font-semibold text-white">Gửi xác minh và chờ trạng thái duyệt</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs font-medium text-white/60">Lưu ý</p>
              <p className="mt-1 text-sm font-semibold text-white">Thông tin sai có thể làm chậm quá trình đối soát và rút tiền</p>
            </div>
          </div>
        </div>
      </div>

      <div
        className="animate-stagger-in flex items-start gap-3 rounded-2xl border border-primary-light bg-primary-light/30 p-4"
        style={{ '--stagger-index': 3 } as React.CSSProperties}
      >
        <Info
          size={20}
          className="mt-0.5 shrink-0 text-primary"
          weight="fill"
        />
        <p className="text-sm leading-relaxed text-grey-700">
          Hãy cấu hình tài khoản ngân hàng để owner có thể gửi yêu cầu rút tiền.
          Khi gửi yêu cầu, hệ thống sẽ dùng tài khoản ngân hàng gần nhất bạn đã lưu.
        </p>
      </div>
    </div>
  )
}
