'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

interface BranchApproval {
  id: string;
  name: string;
  address: string;
  city: string;
  district: string;
  status: string;
  courts_count: number;
  owner_name: string;
  owner_email: string;
  created_at: string;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'ACTIVE', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
  { value: 'REVISION_REQUESTED', label: 'Yêu cầu bổ sung' },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function ApprovalsBranchesPage() {
  const [data, setData] = useState<BranchApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search) params.set('search', search);
      if (status) params.set('status', status);

      const res = await api(`/api/v1/admin/approvals/branches?${params}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không thể tải danh sách chi nhánh');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: Column[] = [
    {
      key: 'branch',
      label: 'Chi nhánh',
      render: (row) => (
        <div>
          <p className="font-medium text-[#0F2854]">{String(row.name ?? '')}</p>
          <p className="text-xs text-[#7393B0]">
            {String(row.district ?? '')}
            {row.district && row.city ? ', ' : ''}
            {String(row.city ?? '')}
          </p>
        </div>
      ),
    },
    {
      key: 'owner',
      label: 'Chủ sân',
      render: (row) => (
        <div>
          <p className="text-sm text-[#0F2854]">{String(row.owner_name ?? '')}</p>
          <p className="text-xs text-[#7393B0]">{String(row.owner_email ?? '')}</p>
        </div>
      ),
    },
    {
      key: 'courts_count',
      label: 'Số sân',
      render: (row) => (
        <span className="text-[#4A6A8A]">{String(row.courts_count ?? 0)}</span>
      ),
    },
    {
      key: 'created_at',
      label: 'Ngày tạo',
      render: (row) => (
        <span className="text-[#4A6A8A]">{formatDate(String(row.created_at ?? ''))}</span>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (row) => <StatusBadge status={String(row.status ?? '')} />,
    },
    {
      key: 'action',
      label: 'Hành động',
      width: '80px',
      render: (row) => (
        <Link
          href={`/approvals/branches/${row.id}`}
          className="text-sm font-medium text-[#4988C4] hover:text-[#1C4D8D] transition-colors"
        >
          Xem
        </Link>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#0F2854]">Duyệt chi nhánh</h1>
        <AdminSelect
          className="min-w-[220px]"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
        searchValue={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        emptyMessage="Không có chi nhánh nào"
      />
    </div>
  );
}
