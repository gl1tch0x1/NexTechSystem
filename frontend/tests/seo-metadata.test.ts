import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanSeoText,
  truncateAtWord,
  fitTitle,
  fitDescription,
  buildProductSeo,
  resolveCatalogSeo,
} from '../lib/seo/metadata';
import { getSiteUrl, normalizeSlug, isCanonicalSlug, absoluteUrl } from '../lib/seo/site-config';
import { buildProductJsonLd } from '../lib/seo/structured-data';
import { isPublishableProduct } from '../app/sitemap';
import type { Product, Category, Brand } from '../types';

const categories: Category[] = [
  { id: 'cat_processors', name: 'Processors (CPUs)', slug: 'processors', isActive: true, description: 'Desktop, workstation and server CPUs.' },
  { id: 'cat_storage', name: 'Storage (NVMe/SSD/HDD)', slug: 'storage-drives', isActive: true },
];
const brands: Brand[] = [
  { id: 'brand_dell', name: 'Dell', slug: 'dell', isActive: true, productCount: 28 },
];

function sampleProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_test',
    name: 'Test Widget X100',
    slug: 'test-widget-x100',
    sku: 'NX-TEST-1',
    brandId: 'brand_dell',
    brandName: 'Dell',
    categoryId: 'cat_processors',
    categoryName: 'Processors (CPUs)',
    sellerType: 'ADMIN',
    price: 1000,
    currency: 'AED',
    stock: 5,
    lowStockThreshold: 3,
    images: [],
    thumbnail: '',
    rating: 5,
    reviewCount: 0,
    isActive: true,
    approvalStatus: 'APPROVED',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    shortDescription: 'A short verified description of the test widget.',
    ...overrides,
  } as Product;
}

test('text hygiene collapses spec-table whitespace without inventing content', () => {
  assert.equal(cleanSeoText('Processor\tIntel i9\nMemory  32GB'), 'Processor Intel i9 Memory 32GB');
  assert.equal(cleanSeoText(undefined), '');
  assert.equal(truncateAtWord('one two three four five', 11), 'one two');
});

test('fitTitle preserves the suffix and never exceeds the budget', () => {
  const title = fitTitle('AVeryLongProductNameThatKeepsGoingAndGoing X200', 'Price in UAE | NexTech Systems', 60);
  assert.ok(title.length <= 60, title);
  assert.ok(title.endsWith('Price in UAE | NexTech Systems'));
  assert.ok(!title.includes('undefined'));
});

test('fitDescription caps at 160 chars on a word boundary', () => {
  const long = 'word '.repeat(80);
  const fitted = fitDescription(long.trim());
  assert.ok(fitted.length <= 160);
  assert.ok(!fitted.endsWith('wor'));
});

test('product SEO is unique, bounded and free of undefined values', () => {
  const seo = buildProductSeo(sampleProduct());
  assert.equal(seo.canonicalPath, '/products/test-widget-x100');
  assert.ok(seo.title.startsWith('Test Widget X100'));
  assert.ok(seo.description.length >= 70, seo.description);
  assert.ok(seo.description.length <= 160, seo.description);
  assert.ok(!/undefined|null|NaN/.test(seo.title + seo.description));

  const other = buildProductSeo(sampleProduct({ name: 'Other Gadget Y200', slug: 'other-gadget-y200' }));
  assert.notEqual(seo.title, other.title);
  assert.notEqual(seo.canonicalPath, other.canonicalPath);
});

test('catalogue SEO: category and brand landings are indexable with normalized canonicals', () => {
  const byCategory = resolveCatalogSeo({ category: 'processors' }, categories, brands, { categoryCount: 4 });
  assert.equal(byCategory.indexing, true);
  assert.equal(byCategory.canonicalPath, '/products?category=processors');
  assert.equal(byCategory.h1, 'Processors (CPUs)');
  assert.ok(byCategory.title.includes('Processors (CPUs)'));

  const byBrand = resolveCatalogSeo({ brand: 'dell' }, categories, brands, { brandCount: 28 });
  assert.equal(byBrand.indexing, true);
  assert.equal(byBrand.canonicalPath, '/products?brand=dell');
  assert.equal(byBrand.h1, 'Dell Products');
});

test('catalogue SEO: search, sorts and facet combinations are noindex with clean canonicals', () => {
  const search = resolveCatalogSeo({ search: 'rtx 4090' }, categories, brands);
  assert.equal(search.indexing, false);
  assert.equal(search.canonicalPath, '/products');
  assert.ok(search.h1.includes('rtx 4090'));

  const sorted = resolveCatalogSeo({ category: 'cat_processors', sort: 'price_asc' }, categories, brands);
  assert.equal(sorted.indexing, false);
  assert.equal(sorted.canonicalPath, '/products?category=processors');

  const faceted = resolveCatalogSeo({ category: 'cat_processors', minPrice: '100' }, categories, brands);
  assert.equal(faceted.indexing, false);

  const combined = resolveCatalogSeo({ category: 'cat_processors', brand: 'brand_dell' }, categories, brands);
  assert.equal(combined.indexing, false);
});

test('catalogue SEO: pagination keeps a self-referencing canonical (never page 1)', () => {
  const page = resolveCatalogSeo({ category: 'cat_storage', page: '3' }, categories, brands);
  assert.equal(page.indexing, true);
  assert.equal(page.canonicalPath, '/products?category=storage-drives&page=3');
  assert.ok(page.h1.includes('Page 3'), page.h1);

  const basePage = resolveCatalogSeo({ page: '2' }, categories, brands);
  assert.equal(basePage.indexing, true);
  assert.equal(basePage.canonicalPath, '/products?page=2');
});

test('site URL resolution never emits localhost in production', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalSite = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(getSiteUrl(), 'https://www.nextechsystem.com');

    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
    assert.equal(getSiteUrl(), 'https://www.nextechsystem.com');
    assert.ok(!absoluteUrl('/products').includes('localhost'));
  } finally {
    if (originalEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv;
    if (originalSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSite;
  }
});

test('slug normalization produces lowercase hyphenated slugs', () => {
  assert.equal(normalizeSlug('Dell PowerEdge_R750 2U Server'), 'dell-poweredge-r750-2u-server');
  assert.equal(normalizeSlug('already-canonical'), 'already-canonical');
  assert.equal(isCanonicalSlug('already-canonical'), true);
  assert.equal(isCanonicalSlug('Not Canonical'), false);
});

test('product JSON-LD never fabricates ratings, MPNs or validity dates', () => {
  const jsonLd = buildProductJsonLd(sampleProduct({ barcode: '0885370950101' }), []);
  assert.equal(jsonLd['@type'], 'Product');
  assert.equal(jsonLd.sku, 'NX-TEST-1');
  assert.equal(jsonLd.gtin, '0885370950101');
  assert.ok(!('mpn' in jsonLd));
  assert.ok(!('aggregateRating' in jsonLd), 'rating markup requires genuine reviews');
  const offers = jsonLd.offers as Record<string, unknown>;
  assert.equal(offers.priceCurrency, 'AED');
  assert.equal(offers.price, 1000);
  assert.equal(offers.availability, 'https://schema.org/InStock');
  assert.ok(!('priceValidUntil' in offers));
  assert.ok(String(offers.url).startsWith('https://www.nextechsystem.com/products/'));

  const outOfStock = buildProductJsonLd(sampleProduct({ stock: 0 }), []);
  assert.equal((outOfStock.offers as Record<string, unknown>).availability, 'https://schema.org/OutOfStock');
});

test('product JSON-LD emits AggregateRating only from real reviews', () => {
  const reviews = [
    { id: 'r1', productId: 'prod_test', userId: 'u1', userName: 'Verified Buyer', rating: 5, title: 'Great', comment: 'Works perfectly.', isVerifiedPurchase: true, createdAt: '2026-02-01T00:00:00Z' },
    { id: 'r2', productId: 'prod_test', userId: 'u2', userName: 'Second Buyer', rating: 4, title: 'Good', comment: 'Solid hardware.', isVerifiedPurchase: true, createdAt: '2026-02-02T00:00:00Z' },
  ];
  const jsonLd = buildProductJsonLd(sampleProduct(), reviews);
  const aggregate = jsonLd.aggregateRating as Record<string, unknown>;
  assert.equal(aggregate.ratingValue, 4.5);
  assert.equal(aggregate.reviewCount, 2);
});

test('same-name variants get spec-differentiated unique titles', () => {
  const base = sampleProduct({ specifications: { Processor: 'Intel Core i7-13620H', RAM: '16GB' } });
  const other = sampleProduct({
    slug: 'test-widget-x100-b',
    specifications: { Processor: 'Intel Core i5-13420H', RAM: '8GB' },
  });
  const a = buildProductSeo(base, { differentiate: true });
  const b = buildProductSeo(other, { differentiate: true });
  assert.notEqual(a.title, b.title);
  assert.ok(a.title.includes('16GB'), a.title);
  assert.ok(b.title.includes('8GB'), b.title);
  assert.ok(a.title.length <= 70, a.title);
});

test('sitemap eligibility excludes drafts and pending approvals', () => {
  assert.equal(isPublishableProduct(sampleProduct()), true);
  assert.equal(isPublishableProduct(sampleProduct({ approvalStatus: 'PENDING_APPROVAL' })), false);
  assert.equal(isPublishableProduct(sampleProduct({ isActive: false })), false);
  assert.equal(isPublishableProduct(sampleProduct({ status: 'ARCHIVED' })), false);
  assert.equal(isPublishableProduct(sampleProduct({ slug: '' })), false);
});
