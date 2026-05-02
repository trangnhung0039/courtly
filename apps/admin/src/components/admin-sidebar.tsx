'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SquaresFour, ClipboardText, Users, CaretDown, X, SignOut, ChartLine, GearSix, Gavel } from '@phosphor-icons/react'
import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';

interface NavItem {
  label: string;
  icon: React.ElementType;
  href?: string;
  children?: { label: string; href: string }[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    icon: SquaresFour,
    href: '/',
  },
  {
    label: 'Duyệt hồ sơ',
    icon: ClipboardText,
    children: [
      { label: 'Xác minh Owner', href: '/approvals/owners' },
      { label: 'Chi nhánh', href: '/approvals/branches' },
      { label: 'TK ngân hàng', href: '/approvals/banks' },
    ],
  },
  {
    label: 'Quản lý người dùng',
    icon: Users,
    children: [
      { label: 'Customers', href: '/users/customers' },
      { label: 'Owners', href: '/users/owners' },
    ],
  },
  {
    label: 'Tài chính',
    icon: ChartLine,
    children: [
      { label: 'Quản lý thanh toán', href: '/finance/payments' },
      { label: 'Yêu cầu rút tiền', href: '/finance/withdrawals' },
      { label: 'Doanh thu & phí', href: '/finance/revenue' },
      { label: 'Thu nhập hệ thống', href: '/finance/income' },
    ],
  },
  {
    label: 'Cấu hình',
    icon: GearSix,
    children: [
      { label: 'Loyalty & tier', href: '/config/loyalty' },
      { label: 'Phí nền tảng', href: '/config/fees' },
      { label: 'Trang chủ web', href: '/config/web-home' },
      { label: 'Voucher hệ thống', href: '/config/vouchers' },
    ],
  },
  {
    label: 'Vận hành',
    icon: Gavel,
    children: [
      { label: 'Xếp hạng khách', href: '/ops/rankings/customers' },
      { label: 'Xếp hạng chủ sân', href: '/ops/rankings/owners' },
      { label: 'Báo cáo vi phạm', href: '/ops/reports' },
      { label: 'Sân (khóa/mở)', href: '/ops/courts' },
      { label: 'Đánh giá', href: '/ops/reviews' },
    ],
  },
];

function NavGroup({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const isChildActive = item.children?.some((c) => pathname.startsWith(c.href)) ?? false;
  const [open, setOpen] = useState(isChildActive);
  const { setMobileOpen } = useSidebarStore();

  const Icon = item.icon;

  if (item.href) {
    const active = pathname === item.href || pathname.startsWith(item.href + '/');
    return (
      <Link
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors relative
          ${active
            ? 'bg-[#4988C4]/10 text-[#4988C4] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-[3px] before:rounded-r-full before:bg-[#4988C4]'
            : 'text-[#4A6A8A] hover:bg-[#F4F9FD] hover:text-[#0F2854]'
          }`}
      >
        <Icon size={20} />
        <span>{item.label}</span>
      </Link>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors
          ${isChildActive ? 'text-[#4988C4]' : 'text-[#4A6A8A] hover:bg-[#F4F9FD] hover:text-[#0F2854]'}`}
      >
        <Icon size={20} />
        <span className="flex-1 text-left">{item.label}</span>
        <CaretDown
          size={14}
          className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="ml-9 mt-1 flex flex-col gap-0.5">
          {item.children?.map((child) => {
            const active = pathname === child.href || pathname.startsWith(child.href + '/');
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2 rounded-lg text-sm transition-colors relative
                  ${active
                    ? 'bg-[#4988C4]/10 text-[#4988C4] font-medium'
                    : 'text-[#4A6A8A] hover:bg-[#F4F9FD] hover:text-[#0F2854]'
                  }`}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SidebarContent() {
  const logout = useAuthStore((s) => s.logout);

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 border-b border-white/20">
        <p className="text-lg font-bold text-[#0F2854]">Courtly Admin</p>
        <p className="text-xs text-[#7393B0] mt-0.5">Hệ thống quản trị</p>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavGroup key={item.label} item={item} />
        ))}
      </nav>

      <div className="px-3 py-4 border-t border-white/20">
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium
            text-[#DF1C41] hover:bg-[#FFF0F3] transition-colors"
        >
          <SignOut size={20} />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );
}

export function AdminSidebar() {
  const { mobileOpen, setMobileOpen } = useSidebarStore();

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[260px] shrink-0 h-screen sticky top-0
        bg-white/70 backdrop-blur-xl border-r border-white/20 shadow-lg z-30">
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[260px] h-full bg-white/70 backdrop-blur-xl
            border-r border-white/20 shadow-lg flex flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#7393B0]
                hover:bg-[#EAF3FA] transition-colors"
            >
              <X size={18} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}
    </>
  );
}
