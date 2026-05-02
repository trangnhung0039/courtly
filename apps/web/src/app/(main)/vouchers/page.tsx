'use client';

import { useEffect, useState } from 'react';
import { Ticket, SpinnerGap, ClipboardText, Info, Buildings, User } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface Voucher {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: 'PERCENT' | 'FIXED';
  value: number;
  min_order_amount: number;
  max_discount: number | null;
  start_date: string;
  end_date: string;
  branch: { id: string; name: string } | null;
  applicable_branches: { id: string; name: string }[];
  creator_role: 'ADMIN' | 'OWNER';
  creator_name: string;
  uses_left: number;
}

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'system' | 'branch'>('system');

  useEffect(() => {
    async function fetchVouchers() {
      try {
        const res = await api('/api/v1/users/me/vouchers');
        if (res.ok) {
          const { data } = await res.json();
          setVouchers(data);
        }
      } catch (error) {
        console.error('Failed to fetch vouchers:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchVouchers();
  }, []);

  const systemVouchers = vouchers.filter((v) => v.creator_role === 'ADMIN');
  const branchVouchers = vouchers.filter((v) => v.creator_role === 'OWNER');
  const displayVouchers = activeTab === 'system' ? systemVouchers : branchVouchers;

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-grey-900 font-heading">Kho voucher</h1>
        <p className="text-grey-500 text-sm">Danh sách các mã giảm giá dành riêng cho bạn</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-grey-100">
        <button
          onClick={() => setActiveTab('system')}
          className={`px-6 py-3 text-sm font-semibold transition-colors relative ${
            activeTab === 'system' ? 'text-primary' : 'text-grey-400 hover:text-grey-600'
          }`}
        >
          Voucher hệ thống
          {activeTab === 'system' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
          )}
          {systemVouchers.length > 0 && (
            <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-grey-100 text-grey-500 rounded-full group-hover:bg-primary/10">
              {systemVouchers.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('branch')}
          className={`px-6 py-3 text-sm font-semibold transition-colors relative ${
            activeTab === 'branch' ? 'text-primary' : 'text-grey-400 hover:text-grey-600'
          }`}
        >
          Voucher từ chủ sân
          {activeTab === 'branch' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
          )}
          {branchVouchers.length > 0 && (
            <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-grey-100 text-grey-500 rounded-full group-hover:bg-primary/10">
              {branchVouchers.length}
            </span>
          )}
        </button>
      </div>

      {displayVouchers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white rounded-3xl border border-dashed border-grey-200">
          <div className="w-16 h-16 rounded-full bg-grey-50 flex items-center justify-center text-grey-300">
            <Ticket size={32} />
          </div>
          <p className="text-grey-500">
            {activeTab === 'system' 
              ? 'Hiện không có voucher hệ thống nào' 
              : 'Bạn chưa có voucher nào từ các chủ sân'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayVouchers.map((voucher) => (
            <VoucherCard key={voucher.id} voucher={voucher} />
          ))}
        </div>
      )}
    </div>
  );
}

function VoucherCard({ voucher }: { voucher: Voucher }) {
  const copyCode = () => {
    navigator.clipboard.writeText(voucher.code);
    toast.success('Đã sao chép mã voucher');
  };

  const isExpiredSoon = () => {
    const end = new Date(voucher.end_date);
    const now = new Date();
    const diff = end.getTime() - now.getTime();
    return diff < 3 * 24 * 60 * 60 * 1000; // 3 ngày
  };

  return (
    <div className="group relative bg-white rounded-2xl border border-grey-100 shadow-sm overflow-hidden flex flex-col transition-all hover:shadow-md hover:border-primary/20">
      {/* Phần trên: Giá trị & Code */}
      <div className="p-4 flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
             <span className="text-primary font-bold text-xl font-heading">
               {voucher.type === 'PERCENT' ? `${voucher.value}%` : `${voucher.value.toLocaleString('vi-VN')}đ`}
             </span>
             <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary">
               GIẢM GIÁ
             </span>
          </div>
          <h3 className="font-bold text-grey-900 leading-tight line-clamp-1">{voucher.name}</h3>
        </div>
        <button
          onClick={copyCode}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-grey-50 text-grey-600 hover:bg-primary hover:text-white transition-colors group/btn"
          title="Sao chép mã"
        >
          <span className="text-xs font-mono font-bold uppercase">{voucher.code}</span>
          <ClipboardText size={14} />
        </button>
      </div>

      {/* Phần giữa: Thông tin */}
      <div className="px-4 pb-4 flex-1 flex flex-col gap-2">
        {voucher.description && (
          <p className="text-xs text-grey-500 line-clamp-2">{voucher.description}</p>
        )}

        <div className="mt-auto pt-2 flex flex-col gap-1.5 border-t border-grey-50">
          <div className="flex items-center gap-1.5 text-[11px] text-grey-400">
            <Info size={14} className="shrink-0" />
            <span className="truncate">Tối thiểu {voucher.min_order_amount.toLocaleString('vi-VN')}đ</span>
            {voucher.max_discount && (
              <>
                <span className="w-0.5 h-0.5 rounded-full bg-grey-200 shrink-0" />
                <span className="truncate">Tối đa {voucher.max_discount.toLocaleString('vi-VN')}đ</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-grey-400">
            {voucher.applicable_branches.length > 0 ? (
              <>
                <Buildings size={14} className="shrink-0" />
                <span className="truncate" title={voucher.applicable_branches.map(b => b.name).join(', ')}>
                  {voucher.applicable_branches.length === 1 
                    ? `Chỉ áp dụng tại: ${voucher.applicable_branches[0].name}`
                    : `Áp dụng tại ${voucher.applicable_branches.length} cơ sở`}
                </span>
              </>
            ) : voucher.branch ? (
              <>
                <Buildings size={14} className="shrink-0" />
                <span className="truncate">Chỉ áp dụng tại: {voucher.branch.name}</span>
              </>
            ) : voucher.creator_role === 'OWNER' ? (
              <>
                <User size={14} className="shrink-0" />
                <span className="truncate">Cung cấp bởi: {voucher.creator_name}</span>
              </>
            ) : (
              <>
                <Buildings size={14} className="shrink-0" />
                <span className="truncate">Áp dụng cho mọi sân</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Phần dưới: Hạn dùng & Lượt còn */}
      <div className={`px-4 py-2 text-[10px] font-medium flex justify-between items-center ${isExpiredSoon() ? 'bg-error/5 text-error' : 'bg-grey-25 text-grey-500'}`}>
        <span className="flex items-center gap-1">
          HSD: {new Date(voucher.end_date).toLocaleDateString('vi-VN')}
          {isExpiredSoon() && <span className="inline-block w-1 h-1 rounded-full bg-error animate-pulse" />}
        </span>
        <span>Còn {voucher.uses_left} lượt sử dụng</span>
      </div>
    </div>
  );
}
