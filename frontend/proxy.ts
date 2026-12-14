import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { authorizeActiveRequestRoles, getRequestToken, resolveAuthoritativeSessionRole, verifyJwtToken } from '@/lib/proxy-helper';
import bundledProducts from './data/products.json';

/**
 * Canonical product slug lookup for legacy URL variants (product id,
 * SKU, or uppercase slug in the path). Built once from the bundled
 * catalogue; products published after deployment simply fall through to
 * the product page's own resolution, so this can never shadow live data.
 */
const PRODUCT_SLUG_BY_LEGACY_KEY: Map<string, string> = (() => {
  const map = new Map<string, string>();
  const rows = Array.isArray(bundledProducts) ? (bundledProducts as Array<Record<string, unknown>>) : [];
  for (const row of rows) {
    const slug = typeof row.slug === 'string' ? row.slug.toLowerCase() : '';
    if (!slug) continue;
    for (const key of [row.slug, row.id, row.sku]) {
      if (typeof key === 'string' && key.trim()) {
        map.set(key.toLowerCase(), slug);
      }
    }
  }
  return map;
})();

function isEditorPath(pathname: string): boolean {
  return /^\/admin\/(?:products|categories|brands)(?:\/|$)/.test(pathname);
}

function isEditorApiPath(pathname: string): boolean {
  return /^\/api\/admin\/(?:products|categories|brands|presence)(?:\/|$)/.test(pathname);
}

/**
 * Password sessions are signed by the API service.  A Vercel deployment must
 * never reject them merely because its own optional JWT_SECRET differs from
 * the API secret, so use the API's lightweight authoritative session check.
 */
/**
 * Next.js 16 Proxy (replaces deprecated "middleware" file convention).
 * Handles multi-tenant reseller subdomain routing.
 */
export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const hostname = request.headers.get('host') || '';
  const pathname = url.pathname;
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminApi = pathname === '/api/admin' || pathname.startsWith('/api/admin/');

  if (isAdminPage || isAdminApi) {
    const token = getRequestToken(request);
    const user = token ? verifyJwtToken(token) : null;
    const resolved = !user && token ? await resolveAuthoritativeSessionRole(token) : { role: null, unavailable: false };
    if (resolved.unavailable && isAdminApi) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'AUTHORIZATION_UNAVAILABLE',
            message: 'Could not verify administrator session. Please try again.',
          },
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const role = user?.role || resolved.role;
    const allowed =
      role === 'ADMIN' ||
      (role === 'PRODUCT_EDITOR' &&
        (isAdminPage ? isEditorPath(pathname) : isEditorApiPath(pathname)));

    if (!allowed) {
      if (isAdminApi) {
        const isAuthenticatedNonAdmin = Boolean(role);
        return NextResponse.json(
          {
            success: false,
            error: {
              code: isAuthenticatedNonAdmin ? 'FORBIDDEN' : 'UNAUTHORIZED',
              message: isAuthenticatedNonAdmin ? 'Administrator access required.' : 'Authentication required.',
            },
          },
          { status: isAuthenticatedNonAdmin ? 403 : 401, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      return NextResponse.redirect(new URL('/login', request.url));
    }

    if (isAdminApi && user) {
      const activeAuthError = await authorizeActiveRequestRoles(
        request,
        user?.role === 'PRODUCT_EDITOR' ? ['ADMIN', 'PRODUCT_EDITOR'] : ['ADMIN']
      );
      if (activeAuthError) return activeAuthError;
    }
  }

  // Canonical product URLs are the lowercase slug. Legacy variants —
  // uppercase slugs, product ids and SKUs used as the path segment —
  // get a permanent redirect here (before any rendering) instead of
  // serving duplicate 200 content at several URLs. Unknown segments
  // fall through untouched (case-folded only when they differ by case).
  const productSegment = pathname.match(/^\/products\/([^/]+)$/)?.[1];
  if (productSegment) {
    let decodedSegment = productSegment;
    try {
      decodedSegment = decodeURIComponent(productSegment);
    } catch {
      decodedSegment = productSegment;
    }
    // Space-containing segments (e.g. pasted product names) slugify to the
    // canonical hyphenated form before any rendering.
    if (/\s/.test(decodedSegment)) {
      const redirectUrl = new URL(request.url);
      redirectUrl.pathname = `/products/${decodedSegment.trim().toLowerCase().replace(/\s+/g, '-')}`;
      return NextResponse.redirect(redirectUrl, 308);
    }
    const canonicalSlug = PRODUCT_SLUG_BY_LEGACY_KEY.get(decodedSegment.toLowerCase());
    if (canonicalSlug && decodedSegment !== canonicalSlug) {
      const redirectUrl = new URL(request.url);
      redirectUrl.pathname = `/products/${canonicalSlug}`;
      return NextResponse.redirect(redirectUrl, 308);
    }
    const lowered = decodedSegment.toLowerCase();
    if (!canonicalSlug && lowered !== decodedSegment) {
      const redirectUrl = new URL(request.url);
      redirectUrl.pathname = `/products/${lowered}`;
      return NextResponse.redirect(redirectUrl, 308);
    }
  }

  // Extract subdomain: e.g. "comnet101.store.com" or "comnet101.localhost:3000"
  let subdomain = '';
  const parts = hostname.split('.');

  if (hostname.includes('localhost') || hostname.includes('127.0.0.1')) {
    if (parts.length > 1 && parts[0] !== 'localhost' && parts[0] !== '127') {
      subdomain = parts[0];
    }
  } else if (hostname.endsWith('.vercel.app') || hostname.includes('vercel.app')) {
    // Vercel deployment URLs (e.g. project-branch-user.vercel.app) — do not treat
    // the Vercel project name as a tenant subdomain
    if (parts.length >= 4 && parts[0] !== 'www') {
      subdomain = parts[0];
    }
  } else if (parts.length >= 3) {
    // e.g. comnet101.nextech.com
    if (parts[0] !== 'www' && parts[0] !== 'admin' && parts[0] !== 'api') {
      subdomain = parts[0];
    }
  }

  // Also support manual ?resellerCode query param in dev if not using subdomains
  const queryReseller = url.searchParams.get('resellerCode') || url.searchParams.get('reseller');
  const targetTenant = subdomain || queryReseller;

  if (targetTenant && !url.pathname.startsWith('/api') && !url.pathname.startsWith('/_next')) {
    // If not already on /reseller/code path, rewrite internally
    if (!url.pathname.startsWith(`/reseller/${targetTenant}`)) {
      const rewriteUrl = new URL(`/reseller/${targetTenant}${url.pathname === '/' ? '/dashboard' : url.pathname}`, request.url);
      return NextResponse.rewrite(rewriteUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/admin/:path*',
    /*
     * Match all request paths except for:
     * - api routes
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files
     */
    '/((?!api|_next/static|_next/image|favicon.ico|images|assets).*)',
  ],
};
