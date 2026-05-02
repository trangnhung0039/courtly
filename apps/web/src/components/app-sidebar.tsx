'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { House, MagnifyingGlass, ClockCounterClockwise, User, Star, Shield, CaretLeft, Ticket } from '@phosphor-icons/react'
import { useSidebarStore } from '@/stores/sidebar-store';
import { useNavigationLoading } from '@/components/navigation-loading';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const MAIN_ITEMS: NavItem[] = [
  { label: 'Trang chủ', href: '/', icon: House },
  { label: 'Tìm sân', href: '/branches', icon: MagnifyingGlass },
  { label: 'Lịch sử đặt sân', href: '/history', icon: ClockCounterClockwise },
];

const ACCOUNT_ITEMS: NavItem[] = [
  { label: 'Hồ sơ cá nhân', href: '/account', icon: User },
  { label: 'Kho voucher', href: '/vouchers', icon: Ticket },
  { label: 'Điểm tích lũy', href: '/account/points', icon: Star },
  { label: 'Uy tín', href: '/account/reputation', icon: Shield },
];

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(href + '/');
}

function NavGroup({ label, items, collapsed }: { label: string; items: NavItem[]; collapsed: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { show } = useNavigationLoading();

  return (
    <div>
      <p
        className="pl-4 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-grey-400 whitespace-nowrap transition-opacity duration-200"
        style={{ opacity: collapsed ? 0 : 1 }}
      >
        {label}
      </p>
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
                className={`group relative flex w-full items-center gap-2.5 py-2 pl-4 pr-3 rounded-xl text-sm whitespace-nowrap ${
                  active
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-grey-500 hover:bg-grey-50 hover:text-grey-900'
                }`}
              >
                <Icon size={20} weight={active ? 'fill' : 'regular'} className="shrink-0" />
                <span
                  className="transition-opacity duration-200"
                  style={{ opacity: collapsed ? 0 : 1 }}
                >
                  {item.label}
                </span>

                {collapsed && (
                  <span className="absolute left-full ml-2 px-2.5 py-1.5 rounded-lg bg-grey-900/80 backdrop-blur-md text-white text-xs whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 z-50 shadow-lg">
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
      className="hidden md:flex fixed top-16 left-0 bottom-0 bg-white/70 backdrop-blur-xl border-r border-white/20 flex-col z-30 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
      style={{ width: collapsed ? 68 : 240 }}
    >
      <nav className="flex-1 flex flex-col gap-6 py-5 px-2">
        <NavGroup label="Chính" items={MAIN_ITEMS} collapsed={collapsed} />
        <NavGroup label="Tài khoản" items={ACCOUNT_ITEMS} collapsed={collapsed} />
      </nav>

      <button
        onClick={toggle}
        className="flex items-center gap-2 h-10 mx-2 mb-3 pl-4 pr-3 rounded-xl text-grey-400 hover:bg-grey-50 hover:text-grey-900 whitespace-nowrap"
      >
        <CaretLeft
          size={18}
          className="shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
        />
        <span
          className="text-sm transition-opacity duration-200"
          style={{ opacity: collapsed ? 0 : 1 }}
        >
          Thu gọn
        </span>
      </button>
    </aside>
  );
}
