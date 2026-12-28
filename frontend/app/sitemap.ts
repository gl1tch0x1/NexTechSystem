import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site-config';

function xmlEscapeUrl(url: string): string {
  // Next.js sitemap XML serializer may not escape '&' in image/loc values.
  // Escape bare ampersands to produce valid XML.
  return url.replace(/&(?!amp;|#\d+;|#x[0-9a-fA-F]+;|lt;|gt;|quot;|apos;)/g, '&amp;');
}

function u(path: string): string {
  return xmlEscapeUrl(absoluteUrl(path));
}
import {
  getAllCatalogProducts,
  getCatalogCategories,
  getCatalogBrands,
  matchesCategoryFilter,
} from '@/lib/catalog-service';
import type { Product } from '@/types';
import { getAuthenticProductImage, isPlaceholderImageUrl } from '@/lib/product-image-url';

/** Refresh hourly so newly published products/categories appear without a redeploy. */
export const revalidate = 3600;

type SitemapEntry = MetadataRoute.Sitemap[number];

function validDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toAbsoluteImageUrl(raw: string | undefined): string | undefined {
  if (!raw || isPlaceholderImageUrl(raw)) return undefined;
  if (raw.startsWith('data:')) return undefined;
  const abs = raw.startsWith('http://') || raw.startsWith('https://')
    ? raw
    : absoluteUrl(raw.startsWith('/') ? raw : `/${raw}`);
  return xmlEscapeUrl(abs);
}

/**
 * A product is sitemap-eligible only when it is genuinely published:
 * active, approved (or legacy-active), not archived, and carrying a slug.
 * Drafts, pending approvals and rejected products never enter the sitemap.
 */
export function isPublishableProduct(product: Product): boolean {
  if (!product.slug) return false;
  if (product.isActive === false) return false;
  if (product.status && product.status.toUpperCase() === 'ARCHIVED') return false;
  const approval = (product.approvalStatus || '').toUpperCase();
  return approval === 'APPROVED' || approval === 'ACTIVE';
}

function dedupe(entries: SitemapEntry[]): SitemapEntry[] {
  const seen = new Set<string>();
  const out: SitemapEntry[] = [];
  for (const entry of entries) {
    if (seen.has(entry.url)) continue;
    seen.add(entry.url);
    out.push(entry);
  }
  return out;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const products = getAllCatalogProducts().filter(isPublishableProduct);
  const categories = getCatalogCategories().filter((c) => c.isActive !== false);
  const brands = getCatalogBrands().filter((b) => b.isActive !== false);

  const entries: MetadataRoute.Sitemap = [
    // Static public, indexable, canonical pages. No fabricated lastmod.
    { url: u('/') },
    { url: u('/products') },
    { url: u('/pc-builder') },
    { url: u('/shipping') },
    { url: u('/warranty') },
    { url: u('/privacy') },
    { url: u('/terms') },
  ];

  // Category landing pages with at least one published product.
  for (const category of categories) {
    const matched = products.filter((p) => matchesCategoryFilter(p, category.id));
    if (matched.length === 0) continue;
    const url = u(`/products?category=${encodeURIComponent(category.slug || category.id)}`);
    const lastModified = matched
      .map((p) => validDate(p.updatedAt))
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    entries.push({ url, ...(lastModified ? { lastModified } : {}) });
  }

  // Brand landing pages with at least one published product.
  for (const brand of brands) {
    const matched = products.filter(
      (p) =>
        p.brandId?.toLowerCase() === brand.id.toLowerCase() ||
        p.brandName?.toLowerCase() === brand.name.toLowerCase()
    );
    if (matched.length === 0) continue;
    const url = u(`/products?brand=${encodeURIComponent(brand.slug || brand.id)}`);
    const lastModified = matched
      .map((p) => validDate(p.updatedAt))
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    entries.push({ url, ...(lastModified ? { lastModified } : {}) });
  }

  // Published product pages.
  for (const product of products) {
    const url = u(`/products/${product.slug.toLowerCase()}`);
    const lastModified = validDate(product.updatedAt);
    const image = toAbsoluteImageUrl(getAuthenticProductImage(product));
    entries.push({
      url,
      ...(lastModified ? { lastModified } : {}),
      ...(image ? { images: [image] } : {}),
    });
  }

  return dedupe(entries);
}
