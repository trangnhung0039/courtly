'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Buildings, Plus, ArrowRight, SpinnerGap, ShieldCheck, PencilCircle, Clock, CheckCircle, Lock, CalendarDots, CourtBasketball, MapPin, Star } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';

interface Branch {
  id: string;
  name: string;
  status: string;
  total_courts: number;
  address?: string;
  district?: string;
  avg_rating?: number | null;
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await api('/api/v1/branches/me');
        const json = await res.json();
        setBranches(json.data ?? []);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    }
    void fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  const verified =
    user?.status !== 'PENDING_VERIFICATION' &&
    user?.status !== 'UNVERIFIED';

  if (!verified) {
    return <UnverifiedView name={user?.full_name} />;
  }

  if (branches.length === 0) {
    return <EmptyView name={user?.full_name} />;
  }

  return <ActiveView name={user?.full_name} branches={branches} />;
}

/* ═══════════════════════════════════════════════ */
/*  STATE 1: Chưa xác minh                        */
/* ═══════════════════════════════════════════════ */

function UnverifiedView({ name }: { name?: string }) {
  return (
    <div className="flex flex-col gap-6">
      {/* Hero verification card */}
      <div
        className="animate-stagger-in relative overflow-hidden rounded-3xl bg-primary-dark p-6 md:p-8"
        style={{ '--stagger-index': 0 } as React.CSSProperties}
      >
        {/* Decorative circles */}
        <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/[0.03]" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-white/[0.03]" />

        <div className="relative flex flex-col gap-5">
          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
            <ShieldCheck size={24} weight="duotone" className="text-primary-light" />
          </div>

          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white">
              Chào {name || 'bạn'}!
            </h1>
            <p className="text-sm text-white/50 mt-1.5 max-w-md">
              Xác minh danh tính để bắt đầu thêm cơ sở và nhận đặt sân
              từ khách hàng.
            </p>
          </div>

          {/* Steps preview */}
          <div className="flex items-center gap-3">
            {['CCCD / CMND', 'Ảnh cơ sở', 'Thông tin liên hệ'].map(
              (step, i) => (
                <div key={step} className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-white/10 text-white/60 text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="text-xs text-white/40 hidden sm:block">
                    {step}
                  </span>
                </div>
              ),
            )}
          </div>

          <Link
            href="/verification"
            className="self-start flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-11 rounded-xl font-bold px-5 text-sm transition-colors"
          >
            Bắt đầu xác minh
            <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>

      {/* Locked features */}
      <div
        className="animate-stagger-in"
        style={{ '--stagger-index': 1 } as React.CSSProperties}
      >
        <p className="text-xs font-medium text-grey-400 uppercase tracking-wider mb-3 px-1">
          Sau khi xác minh
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <LockedCard icon={Buildings} label="Thêm cơ sở" />
          <LockedCard icon={CourtBasketball} label="Quản lý sân" />
          <LockedCard icon={CalendarDots} label="Xem lịch đặt" />
        </div>
      </div>
    </div>
  );
}

function LockedCard({
  icon: Icon,
  label,
}: {
  icon: React.ElementType;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-grey-100 bg-grey-25/50 p-4 opacity-60">
      <div className="relative">
        <div className="w-10 h-10 rounded-xl bg-grey-50 flex items-center justify-center">
          <Icon size={20} className="text-grey-300" />
        </div>
        <Lock
          size={12}
          weight="fill"
          className="absolute -bottom-0.5 -right-0.5 text-grey-400 bg-white rounded-full"
        />
      </div>
      <span className="text-sm text-grey-400 font-medium">{label}</span>
    </div>
  );
}

/* ═══════════════════════════════════════════════ */
/*  STATE 2: Đã xác minh, chưa có cơ sở          */
/* ═══════════════════════════════════════════════ */

function EmptyView({ name }: { name?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div
        className="animate-stagger-in"
        style={{ '--stagger-index': 0 } as React.CSSProperties}
      >
        <p className="text-grey-400 text-sm">
          Chào{' '}
          <span className="text-grey-900 font-bold">{name || 'bạn'}</span>
        </p>
      </div>

      {/* Verified badge */}
      <div
        className="animate-stagger-in flex items-center gap-2.5 px-1"
        style={{ '--stagger-index': 1 } as React.CSSProperties}
      >
        <CheckCircle
          size={18}
          weight="fill"
          className="text-emerald-500"
        />
        <span className="text-sm text-emerald-700 font-medium">
          Tài khoản đã xác minh
        </span>
      </div>

      {/* Empty state card */}
      <div
        className="animate-stagger-in flex flex-col items-center text-center gap-5 py-16 px-6 bg-white rounded-3xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]"
        style={{ '--stagger-index': 2 } as React.CSSProperties}
      >
        <div className="w-20 h-20 rounded-3xl bg-primary/8 flex items-center justify-center">
          <Buildings size={36} weight="duotone" className="text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-grey-900">
            Thêm cơ sở đầu tiên
          </h2>
          <p className="text-sm text-grey-400 mt-1.5 max-w-sm">
            Tạo cơ sở cầu lông để khách hàng tìm thấy và đặt sân của bạn
            trên Courtly.
          </p>
        </div>
        <Link
          href="/branches/new"
          className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-12 rounded-[14px] font-bold px-6 text-base transition-colors"
        >
          <Plus size={20} weight="bold" />
          Thêm cơ sở
        </Link>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════ */
/*  STATE 3: Đã xác minh, có cơ sở               */
/* ═══════════════════════════════════════════════ */

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-grey-50 text-grey-500',
  PENDING: 'bg-amber-50 text-amber-600',
  ACTIVE: 'bg-emerald-50 text-emerald-600',
  REJECTED: 'bg-red-50 text-red-600',
  REVISION_REQUESTED: 'bg-orange-50 text-orange-600',
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hoạt động',
  REJECTED: 'Từ chối',
  REVISION_REQUESTED: 'Cần chỉnh sửa',
};

function ActiveView({
  name,
  branches,
}: {
  name?: string;
  branches: Branch[];
}) {
  const drafts = branches.filter((b) => b.status === 'DRAFT');
  const pending = branches.filter((b) => b.status === 'PENDING');
  const actives = branches.filter((b) => b.status === 'ACTIVE');
  const rejected = branches.filter(
    (b) => b.status === 'REJECTED' || b.status === 'REVISION_REQUESTED',
  );
  const totalCourts = branches.reduce(
    (s, b) => s + (b.total_courts ?? 0),
    0,
  );

  const alerts = [
    ...(drafts.length > 0
      ? [{ count: drafts.length, label: 'nháp cần hoàn tất', color: 'text-orange-600' }]
      : []),
    ...(pending.length > 0
      ? [{ count: pending.length, label: 'chờ duyệt', color: 'text-amber-600' }]
      : []),
    ...(rejected.length > 0
      ? [{ count: rejected.length, label: 'cần chỉnh sửa', color: 'text-red-600' }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header row */}
      <div
        className="animate-stagger-in flex items-end justify-between"
        style={{ '--stagger-index': 0 } as React.CSSProperties}
      >
        <div>
          <p className="text-grey-400 text-sm">
            Chào{' '}
            <span className="text-grey-900 font-bold">
              {name || 'bạn'}
            </span>
          </p>
          {/* Inline stats */}
          <div className="flex items-center gap-1.5 mt-1 text-sm">
            <span className="font-bold text-grey-900">
              {branches.length}
            </span>
            <span className="text-grey-400">cơ sở</span>
            <span className="text-grey-200 mx-0.5">·</span>
            <span className="font-bold text-grey-900">{totalCourts}</span>
            <span className="text-grey-400">sân</span>
            <span className="text-grey-200 mx-0.5">·</span>
            <span className="font-bold text-emerald-600">
              {actives.length}
            </span>
            <span className="text-grey-400">hoạt động</span>
          </div>
        </div>
        <Link
          href="/branches/new"
          className="flex items-center gap-1.5 bg-primary text-white hover:bg-primary-pressed h-9 rounded-xl font-bold px-3.5 text-xs transition-colors shrink-0"
        >
          <Plus size={14} weight="bold" />
          Thêm cơ sở
        </Link>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div
          className="animate-stagger-in flex flex-wrap items-center gap-x-4 gap-y-1 bg-white rounded-2xl border border-grey-100 px-4 py-3"
          style={{ '--stagger-index': 1 } as React.CSSProperties}
        >
          {alerts.map((a) => (
            <span key={a.label} className="text-sm">
              <span className={`font-bold ${a.color}`}>{a.count}</span>{' '}
              <span className="text-grey-500">{a.label}</span>
            </span>
          ))}
        </div>
      )}

      {/* Branch cards */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-medium text-grey-400 uppercase tracking-wider">
            Cơ sở của bạn
          </p>
          <Link
            href="/branches"
            className="text-xs font-medium text-primary hover:underline"
          >
            Xem tất cả
          </Link>
        </div>

        <div className="flex flex-col gap-3">
          {branches.slice(0, 6).map((branch, i) => (
            <BranchRow key={branch.id} branch={branch} index={i + 2} />
          ))}
        </div>
      </div>

      {/* Quick actions */}
      {actives.length > 0 && (
        <div
          className="animate-stagger-in"
          style={
            {
              '--stagger-index': branches.length + 2,
            } as React.CSSProperties
          }
        >
          <p className="text-xs font-medium text-grey-400 uppercase tracking-wider mb-3 px-1">
            Thao tác nhanh
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <QuickAction
              icon={CalendarDots}
              label="Xem lịch sân"
              href={`/branches/${actives[0]!.id}/schedule`}
            />
            <QuickAction
              icon={CourtBasketball}
              label="Quản lý sân"
              href={`/branches/${actives[0]!.id}/courts`}
            />
            <QuickAction
              icon={Buildings}
              label="Chi tiết cơ sở"
              href={`/branches/${actives[0]!.id}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function BranchRow({
  branch,
  index,
}: {
  branch: Branch;
  index: number;
}) {
  const href =
    branch.status === 'DRAFT'
      ? `/branches/new?draft=${branch.id}`
      : `/branches/${branch.id}`;

  return (
    <Link
      href={href}
      className="animate-stagger-in bg-white rounded-2xl border border-grey-100 p-4 flex items-center gap-4 hover:border-primary/20 hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] transition-all group"
      style={{ '--stagger-index': index } as React.CSSProperties}
    >
      {/* Icon */}
      <div className="w-11 h-11 rounded-xl bg-primary/8 flex items-center justify-center shrink-0 group-hover:bg-primary/12 transition-colors">
        <Buildings size={22} weight="duotone" className="text-primary" />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-grey-900 truncate">
            {branch.name}
          </p>
          <span
            className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[branch.status] ?? 'bg-grey-50 text-grey-500'}`}
          >
            {STATUS_LABEL[branch.status] ?? branch.status}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-1">
          {branch.address && (
            <span className="flex items-center gap-1 text-xs text-grey-400 truncate">
              <MapPin size={12} className="shrink-0" />
              {branch.district || branch.address}
            </span>
          )}
          <span className="text-xs text-grey-400">
            {branch.total_courts ?? 0} sân
          </span>
          {branch.avg_rating != null && branch.avg_rating > 0 && (
            <span className="flex items-center gap-0.5 text-xs text-amber-500">
              <Star size={12} weight="fill" />
              {branch.avg_rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      {/* Arrow */}
      <ArrowRight
        size={16}
        className="text-grey-300 shrink-0 group-hover:text-primary group-hover:translate-x-0.5 transition-all"
      />
    </Link>
  );
}

function QuickAction({
  icon: Icon,
  label,
  href,
}: {
  icon: React.ElementType;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl border border-grey-100 bg-white p-3.5 hover:border-primary/20 hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] transition-all group"
    >
      <div className="w-9 h-9 rounded-xl bg-grey-50 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
        <Icon
          size={18}
          className="text-grey-500 group-hover:text-primary transition-colors"
        />
      </div>
      <span className="text-sm font-medium text-grey-700 group-hover:text-grey-900 transition-colors">
        {label}
      </span>
    </Link>
  );
}
