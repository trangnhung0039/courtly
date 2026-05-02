'use client';

import { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';
import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { BottomNav } from '@/components/bottom-nav';

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const collapsed = useSidebarStore((s) => s.collapsed);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const returnUrl = searchParams.toString()
        ? `${pathname}?${searchParams.toString()}`
        : pathname;
      router.replace(`/login?redirect=${encodeURIComponent(returnUrl)}`);
    }
  }, [isLoading, isAuthenticated, router, pathname, searchParams]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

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
