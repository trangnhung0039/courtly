'use client';

import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';
import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { BottomNav } from '@/components/bottom-nav';
import { PageLoading } from '@/components/page-loading';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const collapsed = useSidebarStore((s) => s.collapsed);

  if (isLoading) {
    return (
      <PageLoading
        title="Đang tải phiên làm việc"
        subtitle="Courtly đang chuẩn bị trải nghiệm phù hợp cho bạn..."
      />
    );
  }

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <AppSidebar />
        <BottomNav />
        <main
          className={`fixed top-14 md:top-16 right-0 bottom-0 left-0 overflow-y-auto md:bg-grey-25 md:rounded-tl-2xl transition-[left] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
            collapsed ? 'md:left-[68px]' : 'md:left-60'
          }`}
        >
          <div className="max-w-[1300px] mx-auto px-4 md:px-8 py-6 md:py-8 pb-24 md:pb-8 animate-fade-up">
            {children}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-grey-25">
      <header className="sticky top-0 z-40 bg-white/70 backdrop-blur-xl border-b border-white/20 h-14 md:h-16">
        <div className="h-full w-full px-4 sm:px-6 md:px-8 lg:px-10 flex items-center justify-between">
          <a href="/" className="text-xl font-bold text-primary-dark shrink-0">
            Courtly
          </a>
          <div className="shrink-0 flex justify-end">
            <a
              href="/login"
              className="text-sm font-medium text-grey-500 hover:text-grey-900 px-4 py-2 rounded-xl border border-grey-100 hover:bg-grey-50 transition-all active:scale-[0.97]"
            >
              Đăng nhập
            </a>
          </div>
        </div>
      </header>
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-8 animate-fade-up">
        {children}
      </main>
    </div>
  );
}
