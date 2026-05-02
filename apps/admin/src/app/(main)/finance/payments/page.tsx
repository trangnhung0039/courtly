'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';
import { formatVnd } from '@/lib/money';
import { CheckCircle } from '@phosphor-icons/react';
import { ConfirmDialog } from '@/components/confirm-dialog';

const PAYMENT_STATUS_OPTIONS = [
  { value: '', label: 'Mọi trạng thái' },
  { value: 'PENDING', label: 'Chưa thanh toán' },
  { value: 'COMPLETED', label: 'Đã thanh toán' },
  { value: 'FAILED', label: 'Huỷ' },
];

interface Row {
  id: string;
  booking_id: string;
  amount: number;
  method: string;
  status: string;
  transaction_code: string | null;
  invoice_number: string | null;
  paid_at: string | null;
  created_at: string;
  customer: { id: string; fullName: string; email: string };
  branch: { id: string; name: string };
  court: { id: string; name: string };
  booking_date: string | null;
  booking_start: string | null;
}

export default function AdminPaymentsPage() {
  const [data, setData] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Modal states
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    type: 'approve' | 'cancel' | null;
    row: Row | null;
  }>({
    open: false,
    type: null,
    row: null,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15' });
      if (status) q.set('status', status);
      if (search.trim()) q.set('search', search.trim());
      
      const res = await api(`/api/v1/admin/payments?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không tải được danh sách thanh toán');
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => { void load(); }, [load]);

  const handleAction = async () => {
    const { type, row } = confirmModal;
    if (!type || !row) return;

    setSubmitting(true);
    try {
      const endpoint = type === 'approve' ? 'approve' : 'cancel';
      const res = await api(`/api/v1/admin/payments/${row.id}/${endpoint}`, {
        method: 'POST',
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Thao tác thất bại');
      }

      toast.success(type === 'approve' ? 'Đã duyệt thanh toán thành công' : 'Đã huỷ giao dịch và giải phóng sân');
      setConfirmModal({ open: false, type: null, row: null });
      void load();
    } catch (err: any) {
      toast.error(err.message || 'Thao tác thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column[] = [
    {
      key: 'booking',
      label: 'Booking / Khách hàng',
      render: (r) => (
        <div className="max-w-[200px]">
          <p className="font-medium text-[#0F2854] truncate" title={r.booking_id}>#{r.booking_id.slice(0, 8)}</p>
          <p className="text-xs text-[#7393B0] truncate">{r.customer.fullName}</p>
          <p className="text-[10px] text-[#7393B0] truncate">{r.customer.email}</p>
        </div>
      ),
    },
    {
      key: 'branch_court',
      label: 'Sân / Chi nhánh',
      render: (r) => (
        <div>
          <p className="font-medium">{r.court.name}</p>
          <p className="text-xs text-[#7393B0]">{r.branch.name}</p>
          <p className="text-[10px] text-[#7393B0]">{r.booking_date} {r.booking_start}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Số tiền / PTTT',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#1C4D8D]">{formatVnd(r.amount)}</p>
          <p className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded inline-block">{r.method}</p>
        </div>
      ),
    },
    {
      key: 'tx',
      label: 'Mã giao dịch',
      render: (r) => (
        <div className="max-w-[150px]">
          <p className="text-xs truncate" title={r.transaction_code || ''}>{r.transaction_code || '—'}</p>
          <p className="text-[10px] text-[#7393B0] truncate" title={r.invoice_number || ''}>{r.invoice_number}</p>
        </div>
      ),
    },
    { 
      key: 'st', 
      label: 'Trạng thái', 
      render: (r) => <StatusBadge status={r.status === 'PENDING' ? 'PENDING_PAYMENT' : r.status} size="sm" /> 
    },
    {
      key: 'act',
      label: '',
      width: '120px',
      render: (r) => (
        <div className="flex flex-col gap-1">
          {r.status === 'PENDING' && (
            <button
              type="button"
              onClick={() => setConfirmModal({ open: true, type: 'approve', row: r })}
              disabled={submitting}
              className="flex items-center gap-1 text-xs text-green-600 font-semibold hover:text-green-800 disabled:opacity-50"
            >
              <CheckCircle size={14} weight="bold" />
              Duyệt tay
            </button>
          )}
          {(r.status === 'PENDING' || r.status === 'COMPLETED') && (
            <button
              type="button"
              onClick={() => setConfirmModal({ open: true, type: 'cancel', row: r })}
              disabled={submitting}
              className="flex items-center gap-1 text-xs text-red-600 font-semibold hover:text-red-800 disabled:opacity-50"
            >
              <CheckCircle size={14} weight="bold" className="rotate-45" />
              Huỷ bỏ
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-[#0F2854]">Quản lý thanh toán</h1>
      </div>

      <div className="flex flex-wrap gap-3 mb-2">
        <AdminSelect
          className="min-w-[180px]"
          value={status}
          options={PAYMENT_STATUS_OPTIONS}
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
        onPageChange={setPage}
        searchValue={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        emptyMessage="Không tìm thấy giao dịch nào"
      />

      <ConfirmDialog
        open={confirmModal.open}
        onClose={() => setConfirmModal({ ...confirmModal, open: false })}
        onConfirm={() => void handleAction()}
        loading={submitting}
        title={confirmModal.type === 'approve' ? 'Xác nhận duyệt thanh toán' : 'Xác nhận huỷ giao dịch'}
        description={
          confirmModal.type === 'approve'
            ? `Bạn có chắc chắn muốn duyệt thanh toán thủ công cho booking #${confirmModal.row?.booking_id.slice(0, 8)}?`
            : `Bạn có chắc chắn muốn HUỶ giao dịch và booking #${confirmModal.row?.booking_id.slice(0, 8)}? Thao tác này sẽ giải phóng sân.`
        }
        confirmLabel={confirmModal.type === 'approve' ? 'Duyệt thanh toán' : 'Huỷ bỏ ngay'}
        destructive={confirmModal.type === 'cancel'}
      />
    </div>
  );
}
