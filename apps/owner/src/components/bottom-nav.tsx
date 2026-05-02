'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, Buildings, CurrencyDollar, User } from '@phosphor-icons/react'

const TABS = [
  { label: 'Tổng quan', href: '/dashboard', icon: House },
  { label: 'Cơ sở', href: '/branches', icon: Buildings },
  { label: 'Tài chính', href: '/finance', icon: CurrencyDollar },
  { label: 'Tài khoản', href: '/account', icon: User },
] as const;

function isActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(href + '/');
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-4 left-4 right-4 z-40">
      <ul className="h-14 grid grid-cols-4 bg-white/60 backdrop-blur-xl rounded-2xl shadow-[0_8px_32px_-4px_rgba(0,0,0,0.1),0_0_0_1px_rgba(255,255,255,0.3)_inset] border border-white/30">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.href);
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] rounded-2xl transition-colors ${
                  active ? 'text-primary font-medium' : 'text-grey-400'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-10 h-7 rounded-full transition-colors ${active ? 'bg-primary/15' : ''}`}
                >
                  <Icon
                    size={20}
                    weight={active ? 'fill' : 'regular'}
                  />
                </div>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
