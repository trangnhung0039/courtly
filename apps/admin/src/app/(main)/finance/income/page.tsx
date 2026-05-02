'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatVnd, toIsoDateInput } from '@/lib/money';
import { toast } from '@/hooks/use-toast';
import { AdminDatePicker } from '@/components/admin-date-picker';

interface IncomePayload {
  total_service_fees: number;
  total_revenue: number;
  transaction_count: number;
  top_owners: {
    branch_id: string;
    branch_name: string | null;
    owner_id: string | null;
    owner_name: string | null;
    total_fees: number;
    booking_count: number;
  }[];
  recent_transactions: {
    booking_id: string;
    service_fee: number;
    final_amount: number;
    completed_at: string | null;
    branch: { id: string; name: string };
    customer: { id: string; full_name: string };
  }[];
}

function formatDt(iso: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

export default function AdminIncomePage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<IncomePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: '15' });
      if (from) q.set('from', new Date(from + 'T00:00:00').toISOString());
      if (to) q.set('to', new Date(to + 'T23:59:59').toISOString());
      const res = await api(`/api/v1/admin/income-stats?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setData(json.data);
    } catch {
      toast.error('Không tải được thống kê thu nhập');
    } finally {
      setLoading(false);
    }
  }, [from, to, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Thống kê thu nhập hệ thống</h1>

      <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 mb-6 flex flex-wrap gap-4 items-end">
        <AdminDatePicker
          label="Từ"
          value={from}
          onChange={(v) => {
            setFrom(v);
            setPage(1);
          }}
        />
        <AdminDatePicker
          label="Đến"
          value={to}
          onChange={(v) => {
            setTo(v);
            setPage(1);
          }}
          minDate={from || undefined}
        />
        <button
          type="button"
          onClick={() => {
            const t = new Date();
            const f = new Date(t);
            f.setDate(f.getDate() - 30);
            setFrom(toIsoDateInput(f));
            setTo(toIsoDateInput(t));
            setPage(1);
          }}
          className="px-4 py-2 rounded-xl text-sm border border-[#D6E6F2] text-[#4A6A8A] hover:bg-[#F4F9FD]"
        >
          30 ngày gần nhất
        </button>
      </div>

      {loading ? (
        <div className="animate-pulse h-40 bg-[#EAF3FA] rounded-2xl" />
      ) : data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-[#D6E6F2] p-4">
              <p className="text-xs text-[#7393B0] uppercase">Tổng phí dịch vụ</p>
              <p className="text-xl font-bold text-[#0F2854]">{formatVnd(data.total_service_fees)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-[#D6E6F2] p-4">
              <p className="text-xs text-[#7393B0] uppercase">Tổng doanh thu booking</p>
              <p className="text-xl font-bold text-[#0F2854]">{formatVnd(data.total_revenue)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-[#D6E6F2] p-4">
              <p className="text-xs text-[#7393B0] uppercase">Số giao dịch</p>
              <p className="text-xl font-bold text-[#0F2854]">{data.transaction_count}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md mb-6 overflow-hidden">
            <div className="px-4 py-3 border-b font-semibold text-[#0F2854]">Top chi nhánh theo phí</div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F4F9FD] text-left text-xs text-[#7393B0] uppercase">
                  <th className="px-4 py-2">Chi nhánh</th>
                  <th className="px-4 py-2">Owner</th>
                  <th className="px-4 py-2">Phí</th>
                  <th className="px-4 py-2">Booking</th>
                </tr>
              </thead>
              <tbody>
                {data.top_owners.map((r) => (
                  <tr key={r.branch_id} className="border-t border-[#EAF3FA]">
                    <td className="px-4 py-2">{r.branch_name || '—'}</td>
                    <td className="px-4 py-2">{r.owner_name || '—'}</td>
                    <td className="px-4 py-2">{formatVnd(r.total_fees)}</td>
                    <td className="px-4 py-2">{r.booking_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md overflow-hidden">
            <div className="px-4 py-3 border-b font-semibold text-[#0F2854]">Giao dịch gần đây</div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F4F9FD] text-left text-xs text-[#7393B0] uppercase">
                  <th className="px-4 py-2">Thời điểm</th>
                  <th className="px-4 py-2">Chi nhánh</th>
                  <th className="px-4 py-2">Khách</th>
                  <th className="px-4 py-2">Phí</th>
                  <th className="px-4 py-2">Tổng bill</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_transactions.map((t) => (
                  <tr key={t.booking_id} className="border-t border-[#EAF3FA]">
                    <td className="px-4 py-2 whitespace-nowrap">{formatDt(t.completed_at)}</td>
                    <td className="px-4 py-2">{t.branch.name}</td>
                    <td className="px-4 py-2">{t.customer.full_name}</td>
                    <td className="px-4 py-2">{formatVnd(t.service_fee)}</td>
                    <td className="px-4 py-2">{formatVnd(t.final_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-center gap-2 mt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 rounded-xl border text-sm disabled:opacity-40"
            >
              Trước
            </button>
            <span className="px-3 py-2 text-sm text-[#7393B0]">Trang {page}</span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-xl border text-sm"
            >
              Sau
            </button>
          </div>
        </>
      )}
    </div>
  );
}
