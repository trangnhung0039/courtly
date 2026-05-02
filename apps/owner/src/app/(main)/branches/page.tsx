'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Buildings, Plus, Star, SpinnerGap, MapPin } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface Branch {
  id: string;
  name: string;
  address: string;
  city: string;
  district: string;
  status: string;
  total_courts: number;
  avg_rating: number | null;
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-grey-50 text-grey-500',
  PENDING: 'bg-amber-50 text-amber-600',
  ACTIVE: 'bg-emerald-50 text-emerald-600',
  INACTIVE: 'bg-slate-100 text-slate-600',
  REJECTED: 'bg-red-50 text-red-600',
  REVISION_REQUESTED: 'bg-orange-50 text-orange-600',
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  REJECTED: 'Từ chối',
  REVISION_REQUESTED: 'Cần chỉnh sửa',
};

function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5 flex flex-col gap-3 animate-pulse">
      <div className="h-5 bg-grey-50 rounded-lg w-2/3" />
      <div className="h-4 bg-grey-50 rounded-lg w-full" />
      <div className="flex items-center gap-2 mt-1">
        <div className="h-6 bg-grey-50 rounded-full w-20" />
        <div className="h-4 bg-grey-50 rounded w-16" />
      </div>
    </div>
  );
}

function StarRating({ value }: { value: number | null }) {
  const rating = value ?? 0;
  return (
    <div className="flex items-center gap-1">
      <Star size={14} weight={rating > 0 ? 'fill' : 'regular'} className="text-amber-400" />
      <span className="text-xs text-grey-500">
        {rating > 0 ? rating.toFixed(1) : 'Chưa có'}
      </span>
    </div>
  );
}

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchBranches() {
      try {
        const res = await api('/api/v1/branches/me');
        const json = await res.json();
        if (res.ok) {
          setBranches(json.data ?? []);
        } else {
          toast.error(json.error?.message || 'Không thể tải danh sách cơ sở');
        }
      } catch {
        toast.error('Lỗi kết nối, thử lại sau');
      } finally {
        setLoading(false);
      }
    }

    void fetchBranches();
  }, []);

  function branchHref(branch: Branch) {
    if (branch.status === 'DRAFT') {
      return `/branches/new?draft=${branch.id}`;
    }
    return `/branches/${branch.id}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-grey-900">Cơ sở của tôi</h1>
        <Link
          href="/branches/new"
          className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-10 rounded-xl font-bold px-4 text-sm transition-colors"
        >
          <Plus size={18} weight="bold" />
          Thêm cơ sở
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : branches.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-16 h-16 rounded-2xl bg-grey-50 flex items-center justify-center">
            <Buildings size={32} className="text-grey-300" />
          </div>
          <div className="text-center">
            <p className="font-bold text-grey-900">Bạn chưa có cơ sở nào</p>
            <p className="text-sm text-grey-400 mt-1">Thêm cơ sở đầu tiên để bắt đầu nhận đặt sân</p>
          </div>
          <Link
            href="/branches/new"
            className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-10 rounded-xl font-bold px-5 text-sm transition-colors"
          >
            <Plus size={18} weight="bold" />
            Thêm cơ sở
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branches.map((branch, i) => (
            <Link
              key={branch.id}
              href={branchHref(branch)}
              className="animate-stagger-in bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5 flex flex-col gap-3 hover:border-primary/30 hover:shadow-[0_8px_32px_-1px_rgba(0,0,0,0.06)] transition-all"
              style={{ '--stagger-index': i } as React.CSSProperties}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-grey-900 leading-snug">{branch.name}</p>
                <span
                  className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[branch.status] ?? 'bg-grey-50 text-grey-500'}`}
                >
                  {STATUS_LABEL[branch.status] ?? branch.status}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-sm text-grey-400">
                <MapPin size={14} className="shrink-0" />
                <span className="truncate">{branch.address}, {branch.district}</span>
              </div>

              <div className="flex items-center gap-3 pt-1 border-t border-grey-50">
                <span className="text-xs text-grey-500">
                  {branch.total_courts ?? 0} sân
                </span>
                <span className="w-px h-3 bg-grey-100" />
                <StarRating value={branch.avg_rating} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
