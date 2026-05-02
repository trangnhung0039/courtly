'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, SpinnerGap } from '@phosphor-icons/react';
import { io, type Socket } from 'socket.io-client';
import { API_URL, api, getAccessToken } from '@/lib/api';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

function pickDataString(data: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    if (typeof data?.[key] === 'string') {
      return data[key] as string;
    }
  }
  return null;
}

function formatTimeLabel(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function resolveNotificationHref(item: NotificationItem) {
  const data = item.data ?? {};
  const branchId = pickDataString(data, ['branchId', 'branch_id']);
  const verificationId = pickDataString(data, ['verificationId', 'verification_id']);
  const withdrawalId = pickDataString(data, ['withdrawalId', 'withdrawal_id']);

  if (branchId) return `/branches/${branchId}`;

  if (verificationId) {
    return '/verification/status';
  }

  if (withdrawalId) {
    return '/finance';
  }

  if (item.type === 'subscription_activated') {
    return '/finance/fees';
  }

  if (
    item.type === 'APPROVAL_RESULT'
    || item.type === 'REVISION_REQUESTED'
    || item.type === 'approval_result'
  ) {
    return '/verification/status';
  }

  return null;
}

export function NotificationMenu() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  async function loadNotifications() {
    try {
      const res = await api('/api/v1/notifications?limit=8');
      const json = await res.json();
      if (!res.ok) return;
      setNotifications(json.data?.items ?? []);
      setUnreadCount(json.data?.unread_count ?? 0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return undefined;

    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    const handleRefresh = () => {
      void loadNotifications();
    };

    socket.on('notification:new', handleRefresh);
    socket.on('booking:new', handleRefresh);
    socket.on('booking:cancelled', handleRefresh);

    return () => {
      socket.off('notification:new', handleRefresh);
      socket.off('booking:new', handleRefresh);
      socket.off('booking:cancelled', handleRefresh);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        close();
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function toggle() {
    if (open) {
      close();
    } else {
      setOpen(true);
      requestAnimationFrame(() => setVisible(true));
      void loadNotifications();
    }
  }

  function close() {
    setVisible(false);
    setTimeout(() => setOpen(false), 150);
  }

  async function markAsRead(id: string) {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: true } : item)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    const res = await api(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
    if (res.status >= 400) {
      await loadNotifications();
    }
  }

  async function handleMarkAllAsRead() {
    setMarkingAll(true);
    try {
      const res = await api('/api/v1/notifications/read-all', { method: 'PATCH' });
      if (!res.ok) return;
      setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.is_read) {
      await markAsRead(item.id);
    }

    const href = resolveNotificationHref(item);
    close();
    if (href) {
      router.push(href);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-xl text-grey-500 transition-colors hover:bg-white/40 hover:text-grey-900"
        aria-label="Thông báo"
      >
        <Bell size={20} weight="duotone" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 min-w-4 rounded-full bg-red px-1 text-[10px] font-bold leading-4 text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute right-0 top-full z-50 mt-2 w-[380px] max-w-[calc(100vw-1.5rem)] rounded-3xl border border-white/40 bg-white/95 p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.14)] backdrop-blur-xl transition-all duration-150 ${
            visible
              ? 'translate-y-0 scale-100 opacity-100'
              : '-translate-y-1 scale-95 opacity-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div>
              <p className="text-base font-bold text-grey-900">Thông báo</p>
              <p className="text-sm text-grey-400">
                {unreadCount > 0 ? `${unreadCount} chưa đọc` : 'Đã xem hết'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleMarkAllAsRead()}
              disabled={markingAll || unreadCount === 0}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:text-grey-300"
            >
              {markingAll ? <SpinnerGap size={12} className="animate-spin" /> : <Check size={12} />}
              Đọc hết
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.7)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <SpinnerGap size={22} className="animate-spin text-primary" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-grey-400">
                Chưa có thông báo nào
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleNotificationClick(item)}
                    className={`rounded-2xl px-3.5 py-3.5 text-left transition-colors hover:bg-grey-25 ${
                      item.is_read ? 'bg-transparent border border-transparent' : 'bg-primary/5 border border-primary/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-grey-900">
                          {item.title}
                        </p>
                        <p className="mt-1.5 text-sm leading-6 text-grey-500">
                          {item.message}
                        </p>
                        <p className="mt-2 text-xs text-grey-400">
                          {formatTimeLabel(item.created_at)}
                        </p>
                      </div>
                      {!item.is_read && (
                        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
