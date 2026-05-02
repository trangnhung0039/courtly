'use client';

import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  function handleOtpChange(index: number, value: string) {
    if (!/^\d*$/.test(value)) return;
    const newOtpArr = [...otp];
    newOtpArr[index] = value.slice(-1);
    setOtp(newOtpArr);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      inputRefs.current[5]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      toast.error('Vui lòng nhập đủ 6 số OTP');
      setLoading(false);
      return;
    }

    try {
      const res = await api('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          otp: otpCode,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error?.message || 'Đã xảy ra lỗi');
        return;
      }

      setSuccess(true);
    } catch {
      toast.error('Không thể kết nối đến server');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="flex flex-col gap-6 items-center text-center" style={{ animation: 'slide-up 0.4s ease-out both' }}>
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white">Đặt lại thành công</h2>
        <p className="text-white/50">Mật khẩu đã được thay đổi. Đăng nhập với mật khẩu mới.</p>
        <Link
          href="/login"
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 items-center text-center" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.05s' }}>
        <h2 className="text-2xl font-bold text-white tracking-tight">Đặt lại mật khẩu</h2>
        <p className="text-sm text-white/50">
          Nhập mã OTP và mật khẩu mới cho <span className="text-white font-medium">{email}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex gap-3 justify-center" onPaste={handlePaste} style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.1s' }}>
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleOtpChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="w-12 h-14 text-center text-xl font-bold text-white rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-200"
            />
          ))}
        </div>

        <div className="relative" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.15s' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Mật khẩu mới"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="w-full h-12 px-3 pr-12 rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-200"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors duration-200"
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
            )}
          </button>
        </div>

        <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.2s' }}>
          <input
            type="password"
            placeholder="Xác nhận mật khẩu mới"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full h-12 px-3 rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-200"
          />
        </div>

        <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.25s' }}>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base shadow-sm hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            {loading ? 'Đang xử lý...' : 'Đặt lại mật khẩu'}
          </button>
        </div>
      </form>

      <div style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.3s' }}>
        <Link href="/login" className="text-sm text-white/50 text-center block hover:text-white transition-colors duration-200">
          Quay lại đăng nhập
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-white/50 text-center">Đang tải...</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
