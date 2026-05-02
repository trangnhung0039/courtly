'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

type NavigationLoadingContextValue = {
  show: (message?: string) => void;
  hide: () => void;
};

const NavigationLoadingContext = createContext<NavigationLoadingContextValue | null>(null);

function NavigationLoadingOverlay({
  open,
  message,
}: {
  open: boolean;
  message: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-grey-900/20 backdrop-blur-[2px] px-4">
      <div className="flex min-w-[220px] max-w-sm items-center gap-3 rounded-2xl border border-white/40 bg-white/90 px-5 py-4 shadow-[0_8px_32px_-1px_rgba(0,0,0,0.12)]">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin shrink-0" />
        <p className="text-sm font-medium text-grey-900">{message}</p>
      </div>
    </div>
  );
}

export function NavigationLoadingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('Đang chuyển trang...');

  const show = useCallback((nextMessage?: string) => {
    setMessage(nextMessage || 'Đang chuyển trang...');
    setOpen(true);
  }, []);

  const hide = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const value = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <NavigationLoadingContext.Provider value={value}>
      {children}
      <NavigationLoadingOverlay open={open} message={message} />
    </NavigationLoadingContext.Provider>
  );
}

export function useNavigationLoading() {
  const context = useContext(NavigationLoadingContext);
  if (!context) {
    throw new Error('useNavigationLoading must be used within NavigationLoadingProvider');
  }
  return context;
}
