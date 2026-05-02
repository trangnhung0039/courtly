'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

const REPORT_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'RESOLVED', label: 'Đã xử lý' },
  { value: 'DISMISSED', label: 'Đã bỏ qua' },
];

interface Row {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  created_at: string;
  branch: { id: string; name: string };
  customer: { id: string; full_name: string };
}

export default function AdminReportsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('PENDING');
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15' });
      if (status) q.set('status', status);
      if (branchId.trim()) q.set('branch_id', branchId.trim());
      const res = await api(`/api/v1/admin/reports?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không tải báo cáo');
    } finally {
      setLoading(false);
    }
  }, [page, status, branchId]);

  useEffect(() => { void load(); }, [load]);

  const handle = async (id: string, action: 'resolve' | 'dismiss') => {
    try {
      const res = await api(`/api/v1/admin/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error();
      toast.success(action === 'resolve' ? 'Đã xử lý' : 'Đã bỏ qua');
      void load();
    } catch {
      toast.error('Thao tác thất bại');
    }
  };

  const columns: Column[] = [
    { key: 'reason', label: 'Lý do' },
    {
      key: 'branch',
      label: 'Chi nhánh',
      render: (r) => r.branch.name,
    },
    {
      key: 'customer',
      label: 'Khách',
      render: (r) => r.customer.full_name,
    },
    {
      key: 'desc',
      label: 'Mô tả',
      render: (r) => (
        <span className="text-[#4A6A8A] line-clamp-2 max-w-xs">{r.description || '—'}</span>
      ),
    },
    { key: 'st', label: 'TT', render: (r) => <StatusBadge status={r.status} size="sm" /> },
    {
      key: 'act',
      label: '',
      width: '160px',
      render: (r) =>
        r.status === 'PENDING' ? (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => void handle(r.id, 'resolve')}
              className="text-xs px-2 py-1 rounded-lg bg-green-600 text-white"
            >
              Xử lý
            </button>
            <button
              type="button"
              onClick={() => void handle(r.id, 'dismiss')}
              className="text-xs px-2 py-1 rounded-lg border text-[#7393B0]"
            >
              Bỏ qua
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Báo cáo / khiếu nại</h1>

      <div className="flex flex-wrap gap-3 mb-4">
        <AdminSelect
          className="min-w-[200px]"
          value={status}
          options={REPORT_STATUS_OPTIONS}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <input
          value={branchId}
          onChange={(e) => { setBranchId(e.target.value); setPage(1); }}
          placeholder="Lọc branch UUID"
          className="px-3 py-2 rounded-xl border text-sm font-mono flex-1 min-w-[200px]"
        />
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyMessage="Không có báo cáo"
      />
    </div>
  );
}
