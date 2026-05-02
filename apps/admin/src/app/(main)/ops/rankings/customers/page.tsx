'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

const CUSTOMER_TIER_OPTIONS = [
  { value: '', label: 'Mọi tier' },
  { value: 'BRONZE', label: 'BRONZE' },
  { value: 'SILVER', label: 'SILVER' },
  { value: 'GOLD', label: 'GOLD' },
  { value: 'PLATINUM', label: 'PLATINUM' },
];

const CUSTOMER_SORT_OPTIONS = [
  { value: 'points_desc', label: 'Điểm giảm dần' },
  { value: 'points_asc', label: 'Điểm tăng dần' },
  { value: 'reputation_desc', label: 'Uy tín' },
];

interface Row {
  user_id: string;
  full_name: string;
  email: string;
  tier: string;
  active_points: number;
  total_points: number;
  reputation_score: number;
  status: string;
}

export default function CustomerRankingsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [meta, setMeta] = useState<{ stats: Record<string, number>; total_pages: number } | null>(null);
  const [page, setPage] = useState(1);
  const [tier, setTier] = useState('');
  const [sort, setSort] = useState('points_desc');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [adjUser, setAdjUser] = useState<Row | null>(null);
  const [points, setPoints] = useState(0);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15', sort });
      if (tier) q.set('tier', tier);
      if (search.trim()) q.set('search', search.trim());
      const res = await api(`/api/v1/admin/rankings/customers?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setMeta({ stats: json.meta?.stats ?? {}, total_pages: json.meta?.total_pages ?? 1 });
    } catch {
      toast.error('Không tải bảng xếp hạng');
    } finally {
      setLoading(false);
    }
  }, [page, tier, sort, search]);

  useEffect(() => { void load(); }, [load]);

  const submitAdjust = async () => {
    if (!adjUser || !note.trim()) {
      toast.error('Nhập ghi chú');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/rankings/customers/${adjUser.user_id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ points, note: note.trim() }),
      });
      if (!res.ok) throw new Error();
      toast.success('Đã cập nhật điểm');
      setAdjUser(null);
      setNote('');
      setPoints(0);
      void load();
    } catch {
      toast.error('Điều chỉnh thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column[] = [
    {
      key: 'name',
      label: 'Khách',
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F2854]">{r.full_name}</p>
          <p className="text-xs text-[#7393B0]">{r.email}</p>
        </div>
      ),
    },
    { key: 'tier', label: 'Tier', render: (r) => <StatusBadge status={r.tier} size="sm" /> },
    { key: 'ap', label: 'Điểm hiệu lực', render: (r) => r.active_points },
    { key: 'tp', label: 'Tổng điểm', render: (r) => r.total_points },
    { key: 'rep', label: 'Uy tín', render: (r) => r.reputation_score },
    {
      key: 'act',
      label: '',
      render: (r) => (
        <button
          type="button"
          onClick={() => { setAdjUser(r); setPoints(0); setNote(''); }}
          className="text-sm text-[#4988C4] font-medium"
        >
          Điều chỉnh điểm
        </button>
      ),
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-4">Xếp hạng khách hàng</h1>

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
          options={CUSTOMER_TIER_OPTIONS}
          onChange={(v) => {
            setTier(v);
            setPage(1);
          }}
        />
        <AdminSelect
          className="min-w-[200px]"
          value={sort}
          options={CUSTOMER_SORT_OPTIONS}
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

      {adjUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30" onClick={() => !submitting && setAdjUser(null)} />
          <div className="relative bg-white rounded-2xl shadow-lg p-6 w-full max-w-md space-y-4">
            <h2 className="font-bold text-[#0F2854]">Điều chỉnh điểm — {adjUser.full_name}</h2>
            <label className="block text-sm">
              Điểm (+ hoặc -)
              <input
                type="number"
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 border rounded-xl"
              />
            </label>
            <label className="block text-sm">
              Ghi chú (bắt buộc)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="mt-1 w-full px-3 py-2 border rounded-xl"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjUser(null)} className="px-4 py-2 rounded-xl border text-sm">
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => void submitAdjust()}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#4988C4] text-white text-sm disabled:opacity-50"
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
