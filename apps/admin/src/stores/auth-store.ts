import { create } from 'zustand';
import { api, setAccessToken, API_URL, COURTLY_AUTH_CLIENT } from '@/lib/api';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

let initPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    const res = await fetch(
      `${API_URL}/api/v1/auth/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Courtly-Client': COURTLY_AUTH_CLIENT,
        },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      },
    );

    const data = await res.json();

    if (!res.ok) {
      return { ok: false, error: data.error?.message || 'Đã xảy ra lỗi' };
    }

    setAccessToken(data.data.access_token);

    if (data.data.user.role !== 'ADMIN') {
      try {
        await fetch(`${API_URL}/api/v1/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-Courtly-Client': COURTLY_AUTH_CLIENT,
            Authorization: `Bearer ${data.data.access_token}`,
          },
        });
      } catch {
        // ignore
      }
      setAccessToken(null);
      return { ok: false, error: 'Tài khoản không có quyền truy cập hệ thống quản trị' };
    }

    set({ user: data.data.user, isAuthenticated: true, isLoading: false });
    return { ok: true };
  },

  logout: async () => {
    try {
      await api('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAccessToken(null);
    set({ user: null, isAuthenticated: false });
  },

  initialize: () => {
    if (get().isAuthenticated) {
      set({ isLoading: false });
      return Promise.resolve();
    }

    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-Courtly-Client': COURTLY_AUTH_CLIENT },
        });

        if (!res.ok) {
          set({ user: null, isAuthenticated: false, isLoading: false });
          return;
        }

        const data = await res.json();
        setAccessToken(data.data.access_token);

        if (data.data.user.role !== 'ADMIN') {
          // Clear the session so the cookie doesn't cause loops
          fetch(`${API_URL}/api/v1/auth/logout`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'X-Courtly-Client': COURTLY_AUTH_CLIENT,
              ...(data.data.access_token
                ? { Authorization: `Bearer ${data.data.access_token}` }
                : {}),
            },
          }).catch(() => {});
          setAccessToken(null);
          set({ user: null, isAuthenticated: false, isLoading: false });
          return;
        }

        set({ user: data.data.user, isAuthenticated: true, isLoading: false });
      } catch {
        set({ user: null, isAuthenticated: false, isLoading: false });
      } finally {
        initPromise = null;
      }
    })();

    return initPromise;
  },
}));
