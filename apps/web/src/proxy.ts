import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Next.js Route Protection Proxy & Security Layer
 * Guards protected routes (/dashboard, /admin) and handles role-based routing:
 * - Unauthenticated users -> /login?redirect=...
 * - Role 'BUSINESS' -> Allowed on /dashboard, blocked from /admin
 * - Role 'ADMIN' -> Allowed on /admin and /dashboard
 * - Authenticated users visiting /login or / -> Redirected to their role's dashboard
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Extract session token & role from cookies
  const token =
    request.cookies.get('lm_token')?.value ||
    request.cookies.get('access_token')?.value;
  const rawRole = request.cookies.get('lm_role')?.value;
  const role = rawRole ? rawRole.toUpperCase() : null;

  const isAuthenticated = Boolean(token);
  const isAdmin = role === 'ADMIN' || role === 'SUPERADMIN';

  // 2. Protect Admin Mission Control routes (/admin/*)
  if (pathname.startsWith('/admin')) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Role check: Only ADMIN and SUPERADMIN can access /admin
    if (!isAdmin) {
      const dashboardUrl = new URL('/dashboard', request.url);
      dashboardUrl.searchParams.set('unauthorized', 'admin_only');
      return NextResponse.redirect(dashboardUrl);
    }

    return NextResponse.next();
  }

  // 3. Protect Business Dashboard routes (/dashboard/*)
  if (pathname.startsWith('/dashboard')) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 4. Redirect already-authenticated users away from /login
  if (pathname === '/login') {
    if (isAuthenticated) {
      const targetPath = isAdmin ? '/admin' : '/dashboard';
      return NextResponse.redirect(new URL(targetPath, request.url));
    }
    return NextResponse.next();
  }

  // 5. Root page routing (/)
  if (pathname === '/') {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    const targetPath = isAdmin ? '/admin' : '/dashboard';
    return NextResponse.redirect(new URL(targetPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public static files with extensions (.svg, .png, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};

export default proxy;
