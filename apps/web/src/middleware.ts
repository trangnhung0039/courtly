import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

/** Khách xem được, không bắt đăng nhập */
function isPublicPath(pathname: string) {
  if (pathname === '/') return true;
  if (pathname.startsWith('/branches')) return true;
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasRefreshToken = request.cookies.has('courtly_rt_web');

  // If on auth page and has token, redirect to home
  if (AUTH_PAGES.some((p) => pathname.startsWith(p)) && hasRefreshToken) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // If on protected page and no token, redirect to login
  if (
    !AUTH_PAGES.some((p) => pathname.startsWith(p)) &&
    !isPublicPath(pathname) &&
    !hasRefreshToken
  ) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|fonts).*)'],
};
