'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

type TierKey = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
type OwnerTierKey = 'STARTER' | 'PARTNER' | 'PREMIUM' | 'ELITE';

interface LoyaltyPayload {
  loyalty_rules: {
    points_per_booking: number;
    points_per_review: number;
    points_first_booking: number;
    birthday_bonus: number;
    points_expiry_months: number;
  };
  customer_tier_thresholds: Record<TierKey, { min_points: number }>;
  owner_tier_thresholds: Record<
    OwnerTierKey,
    { min_bookings?: number; min_rating?: number; min_fill_rate?: number }
  >;
  birthday_config: {
    enabled: boolean;
    bonus_points: number;
    voucher_type: 'PERCENT' | 'FIXED';
    voucher_value: number;
  };
}

const TIERS: TierKey[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'];
const OWNER_TIERS: OwnerTierKey[] = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE'];

const TIER_STYLE: Record<TierKey, string> = {
  BRONZE: 'from-amber-50 to-amber-100/80 border-amber-200/80',
  SILVER: 'from-slate-50 to-slate-100/80 border-slate-200/80',
  GOLD: 'from-yellow-50 to-amber-50 border-yellow-200/80',
  PLATINUM: 'from-violet-50 to-purple-50 border-violet-200/80',
};

const OWNER_TIER_LABEL: Record<OwnerTierKey, string> = {
  STARTER: 'Khởi đầu',
  PARTNER: 'Đối tác',
  PREMIUM: 'Cao cấp',
  ELITE: 'Tinh hoa',
};

const inputClass =
  'w-full mt-1.5 px-3 py-2.5 rounded-xl text-sm text-[#0F2854] bg-[#F4F9FD] border border-[#D6E6F2] \
   outline-none transition shadow-sm \
   focus:border-[#4988C4] focus:ring-2 focus:ring-[#4988C4]/25';

const loyaltyVoucherTypeOptions = [
  { value: 'PERCENT', label: 'Giảm theo %' },
  { value: 'FIXED', label: 'Giảm số tiền cố định' },
];

const selectFieldButtonClass =
  'w-full px-3 py-2.5 rounded-xl text-sm text-[#0F2854] bg-[#F4F9FD] border border-[#D6E6F2] \
   outline-none transition shadow-sm \
   focus:border-[#4988C4] focus:ring-2 focus:ring-[#4988C4]/25';

function SectionShell({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-[#D6E6F2] bg-white shadow-md
        shadow-[#4988C4]/[0.06]"
    >
      <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-[#4988C4] to-[#1C4D8D]" />
      <div className="pl-5 sm:pl-6 pr-5 sm:pr-6 py-6 sm:py-7">
        <div className="flex flex-wrap items-start gap-4 mb-5">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#4988C4]/10
              text-sm font-bold text-[#4988C4]"
          >
            {step}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-[#0F2854] tracking-tight">{title}</h2>
            <p className="mt-1 text-sm text-[#7393B0] leading-relaxed max-w-2xl">{description}</p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

export default function AdminLoyaltyConfigPage() {
  const [cfg, setCfg] = useState<LoyaltyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const fetchStartedRef = useRef(false);

  const load = useCallback(async () => {
    if (!fetchStartedRef.current) {
      setLoading(true);
      fetchStartedRef.current = true;
    }
    try {
      const res = await api('/api/v1/admin/config/loyalty');
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCfg(json.data);
    } catch {
      toast.error('Không tải cấu hình loyalty');
      fetchStartedRef.current = false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!cfg) return;
    setSaving(true);
    try {
      const res = await api('/api/v1/admin/config/loyalty', {
        method: 'PATCH',
        body: JSON.stringify({
          loyalty_rules: cfg.loyalty_rules,
          customer_tier_thresholds: cfg.customer_tier_thresholds,
          owner_tier_thresholds: cfg.owner_tier_thresholds,
          birthday_config: cfg.birthday_config,
        }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCfg(json.data);
      toast.success('Đã lưu cấu hình');
    } catch {
      toast.error('Lưu thất bại');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !cfg) {
    return (
      <div className="space-y-6 w-full max-w-none animate-pulse">
        <div className="h-10 bg-[#EAF3FA] rounded-xl w-2/3 max-w-md" />
        <div className="h-32 bg-[#EAF3FA] rounded-2xl" />
        <div className="h-48 bg-[#EAF3FA] rounded-2xl" />
      </div>
    );
  }

  const lr = cfg.loyalty_rules;

  const ruleCards: { key: keyof typeof lr; label: string; hint: string }[] = [
    { key: 'points_per_booking', label: 'Booking hoàn thành', hint: 'Mỗi lần đặt sân thành công' },
    { key: 'points_per_review', label: 'Đánh giá', hint: 'Sau khi khách để lại review' },
    { key: 'points_first_booking', label: 'Lần đặt đầu', hint: 'Thưởng onboarding' },
    { key: 'birthday_bonus', label: 'Sinh nhật (điểm)', hint: 'Cộng thêm điểm vào dịp sinh nhật' },
    { key: 'points_expiry_months', label: 'Hết hạn điểm', hint: 'Số tháng từ lần cộng điểm' },
  ];

  return (
    <div className="w-full max-w-none">
      <header className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#4988C4] mb-2">
            Cấu hình hệ thống
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2854] tracking-tight">
            Loyalty &amp; hạng thành viên
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#7393B0] max-w-xl leading-relaxed">
            Điều chỉnh cách tích điểm, ngưỡng lên hạng khách hàng và chủ sân, cùng ưu đãi sinh nhật.
            Thay đổi có hiệu lực sau khi lưu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading || saving}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-[#D6E6F2] bg-white
              text-[#4A6A8A] hover:bg-[#F4F9FD] transition-colors disabled:opacity-50"
          >
            Tải lại
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#4988C4]
              hover:bg-[#1C4D8D] shadow-md shadow-[#4988C4]/25 transition-colors disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </header>

      <div className="space-y-8">
        <SectionShell
          step={1}
          title="Quy tắc tích điểm"
          description="Số điểm cộng cho khách hàng theo từng hành động và thời hạn sử dụng điểm."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ruleCards.map(({ key, label, hint }) => (
              <div
                key={key}
                className="rounded-xl border border-[#EAF3FA] bg-gradient-to-br from-white to-[#F4F9FD]/90 p-4"
              >
                <label className="block">
                  <span className="text-sm font-semibold text-[#0F2854]">{label}</span>
                  <span className="block text-xs text-[#7393B0] mt-0.5 mb-1">{hint}</span>
                  <input
                    type="number"
                    value={lr[key]}
                    onChange={(e) =>
                      setCfg({
                        ...cfg,
                        loyalty_rules: { ...lr, [key]: Number(e.target.value) },
                      })}
                    className={inputClass}
                  />
                </label>
              </div>
            ))}
          </div>
        </SectionShell>

        <SectionShell
          step={2}
          title="Thang hạng khách hàng"
          description="Điểm tối thiểu để đạt từng tier. Hạng cao hơn cần ít nhất bằng hoặc lớn hơn ngưỡng."
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-0">
            {TIERS.map((t, i) => (
              <div key={t} className="flex flex-1 items-stretch min-w-0">
                <div
                  className={`flex-1 rounded-xl border bg-gradient-to-br p-4 ${TIER_STYLE[t]}`}
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#4A6A8A]">{t}</p>
                  <label className="block mt-3">
                    <span className="text-xs text-[#7393B0]">Điểm tối thiểu</span>
                    <input
                      type="number"
                      value={cfg.customer_tier_thresholds[t]?.min_points ?? 0}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          customer_tier_thresholds: {
                            ...cfg.customer_tier_thresholds,
                            [t]: { min_points: Number(e.target.value) },
                          },
                        })}
                      className={`${inputClass} bg-white/90`}
                    />
                  </label>
                </div>
                {i < TIERS.length - 1 && (
                  <div
                    className="hidden lg:flex items-center justify-center w-6 text-[#A3BFDB] text-lg font-light
                      select-none"
                    aria-hidden
                  >
                    →
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-[#7393B0]">
            Gợi ý: giữ thứ tự BRONZE ≤ SILVER ≤ GOLD ≤ PLATINUM để logic hạng nhất quán.
          </p>
        </SectionShell>

        <SectionShell
          step={3}
          title="Thang hạng chủ sân"
          description="Điều kiện tối thiểu về booking, chất lượng (rating) và tỉ lệ lấp sân để xếp tier owner."
        >
          <div className="overflow-x-auto rounded-xl border border-[#EAF3FA]">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="bg-[#F4F9FD] text-left text-xs font-semibold uppercase tracking-wide text-[#7393B0]">
                  <th className="px-4 py-3 w-[140px]">Gói</th>
                  <th className="px-4 py-3">Booking tối thiểu</th>
                  <th className="px-4 py-3">Rating tối thiểu (0–5)</th>
                  <th className="px-4 py-3">Tỉ lệ lấp đầy (%)</th>
                </tr>
              </thead>
              <tbody>
                {OWNER_TIERS.map((t) => (
                  <tr key={t} className="border-t border-[#EAF3FA] hover:bg-[#F4F9FD]/50 transition-colors">
                    <td className="px-4 py-3 align-top">
                      <span className="font-bold text-[#0F2854]">{t}</span>
                      <span className="block text-xs text-[#7393B0] font-normal mt-0.5">
                        {OWNER_TIER_LABEL[t]}
                      </span>
                    </td>
                    {(['min_bookings', 'min_rating', 'min_fill_rate'] as const).map((f) => (
                      <td key={f} className="px-4 py-3 align-top">
                        <input
                          type="number"
                          step={f === 'min_rating' ? '0.1' : '1'}
                          value={cfg.owner_tier_thresholds[t]?.[f] ?? ''}
                          onChange={(e) => {
                            const v = e.target.value === '' ? undefined : Number(e.target.value);
                            setCfg({
                              ...cfg,
                              owner_tier_thresholds: {
                                ...cfg.owner_tier_thresholds,
                                [t]: { ...cfg.owner_tier_thresholds[t], [f]: v },
                              },
                            });
                          }}
                          className={inputClass}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionShell>

        <SectionShell
          step={4}
          title="Ưu đãi sinh nhật"
          description="Bật hoặc tắt gói quà sinh nhật: điểm thưởng kèm voucher (giảm % hoặc số tiền cố định)."
        >
          <div
            className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
              cfg.birthday_config.enabled
                ? 'border-[#4988C4]/30 bg-gradient-to-br from-[#4988C4]/[0.07] to-white'
                : 'border-[#EAF3FA] bg-[#F4F9FD]/40'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <p className="text-sm font-semibold text-[#0F2854]">Trạng thái</p>
                <p className="text-xs text-[#7393B0] mt-1">
                  Khi tắt, khách không nhận gói sinh nhật tự động theo cấu hình dưới.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={cfg.birthday_config.enabled}
                  onClick={() =>
                    setCfg({
                      ...cfg,
                      birthday_config: {
                        ...cfg.birthday_config,
                        enabled: !cfg.birthday_config.enabled,
                      },
                    })}
                  className={`relative h-9 w-[3.25rem] shrink-0 rounded-full transition-colors ${
                    cfg.birthday_config.enabled ? 'bg-[#4988C4]' : 'bg-[#D6E6F2]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 size-8 rounded-full bg-white shadow transition-transform duration-200 ${
                      cfg.birthday_config.enabled ? 'translate-x-[1.35rem]' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span className="text-sm font-medium text-[#0F2854] tabular-nums">
                  {cfg.birthday_config.enabled ? 'Đang bật' : 'Đang tắt'}
                </span>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
                !cfg.birthday_config.enabled ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <label className="block">
                <span className="text-xs font-medium text-[#7393B0]">Điểm thưởng</span>
                <input
                  type="number"
                  value={cfg.birthday_config.bonus_points}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      birthday_config: {
                        ...cfg.birthday_config,
                        bonus_points: Number(e.target.value),
                      },
                    })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#7393B0]">Loại voucher</span>
                <AdminSelect
                  className="mt-1.5 w-full"
                  buttonClassName={selectFieldButtonClass}
                  value={cfg.birthday_config.voucher_type}
                  options={loyaltyVoucherTypeOptions}
                  onChange={(v) =>
                    setCfg({
                      ...cfg,
                      birthday_config: {
                        ...cfg.birthday_config,
                        voucher_type: v as 'PERCENT' | 'FIXED',
                      },
                    })}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#7393B0]">
                  Giá trị voucher
                  {cfg.birthday_config.voucher_type === 'PERCENT' ? ' (tối đa 100)' : ' (VND)'}
                </span>
                <input
                  type="number"
                  value={cfg.birthday_config.voucher_value}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      birthday_config: {
                        ...cfg.birthday_config,
                        voucher_value: Number(e.target.value),
                      },
                    })}
                  className={inputClass}
                />
              </label>
            </div>
          </div>
        </SectionShell>
      </div>

      <div className="mt-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-[#EAF3FA]">
        <p className="text-xs text-[#7393B0]">
          Nhấn &quot;Lưu thay đổi&quot; ở trên hoặc dưới để gửi toàn bộ cấu hình lên máy chủ.
        </p>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[#4988C4]
            hover:bg-[#1C4D8D] shadow-md shadow-[#4988C4]/20 transition-colors disabled:opacity-50 sm:shrink-0"
        >
          {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </div>
    </div>
  );
}
