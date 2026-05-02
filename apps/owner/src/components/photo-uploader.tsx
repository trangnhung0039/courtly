'use client';

import { useCallback, useRef, useState } from 'react';
import { Image, SpinnerGap, Warning, X, UploadSimple } from '@phosphor-icons/react'
import { api } from '@/lib/api';

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

interface PhotoUploaderProps {
  label: string;
  description: string;
  value: string;
  onChange: (url: string) => void;
  onRemove: () => void;
}

export function PhotoUploader({
  label,
  description,
  value,
  onChange,
  onRemove,
}: PhotoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ chấp nhận file JPG hoặc PNG');
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setError('Kích thước file tối đa 5MB');
      return;
    }

    setUploading(true);

    try {
      const form = new FormData();
      form.append('image', file);

      const res = await api('/api/v1/upload/image', { method: 'POST', body: form });
      const json = await res.json();

      if (res.ok) {
        onChange(json.data.url);
      } else {
        setError(json.error?.message || 'Tải ảnh thất bại');
      }
    } catch {
      setError('Lỗi kết nối, thử lại sau');
    } finally {
      setUploading(false);
    }
  }

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void uploadFile(file);
      e.target.value = '';
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void uploadFile(file);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-grey-500">{label}</label>

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-grey-100 aspect-video bg-grey-25">
          <img src={value} alt={label} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm border border-grey-100 flex items-center justify-center text-grey-500 hover:text-grey-900 hover:bg-white transition-colors shadow-sm"
          >
            <X size={14} weight="bold" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          disabled={uploading}
          className={`
            flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed
            aspect-video w-full transition-colors
            ${
              dragging
                ? 'border-primary bg-primary/5'
                : error
                  ? 'border-error bg-error-light'
                  : 'border-grey-100 bg-grey-25 hover:border-primary hover:bg-primary/5'
            }
            disabled:opacity-60 disabled:cursor-not-allowed
          `}
        >
          {uploading ? (
            <>
              <SpinnerGap size={28} className="text-primary animate-spin" />
              <span className="text-sm text-grey-400">Đang tải ảnh...</span>
            </>
          ) : error ? (
            <>
              <Warning size={28} className="text-error" />
              <span className="text-sm text-error font-medium">{error}</span>
              <span className="text-xs text-grey-400">Nhấn để thử lại</span>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-xl bg-white border border-grey-100 flex items-center justify-center shadow-sm">
                <UploadSimple size={20} className="text-grey-400" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-grey-500">
                  Kéo thả hoặc{' '}
                  <span className="text-primary">chọn ảnh</span>
                </p>
                <p className="text-xs text-grey-400 mt-0.5">{description}</p>
                <p className="text-xs text-grey-300 mt-1">JPG, PNG · tối đa 5MB</p>
              </div>
            </>
          )}
        </button>
      )}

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
