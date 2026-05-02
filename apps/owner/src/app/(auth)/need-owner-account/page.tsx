'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

const CUSTOMER_APP_URL = process.env.NEXT_PUBLIC_WEB_URL || '';

export default function NeedOwnerAccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout, initialize } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (user?.role === 'OWNER') {
      router.replace('/dashboard');
    }
  }, [isLoading, isAuthenticated, user?.role, router]);

  async function handleLogoutAndRegister() {
    setLoggingOut(true);
    await logout();
    window.location.href = '/register';
  }

  if (isLoading || !isAuthenticated || !user || user.role === 'OWNER') {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 text-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Tài khoản không dùng được trên ứng dụng chủ sân
        </h1>
        <p className="text-base text-white/60 leading-relaxed">
          Bạn đang đăng nhập bằng tài khoản{' '}
          <span className="text-white/90 font-medium">
            {user.role === 'CUSTOMER' ? 'khách hàng' : user.role}
          </span>
          . Chỉ tài khoản{' '}
          <span className="text-white/90 font-medium">chủ sân (OWNER)</span>{' '}
          mới truy cập được khu vực quản lý sân. Vui lòng đăng ký chủ sân bằng email
          khác (nếu email này đã là khách hàng) hoặc dùng đúng tài khoản chủ sân.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogoutAndRegister()}
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base shadow-sm hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          {loggingOut ? 'Đang xử lý…' : 'Đăng xuất và đăng ký chủ sân'}
        </button>

        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void logout().then(() => router.replace('/login'))}
          className="w-full h-12 rounded-[14px] border border-white/20 bg-white/5 text-white font-bold text-base hover:bg-white/10 active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
        >
          Chỉ đăng xuất
        </button>

        {CUSTOMER_APP_URL ? (
          <p className="text-sm text-white/50 pt-1">
            Muốn đặt sân?{' '}
            <a
              href={CUSTOMER_APP_URL}
              className="text-white font-medium hover:underline"
            >
              Mở ứng dụng khách hàng
            </a>
          </p>
        ) : null}
      </div>

      <p className="text-sm text-white/40">
        <Link href="/login" className="hover:text-white/60 transition-colors">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}
