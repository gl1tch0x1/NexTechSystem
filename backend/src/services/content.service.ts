import {
  heroHighlightRepo,
  enterpriseSolutionRepo,
  benchmarkRepo,
  testimonialRepo,
  bentoFeatureRepo,
  builderPresetRepo
} from '../repositories/content.repository.js';
import { productRepository } from '../repositories/product.repository.js';
import { categoryRepository } from '../repositories/category.repository.js';
import { brandRepository } from '../repositories/brand.repository.js';
import { couponRepository } from '../repositories/coupon.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { bannerRepository } from '../repositories/banner.repository.js';
import { isAdvertisementCurrentlyActive, normalizeAdvertisement } from '../utils/advertisement.js';
import type { AdvertisementPopup } from '../types/index.js';
import {
  HomePageContent,
  HeroHighlight,
  EnterpriseSolution,
  HardwareBenchmarkCategory,
  ClientTestimonial,
  BentoFeature,
  BuilderPreset,
  Coupon
} from '../types/index.js';

export class ContentService {
  /**
   * Aggregates all dynamic home page and CMS content into a single optimized payload.
   */
  async getHomePageContent(): Promise<HomePageContent> {
    const [
      heroHighlights,
      solutions,
      benchmarks,
      testimonials,
      features,
      builderPresets,
      activeCoupons,
      settings,
      productsCount,
      categoriesCount,
      brandsCount
    ] = await Promise.all([
      heroHighlightRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      enterpriseSolutionRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      benchmarkRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      testimonialRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      bentoFeatureRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      builderPresetRepo.find({ where: [{ field: 'isActive', operator: '==', value: true }], orderBy: { field: 'order', direction: 'asc' } }),
      couponRepository.find({ where: [{ field: 'isActive', operator: '==', value: true }] }),
      settingsRepository.getSettings(),
      productRepository.count({ where: [{ field: 'isActive', operator: '==', value: true }, { field: 'approvalStatus', operator: '==', value: 'APPROVED' }] }),
      categoryRepository.count({ where: [{ field: 'isActive', operator: '==', value: true }] }),
      brandRepository.count({ where: [{ field: 'isActive', operator: '==', value: true }] })
    ]);

    // Check if landing discount banner is enabled in store settings and CMS sections
    const voucherSection = settings?.storefrontSections?.find((s: any) => s.id === 'voucher_banner' || s.id === 'deals_banner');
    const isSectionVisible = voucherSection ? (voucherSection.isVisible !== false && voucherSection.enabled !== false) : true;
    const isBannerEnabled = settings?.isLandingDiscountBannerActive !== false && isSectionVisible;
    let featuredCoupon: Coupon | undefined = undefined;

    if (isBannerEnabled && activeCoupons.length > 0) {
      const preferredCode = settings?.featuredLandingCouponCode;
      featuredCoupon = (preferredCode ? activeCoupons.find(c => c.code === preferredCode) : null)
        || activeCoupons.find(c => c.showOnLandingPage)
        || activeCoupons.find(c => c.code === 'TECH10')
        || activeCoupons[0];
    }

    return {
      heroHighlights,
      solutions,
      benchmarks,
      testimonials,
      features,
      builderPresets,
      activeCoupon: isBannerEnabled ? featuredCoupon : undefined,
      storeSettings: settings ? {
        ...settings,
        isLandingDiscountBannerActive: isBannerEnabled
      } : undefined,
      stats: {
        totalProducts: productsCount,
        totalCategories: categoriesCount,
        totalBrands: brandsCount,
        authorizedPartnersCount: brandsCount
      }
    };
  }

  // Hero Highlights
  async getHeroHighlights(): Promise<HeroHighlight[]> {
    return heroHighlightRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }

  async createHeroHighlight(data: HeroHighlight): Promise<HeroHighlight> {
    return heroHighlightRepo.create(data);
  }

  async updateHeroHighlight(id: string, updates: Partial<HeroHighlight>): Promise<HeroHighlight | null> {
    return heroHighlightRepo.update(id, updates);
  }

  async deleteHeroHighlight(id: string): Promise<boolean> {
    return heroHighlightRepo.delete(id);
  }

  // Enterprise Solutions
  async getEnterpriseSolutions(): Promise<EnterpriseSolution[]> {
    return enterpriseSolutionRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }

  async createSolution(data: EnterpriseSolution): Promise<EnterpriseSolution> {
    return enterpriseSolutionRepo.create(data);
  }

  async updateSolution(id: string, updates: Partial<EnterpriseSolution>): Promise<EnterpriseSolution | null> {
    return enterpriseSolutionRepo.update(id, updates);
  }

  // Hardware Benchmarks
  async getBenchmarks(): Promise<HardwareBenchmarkCategory[]> {
    return benchmarkRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }

  async updateBenchmark(id: string, updates: Partial<HardwareBenchmarkCategory>): Promise<HardwareBenchmarkCategory | null> {
    return benchmarkRepo.update(id, updates);
  }

  // Testimonials
  async getTestimonials(): Promise<ClientTestimonial[]> {
    return testimonialRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }

  async createTestimonial(data: ClientTestimonial): Promise<ClientTestimonial> {
    return testimonialRepo.create(data);
  }

  // Bento Features
  async getBentoFeatures(): Promise<BentoFeature[]> {
    return bentoFeatureRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }

  async updateBentoFeature(id: string, updates: Partial<BentoFeature>): Promise<BentoFeature | null> {
    return bentoFeatureRepo.update(id, updates);
  }

  /** Active advertisement pamphlet(s) to pop up as soon as a customer opens the site. */
  async getActiveAdvertisementPopups(): Promise<AdvertisementPopup[]> {
    const all = await bannerRepository.findAdvertisements();
    const now = new Date();
    return all
      .filter((b) => isAdvertisementCurrentlyActive(b, now))
      .map((b) => normalizeAdvertisement(b))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  // Builder Presets
  async getBuilderPresets(): Promise<BuilderPreset[]> {
    return builderPresetRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
  }
}

export const contentService = new ContentService();
