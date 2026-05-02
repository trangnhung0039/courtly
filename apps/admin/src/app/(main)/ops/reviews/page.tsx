'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

const REVIEW_VISIBILITY_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'visible', label: 'Đang hiện' },
  { value: 'hidden', label: 'Đang ẩn' },
];

interface Row {
  id: string;
  rating: number;
  comment: string | null;
  is_hidden: boolean;
  created_at: string;
  branch: { id: string; name: string };
  customer: { full_name: string; email: string };
}

export default function AdminReviewsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [visibility, setVisibility] = useState('all');
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15', visibility });
      if (branchId.trim()) q.set('branch_id', branchId.trim());
      if (search.trim()) q.set('search', search.trim());
      const res = await api(`/api/v1/admin/reviews?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không tải đánh giá');
    } finally {
      setLoading(false);
    }
  }, [page, visibility, branchId, search]);

  useEffect(() => { void load(); }, [load]);

  const toggleHide = async (id: string, action: 'hide' | 'unhide') => {
    try {
      const res = await api(`/api/v1/admin/reviews/${id}/hide`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error();
      toast.success(action === 'hide' ? 'Đã ẩn đánh giá' : 'Đã hiện đánh giá');
      void load();
    } catch {
      toast.error('Thao tác thất bại');
    }
  };

  const columns: Column[] = [
    {
      key: 'branch',
      label: 'Chi nhánh',
      render: (r) => r.branch.name,
    },
    {
      key: 'customer',
      label: 'Khách',
      render: (r) => (
        <div>
          <p className="font-medium">{r.customer.full_name}</p>
          <p className="text-xs text-[#7393B0]">{r.customer.email}</p>
        </div>
      ),
    },
    { key: 'rating', label: 'Sao', render: (r) => r.rating },
    {
      key: 'comment',
      label: 'Nội dung',
      render: (r) => <span className="line-clamp-2 max-w-xs text-[#4A6A8A]">{r.comment || '—'}</span>,
    },
    {
      key: 'hid',
      label: 'Ẩn',
      render: (r) => (r.is_hidden ? <span className="text-[#DF1C41] text-xs">Có</span> : <span className="text-xs">Không</span>),
    },
    {
      key: 'act',
      label: '',
      width: '100px',
      render: (r) => (
        r.is_hidden ? (
          <button
            type="button"
            onClick={() => void toggleHide(r.id, 'unhide')}
            className="text-xs text-[#4988C4] font-medium"
          >
            Hiện lại
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void toggleHide(r.id, 'hide')}
            className="text-xs text-[#DF1C41] font-medium"
          >
            Ẩn
          </button>
        )
      ),
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Đánh giá (ẩn / hiện)</h1>

      <div className="flex flex-wrap gap-3 mb-4">
        <AdminSelect
          className="min-w-[200px]"
          value={visibility}
          options={REVIEW_VISIBILITY_OPTIONS}
          onChange={(v) => {
            setVisibility(v);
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
        emptyMessage="Không có đánh giá"
      />
    </div>
  );
}
