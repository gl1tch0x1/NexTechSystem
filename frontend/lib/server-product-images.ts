import type { Product } from '@/types';
import { getApiUrl } from '@/lib/api-client';
import { getSiteUrl } from '@/lib/seo/site-config';
import { getAuthenticProductImage, isPlaceholderImageUrl } from '@/lib/product-image-url';

/**
 * Server-side product-image verification.
 *
 * Catalogue records (especially legacy imports) can reference same-origin
 * image paths whose underlying asset no longer exists on the API host
 * (e.g. /api/upload/<64-hex>.webp files that were never migrated to
 * GridFS). Rendering those URLs produces 404s for visitors and crawlers.
 *
 * Before rendering, server data loaders verify same-origin image paths
 * with a short HEAD request (in-memory TTL cache, so each unique asset is
 * checked at most once per few minutes per server instance). Unreachable
 * assets are stripped from the record so the existing placeholder
 * fallback renders instead of a broken image. External URLs are left
 * untouched — they are not ours to police.
 */

const reachabilityCache = new Map<string, { ok: boolean; at: number }>();
const TTL_MS = 5 * 60 * 1000;

async function isSameOriginImageReachable(url: string): Promise<boolean> {
  const cached = reachabilityCache.get(url);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.ok;

  let ok = false;
  try {
    const pathOnly = url.split('?')[0];
    const target = pathOnly.startsWith('/api/')
      ? getApiUrl(pathOnly.slice('/api'.length))
      : `${getSiteUrl()}${pathOnly}`;
    const res = await fetch(target, {
      method: 'HEAD',
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  reachabilityCache.set(url, { ok, at: Date.now() });
  return ok;
}

const SAME_ORIGIN_PREFIXES = ['/api/upload/', '/images/', '/products/'];

export async function withVerifiedProductImage<T extends Product>(product: T): Promise<T> {
  // Collect every same-origin image reference on the record. Records can
  // carry a valid primary image while secondary fields (image,
  // imageAssets[].url) still point at missing legacy uploads — those must
  // be stripped too, or components that read them directly render 404s.
  const sameOriginRefs = new Set<string>();
  const consider = (value: unknown) => {
    if (typeof value !== 'string') return;
    const clean = value.trim();
    if (!clean || isPlaceholderImageUrl(clean) || clean.startsWith('data:')) return;
    if (clean.startsWith('http://') || clean.startsWith('https://')) return;
    if (SAME_ORIGIN_PREFIXES.some((prefix) => clean.startsWith(prefix))) sameOriginRefs.add(clean);
  };
  consider(product.primaryImage);
  consider(product.thumbnail);
  consider(product.image);
  (product.images || []).forEach(consider);
  (product.imageAssets || []).forEach((asset) => consider(asset?.url));
  if (sameOriginRefs.size === 0) return product;

  const reachable = new Set<string>();
  await Promise.all(
    [...sameOriginRefs].map(async (url) => {
      if (await isSameOriginImageReachable(url)) reachable.add(url);
    })
  );
  const keep = (value?: string) =>
    !value || !sameOriginRefs.has(value) || reachable.has(value) ? value : '';

  const sanitized: Product = {
    ...product,
    primaryImage: keep(product.primaryImage),
    thumbnail: keep(product.thumbnail) || keep(product.primaryImage),
    image: keep(product.image) || keep(product.primaryImage),
    images: (product.images || []).filter((url) => !sameOriginRefs.has(url) || reachable.has(url)),
    imageAssets: (product.imageAssets || []).filter(
      (asset) => !asset?.url || !sameOriginRefs.has(asset.url) || reachable.has(asset.url)
    ),
  };

  // If nothing valid remains anywhere, clear fully so the placeholder renders.
  const resolved = getAuthenticProductImage(sanitized);
  if (!resolved || isPlaceholderImageUrl(resolved)) {
    return { ...sanitized, primaryImage: '', thumbnail: '', image: '', images: [], imageAssets: [] } as unknown as T;
  }
  return sanitized as T;
}

export async function withVerifiedProductImages<T extends Product>(products: T[]): Promise<T[]> {
  return Promise.all(products.map((product) => withVerifiedProductImage(product)));
}
