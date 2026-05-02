'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { List, UserCircle } from '@phosphor-icons/react'
import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';
import { AdminSidebar } from '@/components/admin-sidebar';
import { NotificationMenu } from '@/components/notification-menu';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const { setMobileOpen } = useSidebarStore();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F9FD]">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-8 h-8 animate-spin text-[#4988C4]" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <p className="text-sm text-[#7393B0]">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const initial = user?.full_name?.charAt(0).toUpperCase() ?? '?';

  return (
    <div className="flex min-h-screen bg-[#F4F9FD]">
      <AdminSidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 lg:px-8 h-14 bg-white/70
          backdrop-blur-xl border-b border-white/20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#7393B0] hover:bg-[#EAF3FA] transition-colors"
            >
              <List size={20} />
            </button>
            <div className="min-w-0">
              <p className="font-bold text-[#0F2854] truncate">Courtly Admin</p>
              <p className="hidden sm:block text-xs text-[#7393B0] truncate">
                Duyệt hồ sơ, vận hành và theo dõi cảnh báo hệ thống
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationMenu />
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[#D6E6F2] bg-white/70 px-3 py-1.5">
              <div className="w-8 h-8 rounded-full bg-[#D6E6F2] flex items-center justify-center text-sm font-bold text-[#4A6A8A]">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F2854] truncate">
                  {user?.full_name || 'Admin'}
                </p>
                <div className="flex items-center gap-1 text-xs text-[#7393B0]">
                  <UserCircle size={12} />
                  Quản trị viên
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full min-w-0 p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
