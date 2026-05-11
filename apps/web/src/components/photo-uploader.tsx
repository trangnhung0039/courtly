'use client';

import { useCallback, useRef, useState } from 'react';
import { Image as ImageIcon, SpinnerGap, Warning, X, UploadSimple } from '@phosphor-icons/react'
import { api } from '@/lib/api';

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface PhotoUploaderProps {
  label?: string;
  description?: string;
  value: string[];
  onChange: (urls: string[]) => void;
  maxPhotos?: number;
}

export function PhotoUploader({
  label,
  description = 'Tải ảnh lên để minh họa',
  value = [],
  onChange,
  maxPhotos = 5,
}: PhotoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    if (value.length >= maxPhotos) {
      setError(`Tối đa ${maxPhotos} ảnh`);
      return;
    }

    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ chấp nhận file JPG, PNG hoặc WEBP');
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
        onChange([...value, json.data.url]);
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
      const files = Array.from(e.target.files || []);
      if (files.length > 0) {
        // For simplicity, just upload the first one if multiple selected via dialog
        void uploadFile(files[0]);
      }
      e.target.value = '';
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void uploadFile(file);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  const removePhoto = (index: number) => {
    const newValue = [...value];
    newValue.splice(index, 1);
    onChange(newValue);
  };

  return (
    <div className="flex flex-col gap-2">
      {label && <label className="text-sm font-medium text-grey-500">{label}</label>}
      
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {value.map((url, index) => (
          <div key={index} className="relative rounded-xl overflow-hidden border border-grey-100 aspect-square bg-grey-25 group">
            <img src={url} alt={`Photo ${index + 1}`} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => removePhoto(index)}
              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 backdrop-blur-sm border border-grey-100 flex items-center justify-center text-grey-500 hover:text-error hover:bg-white transition-all shadow-sm opacity-0 group-hover:opacity-100"
            >
              <X size={12} weight="bold" />
            </button>
          </div>
        ))}

        {value.length < maxPhotos && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            disabled={uploading}
            className={`
              flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed
              aspect-square transition-all
              ${
                dragging
                  ? 'border-primary bg-primary/5 scale-[0.98]'
                  : error
                    ? 'border-error bg-error-light'
                    : 'border-grey-100 bg-grey-25 hover:border-primary hover:bg-primary/5 hover:scale-[1.02]'
              }
              disabled:opacity-60 disabled:cursor-not-allowed
            `}
          >
            {uploading ? (
              <SpinnerGap size={24} className="text-primary animate-spin" />
            ) : error ? (
              <Warning size={24} className="text-error" />
            ) : (
              <UploadSimple size={24} className="text-grey-400" />
            )}
            <span className="text-[10px] sm:text-xs font-medium text-grey-400">
              {uploading ? 'Đang tải...' : error ? 'Lỗi' : `Thêm ảnh (${value.length}/${maxPhotos})`}
            </span>
          </button>
        )}
      </div>
      
      {error && !uploading && (
        <p className="text-xs text-error font-medium flex items-center gap-1">
          <Warning size={14} />
          {error}
        </p>
      )}
      
      {!error && !uploading && (
        <p className="text-[10px] text-grey-400">{description}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
