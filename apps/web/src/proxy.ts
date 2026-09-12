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
interface JwtPayload {
  sub?: string;
  email?: string;
  merchantId?: string;
  role?: string;
  exp?: number;
  iss?: string;
  aud?: string;
}

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return atob(base64);
}

function parseJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const json = base64UrlDecode(parts[1]);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function verifyToken(
  token: string,
  secret?: string,
): Promise<{ valid: boolean; payload: JwtPayload | null }> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return { valid: false, payload: null };

    const payload = parseJwt(token);
    if (!payload) return { valid: false, payload: null };

    // Check expiration
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return { valid: false, payload: null };
    }

    // Fail closed: require valid secret to be present for cryptographic signature verification
    if (!secret) {
      return { valid: false, payload: null };
    }

    // Cryptographic signature verification
    const [headerB64, payloadB64, signatureB64] = parts;
    const encoder = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const data = encoder.encode(`${headerB64}.${payloadB64}`);
    const rawSig = base64UrlDecode(signatureB64);
    const sigBytes = new Uint8Array(rawSig.length);
    for (let i = 0; i < rawSig.length; i++) {
      sigBytes[i] = rawSig.charCodeAt(i);
    }
    const verified = await crypto.subtle.verify('HMAC', cryptoKey, sigBytes, data);
    if (!verified) {
      return { valid: false, payload: null };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, payload: null };
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Extract session token & securely verify JWT payload (NEVER trust client-set lm_role cookie)
  const token =
    request.cookies.get('lm_token')?.value ||
    request.cookies.get('access_token')?.value;

  let isAuthenticated = false;
  let role: string | null = null;

  if (token) {
    const jwtSecret =
      process.env.JWT_SECRET ||
      (process.env.NODE_ENV === 'production'
        ? undefined
        : 'landmaka_jwt_secret_pilot_key_2026');
    const result = await verifyToken(token, jwtSecret);
    if (result.valid && result.payload) {
      isAuthenticated = true;
      role = result.payload.role ? String(result.payload.role).trim().toUpperCase() : null;
    }
  }

  const isAdmin = role === 'SUPERADMIN' || role === 'ADMIN';

  // 2. Protect Admin Mission Control routes (/admin/*)
  if (pathname.startsWith('/admin')) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Role check: Only ADMIN / SUPERADMIN can access platform mission control (/admin)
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
