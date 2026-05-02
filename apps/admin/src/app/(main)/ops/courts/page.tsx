'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

const COURT_STATUS_OPTIONS = [
  { value: '', label: 'Mọi trạng thái' },
  { value: 'ACTIVE', label: 'ACTIVE' },
  { value: 'LOCKED', label: 'LOCKED' },
];

interface Row {
  id: string;
  name: string;
  court_type: string;
  surface_type: string;
  status: string;
  lock_reason: string | null;
  branch: { id: string; name: string; owner: { full_name: string } };
}

export default function AdminCourtsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [lockRow, setLockRow] = useState<Row | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15' });
      if (status) q.set('status', status);
      if (search.trim()) q.set('search', search.trim());
      if (branchId.trim()) q.set('branch_id', branchId.trim());
      const res = await api(`/api/v1/admin/courts?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không tải danh sách sân');
    } finally {
      setLoading(false);
    }
  }, [page, status, search, branchId]);

  useEffect(() => { void load(); }, [load]);

  const toggle = async (row: Row, action: 'lock' | 'unlock') => {
    if (action === 'lock') {
      setLockRow(row);
      setReason('');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/courts/${row.id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'unlock' }),
      });
      if (!res.ok) throw new Error();
      toast.success('Đã mở khóa sân');
      void load();
    } catch {
      toast.error('Thao tác thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmLock = async () => {
    if (!lockRow || !reason.trim()) {
      toast.error('Nhập lý do khóa');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api(`/api/v1/admin/courts/${lockRow.id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'lock', reason: reason.trim() }),
      });
      if (!res.ok) throw new Error();
      toast.success('Đã khóa sân');
      setLockRow(null);
      void load();
    } catch {
      toast.error('Khóa sân thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column[] = [
    {
      key: 'court',
      label: 'Sân',
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F2854]">{r.name}</p>
          <p className="text-xs text-[#7393B0]">{r.court_type} · {r.surface_type}</p>
        </div>
      ),
    },
    {
      key: 'branch',
      label: 'Chi nhánh / Owner',
      render: (r) => (
        <div>
          <p>{r.branch.name}</p>
          <p className="text-xs text-[#7393B0]">{r.branch.owner.full_name}</p>
        </div>
      ),
    },
    { key: 'st', label: 'TT', render: (r) => <StatusBadge status={r.status} size="sm" /> },
    {
      key: 'lr',
      label: 'Lý do khóa',
      render: (r) => <span className="text-xs text-[#DF1C41]">{r.lock_reason || '—'}</span>,
    },
    {
      key: 'act',
      label: '',
      width: '120px',
      render: (r) => (
        <div className="flex flex-col gap-1">
          {r.status === 'ACTIVE' ? (
            <button
              type="button"
              onClick={() => void toggle(r, 'lock')}
              className="text-xs text-[#DF1C41] font-medium"
            >
              Khóa
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void toggle(r, 'unlock')}
              className="text-xs text-green-700 font-medium"
            >
              Mở khóa
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Quản lý sân (khóa / mở)</h1>

      <div className="flex flex-wrap gap-3 mb-4">
        <AdminSelect
          className="min-w-[200px]"
          value={status}
          options={COURT_STATUS_OPTIONS}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <input
          value={branchId}
          onChange={(e) => { setBranchId(e.target.value); setPage(1); }}
          placeholder="Branch UUID"
          className="px-3 py-2 rounded-xl border text-sm font-mono min-w-[200px]"
        />
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        searchValue={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        emptyMessage="Không có sân"
      />

      {lockRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30" onClick={() => !submitting && setLockRow(null)} />
          <div className="relative bg-white rounded-2xl shadow-lg p-6 w-full max-w-md space-y-4">
            <h2 className="font-bold text-[#0F2854]">Khóa sân {lockRow.name}</h2>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Lý do khóa (bắt buộc)"
              rows={3}
              className="w-full px-3 py-2 border rounded-xl text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLockRow(null)} className="px-4 py-2 border rounded-xl text-sm">
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => void confirmLock()}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#DF1C41] text-white text-sm disabled:opacity-50"
              >
                Khóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
