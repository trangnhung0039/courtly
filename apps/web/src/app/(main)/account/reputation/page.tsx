'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ChartLine, CheckCircle, ShieldCheck, SpinnerGap, Star, UserCircle, XCircle } from '@phosphor-icons/react'
import { AccountBackLink } from '@/components/account-back-link';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface BadgeItem {
  key: string;
  name: string;
  description: string;
}

interface ReputationPayload {
  reputation_score: number;
  on_time_rate: number;
  cancellation_rate: number;
  total_completed: number;
  total_reviews: number;
  badges: BadgeItem[];
}

const IMG_HERO =
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=960&q=80';
const IMG_TRUST =
  'https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=400&q=80';

function ReputationInitialSkeleton() {
  return (
    <div className="flex flex-col gap-6 min-h-[min(55vh,480px)]" aria-busy="true" aria-label="Đang tải">
      <div className="rounded-3xl border border-grey-100 bg-white p-6 md:p-8 shadow-md">
        <div className="animate-pulse flex flex-col lg:flex-row lg:items-center gap-8">
          <div className="mx-auto h-[130px] w-[220px] rounded-full bg-grey-50 md:h-[150px] md:w-[260px]" />
          <div className="flex-1 grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-grey-25" />
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-5 w-48 rounded-md bg-grey-100 animate-pulse" />
        <div className="h-4 w-full max-w-md rounded-md bg-grey-50 animate-pulse" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-grey-50 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}

const FACTOR_ROWS = [
  {
    label: 'Tỷ lệ hoàn thành',
    hint: 'Booking hoàn thành so với tổng số booking của bạn (tham chiếu hệ thống).',
    icon: CheckCircle,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
  },
  {
    label: 'Tỷ lệ hủy',
    hint: 'Hủy nhiều có thể làm điểm uy tín giảm — hãy đặt khi đã chắc chắn.',
    icon: XCircle,
    color: 'text-red',
    bg: 'bg-red-light',
  },
  {
    label: 'Số lần hoàn thành',
    hint: 'Chơi đều đặn giúp hồ sơ tin cậy hơn với chủ sân.',
    icon: ChartLine,
    color: 'text-primary',
    bg: 'bg-primary/8',
  },
  {
    label: 'Đánh giá đã gửi',
    hint: 'Góp ý sau khi chơi giúp cộng đồng minh bạch hơn.',
    icon: Star,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
  },
];

function ScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 78;
  const arcLen = Math.PI * r;
  const dashOffset = arcLen * (1 - clamped / 100);

  return (
    <div className="relative mx-auto w-[220px] h-[130px] md:w-[260px] md:h-[150px]">
      <svg
        className="w-full h-full"
        viewBox="0 0 200 118"
        aria-hidden
      >
        <path
          d="M 22 100 A 78 78 0 0 1 178 100"
          fill="none"
          stroke="#D6E6F2"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 22 100 A 78 78 0 0 1 178 100"
          fill="none"
          stroke="#4988C4"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center w-full">
        <p className="text-5xl md:text-6xl font-bold text-grey-900 tabular-nums leading-none">
          {clamped}
        </p>
        <p className="text-xs text-grey-400 mt-2 font-medium">Điểm uy tín · 0–100</p>
      </div>
    </div>
  );
}

export default function AccountReputationPage() {
  const [data, setData] = useState<ReputationPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRep() {
      const res = await api('/api/v1/loyalty/me/reputation');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        setData(json.data);
      } else {
        setData(null);
        toast.error(json.error?.message ?? 'Không tải được điểm uy tín');
      }
      setLoading(false);
    }
    fetchRep();
  }, []);

  return (
    <div className="flex flex-col gap-8 pb-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2854] via-[#1C4D8D] to-[#4988C4] text-white shadow-lg">
        <div className="absolute inset-0 opacity-20">
          <Image
            src={IMG_HERO}
            alt=""
            fill
            className="object-cover object-[center_30%]"
            sizes="100vw"
            priority
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-primary-dark/95 via-primary-dark/85 to-transparent" />
        <div className="relative p-5 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex flex-col gap-3 max-w-xl">
            <div className="flex items-center gap-3">
              <AccountBackLink />
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium">
                <ShieldCheck size={14} weight="fill" className="text-primary-light" />
                Player Trust
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Uy tín người chơi</h1>
            <p className="text-sm md:text-base text-white/80 leading-relaxed">
              Điểm uy tín phản ánh thói quen đặt sân: hoàn thành đúng hẹn, hạn chế hủy và tương tác tích
              cực. Huy hiệu giúp chủ sân nhận diện khách đáng tin.
            </p>
          </div>
          <div className="relative hidden lg:block w-[200px] h-[140px] shrink-0 rounded-2xl overflow-hidden border border-white/25 shadow-lg">
            <Image
              src={IMG_TRUST}
              alt=""
              fill
              className="object-cover"
              sizes="200px"
            />
          </div>
        </div>
      </section>

      {loading ? (
        <ReputationInitialSkeleton />
      ) : !data ? (
        <p className="text-center text-grey-500 py-12">Không có dữ liệu</p>
      ) : (
        <>
          <section className="rounded-3xl border border-grey-100 bg-white p-6 md:p-8 shadow-md">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="flex-1 flex flex-col items-center">
                <p className="text-sm font-medium text-grey-400 mb-4">Tổng quan</p>
                <ScoreGauge score={data.reputation_score} />
              </div>
              <div className="flex-1 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-grey-25 border border-grey-100 p-4 text-center">
                  <p className="text-2xl font-bold text-grey-900 tabular-nums">{data.on_time_rate}%</p>
                  <p className="text-xs text-grey-500 mt-1">Hoàn thành (tỷ lệ)</p>
                </div>
                <div className="rounded-2xl bg-grey-25 border border-grey-100 p-4 text-center">
                  <p className="text-2xl font-bold text-grey-900 tabular-nums">
                    {data.cancellation_rate}%
                  </p>
                  <p className="text-xs text-grey-500 mt-1">Hủy (tỷ lệ)</p>
                </div>
                <div className="rounded-2xl bg-grey-25 border border-grey-100 p-4 text-center">
                  <p className="text-2xl font-bold text-primary tabular-nums">{data.total_completed}</p>
                  <p className="text-xs text-grey-500 mt-1">Booking hoàn thành</p>
                </div>
                <div className="rounded-2xl bg-grey-25 border border-grey-100 p-4 text-center">
                  <p className="text-2xl font-bold text-grey-900 tabular-nums">{data.total_reviews}</p>
                  <p className="text-xs text-grey-500 mt-1">Đánh giá đã gửi</p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-grey-900 mb-1">Chỉ số ảnh hưởng uy tín</h2>
            <p className="text-sm text-grey-500 mb-4">
              Hệ thống kết hợp nhiều yếu tố; dưới đây là các số liệu chính bạn có thể theo dõi.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {FACTOR_ROWS.map((row, i) => {
                const Icon = row.icon;
                const values = [
                  `${data.on_time_rate}%`,
                  `${data.cancellation_rate}%`,
                  String(data.total_completed),
                  String(data.total_reviews),
                ];
                return (
                  <div
                    key={row.label}
                    className="flex gap-3 rounded-2xl border border-grey-100 bg-white p-4 shadow-sm"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${row.bg} ${row.color}`}
                    >
                      <Icon size={24} weight="fill" />
                    </span>
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
                        <p className="font-semibold text-grey-900 text-sm leading-snug">{row.label}</p>
                        <span className="text-base font-bold text-grey-900 tabular-nums">
                          {values[i]}
                        </span>
                      </div>
                      <p className="text-xs text-grey-500 leading-snug">{row.hint}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-3xl border border-grey-100 bg-gradient-to-br from-grey-25 to-white p-5 md:p-6 shadow-inner">
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white border border-grey-100 text-primary shadow-xs">
                <UserCircle size={32} weight="duotone" />
              </div>
              <div>
                <h2 className="text-base font-bold text-grey-900">Gợi ý cải thiện</h2>
                <ul className="mt-2 text-sm text-grey-600 space-y-2 list-disc list-inside marker:text-primary">
                  <li>Đến đúng giờ và hoàn thành buổi chơi để giữ tỷ lệ hoàn thành cao.</li>
                  <li>Chỉ hủy khi thật sự cần; đặt lại khung giờ thay vì hủy nếu có thể.</li>
                  <li>Sau mỗi buổi, dành một phút đánh giá cơ sở — vừa giúp cộng đồng vừa tích điểm.</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-grey-900 mb-1">Huy hiệu</h2>
            <p className="text-sm text-grey-500 mb-4">
              Mở khóa khi đạt điều kiện — hiển thị trong hồ sơ uy tín của bạn.
            </p>
            {data.badges.length === 0 ? (
              <div className="grid gap-4 md:grid-cols-[1fr_200px] rounded-3xl border border-dashed border-grey-200 bg-grey-25 overflow-hidden">
                <div className="p-6 md:p-8 flex flex-col justify-center">
                  <ShieldCheck size={36} className="text-grey-300 mb-3" weight="duotone" />
                  <p className="font-semibold text-grey-700">Chưa có huy hiệu</p>
                  <p className="text-sm text-grey-500 mt-2 leading-relaxed">
                    Đặt sân đều đặn, giữ uy tín cao và lên hạng thành viên để mở khóa huy hiệu Đáng tin
                    cậy, Người chơi thường xuyên hoặc VIP.
                  </p>
                </div>
                <div className="relative min-h-[160px] md:min-h-0">
                  <Image
                    src={IMG_TRUST}
                    alt=""
                    fill
                    className="object-cover opacity-90"
                    sizes="200px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-grey-25 via-grey-25/60 to-transparent md:from-grey-25 md:via-transparent" />
                </div>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {data.badges.map((b) => (
                  <li
                    key={b.key}
                    className="group relative overflow-hidden rounded-2xl border border-grey-100 bg-white p-5 shadow-md hover:border-primary/25 transition-colors"
                  >
                    <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-primary/10 blur-2xl group-hover:bg-primary/15 transition-colors" />
                    <div className="relative flex gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                        <ShieldCheck size={28} weight="fill" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-grey-900 text-lg">{b.name}</p>
                        <p className="text-sm text-grey-500 mt-1 leading-relaxed">{b.description}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
