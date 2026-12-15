
import { Product, Category, Brand, HomePageContent } from '@/types';
import { HeroShowcase } from '@/components/home/HeroShowcase';
import { BrandMarquee } from '@/components/home/BrandMarquee';
import { VoucherClaimBanner } from '@/components/home/VoucherClaimBanner';
import { EnterpriseSolutions } from '@/components/home/EnterpriseSolutions';
import dynamic from 'next/dynamic';

// Below-fold sections are code-split (still server-rendered to HTML, so
// SEO/content is unchanged) to keep framer-motion-heavy interactive
// widgets out of the initial homepage bundle.
const EnhancedHardwareMatrix = dynamic(() =>
  import('@/components/home/EnhancedHardwareMatrix').then((m) => m.EnhancedHardwareMatrix)
);
const CompatibilityTeaser = dynamic(() =>
  import('@/components/home/CompatibilityTeaser').then((m) => m.CompatibilityTeaser)
);
const LiveStatsAndBenchmarks = dynamic(() =>
  import('@/components/home/LiveStatsAndBenchmarks').then((m) => m.LiveStatsAndBenchmarks)
);
const EnterpriseBentoGrid = dynamic(() =>
  import('@/components/home/EnterpriseBentoGrid').then((m) => m.EnterpriseBentoGrid)
);
const TaxonomyExplorer = dynamic(() =>
  import('@/components/home/TaxonomyExplorer').then((m) => m.TaxonomyExplorer)
);
const ClientTestimonials = dynamic(() =>
  import('@/components/home/ClientTestimonials').then((m) => m.ClientTestimonials)
);
import { getApiUrl } from '@/lib/api-client';
import { FALLBACK_HOMEPAGE_CONTENT } from '@/lib/fallback-data';
import { buildPageMetadata, HOME_SEO } from '@/lib/seo/metadata';
import { withVerifiedProductImages } from '@/lib/server-product-images';
import { DEFAULT_CATEGORIES, DEFAULT_BRANDS } from '@/lib/default-taxonomy';
import {
  getAllCatalogProducts,
  getCatalogCategories,
  getCatalogBrands,
  matchesCategoryFilter,
} from '@/lib/catalog-service';

// ISR: regenerate at most once a minute instead of on every request
// (was force-dynamic + no-store fetches = 4 uncached API calls per hit).
export const revalidate = 60;

export const metadata = buildPageMetadata({
  title: HOME_SEO.title,
  description: HOME_SEO.description,
  canonicalPath: HOME_SEO.canonicalPath,
  keywords: ['computer hardware store Dubai', 'buy laptops online UAE', 'enterprise servers Dubai', 'graphics cards UAE'],
});

async function getHomeData(): Promise<{
  products: Product[];
  categories: Category[];
  brands: Brand[];
  content: HomePageContent | null;
}> {
  try {
    const [resProd, resCat, resBrand, resContent] = await Promise.allSettled([
      fetch(getApiUrl('/products?limit=50'), { next: { revalidate: 60 } }),
      fetch(getApiUrl('/products/categories'), { next: { revalidate: 300 } }),
      fetch(getApiUrl('/products/brands'), { next: { revalidate: 300 } }),
      fetch(getApiUrl('/content/homepage'), { next: { revalidate: 60 } })
    ]);

    let products: Product[] = [];
    let categories: Category[] = [];
    let brands: Brand[] = [];
    let content: HomePageContent | null = null;

    if (resProd.status === 'fulfilled' && resProd.value.ok) {
      const json = await resProd.value.json();
      products = json.data || [];
    }

    if (resCat.status === 'fulfilled' && resCat.value.ok) {
      const json = await resCat.value.json();
      categories = json.data || [];
    }

    if (resBrand.status === 'fulfilled' && resBrand.value.ok) {
      const json = await resBrand.value.json();
      brands = json.data || [];
    }

    if (resContent.status === 'fulfilled' && resContent.value.ok) {
      const json = await resContent.value.json();
      content = json.data || null;
    }

    const catalogProducts = getAllCatalogProducts();
    let finalProducts = products;
    const uniqueApiProducts = new Map<string, Product>();
    for (const product of finalProducts) {
      const identity = product.id?.trim() || product.sku?.trim() || product.slug?.trim();
      if (!identity) continue;
      if (!uniqueApiProducts.has(identity)) uniqueApiProducts.set(identity, product);
    }
    finalProducts = Array.from(uniqueApiProducts.values());
    if (finalProducts.length < 8) {
      const existingIds = new Set(finalProducts.map(p => p.id));
      const needed = catalogProducts.filter(p => !existingIds.has(p.id));
      finalProducts = [...finalProducts, ...needed];
    }

    const finalCategories = categories.length >= 5 ? categories : getCatalogCategories();
    const finalBrands = brands.length >= 5 ? brands : getCatalogBrands();

    const effectiveProducts = finalProducts.length > 0 ? finalProducts : catalogProducts;
    const baseCategories = finalCategories.length > 0 ? finalCategories : DEFAULT_CATEGORIES;
    const enrichedCategories = baseCategories.map(cat => {
      const matchedCount = effectiveProducts.filter(p => matchesCategoryFilter(p, cat.id)).length;
      const defaultCat = DEFAULT_CATEGORIES.find(c => c.id === cat.id || c.slug === cat.slug);
      const fallbackCount = defaultCat?.productCount && defaultCat.productCount > 0 ? defaultCat.productCount : 1;
      return {
        ...cat,
        productCount: matchedCount > 0 ? matchedCount : (cat.productCount && cat.productCount > 0 ? cat.productCount : fallbackCount),
      };
    });

    return {
      // Strip same-origin images whose assets are missing upstream (404s).
      products: await withVerifiedProductImages(effectiveProducts),
      categories: enrichedCategories,
      brands: finalBrands.length > 0 ? finalBrands : DEFAULT_BRANDS,
      content: content ? {
        heroHighlights: (content.heroHighlights && content.heroHighlights.length > 0)
          ? content.heroHighlights
          : FALLBACK_HOMEPAGE_CONTENT.heroHighlights,
        solutions: (content.solutions && content.solutions.length > 0)
          ? content.solutions
          : FALLBACK_HOMEPAGE_CONTENT.solutions,
        benchmarks: (content.benchmarks && content.benchmarks.length > 0)
          ? content.benchmarks
          : FALLBACK_HOMEPAGE_CONTENT.benchmarks,
        testimonials: (content.testimonials && content.testimonials.length > 0)
          ? content.testimonials
          : FALLBACK_HOMEPAGE_CONTENT.testimonials,
        features: (content.features && content.features.length > 0)
          ? content.features
          : FALLBACK_HOMEPAGE_CONTENT.features,
        builderPresets: (content.builderPresets && content.builderPresets.length > 0)
          ? content.builderPresets
          : FALLBACK_HOMEPAGE_CONTENT.builderPresets,
        stats: content.stats || FALLBACK_HOMEPAGE_CONTENT.stats,
        storeSettings: content.storeSettings || FALLBACK_HOMEPAGE_CONTENT.storeSettings,
        activeCoupon: content.activeCoupon ?? undefined,
      } : FALLBACK_HOMEPAGE_CONTENT,
    };
  } catch (err) {
    console.warn('[Home] Failed to load dynamic home data:', err);
    return {
      products: await withVerifiedProductImages(getAllCatalogProducts()),
      categories: getCatalogCategories(),
      brands: getCatalogBrands(),
      content: FALLBACK_HOMEPAGE_CONTENT,
    };
  }
}

export default async function HomePage() {
  const { products, categories, brands, content } = await getHomeData();

  const sections = content?.storeSettings?.storefrontSections;
  const isEnabled = (id: string) => {
    if (!sections || sections.length === 0) return true;
    const s = sections.find(x => x.id === id);
    return s ? (s.enabled !== false && s.isVisible !== false) : true;
  };
  const getSection = (id: string) => sections?.find(s => s.id === id);

  return (
    <div className="space-y-10 sm:space-y-12 pb-16 transition-colors duration-200">
      {/* 1. HERO SHOWCASE WITH DYNAMIC HUD PREVIEW & SPEC RADAR */}
      {isEnabled('hero') && (
        <HeroShowcase products={products} highlights={content?.heroHighlights} />
      )}

      {/* 2. TIER-1 OEM MANUFACTURERS MARQUEE */}
      {isEnabled('brand_partners') && (
        <BrandMarquee brands={brands} />
      )}

      {/* MAIN CONTAINER FOR STRUCTURED SECTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* 3. PROMOTIONAL VOUCHER BANNER (1-Click Copy TECH10 / Dynamic Coupon) */}
        {(isEnabled('voucher_banner') && isEnabled('deals_banner')) && content?.storeSettings?.isLandingDiscountBannerActive !== false && content?.activeCoupon && (
          <VoucherClaimBanner activeCoupon={content!.activeCoupon!} />
        )}

        {/* 4. VERIFIED HARDWARE MATRIX SHOWCASE (Ant Design Tabs + Search + Sort) */}
        {isEnabled('featured_catalog') && (
          <EnhancedHardwareMatrix products={products} />
        )}

        {/* 5. ENTERPRISE SOLUTIONS (AI Workstations, Rack Servers, 100GbE Switching) */}
        <EnterpriseSolutions solutions={content?.solutions} />

        {/* 6. PC BUILDER INTERACTIVE TEASER WITH POWER & SOCKET VALIDATOR */}
        {isEnabled('pc_builder_cta') && (
          <CompatibilityTeaser presets={content?.builderPresets} />
        )}

        {/* 7. HARDWARE TAXONOMY EXPLORER */}
        {isEnabled('categories_grid') && (
          <TaxonomyExplorer categories={categories} products={products} />
        )}

        {/* 8. LIVE BENCHMARKS & HARDWARE TELEMETRY */}
        <LiveStatsAndBenchmarks benchmarks={content?.benchmarks} />

        {/* 9. THE NEXTECH ADVANTAGE (Enterprise Bento Grid) */}
        {isEnabled('trust_features') && (
          <EnterpriseBentoGrid
            features={content?.features}
            title={getSection('trust_features')?.title}
            subtitle={getSection('trust_features')?.subtitle}
            description={getSection('trust_features')?.description}
          />
        )}

        {/* 10. VERIFIED ENTERPRISE CLIENT TESTIMONIALS */}
        <ClientTestimonials testimonials={content?.testimonials} />
      </div>
    </div>
  );
}

