'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Camera, CaretRight, Eye, EyeSlash, Shield, SpinnerGap, Star, Ticket } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { toast } from '@/hooks/use-toast';
import { DatePicker } from '@/components/date-picker';

interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: string;
  status: string;
  date_of_birth: string | null;
  created_at: string;
}

export default function AccountPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      const res = await api('/api/v1/users/me');
      if (res.ok) {
        const { data } = await res.json();
        setProfile(data);
      }
      setLoading(false);
    }
    fetch();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return <p className="text-center text-grey-500 py-20">Không tải được thông tin</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-grey-900">Hồ sơ cá nhân</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Link
          href="/vouchers"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-grey-100 bg-white p-4 shadow-md transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/40 hover:shadow-md"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary shrink-0">
              <Ticket size={22} weight="fill" />
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-semibold text-grey-900 text-sm">Kho voucher</span>
              <span className="text-xs text-grey-400 truncate">Voucher ưu đãi của bạn</span>
            </span>
          </span>
          <CaretRight
            size={18}
            className="text-grey-300 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-1"
          />
        </Link>
        <Link
          href="/account/points"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-grey-100 bg-white p-4 shadow-md transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/40 hover:shadow-md"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary shrink-0">
              <Star size={22} weight="fill" />
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-semibold text-grey-900 text-sm">Điểm tích lũy</span>
              <span className="text-xs text-grey-400 truncate">Hạng và lịch sử điểm</span>
            </span>
          </span>
          <CaretRight
            size={18}
            className="text-grey-300 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-1"
          />
        </Link>
        <Link
          href="/account/reputation"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-grey-100 bg-white p-4 shadow-md transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/40 hover:shadow-md"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary shrink-0">
              <Shield size={22} weight="fill" />
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-semibold text-grey-900 text-sm">Uy tín</span>
              <span className="text-xs text-grey-400 truncate">Điểm uy tín và huy hiệu</span>
            </span>
          </span>
          <CaretRight
            size={18}
            className="text-grey-300 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-1"
          />
        </Link>
      </div>
      <AvatarSection profile={profile} onUpdate={setProfile} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileForm profile={profile} onUpdate={setProfile} />
        <ChangePasswordForm />
      </div>
    </div>
  );
}

function AvatarSection({
  profile,
  onUpdate,
}: {
  profile: Profile;
  onUpdate: (p: Profile) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ảnh tối đa 2MB');
      return;
    }

    setPreview(URL.createObjectURL(file));
    setUploading(true);

    const form = new FormData();
    form.append('avatar', file);

    const res = await api('/api/v1/users/me/avatar', { method: 'POST', body: form });
    const json = await res.json();

    if (res.ok) {
      onUpdate({ ...profile, avatar_url: json.data.avatar_url });
      toast.success('Cập nhật ảnh đại diện thành công');
    } else {
      toast.error(json.error?.message || 'Tải ảnh thất bại');
      setPreview(null);
    }

    setUploading(false);
  }

  const src = preview || profile.avatar_url;

  return (
    <div className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 flex items-center gap-6">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="relative group shrink-0"
        disabled={uploading}
      >
        {src ? (
          <img
            src={src}
            alt="Avatar"
            className="w-24 h-24 rounded-full object-cover border-2 border-grey-100"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-grey-50 border-2 border-grey-100 flex items-center justify-center text-2xl font-bold text-grey-400">
            {profile.full_name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          {uploading ? (
            <SpinnerGap className="w-6 h-6 text-white animate-spin" />
          ) : (
            <Camera className="w-6 h-6 text-white" />
          )}
        </div>
      </button>
      <div>
        <p className="font-bold text-lg text-grey-900">{profile.full_name}</p>
        <p className="text-sm text-grey-400">{profile.email}</p>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleFile}
        className="hidden"
      />
    </div>
  );
}

function ProfileForm({
  profile,
  onUpdate,
}: {
  profile: Profile;
  onUpdate: (p: Profile) => void;
}) {
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone || '');
  const [dob, setDob] = useState(profile.date_of_birth || '');
  const [saving, setSaving] = useState(false);
  const updateUser = useAuthStore((s) => s.initialize);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const body: Record<string, string> = {};
    if (fullName !== profile.full_name) body.full_name = fullName;
    if (phone !== (profile.phone || '')) body.phone = phone;
    if (dob !== (profile.date_of_birth || '')) body.date_of_birth = dob;

    if (Object.keys(body).length === 0) {
      toast.info('Không có thay đổi');
      setSaving(false);
      return;
    }

    const res = await api('/api/v1/users/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    const json = await res.json();

    if (res.ok) {
      onUpdate({
        ...profile,
        full_name: json.data.full_name,
        phone: json.data.phone,
        date_of_birth: json.data.date_of_birth,
      });
      await updateUser();
      toast.success('Cập nhật hồ sơ thành công');
    } else {
      toast.error(json.error?.message || 'Cập nhật thất bại');
    }

    setSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 flex flex-col gap-5"
    >
      <h2 className="text-lg font-bold text-grey-900">Thông tin cá nhân</h2>

      <InputField label="Email" value={profile.email} disabled />

      <InputField
        label="Họ và tên"
        value={fullName}
        onChange={setFullName}
        placeholder="Nguyễn Văn A"
      />

      <InputField
        label="Số điện thoại"
        value={phone}
        onChange={setPhone}
        placeholder="0901234567"
        inputMode="tel"
      />

      <DatePicker
        label="Ngày sinh"
        value={dob}
        onChange={setDob}
      />

      <button
        type="submit"
        disabled={saving}
        className="h-12 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-25 disabled:text-grey-300 flex items-center justify-center"
      >
        {saving ? <SpinnerGap className="w-5 h-5 animate-spin" /> : 'Lưu thay đổi'}
      </button>
    </form>
  );
}

function ChangePasswordForm() {
  const [current, setCurrent] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const logout = useAuthStore((s) => s.logout);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (newPw !== confirm) {
      toast.error('Mật khẩu xác nhận không khớp');
      return;
    }

    setSaving(true);

    const res = await api('/api/v1/users/me/password', {
      method: 'PATCH',
      body: JSON.stringify({
        current_password: current,
        new_password: newPw,
        confirm_password: confirm,
      }),
    });
    const json = await res.json();

    if (res.ok) {
      toast.success('Đổi mật khẩu thành công. Đang đăng xuất...');
      setTimeout(() => logout(), 1500);
    } else {
      toast.error(json.error?.message || 'Đổi mật khẩu thất bại');
    }

    setSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-6 flex flex-col gap-5"
    >
      <h2 className="text-lg font-bold text-grey-900">Đổi mật khẩu</h2>

      <PasswordField
        label="Mật khẩu hiện tại"
        value={current}
        onChange={setCurrent}
        show={showCurrent}
        onToggle={() => setShowCurrent(!showCurrent)}
      />

      <PasswordField
        label="Mật khẩu mới"
        value={newPw}
        onChange={setNewPw}
        show={showNew}
        onToggle={() => setShowNew(!showNew)}
        hint="Tối thiểu 8 ký tự, bao gồm chữ và số"
      />

      <PasswordField
        label="Xác nhận mật khẩu mới"
        value={confirm}
        onChange={setConfirm}
        show={showNew}
        onToggle={() => setShowNew(!showNew)}
      />

      <button
        type="submit"
        disabled={saving || !current || !newPw || !confirm}
        className="h-12 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-25 disabled:text-grey-300 flex items-center justify-center"
      >
        {saving ? <SpinnerGap className="w-5 h-5 animate-spin" /> : 'Đổi mật khẩu'}
      </button>
    </form>
  );
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  disabled,
  inputMode,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  inputMode?: 'tel' | 'text';
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-grey-400">{label}</label>
      <input
        type="text"
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        placeholder={placeholder}
        disabled={disabled}
        inputMode={inputMode}
        className="h-12 rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] disabled:bg-grey-50 disabled:text-grey-300 disabled:shadow-none disabled:cursor-not-allowed"
      />
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggle,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-grey-400">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-12 rounded-xl border border-grey-100 px-3 pr-10 text-base text-grey-900 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)]"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-grey-400 hover:text-grey-900 transition-colors"
        >
          {show ? <EyeSlash size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {hint && <p className="text-xs text-grey-400">{hint}</p>}
    </div>
  );
}
