'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

const OWNER_TIER_OPTIONS = [
  { value: '', label: 'Mọi tier' },
  { value: 'STARTER', label: 'STARTER' },
  { value: 'PARTNER', label: 'PARTNER' },
  { value: 'PREMIUM', label: 'PREMIUM' },
  { value: 'ELITE', label: 'ELITE' },
];

const OWNER_SORT_OPTIONS = [
  { value: 'bookings_desc', label: 'Booking tháng' },
  { value: 'rating_desc', label: 'Rating' },
  { value: 'fill_rate_desc', label: 'Fill rate' },
];

interface Row {
  user_id: string;
  full_name: string;
  email: string;
  tier: string;
  monthly_bookings: number;
  avg_rating: number;
  fill_rate: number;
  subscription_plan: string;
}

export default function OwnerRankingsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [meta, setMeta] = useState<{ stats: Record<string, number>; total_pages: number } | null>(null);
  const [page, setPage] = useState(1);
  const [tier, setTier] = useState('');
  const [sort, setSort] = useState('bookings_desc');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15', sort });
      if (tier) q.set('tier', tier);
      if (search.trim()) q.set('search', search.trim());
      const res = await api(`/api/v1/admin/rankings/owners?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setMeta({ stats: json.meta?.stats ?? {}, total_pages: json.meta?.total_pages ?? 1 });
    } catch {
      toast.error('Không tải bảng xếp hạng owner');
    } finally {
      setLoading(false);
    }
  }, [page, tier, sort, search]);

  useEffect(() => { void load(); }, [load]);

  const columns: Column[] = [
    {
      key: 'name',
      label: 'Chủ sân',
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F2854]">{r.full_name}</p>
          <p className="text-xs text-[#7393B0]">{r.email}</p>
        </div>
      ),
    },
    { key: 'tier', label: 'Tier', render: (r) => <StatusBadge status={r.tier} size="sm" /> },
    { key: 'mb', label: 'Booking tháng', render: (r) => r.monthly_bookings },
    { key: 'ar', label: 'Rating TB', render: (r) => r.avg_rating },
    { key: 'fr', label: 'Fill %', render: (r) => r.fill_rate },
    { key: 'pl', label: 'Gói', render: (r) => r.subscription_plan },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-4">Xếp hạng chủ sân</h1>

      {meta?.stats && (
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.entries(meta.stats).map(([k, v]) => (
            <span key={k} className="px-3 py-1 rounded-full bg-white border text-xs text-[#4A6A8A]">
              {k}: {v}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-4">
        <AdminSelect
          className="min-w-[160px]"
          value={tier}
          options={OWNER_TIER_OPTIONS}
          onChange={(v) => {
            setTier(v);
            setPage(1);
          }}
        />
        <AdminSelect
          className="min-w-[200px]"
          value={sort}
          options={OWNER_SORT_OPTIONS}
          onChange={(v) => {
            setSort(v);
            setPage(1);
          }}
        />
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        page={page}
        totalPages={meta?.total_pages ?? 1}
        onPageChange={setPage}
        searchValue={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        emptyMessage="Không có dữ liệu"
      />
    </div>
  );
}
