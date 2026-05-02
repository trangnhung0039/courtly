'use client';

import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { useState } from 'react';
import Link from 'next/link';
import { GoogleOAuthButton } from '@/components/google-oauth-button';

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  function updateField(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: '' }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setLoading(true);

    try {
      const res = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...form, role: 'OWNER', agree_terms: agreeTerms }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error?.details) {
          const errors: Record<string, string> = {};
          for (const d of data.error.details) {
            errors[d.field] = d.message;
          }
          setFieldErrors(errors);
        }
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
      <div className="flex flex-col gap-6 items-center text-center">
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white">Kiểm tra email</h2>
        <p className="text-white/50">
          Chúng tôi đã gửi mã OTP đến <span className="text-white font-medium">{form.email}</span>. Vui lòng kiểm tra hộp thư.
        </p>
        <Link
          href={`/verify-email?email=${encodeURIComponent(form.email)}`}
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center hover:bg-primary-pressed transition-colors"
        >
          Nhập mã OTP
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 items-center text-center">
        <h1 className="text-3xl font-bold text-white tracking-tight">Courtly</h1>
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold text-white tracking-tight">Đăng ký chủ sân</h2>
          <p className="text-base text-white/50">Tạo tài khoản để quản lý sân cầu lông</p>
        </div>
      </div>

      <GoogleOAuthButton role="OWNER" />

      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-[11px] font-medium text-white/50 uppercase tracking-wider">hoặc</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <input
            type="text"
            placeholder="Họ và tên"
            value={form.full_name}
            onChange={(e) => updateField('full_name', e.target.value)}
            required
            className={`w-full h-12 px-3 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all ${fieldErrors.full_name ? 'border-error focus:ring-error/30' : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'}`}
          />
          {fieldErrors.full_name && <p className="mt-1 text-xs text-error">{fieldErrors.full_name}</p>}
        </div>

        <div>
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
            required
            className={`w-full h-12 px-3 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all ${fieldErrors.email ? 'border-error focus:ring-error/30' : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'}`}
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-error">{fieldErrors.email}</p>}
        </div>

        <div>
          <input
            type="tel"
            placeholder="Số điện thoại"
            value={form.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            required
            className={`w-full h-12 px-3 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all ${fieldErrors.phone ? 'border-error focus:ring-error/30' : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'}`}
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-error">{fieldErrors.phone}</p>}
        </div>

        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Mật khẩu"
            value={form.password}
            onChange={(e) => updateField('password', e.target.value)}
            required
            className={`w-full h-12 px-3 pr-12 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all ${fieldErrors.password ? 'border-error focus:ring-error/30' : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors"
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
            )}
          </button>
          {fieldErrors.password && <p className="mt-1 text-xs text-error">{fieldErrors.password}</p>}
        </div>
        <p className="text-xs text-white/40 -mt-2">
          Mật khẩu cần có chữ hoa, chữ thường, số và ký tự đặc biệt
        </p>

        <div>
          <input
            type="password"
            placeholder="Xác nhận mật khẩu"
            value={form.confirm_password}
            onChange={(e) => updateField('confirm_password', e.target.value)}
            required
            className={`w-full h-12 px-3 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all ${fieldErrors.confirm_password ? 'border-error focus:ring-error/30' : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'}`}
          />
          {fieldErrors.confirm_password && <p className="mt-1 text-xs text-error">{fieldErrors.confirm_password}</p>}
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={agreeTerms}
            onChange={(e) => setAgreeTerms(e.target.checked)}
            className="mt-1 w-4 h-4 rounded accent-primary"
          />
          <span className="text-sm text-white/50">
            Tôi đồng ý với{' '}
            <span className="text-white underline">Điều khoản dịch vụ</span> và{' '}
            <span className="text-white underline">Chính sách bảo mật</span>
          </span>
        </label>

        <button
          type="submit"
          disabled={loading || !agreeTerms}
          className="w-full h-12 rounded-[14px] bg-primary text-white font-bold text-base shadow-sm hover:bg-primary-pressed active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          {loading ? (
            <svg className="animate-spin h-5 w-5 mx-auto" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : 'Đăng ký'}
        </button>
      </form>

      <p className="text-sm text-white/50 text-center">
        Đã có tài khoản?{' '}
        <Link href="/login" className="text-white font-medium hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
