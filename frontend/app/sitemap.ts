import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site-config';
import {
  getAllCatalogProducts,
  getCatalogCategories,
  getCatalogBrands,
  matchesCategoryFilter,
} from '@/lib/catalog-service';
import type { Product } from '@/types';

/** Refresh hourly so newly published products/categories appear without a redeploy. */
export const revalidate = 3600;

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

function validDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Dynamic XML sitemap containing only canonical, indexable, resolvable
 * URLs: home, catalogue, category and brand landing pages (the existing
 * ?category= / ?brand= URL scheme, normalized to id form), published
 * products, and the public informational pages. Search, facets, sorts,
 * account/admin/checkout utilities and noindex pages are excluded.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const products = getAllCatalogProducts().filter(isPublishableProduct);
  const categories = getCatalogCategories().filter((c) => c.isActive !== false);
  const brands = getCatalogBrands().filter((b) => b.isActive !== false);

  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), priority: 1 },
    { url: absoluteUrl('/products'), priority: 0.9 },
    { url: absoluteUrl('/pc-builder'), priority: 0.5 },
    { url: absoluteUrl('/shipping'), priority: 0.3 },
    { url: absoluteUrl('/warranty'), priority: 0.4 },
    { url: absoluteUrl('/privacy'), priority: 0.2 },
    { url: absoluteUrl('/terms'), priority: 0.2 },
  ];

  const seen = new Set(entries.map((e) => e.url));

  // Category landing pages with at least one published product.
  for (const category of categories) {
    const matched = products.filter((p) => matchesCategoryFilter(p, category.id));
    if (matched.length === 0) continue;
    const url = absoluteUrl(`/products?category=${encodeURIComponent(category.slug || category.id)}`);
    if (seen.has(url)) continue;
    seen.add(url);
    const lastModified = matched
      .map((p) => validDate(p.updatedAt))
      .filter(Boolean)
      .sort((a, b) => b!.getTime() - a!.getTime())[0];
    entries.push({ url, priority: 0.8, ...(lastModified ? { lastModified } : {}) });
  }

  // Brand landing pages with at least one published product.
  for (const brand of brands) {
    const matched = products.filter(
      (p) =>
        p.brandId?.toLowerCase() === brand.id.toLowerCase() ||
        p.brandName?.toLowerCase() === brand.name.toLowerCase()
    );
    if (matched.length === 0) continue;
    const url = absoluteUrl(`/products?brand=${encodeURIComponent(brand.slug || brand.id)}`);
    if (seen.has(url)) continue;
    seen.add(url);
    const lastModified = matched
      .map((p) => validDate(p.updatedAt))
      .filter(Boolean)
      .sort((a, b) => b!.getTime() - a!.getTime())[0];
    entries.push({ url, priority: 0.7, ...(lastModified ? { lastModified } : {}) });
  }

  // Published product pages.
  for (const product of products) {
    const url = absoluteUrl(`/products/${product.slug.toLowerCase()}`);
    if (seen.has(url)) continue;
    seen.add(url);
    const lastModified = validDate(product.updatedAt);
    entries.push({ url, priority: 0.7, ...(lastModified ? { lastModified } : {}) });
  }

  return entries;
}
