'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';

interface Owner {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  tier: string;
  subscription_plan: string;
  branch_count: number;
  court_count: number;
  created_at: string;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'ACTIVE', label: 'Hoạt động' },
  { value: 'LOCKED', label: 'Đã khóa' },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });
  } catch { return iso; }
}

function getInitials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

export default function OwnersPage() {
  const [data, setData] = useState<Owner[]>([]);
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

      const res = await api(`/api/v1/admin/owners?${params}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không thể tải danh sách chủ sân');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns: Column[] = [
    {
      key: 'name',
      label: 'Tên',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#D6E6F2] flex items-center justify-center
            text-xs font-semibold text-[#4A6A8A] shrink-0">
            {getInitials(String(row.full_name ?? ''))}
          </div>
          <span className="font-medium text-[#0F2854]">{String(row.full_name ?? '')}</span>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => <span className="text-[#4A6A8A]">{String(row.email ?? '—')}</span>,
    },
    {
      key: 'phone',
      label: 'SĐT',
      render: (row) => <span className="text-[#4A6A8A]">{String(row.phone ?? '—')}</span>,
    },
    {
      key: 'tier',
      label: 'Hạng',
      render: (row) => <StatusBadge status={String(row.tier ?? '')} size="sm" />,
    },
    {
      key: 'summary',
      label: 'Cơ sở / sân',
      render: (row) => (
        <div>
          <p className="font-medium text-[#0F2854]">{String(row.branch_count ?? 0)} cơ sở</p>
          <p className="text-xs text-[#7393B0]">
            {String(row.court_count ?? 0)} sân · Gói {String(row.subscription_plan ?? 'STARTER')}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (row) => <StatusBadge status={String(row.status ?? '')} size="sm" />,
    },
    {
      key: 'created_at',
      label: 'Ngày tạo',
      render: (row) => (
        <span className="text-[#4A6A8A]">{formatDate(String(row.created_at ?? ''))}</span>
      ),
    },
    {
      key: 'action',
      label: 'Hành động',
      width: '80px',
      render: (row) => (
        <Link
          href={`/users/owners/${row.id}`}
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
        <h1 className="text-2xl font-bold text-[#0F2854]">Quản lý chủ sân</h1>
        <AdminSelect
          className="min-w-[200px]"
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
        emptyMessage="Không có chủ sân nào"
      />
    </div>
  );
}
