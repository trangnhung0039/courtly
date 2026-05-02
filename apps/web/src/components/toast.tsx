'use client';

import type React from 'react';
import { useRef, useState, useCallback } from 'react';
import { useToasts, dismiss, type Toast, type ToastVariant } from '@/hooks/use-toast';

const SWIPE_THRESHOLD = 80;

const icons: Record<ToastVariant, React.ReactNode> = {
  success: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
  ),
  error: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
    </svg>
  ),
  warning: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
    </svg>
  ),
  info: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
    </svg>
  ),
};

const variantStyles: Record<ToastVariant, string> = {
  success: 'bg-white border-grey-100 text-grey-900 [&_svg]:text-[#22c55e]',
  error: 'bg-white border-error/20 text-grey-900 [&_svg]:text-error',
  warning: 'bg-white border-[#f59e0b]/20 text-grey-900 [&_svg]:text-[#f59e0b]',
  info: 'bg-white border-primary/20 text-grey-900 [&_svg]:text-primary',
};

function ToastItem({ t }: { t: Toast }) {
  const [offset, setOffset] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const startY = useRef(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
    setSwiping(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0) setOffset(delta);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (offset > SWIPE_THRESHOLD) {
      dismiss(t.id);
    }
    setOffset(0);
    setSwiping(false);
  }, [offset, t.id]);

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={offset > 0 ? {
        transform: `translateY(${offset}px)`,
        opacity: 1 - offset / (SWIPE_THRESHOLD * 2),
        transition: swiping ? 'none' : 'transform 0.2s ease, opacity 0.2s ease',
      } : undefined}
      className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg animate-toast-in-mobile md:animate-toast-in font-sans ${variantStyles[t.variant]}`}
    >
      <span className="shrink-0 mt-0.5">{icons[t.variant]}</span>
      <p className="text-sm font-medium flex-1 leading-snug">{t.message}</p>
      <button
        onClick={() => dismiss(t.id)}
        className="shrink-0 p-1 -m-1 text-grey-400 hover:text-grey-900 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:bottom-auto md:left-auto md:top-4 md:right-4 md:p-0 z-[9999] flex flex-col gap-3 md:max-w-[380px] md:w-full pointer-events-none">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  );
}
