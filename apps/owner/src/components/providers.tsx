'use client';

import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from '@/components/auth-provider';
import { NavigationLoadingProvider } from '@/components/navigation-loading';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <GoogleOAuthProvider
      clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''}
    >
      <AuthProvider>
        <NavigationLoadingProvider>{children}</NavigationLoadingProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
