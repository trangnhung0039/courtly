# Dev 1 Cleanup — Auth + User Module Completion

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all remaining gaps in Dev 1 (Auth + User Module) so the exit criteria are fully met: hardcoded URLs, Google OAuth integration, Owner profile page, Admin role guard, and API client bugs.

**Architecture:** 5 independent tasks across 3 frontend apps + backend. Each task is self-contained and can be parallelized. All changes follow existing patterns already established in the codebase.

**Tech Stack:** Next.js 15, React 19, TypeScript, Zustand, `@react-oauth/google`, Express.js (JS/ESM)

---

### Task 1: Fix hardcoded API URLs across all apps

Replace all raw `fetch('http://localhost:3001/...')` calls with the `api()` wrapper from `@/lib/api`. The `api()` wrapper already handles `NEXT_PUBLIC_API_URL`, Bearer tokens, auto-refresh, and credentials.

**Files:**
- Modify: `apps/web/src/app/(auth)/register/page.tsx`
- Modify: `apps/web/src/app/(auth)/verify-email/page.tsx`
- Modify: `apps/web/src/app/(auth)/forgot-password/page.tsx`
- Modify: `apps/web/src/app/(auth)/reset-password/page.tsx`
- Modify: `apps/web/src/stores/auth-store.ts`
- Modify: `apps/owner/src/app/(auth)/register/page.tsx`
- Modify: `apps/owner/src/app/(auth)/verify-email/page.tsx`
- Modify: `apps/owner/src/app/(auth)/forgot-password/page.tsx`
- Modify: `apps/owner/src/app/(auth)/reset-password/page.tsx`
- Modify: `apps/owner/src/stores/auth-store.ts`
- Modify: `apps/admin/src/stores/auth-store.ts`

**Pattern:**

Auth pages (register, verify-email, forgot-password, reset-password) use raw `fetch()` with hardcoded URLs. Replace with `api()` from `@/lib/api`.

Before:
```typescript
const res = await fetch('http://localhost:3001/api/v1/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify(payload),
});
```

After:
```typescript
import { api } from '@/lib/api';
// ...
const res = await api('/api/v1/auth/register', {
  method: 'POST',
  body: JSON.stringify(payload),
});
```

The `api()` wrapper already sets `Content-Type: application/json`, `credentials: 'include'`, and `Authorization` header.

For auth-store `login()` and `initialize()` methods across all 3 apps:

Before:
```typescript
const res = await fetch(
  `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/login`,
  { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email, password }) },
);
```

After:
```typescript
const res = await fetch(
  `${API_URL}/api/v1/auth/login`,
  { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email, password }) },
);
```

Where `API_URL` is imported from `@/lib/api`. Export `API_URL` from each app's `api.ts`:
```typescript
export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
```

Note: auth-store `login()` and `initialize()` intentionally use raw `fetch()` (not the `api()` wrapper) because they ARE the auth flow — using `api()` would create circular refresh logic. They just need the centralized `API_URL` constant.

- [ ] **Step 1: Export API_URL from all 3 apps' api.ts**

In `apps/web/src/lib/api.ts`, `apps/owner/src/lib/api.ts`, `apps/admin/src/lib/api.ts`:
Change `const API_URL` to `export const API_URL`.

- [ ] **Step 2: Fix Web auth pages — replace hardcoded fetch with api() wrapper**

In each file, add `import { api } from '@/lib/api';` and replace `fetch('http://localhost:3001/api/v1/auth/...')` with `api('/api/v1/auth/...')`. Remove redundant headers/credentials since `api()` handles them.

Files: `register/page.tsx`, `verify-email/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`

- [ ] **Step 3: Fix Web auth-store — use API_URL constant**

In `apps/web/src/stores/auth-store.ts`:
- Add `import { API_URL } from '@/lib/api';` (already imports `api` and `setAccessToken`)
- Replace `` `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}` `` with `API_URL` in `login()` and `initialize()`

- [ ] **Step 4: Fix Owner auth pages — same pattern as Step 2**

Files: `register/page.tsx`, `verify-email/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`

- [ ] **Step 5: Fix Owner auth-store — use API_URL constant**

Same as Step 3 but for `apps/owner/src/stores/auth-store.ts`.

- [ ] **Step 6: Fix Admin auth-store — use API_URL constant**

Same as Step 3 but for `apps/admin/src/stores/auth-store.ts`.

- [ ] **Step 7: Verify — grep for remaining hardcoded localhost**

Run: `rg 'localhost:3001' apps/web/src/ apps/owner/src/ apps/admin/src/`
Expected: Only matches in `api.ts` files (the single source of truth fallback).

- [ ] **Step 8: Commit**

```bash
git add apps/web/src apps/owner/src apps/admin/src
git commit -m "fix: replace hardcoded API URLs with centralized api() wrapper"
```

---

### Task 2: Fix Owner + Admin api.ts — FormData support + init dedup

Three bugs in Owner and Admin apps:
1. `api.ts` hardcodes `Content-Type: application/json` for ALL requests — breaks FormData uploads (avatar)
2. Owner auth-store lacks `initPromise` deduplication (web app has it, prevents race conditions)
3. Admin auth-store has the same missing `initPromise` deduplication

**Files:**
- Modify: `apps/owner/src/lib/api.ts`
- Modify: `apps/admin/src/lib/api.ts`
- Modify: `apps/owner/src/stores/auth-store.ts`
- Modify: `apps/admin/src/stores/auth-store.ts`

- [ ] **Step 1: Fix Owner api.ts — skip Content-Type for FormData**

In `apps/owner/src/lib/api.ts`, change the headers block to match web app pattern:

Before:
```typescript
const headers: Record<string, string> = {
  'Content-Type': 'application/json',
  ...(options.headers as Record<string, string>),
};
```

After:
```typescript
const isFormData = options.body instanceof FormData;
const headers: Record<string, string> = {
  ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
  ...(options.headers as Record<string, string>),
};
```

- [ ] **Step 2: Fix Admin api.ts — same FormData fix**

Same change in `apps/admin/src/lib/api.ts`.

- [ ] **Step 3: Fix Owner auth-store — add initPromise deduplication**

In `apps/owner/src/stores/auth-store.ts`, add the same `initPromise` pattern from web app:

Add before the `create()` call:
```typescript
let initPromise: Promise<void> | null = null;
```

Change `initialize` from `async () => { ... }` to the deduplication pattern:
```typescript
initialize: () => {
  if (get().isAuthenticated) {
    set({ isLoading: false });
    return Promise.resolve();
  }

  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch(
        `${API_URL}/api/v1/auth/refresh`,
        { method: 'POST', credentials: 'include' },
      );

      if (!res.ok) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      const data = await res.json();
      setAccessToken(data.data.access_token);
      set({ user: data.data.user, isAuthenticated: true, isLoading: false });
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false });
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
},
```

Note: Change `create<AuthState>((set) => ({` to `create<AuthState>((set, get) => ({` to access `get()`.

- [ ] **Step 4: Fix Admin auth-store — add initPromise deduplication**

Same pattern as Step 3 but for `apps/admin/src/stores/auth-store.ts`:
- Add `let initPromise: Promise<void> | null = null;` before `create()`
- Change `create<AuthState>((set) => ({` to `create<AuthState>((set, get) => ({`
- Replace `initialize: async () => { ... }` with the dedup pattern using `initPromise`

- [ ] **Step 5: Commit**

```bash
git add apps/owner/src/lib/api.ts apps/admin/src/lib/api.ts apps/owner/src/stores/auth-store.ts apps/admin/src/stores/auth-store.ts
git commit -m "fix: FormData support in Owner/Admin api client, init dedup in Owner/Admin auth store"
```

---

### Task 3: Google OAuth integration (Web + Owner)

Wire up `@react-oauth/google` to the existing Google OAuth buttons. Backend endpoint `/api/v1/auth/oauth/google` already works.

**Files:**
- Modify: `apps/web/package.json` (add `@react-oauth/google`)
- Modify: `apps/owner/package.json` (add `@react-oauth/google`)
- Create: `apps/web/src/components/google-oauth-button.tsx`
- Create: `apps/owner/src/components/google-oauth-button.tsx`
- Modify: `apps/web/src/app/layout.tsx` (wrap with GoogleOAuthProvider)
- Modify: `apps/owner/src/app/layout.tsx` (wrap with GoogleOAuthProvider)
- Modify: `apps/web/src/app/(auth)/login/page.tsx` (use GoogleOAuthButton)
- Modify: `apps/web/src/app/(auth)/register/page.tsx` (use GoogleOAuthButton)
- Modify: `apps/owner/src/app/(auth)/login/page.tsx` (use GoogleOAuthButton)
- Modify: `apps/owner/src/app/(auth)/register/page.tsx` (use GoogleOAuthButton)

- [ ] **Step 1: Install @react-oauth/google**

```bash
pnpm --filter @courtly/web add @react-oauth/google
pnpm --filter @courtly/owner add @react-oauth/google
```

- [ ] **Step 2: Add GOOGLE_CLIENT_ID to .env.local**

Each app needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local`. This is the same client ID used by the backend (`GOOGLE_CLIENT_ID` in `apps/api/.env`).

Check `apps/api/.env` for the existing `GOOGLE_CLIENT_ID` value.

- [ ] **Step 3: Create GoogleOAuthButton component for Web**

**Approach:** Use `useGoogleLogin` (custom button for design consistency) which returns an `access_token`. The backend currently expects `id_token` only, so we update it to also accept `access_token` and fetch userinfo from Google's API. The Google userinfo endpoint (`googleapis.com/oauth2/v3/userinfo`) returns `email_verified` in the same format, so the existing backend check still works.

Create `apps/web/src/components/google-oauth-button.tsx`:

```tsx
'use client';

import { useGoogleLogin } from '@react-oauth/google';
import { useRouter } from 'next/navigation';
import { API_URL, setAccessToken } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { toast } from '@/hooks/use-toast';
import { useState } from 'react';

export function GoogleOAuthButton({ role = 'CUSTOMER' }: { role?: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const set = useAuthStore.setState;

  const login = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/v1/auth/oauth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            access_token: tokenResponse.access_token,
            role,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          toast.error(data.error?.message || 'Đăng nhập Google thất bại');
          return;
        }

        setAccessToken(data.data.access_token);
        set({ user: data.data.user, isAuthenticated: true, isLoading: false });
        toast.success('Đăng nhập thành công!');
        router.push('/');
      } catch {
        toast.error('Đăng nhập Google thất bại');
      } finally {
        setLoading(false);
      }
    },
    onError: () => toast.error('Đăng nhập Google thất bại'),
  });

  return (
    <button
      type="button"
      onClick={() => login()}
      disabled={loading}
      className="flex items-center justify-center gap-2 w-full h-12 rounded-xl border border-white/8 bg-white/10 backdrop-blur-sm text-white text-sm font-bold hover:bg-white/15 active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
    >
      {loading ? (
        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : (
        <>
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Đăng nhập với Google
        </>
      )}
    </button>
  );
}
```

- [ ] **Step 4: Wrap root layouts with GoogleOAuthProvider**

In `apps/web/src/app/layout.tsx` and `apps/owner/src/app/layout.tsx`:

```tsx
import { GoogleOAuthProvider } from '@react-oauth/google';

// In the return:
<GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''}>
  <AuthProvider>
    {children}
  </AuthProvider>
</GoogleOAuthProvider>
```

Note: The root layout is a Server Component. `GoogleOAuthProvider` is a client component. Create a wrapper:

```tsx
// apps/web/src/components/providers.tsx
'use client';

import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from '@/components/auth-provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''}>
      <AuthProvider>
        {children}
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
```

Then in `layout.tsx`: replace `<AuthProvider>{children}</AuthProvider>` with `<Providers>{children}</Providers>`.

- [ ] **Step 5: Update backend — accept access_token in googleOAuth**

Modify `apps/api/src/modules/auth/auth.service.js` — change `googleOAuth()` to accept either `id_token` or `access_token`:

```javascript
export async function googleOAuth({ id_token, access_token, role }) {
  let payload;
  try {
    if (id_token) {
      const ticket = await googleClient.verifyIdToken({
        idToken: id_token,
        audience: env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } else if (access_token) {
      // useGoogleLogin returns access_token; fetch userinfo from Google API
      // Google userinfo returns { sub, email, email_verified, name, picture, ... }
      const res = await fetch(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        { headers: { Authorization: `Bearer ${access_token}` } },
      );
      if (!res.ok) throw new Error('Failed to fetch userinfo');
      payload = await res.json();
    } else {
      throw new Error('No token provided');
    }
  } catch {
    throw new AppError('Đăng nhập bằng OAuth thất bại. Vui lòng thử lại', 400, 'OAUTH_FAILED');
  }
  // ... rest of function unchanged (payload.email_verified check still works)
}
```

Note: The controller at `auth.controller.js:54` already passes `req.body` through: `authService.googleOAuth(req.body)`, so `access_token` is automatically forwarded.

Modify `packages/shared/src/validation/auth.js` — update `googleOAuthSchema`:

```javascript
export const googleOAuthSchema = z.object({
  id_token: z.string().optional(),
  access_token: z.string().optional(),
  role: z.enum(['CUSTOMER', 'OWNER']),
}).refine(
  (data) => data.id_token || data.access_token,
  { message: 'id_token hoặc access_token là bắt buộc' },
);
```

- [ ] **Step 6: Replace static Google buttons with GoogleOAuthButton**

In `apps/web/src/app/(auth)/login/page.tsx`:
- Import `GoogleOAuthButton`
- Replace the `<button type="button">` Google OAuth block with `<GoogleOAuthButton role="CUSTOMER" />`

In `apps/web/src/app/(auth)/register/page.tsx`:
- Same replacement with `<GoogleOAuthButton role="CUSTOMER" />`

- [ ] **Step 7: Create Owner GoogleOAuthButton + replace buttons**

Create `apps/owner/src/components/google-oauth-button.tsx` — same as web but with `router.push('/dashboard')` instead of `router.push('/')`.

In `apps/owner/src/app/(auth)/login/page.tsx` and `register/page.tsx`:
- Replace static button with `<GoogleOAuthButton role="OWNER" />`

- [ ] **Step 8: Verify Google OAuth flow**

Manual test:
1. Start backend: `pnpm dev:api`
2. Start web: `pnpm dev:web`
3. Go to `/login` → click Google button → Google popup → select account → redirect to `/` with authenticated state
4. Check that refresh_token cookie is set

- [ ] **Step 9: Commit**

```bash
git add apps/web apps/owner apps/api/src/modules/auth/auth.service.js packages/shared/src/validation/auth.js
git commit -m "feat: wire up Google OAuth with @react-oauth/google for Web + Owner"
```

---

### Task 4: Owner protected layout + account page

Create the `(main)` route group for Owner app with a protected layout and account page. Follow the exact pattern from Web app.

**Files:**
- Create: `apps/owner/src/app/(main)/layout.tsx`
- Create: `apps/owner/src/app/(main)/account/page.tsx`
- Create: `apps/owner/src/components/date-picker.tsx` (copy from web if not exists)

The Owner app currently has no `(main)` route group. Dashboard, account, branches pages should live here.

- [ ] **Step 0: Verify Owner app dependencies**

Check that Owner app has required dependencies for the account page:
- `@phosphor-icons/react` — needed for Camera, Eye, EyeSlash, SpinnerGap icons
- Verify `apps/owner/src/hooks/use-toast.ts` exists (needed for toast import)

If `@phosphor-icons/react` is missing from `apps/owner/package.json`:
```bash
pnpm --filter @courtly/owner add @phosphor-icons/react
```

- [ ] **Step 1: Create Owner (main) layout**

Create `apps/owner/src/app/(main)/layout.tsx`:

```tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-grey-25">
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
```

Note: No sidebar/header yet — those come in Dev 2 (Branch module). Just the auth guard + basic layout for now.

- [ ] **Step 2: Copy DatePicker from Web to Owner**

Check if `apps/owner/src/components/date-picker.tsx` exists. If not, copy from `apps/web/src/components/date-picker.tsx`.

- [ ] **Step 3: Create Owner account page**

Create `apps/owner/src/app/(main)/account/page.tsx`.

Copy from `apps/web/src/app/(main)/account/page.tsx` with these changes:
- Password hint text: "Tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt" (Owner has stricter password rules)
- Keep everything else identical

- [ ] **Step 4: Update Owner middleware — redirect / to /dashboard**

The Owner middleware already handles this correctly — `pathname !== '/'` is public. The `(main)` layout adds client-side protection as a second layer.

No change needed.

- [ ] **Step 5: Verify Owner account page**

Manual test:
1. Login as Owner → navigate to `/account`
2. Avatar upload, profile edit, password change should all work
3. Unauthenticated → redirect to `/login`

- [ ] **Step 6: Commit**

```bash
git add apps/owner/src/app/\(main\) apps/owner/src/components/date-picker.tsx
git commit -m "feat: add Owner protected layout and account page"
```

---

### Task 5: Admin role guard on login

The backend login endpoint doesn't check role — any Customer/Owner can log into the Admin app. Add a client-side role check in the Admin auth-store (and optionally a server-side guard).

**Files:**
- Modify: `apps/admin/src/stores/auth-store.ts`

The simplest approach: after successful login, check if `user.role === 'ADMIN'`. If not, logout and show error.

**Trade-off:** This is client-side only. A non-admin user briefly gets valid tokens before the role check revokes them. In practice, the check happens synchronously in the same function before any navigation or API calls, so no unauthorized requests are made. A server-side `expected_role` parameter in login is a future improvement but out of scope for this cleanup.

- [ ] **Step 1: Add role check in Admin auth-store login()**

In `apps/admin/src/stores/auth-store.ts`, after `setAccessToken(data.data.access_token)`:

```typescript
if (data.data.user.role !== 'ADMIN') {
  // Not an admin — logout immediately
  try {
    await fetch(`${API_URL}/api/v1/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore
  }
  setAccessToken(null);
  return { ok: false, error: 'Tài khoản không có quyền truy cập hệ thống quản trị' };
}
```

- [ ] **Step 2: Add role check in Admin initialize()**

In the `initialize()` method, after setting user from refresh:

```typescript
if (data.data.user.role !== 'ADMIN') {
  setAccessToken(null);
  set({ user: null, isAuthenticated: false, isLoading: false });
  return;
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/admin/src/stores/auth-store.ts
git commit -m "fix: add ADMIN role guard in admin app auth store"
```
