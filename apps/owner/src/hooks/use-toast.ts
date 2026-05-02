import { useSyncExternalStore } from 'react';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number;
}

let toasts: Toast[] = [];
let listeners: Array<() => void> = [];
let counter = 0;

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

function getSnapshot() {
  return toasts;
}

export function dismiss(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function toast(message: string, variant: ToastVariant = 'info', duration = 4000) {
  const id = String(++counter);
  toasts = [...toasts, { id, message, variant, duration }];
  emit();

  if (duration > 0) {
    setTimeout(() => dismiss(id), duration);
  }

  return id;
}

toast.success = (message: string, duration?: number) => toast(message, 'success', duration);
toast.error = (message: string, duration?: number) => toast(message, 'error', duration ?? 5000);
toast.warning = (message: string, duration?: number) => toast(message, 'warning', duration);
toast.info = (message: string, duration?: number) => toast(message, 'info', duration);

export function useToasts() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
