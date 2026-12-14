
import { cache } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Product, Review } from '@/types';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductDetailClient } from './ProductDetailClient';
import { TechnicalSpecificationsMatrix } from '@/components/product/TechnicalSpecificationsMatrix';
import {
  ShieldCheck,
  CheckCircle2,
  Star,
  ArrowRight,
} from 'lucide-react';

import { getApiUrl } from '@/lib/api-client';
import { getCatalogProductBySlug, getAllCatalogProducts } from '@/lib/catalog-service';
import { buildProductMetadata, cleanSeoText } from '@/lib/seo/metadata';
import { withVerifiedProductImage, withVerifiedProductImages } from '@/lib/server-product-images';
import { buildProductJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/structured-data';
import { JsonLd } from '@/components/seo/JsonLd';

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

const getProductData = cache(async (slug: string): Promise<{
  product: Product | null;
  reviews: Review[];
  relatedProducts: Product[];
}> => {
  // Local catalog lookup first (synchronous): deciding existence/redirect
  // without awaiting the network keeps genuine 404/308 statuses ahead of
  // any streamed shell. The API remains the freshness source when reachable.
  const localProduct = getCatalogProductBySlug(slug);

  try {
    const res = await fetch(getApiUrl(`/products/${slug}`), {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(localProduct ? 2500 : 6000),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data && json.data.product) {
        // Strip same-origin images whose assets no longer exist upstream
        // (legacy upload hashes) so the page never renders a 404 image.
        return {
          ...json.data,
          product: await withVerifiedProductImage(json.data.product),
          relatedProducts: await withVerifiedProductImages(json.data.relatedProducts || []),
        };
      }
    }
  } catch (err) {
    console.warn(`[ProductDetail] Error fetching product ${slug} from Node.js backend:`, err);
  }

  if (localProduct) {
    const all = getAllCatalogProducts();
    const relatedProducts = all
      .filter(p => p.id !== localProduct.id && (p.categoryId === localProduct.categoryId || p.brandId === localProduct.brandId))
      .slice(0, 4);
    return {
      product: await withVerifiedProductImage(localProduct),
      reviews: [],
      relatedProducts: await withVerifiedProductImages(relatedProducts),
    };
  }

  return { product: null, reviews: [], relatedProducts: [] };
});

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductData(slug);
  if (!product) {
    // Thrown here (metadata resolves before the loading shell flushes) so
    // unknown SKUs return a genuine 404 status instead of a streamed 200.
    notFound();
  }
  const canonicalSlug = (product.slug || '').toLowerCase();
  if (slug !== canonicalSlug) {
    // Same reasoning: the permanent redirect must be decided during
    // metadata resolution, before any streamed shell is sent.
    permanentRedirect(`/products/${canonicalSlug}`);
  }
  // Same-name catalogue variants (identical product names under several
  // SKUs) get spec-differentiated titles so they don't collide.
  const normalizedName = cleanSeoText(product.name || product.title).toLowerCase();
  const sameNameCount = getAllCatalogProducts().filter(
    (p) => cleanSeoText(p.name || p.title).toLowerCase() === normalizedName
  ).length;
  return buildProductMetadata(product, { differentiate: sameNameCount > 1 });
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const { product, reviews, relatedProducts } = await getProductData(slug);

  if (!product) {
    notFound();
  }

  // Non-canonical slug variants (uppercase, underscores, spaces, legacy
  // id/SKU URLs that resolved via fallback matching) permanently redirect
  // to the one canonical product URL.
  if (slug !== (product.slug || '').toLowerCase()) {
    permanentRedirect(`/products/${(product.slug || '').toLowerCase()}`);
  }

  // Structured data is built strictly from the product record and the
  // genuine reviews fetched above (see lib/seo/structured-data): correct
  // production domain, no invented ratings, MPNs or price-validity dates.
  const productJsonLd = buildProductJsonLd(product, reviews);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', path: '/' },
    { name: 'Products', path: '/products' },
    ...(product.categoryId
      ? [
          {
            name: product.categoryName || 'Components',
            path: `/products?category=${encodeURIComponent(product.categoryId)}`,
          },
        ]
      : []),
    { name: product.name, path: `/products/${(product.slug || '').toLowerCase()}` },
  ]);

  const hasStoredRating = Boolean(product.rating && product.rating > 0 && product.reviewCount && product.reviewCount > 0);
  const ratingDistribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = reviews.filter((r) => r.rating === stars).length;
    return { stars, pct: reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0 };
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Schema.org JSON-LD Structured Data */}
      <JsonLd data={[productJsonLd as Record<string, unknown>, breadcrumbJsonLd as Record<string, unknown>]} />
      {/* Breadcrumb */}
      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-medium">
        <Link href="/" className="hover:text-tech-blue dark:hover:text-cyan-400 transition-colors">Home</Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <Link href="/products" className="hover:text-tech-blue dark:hover:text-cyan-400 transition-colors">Products</Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <Link href={`/products?category=${product.categoryId}`} className="hover:text-tech-blue dark:hover:text-cyan-400 transition-colors">
          {product.categoryName}
        </Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="text-slate-900 dark:text-slate-100 font-bold truncate max-w-xs">{product.name}</span>
      </div>

      {/* Main Product Hero Grid */}
      <ProductDetailClient product={product} />

      {/* Technical Specifications Matrix — Enterprise Redesign */}
      <TechnicalSpecificationsMatrix
        specifications={product.specifications || {}}
        productName={product.name}
        brandName={product.brandName}
        categoryName={product.categoryName}
        sku={product.sku}
        features={product.features}
      />

      {/* Customer Reviews Section */}
      <section className="bg-white dark:bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-200/90 dark:border-slate-800/90 shadow-xl shadow-slate-200/50 dark:shadow-2xl space-y-6 transition-all">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500 shrink-0 shadow-sm border border-amber-500/20">
              <Star className="w-6 h-6 fill-current" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Customer Ratings &amp; Verified Feedback
                </h2>
                <span className="text-[10px] uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-bold">
                  100% Verified Buyers
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Authentic performance feedback from verified UAE workstation engineers, enterprise IT managers, and custom builders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto bg-slate-50 dark:bg-slate-950/80 px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${hasStoredRating && i < Math.round(product.rating) ? 'fill-current' : 'text-slate-300 dark:text-slate-600'}`}
                />
              ))}
            </div>
            <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
              {hasStoredRating ? `${product.rating.toFixed(1)} / 5.0` : 'No rating yet'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {hasStoredRating ? `(${product.reviewCount} Reviews)` : '(No reviews yet)'}
            </span>
          </div>
        </div>

        {/* Reviews Content Grid: Score Breakdown (Left) + Customer Reviews (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Rating Breakdown */}
          <div className="lg:col-span-4 p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 space-y-4">
            <div className="text-center pb-3 border-b border-slate-200/60 dark:border-slate-800/60">
              <div className="text-4xl font-black text-slate-900 dark:text-white font-mono">
                {hasStoredRating ? product.rating.toFixed(1) : '—'}
              </div>
              <div className="flex items-center justify-center text-amber-400 gap-1 my-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${hasStoredRating ? 'fill-current' : 'text-slate-300 dark:text-slate-600'}`} />
                ))}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {hasStoredRating ? 'Based on verified buyer feedback' : 'This product has not been rated yet'}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              {ratingDistribution.map(row => (
                <div key={row.stars} className="flex items-center gap-2">
                  <span className="w-7 font-mono font-bold text-slate-600 dark:text-slate-300">{row.stars}★</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${row.pct}%` }} />
                  </div>
                  <span className="w-9 text-right font-mono text-[11px] text-slate-400">{row.pct}%</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>All reviews backed by authenticated UAE delivery &amp; warranty</span>
              </div>
            </div>
          </div>

          {/* Right: Review Cards List */}
          <div className="lg:col-span-8 space-y-3.5">
            {reviews.length === 0 && (
              <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                No customer reviews yet for this product. Verified buyers will be invited to share feedback after delivery.
              </div>
            )}
            {reviews.map(rev => (
              <div
                key={rev.id}
                className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-2.5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-tech-blue/10 dark:bg-cyan-500/10 text-tech-blue dark:text-cyan-400 font-black text-xs flex items-center justify-center border border-tech-blue/20">
                      {rev.userName.charAt(0)}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {rev.userName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {new Date(rev.createdAt).toLocaleDateString('en-AE', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {rev.isVerifiedPurchase && (
                      <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified Purchase
                      </span>
                    )}
                    <div className="flex text-amber-400">
                      {[...Array(rev.rating)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {rev.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rev.comment}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Related Hardware Recommendations */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-tech-blue">Compatible Ecosystem</div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Related Hardware &amp; Alternatives</h2>
            </div>
            <Link
              href={`/products?category=${product.categoryId}`}
              className="text-xs font-bold text-tech-blue hover:text-blue-600 transition-colors flex items-center gap-1"
            >
              <span>View All {product.categoryName || 'Category'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${relatedProducts.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-6`}>
            {relatedProducts.map(p => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
