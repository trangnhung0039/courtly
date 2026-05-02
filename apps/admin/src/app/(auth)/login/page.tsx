'use client';

import { toast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const result = await login(email, password);
    if (!result.ok) {
      toast.error(result.error || 'Đã xảy ra lỗi');
      setLoading(false);
    } else {
      toast.success('Đăng nhập thành công!');
      router.replace('/');
    }
  }

  return (
    <div className="flex flex-col gap-8 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 items-center text-center" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.05s' }}>
        <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center">
          <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
          </svg>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Courtly Admin
          </h1>
          <p className="text-sm text-white/40">
            Đăng nhập vào hệ thống quản trị
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.1s' }}>
          <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Email</label>
          <input
            type="email"
            placeholder="admin@courtly.vn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full h-12 px-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder:text-white/25 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-white/8 transition-all duration-200"
          />
        </div>
        <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.15s' }}>
          <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Mật khẩu</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-12 px-3 pr-12 rounded-xl border border-white/10 bg-white/5 text-white placeholder:text-white/25 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-white/8 transition-all duration-200"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
            >
              {showPassword ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
              )}
            </button>
          </div>
        </div>

        <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.2s' }}>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base shadow-sm hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            {loading ? (
              <svg className="animate-spin h-5 w-5 mx-auto" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : 'Đăng nhập'}
          </button>
        </div>
      </form>
    </div>
  );
}
