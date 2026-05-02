'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { CoinVertical, Gift, SpinnerGap, Star, Timer, Trophy, WarningCircle } from '@phosphor-icons/react'
import { AccountBackLink } from '@/components/account-back-link';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

const TIER_VI: Record<string, string> = {
  BRONZE: 'Đồng',
  SILVER: 'Bạc',
  GOLD: 'Vàng',
  PLATINUM: 'Bạch Kim',
};

const TIER_MIN: Record<string, number> = {
  BRONZE: 0,
  SILVER: 1000,
  GOLD: 2500,
  PLATINUM: 5000,
};

const SOURCE_VI: Record<string, string> = {
  BOOKING: 'Đặt sân',
  REVIEW: 'Đánh giá',
  BIRTHDAY: 'Sinh nhật',
  FIRST_BOOKING: 'Lần đặt đầu',
  REDEEM: 'Đổi điểm',
  EXPIRED: 'Hết hạn',
  ADMIN_ADJUST: 'Điều chỉnh',
};

const TIER_LADDER = [
  {
    key: 'BRONZE',
    min: 0,
    perks: ['Mặc định khi tham gia'],
    accent: 'from-amber-700/90 to-amber-900/80',
  },
  {
    key: 'SILVER',
    min: 1000,
    perks: ['Giảm 5% khi đặt', '1 giờ sân miễn phí / tháng'],
    accent: 'from-slate-400/90 to-slate-600/80',
  },
  {
    key: 'GOLD',
    min: 2500,
    perks: ['Giảm 10%', 'Ưu tiên khung giờ hot'],
    accent: 'from-amber-500/90 to-yellow-600/80',
  },
  {
    key: 'PLATINUM',
    min: 5000,
    perks: ['Giảm 15%', '5 giờ sân miễn phí / tháng'],
    accent: 'from-violet-500/90 to-indigo-700/80',
  },
] as const;

const EARN_RULES = [
  { title: 'Hoàn thành booking', detail: '1 điểm / 10.000đ giá trị thanh toán' },
  { title: 'Đánh giá cơ sở', detail: '+5 điểm mỗi lần' },
  { title: 'Lần đặt đầu tiên', detail: '+20 điểm (một lần)' },
  { title: 'Sinh nhật', detail: 'Điểm thưởng theo hạng (Vàng ×2, Bạch Kim ×3)' },
];

const IMG_HERO =
  'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=900&q=80';
const IMG_SIDE =
  'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=600&q=80';

interface PointsExpiring {
  points: number;
  expires_at: string;
}

interface HistoryRow {
  id: string;
  points: number;
  source: string;
  description: string;
  created_at: string;
  expires_at: string | null;
}

interface PointsPayload {
  tier: string;
  active_points: number;
  total_points: number;
  next_tier: string | null;
  points_to_next_tier: number;
  points_expiring_soon: PointsExpiring | null;
  history: HistoryRow[];
}

interface Meta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function tierProgressPct(tier: string, totalPoints: number, nextTier: string | null): number {
  if (!nextTier) return 100;
  const cur = TIER_MIN[tier] ?? 0;
  const nxt = TIER_MIN[nextTier] ?? cur;
  if (nxt <= cur) return 100;
  return Math.min(100, Math.round(((totalPoints - cur) / (nxt - cur)) * 100));
}

function PointsInitialSkeleton() {
  return (
    <div className="flex flex-col gap-6 min-h-[min(60vh,520px)]" aria-busy="true" aria-label="Đang tải">
      <div className="rounded-3xl border border-grey-100 bg-white p-5 md:p-7 shadow-md">
        <div className="animate-pulse space-y-5">
          <div className="h-4 w-28 rounded-md bg-grey-100" />
          <div className="flex flex-wrap gap-4">
            <div className="h-16 w-40 max-w-[45%] rounded-2xl bg-grey-50" />
            <div className="h-16 w-40 max-w-[45%] rounded-2xl bg-grey-50" />
          </div>
          <div className="h-36 rounded-2xl bg-grey-25" />
        </div>
      </div>
      <div className="h-20 rounded-2xl bg-grey-50 animate-pulse" />
    </div>
  );
}

export default function AccountPointsPage() {
  const [data, setData] = useState<PointsPayload | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (p: number) => {
    setLoading(true);
    const res = await api(`/api/v1/loyalty/me/points?page=${p}&limit=20`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.data) {
      setData(json.data);
      setMeta(json.meta ?? null);
    } else {
      setData(null);
      setMeta(null);
      toast.error(json.error?.message ?? 'Không tải được điểm tích lũy');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load(page);
  }, [page, load]);

  return (
    <div className="flex flex-col gap-8 pb-4">
      <section className="relative overflow-hidden rounded-3xl bg-primary-dark text-white shadow-lg">
        <div className="absolute inset-0 opacity-[0.12]">
          <Image
            src={IMG_HERO}
            alt=""
            fill
            className="object-cover object-center"
            sizes="100vw"
            priority
          />
        </div>
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/35 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-primary-light/25 blur-3xl" />

        <div className="relative grid gap-6 p-5 md:p-8 md:grid-cols-[1fr_minmax(140px,280px)] md:items-center">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <AccountBackLink />
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium text-white/90">
                <Star size={14} weight="fill" className="text-primary-light" />
                Courtly Rewards
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Điểm tích lũy</h1>
            <p className="text-sm md:text-base text-white/75 max-w-xl leading-relaxed">
              Tích điểm mỗi lần chơi, đổi giảm giá khi thanh toán và mở quyền lợi theo hạng thành viên.
            </p>
          </div>
          <div className="relative hidden md:block h-40 md:h-44 rounded-2xl overflow-hidden border border-white/20 shadow-md">
            <Image
              src={IMG_SIDE}
              alt="Sân cầu lông"
              fill
              className="object-cover"
            sizes="280px"
          />
            <div className="absolute inset-0 bg-gradient-to-t from-primary-dark/80 to-transparent" />
            <p className="absolute bottom-3 left-3 right-3 text-xs font-medium text-white/90">
              Đặt sân — tích điểm — nhận ưu đãi
            </p>
          </div>
        </div>
      </section>

      {loading && !data ? (
        <PointsInitialSkeleton />
      ) : !data ? (
        <p className="text-center text-grey-500 py-12">Không có dữ liệu</p>
      ) : (
        <>
          <section className="rounded-3xl border border-grey-100 bg-white p-5 md:p-7 shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-grey-400 mb-1">
                  Hạng hiện tại
                </p>
                <div className="flex items-center gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Trophy size={24} weight="fill" />
                  </span>
                  <p className="text-2xl font-bold text-grey-900">
                    {TIER_VI[data.tier] ?? data.tier}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:flex sm:gap-8">
                <div className="rounded-2xl bg-grey-25 border border-grey-100 px-4 py-3 min-w-[120px]">
                  <p className="text-xs text-grey-400 flex items-center gap-1">
                    <CoinVertical size={14} className="text-primary" />
                    Điểm dùng được
                  </p>
                  <p className="text-xl font-bold text-primary mt-0.5 tabular-nums">
                    {data.active_points.toLocaleString('vi-VN')}
                  </p>
                </div>
                <div className="rounded-2xl bg-grey-25 border border-grey-100 px-4 py-3 min-w-[120px]">
                  <p className="text-xs text-grey-400 flex items-center gap-1">
                    <Gift size={14} className="text-grey-500" />
                    Tổng điểm đời
                  </p>
                  <p className="text-xl font-bold text-grey-900 mt-0.5 tabular-nums">
                    {data.total_points.toLocaleString('vi-VN')}
                  </p>
                </div>
              </div>
            </div>

            {data.next_tier ? (
              <div>
                <div className="flex justify-between text-sm text-grey-500 mb-2">
                  <span>Lên hạng {TIER_VI[data.next_tier] ?? data.next_tier}</span>
                  <span className="font-medium text-grey-700">
                    Còn {data.points_to_next_tier.toLocaleString('vi-VN')} điểm tích lũy
                  </span>
                </div>
                <div className="h-3 rounded-full bg-grey-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-primary-pressed transition-all duration-500"
                    style={{
                      width: `${tierProgressPct(data.tier, data.total_points, data.next_tier)}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-grey-400 mt-2">
                  Hạng dựa trên tổng điểm tích lũy (lifetime), không phải chỉ điểm đang dùng được.
                </p>
              </div>
            ) : (
              <p className="text-sm text-grey-500 flex items-center gap-2">
                <Trophy size={18} className="text-primary" weight="fill" />
                Bạn đã đạt hạng cao nhất — cảm ơn bạn đã đồng hành cùng Courtly.
              </p>
            )}
          </section>

          {data.points_expiring_soon && (
            <div className="flex gap-4 rounded-3xl border border-primary/30 bg-gradient-to-br from-primary-light/50 to-white px-5 py-4 shadow-sm">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white border border-primary/20 text-primary">
                <Timer size={26} weight="fill" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-grey-900 flex items-center gap-2">
                  <WarningCircle size={18} weight="fill" className="text-primary shrink-0" />
                  Điểm sắp hết hạn
                </p>
                <p className="text-sm text-grey-600 mt-1 leading-relaxed">
                  <strong className="text-grey-900">
                    {data.points_expiring_soon.points.toLocaleString('vi-VN')} điểm
                  </strong>{' '}
                  sẽ hết hạn trước ngày {formatWhen(data.points_expiring_soon.expires_at)}. Hãy dùng khi
                  thanh toán booking (10 điểm = 1.000đ).
                </p>
              </div>
            </div>
          )}

          <section>
            <h2 className="text-lg font-bold text-grey-900 mb-1">Các hạng thành viên</h2>
            <p className="text-sm text-grey-500 mb-4">
              Ngưỡng theo tổng điểm tích lũy — xem bạn đang ở đâu trên thang.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {TIER_LADDER.map((step) => {
                const active = data.tier === step.key;
                return (
                  <div
                    key={step.key}
                    className={`relative overflow-hidden rounded-2xl border p-4 shadow-sm transition-shadow ${
                      active
                        ? 'border-primary ring-2 ring-primary/20 bg-white'
                        : 'border-grey-100 bg-white'
                    }`}
                  >
                    <div
                      className={`absolute inset-0 opacity-[0.08] bg-gradient-to-br ${step.accent}`}
                    />
                    <div className="relative">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="font-bold text-grey-900">{TIER_VI[step.key]}</p>
                        {active && (
                          <span className="text-[10px] font-bold uppercase tracking-wide text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                            Của bạn
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-grey-500 mb-2">
                        Từ {step.min.toLocaleString('vi-VN')} điểm tích lũy
                      </p>
                      <ul className="text-xs text-grey-600 space-y-1">
                        {step.perks.map((p) => (
                          <li key={p} className="flex gap-1.5">
                            <span className="text-primary mt-0.5">•</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-grey-100 bg-white p-5 md:p-6 shadow-md">
              <h2 className="text-base font-bold text-grey-900 mb-1">Cách tích điểm</h2>
              <p className="text-xs text-grey-400 mb-4">Tóm tắt theo chương trình hiện hành</p>
              <ul className="space-y-3">
                {EARN_RULES.map((r) => (
                  <li
                    key={r.title}
                    className="flex gap-3 rounded-xl bg-grey-25 border border-grey-100/80 px-3 py-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary border border-grey-100">
                      <Star size={18} weight="fill" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-grey-900">{r.title}</p>
                      <p className="text-xs text-grey-500 mt-0.5">{r.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-grey-100 bg-grey-25 p-5 md:p-6 shadow-inner overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-primary/10 blur-2xl" />
              <h2 className="text-base font-bold text-grey-900 mb-3 relative">Quy đổi & hết hạn</h2>
              <ul className="space-y-3 text-sm text-grey-600 relative">
                <li className="flex gap-2">
                  <CoinVertical className="text-primary shrink-0 mt-0.5" size={20} />
                  <span>
                    <strong className="text-grey-900">10 điểm = 1.000đ</strong> khi thanh toán booking
                    (sau voucher).
                  </span>
                </li>
                <li className="flex gap-2">
                  <Timer className="text-primary shrink-0 mt-0.5" size={20} />
                  <span>
                    Điểm có thời hạn <strong className="text-grey-900">12 tháng</strong> kể từ ngày tích.
                    Hệ thống nhắc trước khi hết hạn.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Gift className="text-primary shrink-0 mt-0.5" size={20} />
                  <span>
                    Tiếp tục đặt sân để duy trì hạng và nhận thêm điểm thưởng theo sự kiện.
                  </span>
                </li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-grey-900 mb-1">Lịch sử điểm</h2>
            <p className="text-sm text-grey-500 mb-4">
              {meta ? (
                <>
                  Hiển thị {data.history.length} giao dịch
                  {meta.total > 0 ? ` · Tổng ${meta.total.toLocaleString('vi-VN')} bản ghi` : ''}
                </>
              ) : (
                'Chi tiết cộng trừ điểm'
              )}
            </p>
            {loading ? (
              <div className="flex justify-center py-10">
                <SpinnerGap className="w-6 h-6 text-primary animate-spin" />
              </div>
            ) : data.history.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-grey-100 bg-grey-25 px-6 py-12 text-center">
                <Star size={40} className="mx-auto text-grey-200 mb-3" weight="duotone" />
                <p className="text-grey-500 text-sm">Chưa có giao dịch điểm.</p>
                <p className="text-xs text-grey-400 mt-2">
                  Hoàn thành booking hoặc đánh giá cơ sở để bắt đầu tích điểm.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.history.map((row) => (
                  <li
                    key={row.id}
                    className="rounded-2xl border border-grey-100 bg-white p-4 shadow-sm hover:border-grey-200 transition-colors"
                  >
                    <div className="flex justify-between gap-3 items-start">
                      <div className="min-w-0 flex gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-grey-25 text-grey-500 border border-grey-100">
                          <CoinVertical size={22} />
                        </span>
                        <div>
                          <p className="font-medium text-grey-900 text-sm line-clamp-2">
                            {row.description || SOURCE_VI[row.source] || row.source}
                          </p>
                          <p className="text-xs text-grey-400 mt-1">
                            {SOURCE_VI[row.source] ?? row.source} · {formatWhen(row.created_at)}
                            {row.expires_at ? ` · Hết hạn: ${formatWhen(row.expires_at)}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold shrink-0 tabular-nums ${
                          row.points >= 0 ? 'text-primary' : 'text-red'
                        }`}
                      >
                        {row.points >= 0 ? '+' : ''}
                        {row.points.toLocaleString('vi-VN')}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {meta && meta.totalPages > 1 && (
              <div className="flex justify-center items-center gap-3 mt-6">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-grey-100 bg-white disabled:opacity-40 hover:bg-grey-50 shadow-xs"
                >
                  Trước
                </button>
                <span className="text-sm text-grey-500 tabular-nums">
                  Trang {page} / {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= meta.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-grey-100 bg-white disabled:opacity-40 hover:bg-grey-50 shadow-xs"
                >
                  Sau
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
