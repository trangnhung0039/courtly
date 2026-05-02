'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { AdminSelect } from '@/components/admin-select';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/money';

interface WithdrawalRow {
  id: string;
  amount: number;
  status: string;
  note: string | null;
  created_at: string;
  owner: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
  };
  bank_account: {
    id: string;
    bank_name: string;
    account_number: string;
    account_holder: string;
    status: string;
  };
}

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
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

export default function AdminWithdrawalsPage() {
  const [data, setData] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);

      const res = await api(`/api/v1/admin/finance/withdrawals?${params}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không thể tải danh sách yêu cầu rút tiền');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const columns: Column[] = [
    {
      key: 'amount',
      label: 'Yêu cầu',
      render: (row: WithdrawalRow) => (
        <div>
          <p className="font-semibold text-[#0F2854]">{formatVnd(row.amount)}</p>
          <p className="text-xs text-[#7393B0] line-clamp-1">{row.note || 'Không có ghi chú'}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      label: 'Chủ sân',
      render: (row: WithdrawalRow) => (
        <div>
          <p className="font-medium text-[#0F2854]">{row.owner.full_name}</p>
          <p className="text-xs text-[#7393B0]">{row.owner.email}</p>
        </div>
      ),
    },
    {
      key: 'bank_account',
      label: 'Ngân hàng nhận',
      render: (row: WithdrawalRow) => (
        <div>
          <p className="text-[#0F2854]">{row.bank_account.bank_name}</p>
          <p className="text-xs text-[#7393B0]">
            {row.bank_account.account_holder} · {row.bank_account.account_number}
          </p>
        </div>
      ),
    },
    {
      key: 'created_at',
      label: 'Ngày tạo',
      render: (row: WithdrawalRow) => (
        <span className="text-[#4A6A8A]">{formatDate(row.created_at)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (row: WithdrawalRow) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      key: 'action',
      label: 'Hành động',
      width: '90px',
      render: (row: WithdrawalRow) => (
        <Link
          href={`/finance/withdrawals/${row.id}`}
          className="text-sm font-medium text-[#4988C4] hover:text-[#1C4D8D] transition-colors"
        >
          Xem
        </Link>
      ),
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2854]">Duyệt yêu cầu rút tiền</h1>
          <p className="text-sm text-[#7393B0] mt-1">
            Theo dõi trạng thái giải ngân và xử lý yêu cầu từ chủ sân.
          </p>
        </div>
        <AdminSelect
          className="min-w-[220px]"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setStatus(value);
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
        onPageChange={setPage}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        emptyMessage="Không có yêu cầu rút tiền nào"
      />
    </div>
  );
}
