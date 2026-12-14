/**
 * Single source of truth for the production site identity used by every
 * SEO surface (metadata, canonicals, Open Graph, JSON-LD, sitemap, robots).
 *
 * The production host is https://www.nextechsystem.com. The
 * NEXT_PUBLIC_SITE_URL environment variable may override it, but a
 * localhost / staging value must never leak into production-facing tags:
 * when the app runs in production an unusable override falls back to the
 * canonical host instead of emitting localhost URLs to crawlers.
 */

export const PRODUCTION_SITE_URL = 'https://www.nextechsystem.com';
export const SITE_NAME = 'NexTech Systems';

/** Default share image (existing site asset, true dimensions 996x732). */
export const DEFAULT_OG_IMAGE_PATH = '/images/hero_rtx4090.jpg';
export const DEFAULT_OG_IMAGE_WIDTH = 996;
export const DEFAULT_OG_IMAGE_HEIGHT = 732;
export const DEFAULT_OG_IMAGE_ALT = 'NexTech Systems - computer hardware and IT infrastructure in Dubai, UAE';

const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;

function isLocalUrl(raw: string): boolean {
  try {
    return LOCAL_HOST_RE.test(new URL(raw).host);
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical site origin (no trailing slash).
 * - Honors NEXT_PUBLIC_SITE_URL when it is a valid absolute http(s) URL.
 * - In production, rejects localhost overrides so crawlers never see them.
 * - Falls back to PRODUCTION_SITE_URL.
 */
export function getSiteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
        if (!(isProd && isLocalUrl(configured))) {
          return url.origin;
        }
      }
    } catch {
      // Invalid override: fall through to the production default.
    }
  }
  return PRODUCTION_SITE_URL;
}

/** Builds an absolute production URL for a site-relative path. */
export function absoluteUrl(path: string): string {
  const site = getSiteUrl();
  if (!path || path === '/') return `${site}/`;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${site}${clean}`;
}

/** Normalizes a slug to the canonical lowercase hyphenated form. */
export function normalizeSlug(value: string | null | undefined): string {
  if (!value) return '';
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  return decoded
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** True when a value is already a canonical slug (no redirect needed). */
export function isCanonicalSlug(value: string | null | undefined): boolean {
  if (!value) return false;
  return value === normalizeSlug(value);
}
