'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatVnd } from '@/lib/money';
import { DataTable, type Column } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { toast } from '@/hooks/use-toast';
import { AdminSelect } from '@/components/admin-select';
import { AdminDatePicker } from '@/components/admin-date-picker';

interface VoucherRow {
  id: string;
  code: string;
  name: string;
  type: string;
  value: number;
  status: string;
  start_date: string;
  end_date: string;
  current_uses: number;
  max_uses: number | null;
}

const TIERS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const;

const VOUCHER_TYPE_OPTIONS = [
  { value: 'PERCENT', label: 'PERCENT' },
  { value: 'FIXED', label: 'FIXED' },
];

const VOUCHER_LIST_STATUS_OPTIONS = [
  { value: '', label: 'Mọi trạng thái' },
  { value: 'ACTIVE', label: 'ACTIVE' },
  { value: 'PAUSED', label: 'PAUSED' },
  { value: 'EXPIRED', label: 'EXPIRED' },
];

const voucherFormSelectButtonClass =
  'w-full px-3 py-2 rounded-xl border border-[#D6E6F2] text-sm text-[#0F2854] bg-white outline-none transition ' +
  'focus:ring-2 focus:ring-[#4988C4]/30 focus:border-[#4988C4]';

export default function AdminVouchersPage() {
  const [rows, setRows] = useState<VoucherRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    type: 'PERCENT' as 'PERCENT' | 'FIXED',
    value: 10,
    min_order_amount: 0,
    max_uses: '',
    uses_per_user: 1,
    start_date: '',
    end_date: '',
    auto_apply: false,
    max_discount: '',
    target_tiers: [] as string[],
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15' });
      if (status) q.set('status', status);
      if (search.trim()) q.set('search', search.trim());
      const res = await api(`/api/v1/admin/vouchers?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setRows(json.data ?? []);
      setTotalPages(json.meta?.total_pages ?? 1);
    } catch {
      toast.error('Không tải được voucher');
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  const toggleTier = (t: string) => {
    setForm((f) => ({
      ...f,
      target_tiers: f.target_tiers.includes(t)
        ? f.target_tiers.filter((x) => x !== t)
        : [...f.target_tiers, t],
    }));
  };

  const create = async () => {
    if (!form.code.trim() || !form.name.trim() || !form.start_date || !form.end_date) {
      toast.error('Điền đủ mã, tên và khoảng ngày');
      return;
    }
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        type: form.type,
        value: form.value,
        target_tiers: form.target_tiers,
        min_order_amount: form.min_order_amount,
        uses_per_user: form.uses_per_user,
        start_date: form.start_date,
        end_date: form.end_date,
        auto_apply: form.auto_apply,
        max_uses: form.max_uses === '' ? null : Number(form.max_uses),
      };
      if (form.max_discount !== '') body.max_discount = Number(form.max_discount);

      const res = await api('/api/v1/admin/vouchers', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message || 'Lỗi');
      }
      toast.success('Đã tạo voucher');
      setShowForm(false);
      setForm({
        code: '',
        name: '',
        description: '',
        type: 'PERCENT',
        value: 10,
        min_order_amount: 0,
        max_uses: '',
        uses_per_user: 1,
        start_date: '',
        end_date: '',
        auto_apply: false,
        max_discount: '',
        target_tiers: [],
      });
      void fetchData();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Tạo thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column[] = [
    { key: 'code', label: 'Mã', render: (r) => <span className="font-mono font-medium">{r.code}</span> },
    { key: 'name', label: 'Tên' },
    {
      key: 'type',
      label: 'Loại / giá trị',
      render: (r) => (
        <span>
          {r.type} · {r.type === 'PERCENT' ? `${r.value}%` : formatVnd(r.value)}
        </span>
      ),
    },
    {
      key: 'dates',
      label: 'Hiệu lực',
      render: (r) => (
        <span className="text-[#4A6A8A] text-xs whitespace-nowrap">
          {r.start_date} → {r.end_date}
        </span>
      ),
    },
    {
      key: 'uses',
      label: 'Dùng',
      render: (r) => (
        <span>
          {r.current_uses}
          {r.max_uses != null ? ` / ${r.max_uses}` : ''}
        </span>
      ),
    },
    { key: 'status', label: 'TT', render: (r) => <StatusBadge status={r.status} size="sm" /> },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-[#0F2854]">Voucher hệ thống</h1>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#4988C4]"
        >
          {showForm ? 'Đóng form' : 'Tạo voucher'}
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 mb-6 space-y-4 w-full max-w-none">
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm block col-span-2">
              Mã (A-Z, số, -_)
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="mt-1 w-full px-3 py-2 rounded-xl border font-mono text-sm"
              />
            </label>
            <label className="text-sm block col-span-2">
              Tên
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm block col-span-2">
              Mô tả (tuỳ chọn)
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm block">
              Loại
              <AdminSelect
                className="mt-1 w-full"
                buttonClassName={voucherFormSelectButtonClass}
                value={form.type}
                options={VOUCHER_TYPE_OPTIONS}
                onChange={(v) => setForm({ ...form, type: v as 'PERCENT' | 'FIXED' })}
              />
            </label>
            <label className="text-sm">
              Giá trị
              <input
                type="number"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm">
              Đơn tối thiểu (VND)
              <input
                type="number"
                value={form.min_order_amount}
                onChange={(e) =>
                  setForm({ ...form, min_order_amount: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm">
              Lần dùng / user
              <input
                type="number"
                value={form.uses_per_user}
                onChange={(e) =>
                  setForm({ ...form, uses_per_user: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm">
              Max lần dùng (trống = không giới hạn)
              <input
                type="number"
                value={form.max_uses}
                onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <label className="text-sm">
              Giảm tối đa VND (tuỳ chọn)
              <input
                type="number"
                value={form.max_discount}
                onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
              />
            </label>
            <AdminDatePicker
              label="Bắt đầu"
              value={form.start_date}
              onChange={(v) => setForm({ ...form, start_date: v })}
              className="text-sm"
            />
            <AdminDatePicker
              label="Kết thúc"
              value={form.end_date}
              onChange={(v) => setForm({ ...form, end_date: v })}
              minDate={form.start_date || undefined}
              className="text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.auto_apply}
              onChange={(e) => setForm({ ...form, auto_apply: e.target.checked })}
            />
            Tự áp dụng
          </label>
          <div>
            <p className="text-xs text-[#7393B0] mb-2">Tier khách (trống = tất cả)</p>
            <div className="flex flex-wrap gap-2">
              {TIERS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTier(t)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium border
                    ${form.target_tiers.includes(t)
                      ? 'bg-[#4988C4]/15 border-[#4988C4] text-[#1C4D8D]'
                      : 'border-[#D6E6F2] text-[#7393B0]'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void create()}
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-green-600
              disabled:opacity-50"
          >
            {submitting ? 'Đang tạo...' : 'Tạo'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-4">
        <AdminSelect
          className="min-w-[200px]"
          value={status}
          options={VOUCHER_LIST_STATUS_OPTIONS}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        searchValue={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        emptyMessage="Chưa có voucher"
      />
    </div>
  );
}
