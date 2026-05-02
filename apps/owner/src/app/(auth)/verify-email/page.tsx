'use client';

import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { useState, useRef, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  function handleChange(index: number, value: string) {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setError('');

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (newOtp.every((d) => d) && index === 5) {
      submitOtp(newOtp.join(''));
    }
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
      const newOtp = text.split('');
      setOtp(newOtp);
      inputRefs.current[5]?.focus();
      submitOtp(text);
    }
  }

  async function submitOtp(code: string) {
    setLoading(true);
    setError('');

    try {
      const res = await api('/api/v1/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, otp: code }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error?.message || 'Đã xảy ra lỗi');
        setOtp(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
        return;
      }

      localStorage.setItem('access_token', data.data.access_token);
      window.location.href = '/dashboard';
    } catch {
      toast.error('Không thể kết nối đến server');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    try {
      await api('/api/v1/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResendCooldown(60);
      setError('');
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch {
      toast.error('Không thể gửi lại OTP');
    }
  }

  return (
    <div className="flex flex-col gap-8 items-center text-center">
      <div className="flex flex-col gap-4 items-center" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.05s' }}>
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white">Nhập mã xác thực</h2>
        <p className="text-sm text-white/50">
          Mã OTP đã được gửi đến <span className="text-white font-medium">{email}</span>
        </p>
      </div>

      <div className="flex gap-3" onPaste={handlePaste} style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.15s' }}>
        {otp.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            disabled={loading}
            className="w-12 h-14 text-center text-xl font-bold text-white rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all duration-200 disabled:opacity-50"
          />
        ))}
      </div>

      {error && (
        <p className="text-error text-sm" style={{ animation: 'slide-up 0.3s ease-out both' }}>{error}</p>
      )}

      <div className="flex flex-col gap-2" style={{ animation: 'slide-up 0.5s ease-out both', animationDelay: '0.25s' }}>
        <p className="text-sm text-white/50">Không nhận được mã?</p>
        <button
          type="button"
          onClick={handleResend}
          disabled={resendCooldown > 0}
          className="text-sm text-primary font-medium hover:underline disabled:text-white/30 disabled:no-underline transition-colors duration-200"
        >
          {resendCooldown > 0 ? `Gửi lại sau ${resendCooldown}s` : 'Gửi lại mã OTP'}
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="text-white/50 text-center">Đang tải...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
