import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasRefreshToken = request.cookies.has('courtly_rt_owner');

  if (AUTH_PAGES.some((p) => pathname.startsWith(p)) && hasRefreshToken) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  if (!AUTH_PAGES.some((p) => pathname.startsWith(p)) && pathname !== '/' && !hasRefreshToken) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|fonts).*)'],
};
