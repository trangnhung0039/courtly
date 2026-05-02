'use client';

import { useCallback, useRef, useState } from 'react';
import { SpinnerGap, Warning, X } from '@phosphor-icons/react';
import { api } from '@/lib/api';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

interface AdminWebHomeImageUploadProps {
  value: string;
  onChange: (url: string) => void;
}

export function AdminWebHomeImageUpload({ value, onChange }: AdminWebHomeImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(async (file: File) => {
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ chấp nhận JPG hoặc PNG');
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setError('Tối đa 5MB');
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await api('/api/v1/upload/web-home-image', { method: 'POST', body: form });
      const json = await res.json();
      if (res.ok && json.data?.url) {
        onChange(json.data.url);
      } else {
        setError(json.error?.message || 'Tải ảnh thất bại');
      }
    } catch {
      setError('Lỗi kết nối');
    } finally {
      setUploading(false);
    }
  }, [onChange]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void uploadFile(file);
      e.target.value = '';
    },
    [uploadFile],
  );

  return (
    <div className="mt-2">
      <p className="text-xs text-[#7393B0] mb-1.5">Hoặc tải ảnh lên (Cloudinary)</p>
      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-[#D6E6F2] aspect-[21/9] max-h-36 bg-[#F4F9FD]">
          <img src={value} alt="" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 border border-[#D6E6F2] flex items-center justify-center text-[#4A6A8A] hover:bg-white"
            aria-label="Xóa ảnh xem trước"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void uploadFile(file);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        disabled={uploading}
        className={[
          'mt-2 w-full flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed py-6 px-4 transition-colors',
          dragging ? 'border-[#4988C4] bg-[#4988C4]/5' : 'border-[#D6E6F2] bg-white hover:border-[#4988C4]/40',
          error ? 'border-[#DF1C41] bg-[#FFF0F3]' : '',
          uploading ? 'opacity-60 cursor-not-allowed' : '',
        ].join(' ')}
      >
        {uploading ? (
          <>
            <SpinnerGap size={24} className="text-[#4988C4] animate-spin" />
            <span className="text-xs text-[#7393B0]">Đang tải…</span>
          </>
        ) : error ? (
          <>
            <Warning size={24} className="text-[#DF1C41]" />
            <span className="text-xs text-[#DF1C41] font-medium">{error}</span>
            <span className="text-xs text-[#7393B0]">Nhấn để chọn lại</span>
          </>
        ) : (
          <span className="text-sm text-[#4A6A8A]">
            Kéo thả hoặc <span className="font-semibold text-[#4988C4]">chọn ảnh</span>
            <span className="block text-center text-xs text-[#7393B0] mt-1">JPG, PNG · tối đa 5MB</span>
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
