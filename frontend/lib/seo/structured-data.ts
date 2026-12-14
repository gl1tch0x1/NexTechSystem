import type { Product, Review } from '@/types';
import { SITE_NAME, absoluteUrl, PRODUCTION_SITE_URL } from './site-config';
import { cleanSeoText, truncateAtWord } from './metadata';
import { getAuthenticProductImage, isPlaceholderImageUrl } from '@/lib/product-image-url';

/**
 * Schema.org JSON-LD builders. Every value is derived from verified
 * records or visible page content. Nothing is invented: no ratings
 * without real reviews, no GTINs without a barcode, no MPN duplicates
 * of the SKU, no fabricated price-validity dates or warranty claims.
 */

export interface BreadcrumbItem {
  name: string;
  /** Site-relative path; omitted for the implicit home crumb target. */
  path?: string;
}

export function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${absoluteUrl('/')}#organization`,
    name: SITE_NAME,
    url: absoluteUrl('/'),
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl('/images/nextech-logo.webp'),
      width: 648,
      height: 385,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Bayat Centre - 2 29A St - Al Souq Al Kabeer - Al Fahidi',
      addressLocality: 'Dubai',
      addressCountry: 'AE',
    },
  };
}

export function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${absoluteUrl('/')}#website`,
    name: SITE_NAME,
    url: absoluteUrl('/'),
    inLanguage: 'en-AE',
    publisher: { '@id': `${absoluteUrl('/')}#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${PRODUCTION_SITE_URL}/products?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: cleanSeoText(item.name),
      item: item.path ? absoluteUrl(item.path) : absoluteUrl('/'),
    })),
  };
}

export function buildItemListJsonLd(input: {
  name: string;
  canonicalPath: string;
  products: Array<Pick<Product, 'name' | 'slug'>>;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: cleanSeoText(input.name),
    url: absoluteUrl(input.canonicalPath),
    numberOfItems: input.products.length,
    itemListElement: input.products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: cleanSeoText(product.name),
      url: absoluteUrl(`/products/${(product.slug || '').toLowerCase()}`),
    })),
  };
}

function toAbsoluteImageUrl(product: Product): string | undefined {
  const raw = getAuthenticProductImage(product);
  if (!raw || isPlaceholderImageUrl(raw)) return undefined;
  if (raw.startsWith('http')) return raw;
  if (raw.startsWith('data:')) return undefined;
  return absoluteUrl(raw);
}

function isPlausibleGtin(barcode: unknown): boolean {
  if (typeof barcode !== 'string') return false;
  const digits = barcode.replace(/[\s-]/g, '');
  return /^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(digits);
}

/**
 * Product schema built strictly from the product record.
 * `reviews` must be the genuine, visible reviews for this product;
 * AggregateRating/Review markup is emitted only when that array is
 * non-empty, and the aggregate is computed from those reviews.
 */
export function buildProductJsonLd(product: Product, reviews: Review[] = []) {
  const canonicalPath = `/products/${(product.slug || '').toLowerCase()}`;
  const name = cleanSeoText(product.name || product.title);
  const description = truncateAtWord(
    cleanSeoText(product.shortDescription) || cleanSeoText(product.description) || name,
    1000
  );
  const image = toAbsoluteImageUrl(product);
  const price = product.salePrice || product.price || 0;
  const currencyRaw = cleanSeoText(product.currency || 'AED').toUpperCase();
  const priceCurrency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : 'AED';
  const inStock = (product.stock || 0) > 0;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    url: absoluteUrl(canonicalPath),
  };
  if (image) jsonLd.image = [image];
  if (description) jsonLd.description = description;
  if (product.sku) jsonLd.sku = cleanSeoText(product.sku);
  if (isPlausibleGtin(product.barcode)) jsonLd.gtin = String(product.barcode).replace(/[\s-]/g, '');
  if (product.brandName && product.brandName.toLowerCase() !== 'comnet tech') {
    jsonLd.brand = { '@type': 'Brand', name: cleanSeoText(product.brandName) };
  }
  if (product.categoryName) jsonLd.category = cleanSeoText(product.categoryName);

  const specs = product.specifications || {};
  const additionalProperty = Object.entries(specs)
    .filter(([, v]) => typeof v === 'string' && cleanSeoText(v as string))
    .slice(0, 8)
    .map(([key, value]) => ({
      '@type': 'PropertyValue',
      name: cleanSeoText(key),
      value: cleanSeoText(value as string),
    }));
  if (additionalProperty.length > 0) jsonLd.additionalProperty = additionalProperty;

  if (price > 0) {
    jsonLd.offers = {
      '@type': 'Offer',
      url: absoluteUrl(canonicalPath),
      priceCurrency,
      price: Number(price.toFixed(2)),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@id': `${absoluteUrl('/')}#organization`, '@type': 'Organization', name: SITE_NAME },
    };
  }

  const realReviews = (reviews || []).filter(
    (r) => r && typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5 && cleanSeoText(r.comment)
  );
  if (realReviews.length > 0) {
    const average = realReviews.reduce((sum, r) => sum + r.rating, 0) / realReviews.length;
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(average.toFixed(1)),
      reviewCount: realReviews.length,
      bestRating: 5,
      worstRating: 1,
    };
    jsonLd.review = realReviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: cleanSeoText(r.userName) || 'Verified buyer' },
      datePublished: r.createdAt,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: truncateAtWord(cleanSeoText(r.comment), 1000),
    }));
  }

  return jsonLd;
}
