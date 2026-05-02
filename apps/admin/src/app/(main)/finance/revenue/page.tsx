'use client';

import { Fragment, useCallback, useState } from 'react';
import { api } from '@/lib/api';
import { formatVnd, toIsoDateInput } from '@/lib/money';
import { toast } from '@/hooks/use-toast';
import { AdminDatePicker } from '@/components/admin-date-picker';

interface BranchRow {
  branch_id: string;
  branch_name: string;
  total_revenue: number;
  total_bookings: number;
}

interface OwnerRow {
  owner_id: string;
  owner_name: string;
  total_revenue: number;
  total_platform_fee: number;
  total_payment_fee: number;
  total_bookings: number;
  branches: BranchRow[];
}

interface RevenueData {
  from: string;
  to: string;
  total_revenue: number;
  total_platform_fee: number;
  total_payment_fee: number;
  total_bookings: number;
  by_owner: OwnerRow[];
}

function defaultRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 30);
  return { from: toIsoDateInput(from), to: toIsoDateInput(to) };
}

export default function AdminRevenuePage() {
  const [{ from, to }, setRange] = useState(defaultRange);
  const [ownerId, setOwnerId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ from, to });
      if (ownerId.trim()) q.set('owner_id', ownerId.trim());
      if (branchId.trim()) q.set('branch_id', branchId.trim());
      const res = await api(`/api/v1/admin/revenue?${q}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Lỗi tải dữ liệu');
      }
      const json = await res.json();
      setData(json.data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không tải được doanh thu');
    } finally {
      setLoading(false);
    }
  }, [from, to, ownerId, branchId]);

  const exportCsv = useCallback(async () => {
    setExporting(true);
    try {
      const q = new URLSearchParams({ from, to });
      if (ownerId.trim()) q.set('owner_id', ownerId.trim());
      if (branchId.trim()) q.set('branch_id', branchId.trim());
      const res = await api(`/api/v1/admin/revenue/export?${q}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      toast.success(json.data?.message || 'Đã gửi yêu cầu xuất file');
    } catch {
      toast.error('Xuất dữ liệu thất bại');
    } finally {
      setExporting(false);
    }
  }, [from, to, ownerId, branchId]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#0F2854] mb-6">Doanh thu &amp; phí nền tảng</h1>

      <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-6 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminDatePicker
            label="Từ ngày"
            value={from}
            onChange={(v) => setRange((r) => ({ ...r, from: v }))}
            className="min-w-0"
          />
          <AdminDatePicker
            label="Đến ngày"
            value={to}
            onChange={(v) => setRange((r) => ({ ...r, to: v }))}
            minDate={from || undefined}
            className="min-w-0"
          />
          <label className="block text-sm">
            <span className="text-[#7393B0] block mb-1">Lọc owner (UUID)</span>
            <input
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              placeholder="Tùy chọn"
              className="w-full px-3 py-2 rounded-xl border border-[#D6E6F2] text-sm font-mono"
            />
          </label>
          <label className="block text-sm">
            <span className="text-[#7393B0] block mb-1">Lọc chi nhánh (UUID)</span>
            <input
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              placeholder="Tùy chọn"
              className="w-full px-3 py-2 rounded-xl border border-[#D6E6F2] text-sm font-mono"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#4988C4]
              hover:bg-[#1C4D8D] disabled:opacity-50"
          >
            {loading ? 'Đang tải...' : 'Xem báo cáo'}
          </button>
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-[#0F2854] bg-[#EAF3FA]
              border border-[#D6E6F2] hover:bg-[#D6E6F2] disabled:opacity-50"
          >
            {exporting ? 'Đang gửi...' : 'Xuất (hàng đợi)'}
          </button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              ['Tổng doanh thu', formatVnd(data.total_revenue)],
              ['Phí nền tảng', formatVnd(data.total_platform_fee)],
              ['Phí thanh toán', formatVnd(data.total_payment_fee)],
              ['Booking hoàn thành', String(data.total_bookings)],
            ].map(([k, v]) => (
              <div key={k} className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md p-4">
                <p className="text-xs text-[#7393B0] uppercase">{k}</p>
                <p className="text-lg font-bold text-[#0F2854] mt-1">{v}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-[#D6E6F2] shadow-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EAF3FA] font-semibold text-[#0F2854]">
              Theo chủ sân
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F4F9FD] text-left text-xs text-[#7393B0] uppercase">
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Doanh thu</th>
                    <th className="px-4 py-3">Phí nền tảng</th>
                    <th className="px-4 py-3">Phí TT</th>
                    <th className="px-4 py-3">Booking</th>
                  </tr>
                </thead>
                <tbody>
                  {data.by_owner.map((o) => (
                    <Fragment key={o.owner_id}>
                      <tr className="border-t border-[#EAF3FA]">
                        <td className="px-4 py-3 font-medium text-[#0F2854]">{o.owner_name}</td>
                        <td className="px-4 py-3">{formatVnd(o.total_revenue)}</td>
                        <td className="px-4 py-3">{formatVnd(o.total_platform_fee)}</td>
                        <td className="px-4 py-3">{formatVnd(o.total_payment_fee)}</td>
                        <td className="px-4 py-3">{o.total_bookings}</td>
                      </tr>
                      {o.branches.map((b) => (
                        <tr key={b.branch_id} className="bg-[#F4F9FD]/50 text-[#4A6A8A]">
                          <td className="px-4 py-2 pl-8">↳ {b.branch_name}</td>
                          <td className="px-4 py-2">{formatVnd(b.total_revenue)}</td>
                          <td className="px-4 py-2">—</td>
                          <td className="px-4 py-2">—</td>
                          <td className="px-4 py-2">{b.total_bookings}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
              {data.by_owner.length === 0 && (
                <p className="p-6 text-center text-[#7393B0]">Không có dữ liệu trong khoảng thời gian này</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
