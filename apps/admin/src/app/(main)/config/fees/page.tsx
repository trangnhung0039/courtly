'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatVnd } from '@/lib/money';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

type Plan = 'STARTER' | 'PARTNER' | 'PREMIUM' | 'ELITE';

interface FeeRow {
  service_fee_percent: number;
  subscription_fee: number;
}

interface VolumeTier {
  min_bookings: number;
  discount_percent: number;
}

interface FeePayload {
  base_fees: Record<Plan, FeeRow>;
  volume_discount_tiers: VolumeTier[];
  payment_fee_percent: number;
}

interface CalcResult {
  plan: Plan;
  estimated_revenue: number;
  monthly_fee: number;
  platform_fee: number;
  platform_fee_percent: number;
  payment_fee: number;
  payment_fee_percent: number;
  net_revenue: number;
  profit_margin: number;
}

const PLANS: Plan[] = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE'];

const PLAN_OPTIONS = PLANS.map((p) => ({ value: p, label: p }));

export default function AdminFeesPage() {
  const [cfg, setCfg] = useState<FeePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calcPlan, setCalcPlan] = useState<Plan>('STARTER');
  const [calcRev, setCalcRev] = useState(10_000_000);
  const [calcOut, setCalcOut] = useState<CalcResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api('/api/v1/admin/config/fees');
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCfg(json.data);
    } catch {
      toast.error('Không tải cấu hình phí');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!cfg) return;
    setSaving(true);
    try {
      const res = await api('/api/v1/admin/config/fees', {
        method: 'PATCH',
        body: JSON.stringify({
          base_fees: cfg.base_fees,
          volume_discount_tiers: cfg.volume_discount_tiers,
        }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCfg(json.data);
      toast.success('Đã lưu phí');
    } catch {
      toast.error('Lưu thất bại');
    } finally {
      setSaving(false);
    }
  };

  const runCalc = async () => {
    try {
      const res = await api('/api/v1/admin/config/fees/calculate', {
        method: 'POST',
        body: JSON.stringify({
          estimated_revenue: calcRev,
          plan: calcPlan,
        }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      setCalcOut(json.data);
    } catch {
      toast.error('Tính phí thất bại');
    }
  };

  if (loading || !cfg) {
    return <div className="animate-pulse h-64 bg-[#EAF3FA] rounded-2xl" />;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Phí nền tảng</h1>

      <p className="text-sm text-[#7393B0] mb-4">
        Phí cổng thanh toán cố định hệ thống:{' '}
        <strong className="text-[#0F2854]">{cfg.payment_fee_percent}%</strong> (chỉ đọc)
      </p>

      <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 mb-6 space-y-4">
        <h2 className="font-semibold text-[#0F2854]">Phí theo gói</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#7393B0] uppercase">
                <th className="py-2 pr-4">Gói</th>
                <th className="py-2 pr-4">% phí nền tảng</th>
                <th className="py-2">Phí đăng ký / tháng (VND)</th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map((p) => (
                <tr key={p} className="border-t border-[#EAF3FA]">
                  <td className="py-2 pr-4 font-medium">{p}</td>
                  <td className="py-2 pr-4">
                    <input
                      type="number"
                      step="0.1"
                      value={cfg.base_fees[p]?.service_fee_percent ?? 0}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          base_fees: {
                            ...cfg.base_fees,
                            [p]: {
                              ...cfg.base_fees[p],
                              service_fee_percent: Number(e.target.value),
                            },
                          },
                        })}
                      className="w-24 px-2 py-1 rounded-lg border"
                    />
                  </td>
                  <td className="py-2">
                    <input
                      type="number"
                      value={cfg.base_fees[p]?.subscription_fee ?? 0}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          base_fees: {
                            ...cfg.base_fees,
                            [p]: {
                              ...cfg.base_fees[p],
                              subscription_fee: Number(e.target.value),
                            },
                          },
                        })}
                      className="w-36 px-2 py-1 rounded-lg border"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 mb-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-[#0F2854]">Bậc giảm giá theo lượng booking</h2>
          <button
            type="button"
            onClick={() =>
              setCfg({
                ...cfg,
                volume_discount_tiers: [
                  ...cfg.volume_discount_tiers,
                  { min_bookings: 0, discount_percent: 0 },
                ],
              })}
            className="text-sm text-[#4988C4] font-medium"
          >
            + Thêm bậc
          </button>
        </div>
        {cfg.volume_discount_tiers.map((row, i) => (
          <div key={i} className="flex flex-wrap gap-3 items-center">
            <label className="text-xs text-[#7393B0]">
              Min booking
              <input
                type="number"
                value={row.min_bookings}
                onChange={(e) => {
                  const next = [...cfg.volume_discount_tiers];
                  next[i] = { ...row, min_bookings: Number(e.target.value) };
                  setCfg({ ...cfg, volume_discount_tiers: next });
                }}
                className="block mt-1 px-2 py-1 rounded-lg border w-28"
              />
            </label>
            <label className="text-xs text-[#7393B0]">
              Giảm %
              <input
                type="number"
                value={row.discount_percent}
                onChange={(e) => {
                  const next = [...cfg.volume_discount_tiers];
                  next[i] = { ...row, discount_percent: Number(e.target.value) };
                  setCfg({ ...cfg, volume_discount_tiers: next });
                }}
                className="block mt-1 px-2 py-1 rounded-lg border w-24"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setCfg({
                  ...cfg,
                  volume_discount_tiers: cfg.volume_discount_tiers.filter((_, j) => j !== i),
                })}
              className="text-sm text-[#DF1C41] mt-4"
            >
              Xoá
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving}
        className="px-6 py-3 rounded-xl font-semibold text-white bg-[#4988C4] mb-10 disabled:opacity-50"
      >
        {saving ? 'Đang lưu...' : 'Lưu cấu hình phí'}
      </button>

      <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 w-full max-w-none space-y-4">
        <h2 className="font-semibold text-[#0F2854]">Mô phỏng phí theo gói</h2>
        <label className="block text-sm">
          <span className="text-[#7393B0]">Doanh thu ước tính (VND)</span>
          <input
            type="number"
            value={calcRev}
            onChange={(e) => setCalcRev(Number(e.target.value))}
            className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="text-[#7393B0]">Gói</span>
          <AdminSelect
            className="mt-1 w-full"
            value={calcPlan}
            options={PLAN_OPTIONS}
            onChange={(v) => setCalcPlan(v as Plan)}
          />
        </label>
        <button
          type="button"
          onClick={() => void runCalc()}
          className="px-4 py-2 rounded-xl bg-[#EAF3FA] text-[#0F2854] text-sm font-medium border"
        >
          Tính
        </button>
        {calcOut && (
          <ul className="text-sm space-y-1 text-[#4A6A8A] border-t pt-4">
            <li>Phí cố định / tháng: {formatVnd(calcOut.monthly_fee)}</li>
            <li>Phí nền tảng ({calcOut.platform_fee_percent}%): {formatVnd(calcOut.platform_fee)}</li>
            <li>Phí thanh toán ({calcOut.payment_fee_percent}%): {formatVnd(calcOut.payment_fee)}</li>
            <li className="font-semibold text-[#0F2854] pt-2">
              Lợi nhuận ước tính: {formatVnd(calcOut.net_revenue)} ({calcOut.profit_margin}%)
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
