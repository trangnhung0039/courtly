export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/** Header bắt buộc cho API auth — cookie refresh tách theo cổng (web / owner / admin). */
export const COURTLY_AUTH_CLIENT = 'web' as const;

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export async function api(path: string, options: RequestInit = {}) {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
    'X-Courtly-Client': COURTLY_AUTH_CLIENT,
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && accessToken) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      headers['Authorization'] = `Bearer ${accessToken}`;
      return fetch(`${API_URL}${path}`, { ...options, headers, credentials: 'include' });
    }
  }

  return res;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Courtly-Client': COURTLY_AUTH_CLIENT },
    });

    if (!res.ok) {
      accessToken = null;
      return false;
    }

    const data = await res.json();
    accessToken = data.data.access_token;
    return true;
  } catch {
    accessToken = null;
    return false;
  }
}
