'use client';

import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await api('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error?.message || 'Đã xảy ra lỗi');
        return;
      }

      setSent(true);
    } catch {
      toast.error('Không thể kết nối đến server');
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-6 items-center text-center" style={{ animation: 'slide-up 0.4s ease-out both' }}>
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white">Kiểm tra email</h2>
        <p className="text-white/50">
          Mã OTP đã được gửi đến <span className="text-white font-medium">{email}</span>
        </p>
        <Link
          href={`/reset-password?email=${encodeURIComponent(email)}`}
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200"
        >
          Nhập mã OTP
        </Link>
        <Link href="/login" className="text-sm text-white/50 hover:text-white transition-colors duration-200">
          Quay lại đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 items-center text-center" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.05s' }}>
        <h1 className="text-3xl font-bold text-white tracking-tight">Courtly</h1>
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold text-white tracking-tight">Quên mật khẩu</h2>
          <p className="text-base text-white/50">Nhập email để nhận mã đặt lại mật khẩu</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.1s' }}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full h-12 px-3 rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-200"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base shadow-sm hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          {loading ? 'Đang gửi...' : 'Gửi mã OTP'}
        </button>
      </form>

      <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.2s' }}>
        <Link href="/login" className="text-sm text-white/50 text-center block hover:text-white transition-colors duration-200">
          Quay lại đăng nhập
        </Link>
      </div>
    </div>
  );
}
