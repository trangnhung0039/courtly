'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';
import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { BottomNav } from '@/components/bottom-nav';
import { PageLoading } from '@/components/page-loading';
import { api } from '@/lib/api';
import {
  OwnerOnboardingGate,
  getOnboardingStatusSummary,
  isOnboardingRoute,
} from '@/components/owner-onboarding-gate';

interface OnboardingState {
  verificationStatus: string | null;
  hasSubmittedBranch: boolean;
  bankStatus: string | null;
}

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const collapsed = useSidebarStore((s) => s.collapsed);
  const router = useRouter();
  const pathname = usePathname();
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && user.role !== 'OWNER') {
      router.replace('/need-owner-account');
    }
  }, [isLoading, isAuthenticated, user, router]);

  useEffect(() => {
    if (isLoading || !isAuthenticated || user?.role !== 'OWNER') return;

    let active = true;

    async function fetchOnboarding() {
      setCheckingOnboarding(true);
      try {
        const [verificationRes, branchesRes, bankRes] = await Promise.all([
          api('/api/v1/owner/verification/status'),
          api('/api/v1/branches/me'),
          api('/api/v1/owner/finance/bank-account'),
        ]);

        const verificationJson = await verificationRes.json().catch(() => null);
        const branchesJson = await branchesRes.json().catch(() => null);
        const bankJson = bankRes.status === 404 ? null : await bankRes.json().catch(() => null);

        if (!active) return;

        const branches = Array.isArray(branchesJson?.data) ? branchesJson.data : [];
        setOnboarding({
          verificationStatus: verificationJson?.data?.status ?? null,
          hasSubmittedBranch: branches.some(
            (branch: { status?: string }) =>
              branch.status
              && branch.status !== 'DRAFT'
              && branch.status !== 'DELETED',
          ),
          bankStatus: bankRes.ok ? bankJson?.data?.status ?? null : null,
        });
      } finally {
        if (active) setCheckingOnboarding(false);
      }
    }

    void fetchOnboarding();

    return () => {
      active = false;
    };
  }, [isLoading, isAuthenticated, pathname, user?.role]);

  if (isLoading || !isAuthenticated) {
    return (
      <PageLoading
        title="Đang xác thực"
        subtitle="Đang kiểm tra phiên đăng nhập của bạn..."
      />
    );
  }

  if (user?.role !== 'OWNER') {
    return (
      <PageLoading
        title="Đang chuyển hướng"
        subtitle="Đang đưa bạn đến đúng khu vực phù hợp..."
      />
    );
  }

  if (checkingOnboarding || !onboarding) {
    return (
      <PageLoading
        title="Đang kiểm tra điều kiện sử dụng"
        subtitle="Đang tải tiến độ xác thực tài khoản chủ sân..."
      />
    );
  }

  const onboardingSummary = getOnboardingStatusSummary(onboarding);
  const showOnboardingGate = !onboardingSummary.completed && !isOnboardingRoute(pathname);

  return (
    <div className="min-h-screen bg-grey-25">
      <AppHeader />
      <AppSidebar />
      <BottomNav />

      <main
        className={`pt-14 md:pt-16 pb-20 md:pb-0 transition-[margin-left] duration-200 ease-in-out motion-reduce:transition-none ${
          collapsed ? 'md:ml-[68px]' : 'md:ml-60'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-8">
          {showOnboardingGate ? <OwnerOnboardingGate status={onboarding} /> : children}
        </div>
      </main>
    </div>
  );
}
