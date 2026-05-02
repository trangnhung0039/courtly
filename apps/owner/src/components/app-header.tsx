'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SignOut, CaretDown, LockKey, UserCircle } from '@phosphor-icons/react'
import { useAuthStore } from '@/stores/auth-store';
import { useNavigationLoading } from '@/components/navigation-loading';
import { NotificationMenu } from '@/components/notification-menu';

export function AppHeader() {
  const { user, logout } = useAuthStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { show } = useNavigationLoading();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function toggle() {
    if (open) {
      close();
    } else {
      setOpen(true);
      requestAnimationFrame(() => setVisible(true));
    }
  }

  function close() {
    setVisible(false);
    setTimeout(() => setOpen(false), 150);
  }

  const initial = user?.full_name?.charAt(0).toUpperCase() ?? '?';

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white/70 backdrop-blur-xl border-b border-white/20 h-14 md:h-16 px-4 md:px-6">
      <div className="h-full flex items-center justify-between">
        <Link href="/dashboard" className="text-xl font-bold text-primary-dark">
          Courtly
        </Link>

        <div className="flex items-center gap-1.5">
          <NotificationMenu />

          <div ref={menuRef} className="relative">
            <button
              onClick={toggle}
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/40 active:scale-[0.97] transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                {initial}
              </div>
              <span className="hidden md:block text-sm font-medium text-grey-900 max-w-[140px] truncate">
                {user?.full_name}
              </span>
              <CaretDown
                size={14}
                className={`hidden md:block text-grey-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </button>

            {open && (
              <div
                className={`absolute right-0 top-full mt-1.5 w-52 bg-white/80 backdrop-blur-xl rounded-2xl border border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.1)] py-1.5 z-50 origin-top-right transition-all duration-150 ${
                  visible
                    ? 'opacity-100 scale-100 translate-y-0'
                    : 'opacity-0 scale-95 -translate-y-1'
                }`}
              >
                <button
                  onClick={() => {
                    close();
                    show('Đang mở hồ sơ...');
                    router.push('/account');
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-grey-900 hover:bg-white/50 rounded-xl transition-colors"
                >
                  <UserCircle size={18} className="text-grey-400" />
                  Hồ sơ cá nhân
                </button>
                <button
                  onClick={() => {
                    close();
                    show('Đang mở trang tài khoản...');
                    router.push('/account');
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-grey-900 hover:bg-white/50 rounded-xl transition-colors"
                >
                  <LockKey size={18} className="text-grey-400" />
                  Đổi mật khẩu
                </button>
                <div className="h-px bg-grey-100/50 mx-3 my-1" />
                <button
                  onClick={async () => {
                    close();
                    await logout();
                    router.replace('/login');
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-600 hover:bg-red-50/50 rounded-xl transition-colors"
                >
                  <SignOut size={18} />
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
