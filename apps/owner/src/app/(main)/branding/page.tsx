'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Crown, SpinnerGap, Upload, Globe, FacebookLogo, InstagramLogo, Phone, Star, CalendarCheck, Megaphone, CheckCircle, ImageSquare } from '@phosphor-icons/react'
import { api } from '@/lib/api'
import { toast } from '@/hooks/use-toast'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface BrandingData {
  display_name: string
  tagline: string
  brand_color: string
  logo_url: string
  banner_url: string
  announcement: string
  show_rating: boolean
  show_booking_count: boolean
  website: string
  facebook: string
  instagram: string
  phone: string
}

const EMPTY_BRANDING: BrandingData = {
  display_name: '',
  tagline: '',
  brand_color: '#4988C4',
  logo_url: '',
  banner_url: '',
  announcement: '',
  show_rating: true,
  show_booking_count: true,
  website: '',
  facebook: '',
  instagram: '',
  phone: '',
}

const CARD =
  'bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]'
const INPUT =
  'w-full h-12 rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)]'
const LABEL = 'block text-sm font-medium text-grey-400 mb-1.5'
const BTN_PRIMARY =
  'h-12 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300'

/* ------------------------------------------------------------------ */
/*  Toggle                                                             */
/* ------------------------------------------------------------------ */

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-grey-900">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`
          relative h-6 w-9 shrink-0 rounded-full transition-colors
          ${checked ? 'bg-[#0D0D12]' : 'bg-grey-50'}
        `}
      >
        <span
          className={`
            absolute top-1 block h-4 w-4 rounded-full bg-white
            transition-transform shadow-sm
            ${checked ? 'left-[18px]' : 'left-1'}
          `}
        />
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  ImageUpload                                                        */
/* ------------------------------------------------------------------ */

function ImageUpload({
  label,
  value,
  aspectHint,
  onChange,
}: {
  label: string
  value: string
  aspectHint?: string
  onChange: (url: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState(value)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    setPreview(value)
  }, [value])

  const handleFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      if (file.size > 2 * 1024 * 1024) {
        toast.error('Vui lòng chọn ảnh dưới 2MB')
        return
      }

      if (!file.type.startsWith('image/')) {
        toast.error('Chỉ hỗ trợ JPG và PNG')
        return
      }

      setPreview(URL.createObjectURL(file))
      setUploading(true)

      try {
        const form = new FormData()
        form.append('image', file)
        const res = await api('/api/v1/upload/branch-image', {
          method: 'POST',
          body: form,
        })
        const json = await res.json()
        if (res.ok) {
          onChange(json.data.url)
          toast.success('Tải ảnh thành công')
        } else {
          toast.error(json.error?.message || 'Tải ảnh thất bại')
          setPreview(value)
        }
      } catch {
        toast.error('Tải ảnh thất bại')
        setPreview(value)
      } finally {
        setUploading(false)
      }
    },
    [onChange, value],
  )

  const isBanner = aspectHint === '3/1'

  return (
    <div>
      <span className={LABEL}>{label}</span>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`
          relative flex items-center justify-center overflow-hidden
          rounded-xl border-2 border-dashed border-grey-100
          transition-colors hover:border-primary/40 hover:bg-grey-25/50
          ${isBanner ? 'aspect-[3/1] w-full' : 'h-28 w-28'}
        `}
      >
        {preview ? (
          <Image
            src={preview}
            alt={label}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-grey-300">
            <ImageSquare size={24} />
            <span className="text-xs">
              {isBanner ? '1200 x 400' : 'Logo'}
            </span>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <SpinnerGap
              size={28}
              className="text-primary animate-spin"
            />
          </div>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  TierGate                                                           */
/* ------------------------------------------------------------------ */

function TierGate() {
  const benefits = [
    {
      title: 'Tên hiển thị riêng',
      description: 'Hiện brand name nổi bật trên hồ sơ sân và trang chi tiết.',
    },
    {
      title: 'Logo & banner',
      description: 'Tạo nhận diện riêng bằng ảnh bìa và logo thương hiệu.',
    },
    {
      title: 'Màu thương hiệu',
      description: 'Đồng bộ màu sắc giúp sân chuyên nghiệp và dễ nhớ hơn.',
    },
    {
      title: 'Thông báo nổi bật',
      description: 'Đẩy ưu đãi, lưu ý, chiến dịch lên ngay phần đầu profile sân.',
    },
  ]

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#0F2854_0%,#1C4D8D_55%,#4988C4_100%)] px-6 py-8 text-white shadow-[0_8px_32px_-1px_rgba(0,0,0,0.08)] md:px-8 md:py-10">
        <div className="absolute -right-12 top-0 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-32 w-32 rounded-full bg-[#BDE8F5]/20 blur-2xl" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_360px] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              <Crown size={14} weight="fill" />
              Elite branding
            </div>
            <h1 className="mt-4 max-w-xl text-3xl font-bold leading-tight md:text-4xl">
              Biến trang sân của bạn thành một thương hiệu riêng trên Courtly
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75 md:text-base">
              Tính năng Branding dành cho chủ sân Elite muốn tạo hình ảnh chuyên nghiệp,
              nổi bật hơn và truyền tải thông điệp riêng tới khách hàng.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/finance/fees"
                className="inline-flex h-12 items-center justify-center rounded-[14px] bg-white px-5 text-sm font-bold text-primary-dark transition-colors hover:bg-grey-25"
              >
                Nâng cấp lên Elite
              </Link>
              <span className="inline-flex h-12 items-center justify-center rounded-[14px] border border-white/15 bg-white/10 px-5 text-sm font-medium text-white/85">
                Mở khóa logo, banner, màu thương hiệu
              </span>
            </div>
          </div>

          <div className="rounded-[24px] border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="overflow-hidden rounded-[20px] bg-white text-grey-900 shadow-[0_8px_24px_-12px_rgba(15,40,84,0.35)]">
              <div className="h-1.5 bg-primary" />
              <div className="relative h-28 bg-[linear-gradient(135deg,#BDE8F5_0%,#D6E6F2_100%)]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.9),transparent_40%)]" />
              </div>
              <div className="relative px-5 pb-5">
                <div className="-mt-8 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-primary-light text-primary-dark shadow-sm">
                  <ImageSquare size={28} weight="duotone" />
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold">Elite Badminton Hub</p>
                    <p className="mt-1 text-sm text-grey-500">
                      Nhận diện riêng, chuyên nghiệp, tăng độ tin cậy với khách đặt sân.
                    </p>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    Preview
                  </span>
                </div>
                <div className="mt-4 grid gap-2 text-sm text-grey-600">
                  <div className="flex items-center gap-2 rounded-xl bg-grey-25 px-3 py-2">
                    <Star size={16} weight="fill" className="text-amber-400" />
                    4.8 đánh giá hiển thị nổi bật
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-grey-25 px-3 py-2">
                    <Megaphone size={16} className="text-primary" />
                    Banner thông báo ưu đãi riêng cho sân
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-4">
        {benefits.map((item, index) => (
          <div
            key={item.title}
            className={`${CARD} p-5 animate-stagger-in`}
            style={{ '--stagger-index': index } as React.CSSProperties}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <CheckCircle size={22} weight="fill" />
            </div>
            <h2 className="mt-4 text-base font-bold text-grey-900">{item.title}</h2>
            <p className="mt-2 text-sm leading-6 text-grey-500">{item.description}</p>
          </div>
        ))}
      </section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  BrandingPreview                                                    */
/* ------------------------------------------------------------------ */

function BrandingPreview({ data }: { data: BrandingData }) {
  return (
    <div className="sticky top-6 space-y-4 animate-stagger-in" style={{ '--stagger-index': 1 } as React.CSSProperties}>
      <div className="overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#0F2854_0%,#1C4D8D_55%,#4988C4_100%)] p-5 text-white shadow-[0_8px_32px_-1px_rgba(0,0,0,0.12)]">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
          Live preview
        </p>
        <h2 className="mt-2 text-2xl font-bold">Thương hiệu đang hiển thị</h2>
        <p className="mt-2 text-sm leading-6 text-white/75">
          Đây là cách khách hàng sẽ cảm nhận hình ảnh sân của bạn khi Branding được bật.
        </p>
      </div>

      <div
        className={`${CARD} overflow-hidden`}
      >
        <div
          className="h-1.5"
          style={{ backgroundColor: data.brand_color }}
        />

        <div className="relative h-40 bg-grey-25">
          {data.banner_url ? (
            <Image
              src={data.banner_url}
              alt="Banner"
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-grey-300">
              <ImageSquare size={32} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-grey-900/35 via-transparent to-transparent" />
        </div>

        <div className="relative px-5 pb-5">
          <div className="-mt-10 mb-3 h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-grey-25 shadow-sm">
            {data.logo_url ? (
              <Image
                src={data.logo_url}
                alt="Logo"
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-grey-300 text-xs">
                Logo
              </div>
            )}
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xl font-bold text-grey-900 truncate">
                {data.display_name || 'Tên sân'}
              </h3>
              {data.tagline && (
                <p className="mt-1 text-sm text-grey-400 truncate">
                  {data.tagline}
                </p>
              )}
            </div>
            <span
              className="inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: `${data.brand_color}1A`,
                color: data.brand_color,
              }}
            >
              Elite Brand
            </span>
          </div>

          <PreviewMetrics data={data} />
          <PreviewSocial data={data} />
          <PreviewAnnouncement announcement={data.announcement} />

          <div className="mt-5 grid gap-2">
            <div className="rounded-xl bg-grey-25 px-3 py-2 text-sm text-grey-600">
              Màu thương hiệu: <span className="font-semibold text-grey-900">{data.brand_color}</span>
            </div>
            <div className="rounded-xl bg-grey-25 px-3 py-2 text-sm text-grey-600">
              Thông điệp: <span className="font-semibold text-grey-900">{data.announcement || 'Chưa có thông báo nổi bật'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PreviewMetrics({ data }: { data: BrandingData }) {
  if (!data.show_rating && !data.show_booking_count) return null
  return (
    <div className="mt-3 flex items-center gap-4 text-sm text-grey-400">
      {data.show_rating && (
        <span className="flex items-center gap-1">
          <Star size={16} weight="fill" className="text-amber-400" />
          4.8
        </span>
      )}
      {data.show_booking_count && (
        <span className="flex items-center gap-1">
          <CalendarCheck size={16} /> 1.2k lượt đặt
        </span>
      )}
    </div>
  )
}

function PreviewSocial({ data }: { data: BrandingData }) {
  const has =
    data.website || data.facebook || data.instagram || data.phone
  if (!has) return null
  return (
    <div className="mt-3 flex items-center gap-2">
      {data.website && (
        <Globe size={18} className="text-grey-400" />
      )}
      {data.facebook && (
        <FacebookLogo size={18} className="text-grey-400" />
      )}
      {data.instagram && (
        <InstagramLogo size={18} className="text-grey-400" />
      )}
      {data.phone && (
        <Phone size={18} className="text-grey-400" />
      )}
    </div>
  )
}

function PreviewAnnouncement({
  announcement,
}: {
  announcement: string
}) {
  if (!announcement) return null
  return (
    <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
      <Megaphone size={18} className="mt-0.5 shrink-0" />
      <span className="line-clamp-3">{announcement}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  BrandingForm                                                       */
/* ------------------------------------------------------------------ */

function BrandingForm({
  data,
  onChange,
  onSave,
  saving,
}: {
  data: BrandingData
  onChange: (patch: Partial<BrandingData>) => void
  onSave: () => void
  saving: boolean
}) {
  return (
    <div
      className="space-y-5 animate-stagger-in"
      style={{ '--stagger-index': 0 } as React.CSSProperties}
    >
      <div className={`${CARD} p-6`}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Elite branding controls
            </p>
            <h2 className="mt-2 text-2xl font-bold text-grey-900">
              Tùy chỉnh thương hiệu sân
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-grey-500">
              Cập nhật tên hiển thị, nhận diện hình ảnh và thông điệp để sân của bạn trông chuyên nghiệp hơn trên Courtly.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className={`${BTN_PRIMARY} w-full px-5 sm:w-auto`}
          >
            {saving ? (
              <SpinnerGap size={22} className="mx-auto animate-spin" />
            ) : (
              'Lưu thay đổi'
            )}
          </button>
        </div>
      </div>

      <div className={`${CARD} p-6`}>
        <h3 className="text-lg font-bold text-grey-900">Nhận diện chính</h3>
        <p className="mt-1 text-sm text-grey-500">
          Những yếu tố khách hàng nhìn thấy đầu tiên khi truy cập trang sân.
        </p>
        <div className="mt-5 space-y-5">
        <FormField
          label="Tên hiển thị"
          value={data.display_name}
          onChange={(v) => onChange({ display_name: v })}
          placeholder="VD: Sân ABC Badminton"
        />

        <FormFieldCounter
          label="Tagline"
          value={data.tagline}
          onChange={(v) => onChange({ tagline: v })}
          placeholder="Mô tả ngắn về sân"
          max={80}
        />

        <ColorPicker
          value={data.brand_color}
          onChange={(v) => onChange({ brand_color: v })}
        />

        <div className="flex gap-6 flex-wrap">
          <ImageUpload
            label="Logo"
            value={data.logo_url}
            onChange={(url) => onChange({ logo_url: url })}
          />
          <div className="flex-1 min-w-[200px]">
            <ImageUpload
              label="Banner"
              value={data.banner_url}
              aspectHint="3/1"
              onChange={(url) => onChange({ banner_url: url })}
            />
          </div>
        </div>

        <FormFieldCounter
          label="Thông báo"
          value={data.announcement}
          onChange={(v) => onChange({ announcement: v })}
          placeholder="Khuyến mãi, thông tin mới..."
          max={200}
          textarea
        />

        </div>
      </div>

      <div className={`${CARD} p-6`}>
        <h3 className="text-lg font-bold text-grey-900">Thông tin hiển thị & liên hệ</h3>
        <p className="mt-1 text-sm text-grey-500">
          Bổ sung thông tin phụ trợ để khách hàng hiểu rõ hơn và liên hệ nhanh hơn.
        </p>

        <div className="mt-5 space-y-5">
          <div className="space-y-3 pt-1">
            <Toggle
              label="Hiển thị đánh giá"
              checked={data.show_rating}
              onChange={(v) => onChange({ show_rating: v })}
            />
            <Toggle
              label="Hiển thị số lượt đặt"
              checked={data.show_booking_count}
              onChange={(v) => onChange({ show_booking_count: v })}
            />
          </div>

          <hr className="border-grey-50" />

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              label="Website"
              value={data.website}
              onChange={(v) => onChange({ website: v })}
              placeholder="https://example.com"
              icon={<Globe size={20} className="text-grey-300" />}
            />
            <FormField
              label="Facebook"
              value={data.facebook}
              onChange={(v) => onChange({ facebook: v })}
              placeholder="courtlysports"
              icon={
                <FacebookLogo size={20} className="text-grey-300" />
              }
            />
            <FormField
              label="Instagram"
              value={data.instagram}
              onChange={(v) => onChange({ instagram: v })}
              placeholder="@courtly"
              icon={
                <InstagramLogo size={20} className="text-grey-300" />
              }
            />
            <FormField
              label="Điện thoại"
              value={data.phone}
              onChange={(v) => onChange({ phone: v })}
              placeholder="0912 345 678"
              icon={<Phone size={20} className="text-grey-300" />}
            />
          </div>
        </div>
      </div>

      <div className="sticky bottom-4 z-10">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-white/95 px-4 py-3 shadow-[0_8px_24px_-12px_rgba(15,40,84,0.18)] backdrop-blur-sm">
          <div>
            <p className="text-sm font-semibold text-grey-900">Lưu thay đổi branding</p>
            <p className="text-xs text-grey-500">Cập nhật sẽ phản ánh lên giao diện sân sau khi lưu.</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className={`${BTN_PRIMARY} w-[160px] shrink-0`}
          >
            {saving ? (
              <SpinnerGap size={22} className="mx-auto animate-spin" />
            ) : (
              'Lưu thay đổi'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Form primitives                                                    */
/* ------------------------------------------------------------------ */

function FormField({
  label,
  value,
  onChange,
  placeholder,
  icon,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  icon?: React.ReactNode
}) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2">
            {icon}
          </span>
        )}
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${INPUT} ${icon ? 'pl-10' : ''}`}
        />
      </div>
    </div>
  )
}

function FormFieldCounter({
  label,
  value,
  onChange,
  placeholder,
  max,
  textarea,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  max: number
  textarea?: boolean
}) {
  const Tag = textarea ? 'textarea' : 'input'
  return (
    <div>
      <label className={LABEL}>{label}</label>
      <Tag
        value={value}
        onChange={(e) => {
          if (e.target.value.length <= max) onChange(e.target.value)
        }}
        placeholder={placeholder}
        rows={textarea ? 3 : undefined}
        className={`${INPUT} ${textarea ? 'h-auto py-3 resize-none' : ''}`}
      />
      <span className="mt-1 block text-right text-xs text-grey-300">
        {value.length}/{max}
      </span>
    </div>
  )
}

function ColorPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <label className={LABEL}>
        Màu thương hiệu
      </label>
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-12 cursor-pointer rounded-xl border border-grey-100 p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const hex = e.target.value
            if (/^#[0-9a-fA-F]{0,6}$/.test(hex)) onChange(hex)
          }}
          placeholder="#4988C4"
          maxLength={7}
          className={`${INPUT} flex-1 font-mono uppercase`}
        />
        <div
          className="h-12 w-12 shrink-0 rounded-xl border border-grey-100"
          style={{ backgroundColor: value }}
        />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Page (root)                                                        */
/* ------------------------------------------------------------------ */

export default function BrandingPage() {
  const [tier, setTier] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [data, setData] = useState<BrandingData>(EMPTY_BRANDING)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [tierRes, brandRes] = await Promise.all([
          api('/api/v1/owner/tier'),
          api('/api/v1/owner/branding'),
        ])
        if (cancelled) return
        const tierJson = await tierRes.json()
        const brandJson = await brandRes.json()
        setTier(tierJson.data.current_tier)
        if (brandJson.data) {
          setData({ ...EMPTY_BRANDING, ...brandJson.data })
        }
      } catch {
        toast.error('Không thể tải dữ liệu')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  const handleChange = useCallback(
    (patch: Partial<BrandingData>) => {
      setData((prev) => ({ ...prev, ...patch }))
    },
    [],
  )

  const handleSave = useCallback(async () => {
    setSaving(true)
    try {
      const res = await api('/api/v1/owner/branding', {
        method: 'PATCH',
        body: JSON.stringify(data),
      })
      const json = await res.json()
      if (res.ok) {
        toast.success('Đã lưu thành công')
      } else {
        toast.error(json.error?.message || 'Lưu thất bại')
      }
    } catch {
      toast.error('Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }, [data])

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

  if (tier !== 'ELITE') {
    return <TierGate />
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <section className="relative overflow-hidden rounded-[28px] border border-primary/10 bg-[linear-gradient(135deg,#F4F9FD_0%,#EAF3FA_45%,#FFFFFF_100%)] px-6 py-8 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.05)] md:px-8 md:py-10">
        <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
        <div className="absolute bottom-0 left-0 h-24 w-24 rounded-full bg-primary-light/60 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Branding studio
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-grey-900 md:text-4xl">
              Thiết kế lại hình ảnh sân của bạn theo đúng chất riêng
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-grey-500 md:text-base">
              Tùy chỉnh logo, banner, màu thương hiệu, thông điệp và các kênh liên hệ để hồ sơ sân trở nên chỉn chu, chuyên nghiệp và đáng tin cậy hơn.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Hiển thị</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">Logo • Banner • Tagline</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Nhận diện</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">Màu thương hiệu riêng</p>
            </div>
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-grey-400">Kết nối</p>
              <p className="mt-1 text-sm font-semibold text-grey-900">Website • Social • Phone</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <BrandingForm
          data={data}
          onChange={handleChange}
          onSave={handleSave}
          saving={saving}
        />
        <BrandingPreview data={data} />
      </div>
    </div>
  )
}
