import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

// An optimistic check only: it looks for a session cookie to redirect early.
// Real authorization happens on the server in every page, action and route handler (lib/auth/session.ts).

const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password'];
const PUBLIC = ['/', '/privacy', ...AUTH_PAGES];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(getSessionCookie(request));

  if (hasSession && (AUTH_PAGES.includes(pathname) || pathname === '/')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }
  if (!hasSession && !PUBLIC.includes(pathname)) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except API routes, Next internals and static files.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|runner.worker.js|.*\\.(?:png|svg|jpg|webp|ico|txt|js)$).*)'],
};
