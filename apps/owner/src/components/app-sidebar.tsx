'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { House, Buildings, ShieldCheck, User, CaretLeft, CurrencyDollar, Bank, ChartBar, CreditCard, Trophy, Crown, Tag } from '@phosphor-icons/react'
import { useSidebarStore } from '@/stores/sidebar-store';
import { useNavigationLoading } from '@/components/navigation-loading';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const MAIN_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/dashboard', icon: House },
  { label: 'Cơ sở', href: '/branches', icon: Buildings },
];

const FINANCE_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/finance', icon: CurrencyDollar },
  { label: 'Ngân hàng', href: '/finance/bank', icon: Bank },
  { label: 'Báo cáo', href: '/finance/report', icon: ChartBar },
  { label: 'Gói phí', href: '/finance/fees', icon: CreditCard },
];

const TIER_ITEMS: NavItem[] = [
  { label: 'Hạng', href: '/tier', icon: Trophy },
  { label: 'Thương hiệu', href: '/branding', icon: Crown },
  { label: 'Khuyến mãi', href: '/promotions', icon: Tag },
];

const ACCOUNT_ITEMS: NavItem[] = [
  { label: 'Xác minh', href: '/verification', icon: ShieldCheck },
  { label: 'Tài khoản', href: '/account', icon: User },
];

function isActive(pathname: string, href: string) {
  if (href === '/dashboard' || href === '/finance') {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(href + '/');
}

function NavGroup({
  label,
  items,
  collapsed,
}: {
  label: string;
  items: NavItem[];
  collapsed: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { show } = useNavigationLoading();

  return (
    <div>
      <div
        className={`overflow-hidden transition-[height,opacity] duration-200 ease-in-out motion-reduce:transition-none ${
          collapsed ? 'h-0 opacity-0' : 'h-5 opacity-100'
        }`}
      >
        <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-grey-400 whitespace-nowrap">
          {label}
        </p>
      </div>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <button
                type="button"
                onClick={() => {
                  if (active) return;
                  show('Đang chuyển trang...');
                  router.push(item.href);
                }}
                className={`group relative flex w-full items-center py-2 rounded-xl text-sm font-medium transition-colors overflow-hidden ${
                  collapsed ? 'justify-center px-2' : 'px-3 gap-2.5'
                } ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-grey-500 hover:bg-grey-50 hover:text-grey-900'
                }`}
              >
                <Icon
                  size={20}
                  weight="regular"
                  className="shrink-0"
                />
                <span
                  className={`whitespace-nowrap transition-[opacity,width] duration-200 ease-in-out motion-reduce:transition-none ${
                    collapsed ? 'w-0 opacity-0 overflow-hidden' : 'opacity-100 [width:max-content]'
                  }`}
                >
                  {item.label}
                </span>

                {collapsed && (
                  <span className="absolute left-full ml-2 px-2.5 py-1.5 rounded-lg bg-grey-900/80 backdrop-blur-md text-white text-xs whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">
                    {item.label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AppSidebar() {
  const { collapsed, toggle } = useSidebarStore();

  return (
    <aside
      className={`hidden md:flex fixed top-16 left-0 bottom-0 bg-white/70 backdrop-blur-xl border-r border-white/20 flex-col z-30 transform-gpu transition-[width] duration-200 ease-in-out motion-reduce:transition-none ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      <nav className="flex-1 flex flex-col gap-6 px-2.5 py-5 overflow-y-auto">
        <NavGroup label="Quản lý" items={MAIN_ITEMS} collapsed={collapsed} />
        <NavGroup label="Tài chính" items={FINANCE_ITEMS} collapsed={collapsed} />
        <NavGroup label="Hạng & Quyền lợi" items={TIER_ITEMS} collapsed={collapsed} />
        <NavGroup
          label="Tài khoản"
          items={ACCOUNT_ITEMS}
          collapsed={collapsed}
        />
      </nav>

      <button
        onClick={toggle}
        className={`flex items-center h-10 mx-2.5 mb-3 rounded-xl text-grey-400 hover:bg-grey-50 hover:text-grey-900 transition-colors overflow-hidden ${
          collapsed ? 'justify-center px-2' : 'px-3 gap-2'
        }`}
      >
        <CaretLeft
          size={18}
          className={`shrink-0 transition-transform duration-200 ease-in-out ${collapsed ? 'rotate-180' : ''}`}
        />
        <span
          className={`text-sm whitespace-nowrap transition-[opacity,width] duration-200 ease-in-out motion-reduce:transition-none ${
            collapsed ? 'w-0 opacity-0 overflow-hidden' : 'opacity-100 [width:max-content]'
          }`}
        >
          Thu gọn
        </span>
      </button>
    </aside>
  );
}
