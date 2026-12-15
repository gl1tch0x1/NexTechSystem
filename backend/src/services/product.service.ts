import { randomUUID as uuidv4 } from 'crypto';
import { productRepository } from '../repositories/product.repository.js';
import { categoryRepository } from '../repositories/category.repository.js';
import { brandRepository } from '../repositories/brand.repository.js';
import { Product, ProductApprovalStatus, SellerType } from '../types/index.js';
import { auditService } from './audit.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { ENV } from '../config/env.js';

export interface ProductFilterQuery {
  categoryId?: string;
  categorySlug?: string;
  brandId?: string;
  brandSlug?: string;
  search?: string;
  collection?: string;
  tag?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  isFeatured?: boolean;
  sellerType?: SellerType;
  minRating?: number;
  onSale?: boolean;
  location?: string;
  resellerId?: string;
  approvalStatus?: ProductApprovalStatus;
  sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'rating' | 'name_asc' | 'featured';
  subCategory?: string;
  specifications?: Record<string, string>; // e.g. { processor: 'i9', ram: '32GB' }
  page?: number;
  limit?: number;
  isAdmin?: boolean;
}

/**
 * Intelligent hardware display priority ranking:
 * Ensures complete computing systems (Laptops, Gaming Laptops, All-in-Ones, Desktops)
 * are always presented first to customers, ahead of loose pull-out components and spare RAM/SSDs.
 */
export function getProductDisplayPriority(p: Product): number {
  const cat = (p.categoryId || '').toLowerCase();
  const catName = (p.categoryName || '').toLowerCase();
  const name = (p.name || '').toLowerCase();
  const brand = (p.brandName || '').toLowerCase();

  // 1. Loose pull-out components and generic spare parts have lowest display priority
  if (name.includes('pull out') || brand.includes('pull out') || (p.sku && p.sku.toLowerCase().includes('pullout'))) {
    return 10;
  }

  // 2. Accessories, Bags, Cases, Adapters, Cables, Headsets, Peripherals
  if (
    cat.includes('accessory') ||
    catName.includes('accessory') ||
    cat.includes('bag') ||
    catName.includes('bag') ||
    cat.includes('peripheral') ||
    catName.includes('peripheral') ||
    cat.includes('headset') ||
    catName.includes('headset') ||
    cat.includes('ups') ||
    catName.includes('ups') ||
    name.includes('cestus') ||
    name.includes('mouse') ||
    name.includes('keyboard') ||
    name.includes('docking')
  ) {
    return 20;
  }

  // 3. High-Performance Gaming Laptops
  if (
    cat.includes('gaming_laptop') ||
    catName.includes('gaming laptop') ||
    name.includes('alienware') ||
    name.includes('omen') ||
    name.includes('rog') ||
    name.includes('predator helios') ||
    name.includes('legion') ||
    name.includes('nitro')
  ) {
    return 100;
  }

  // 4. Laptops, Mobile Workstations, Ultrabooks, MacBooks
  if (
    cat.includes('laptop') ||
    catName.includes('laptop') ||
    name.includes('macbook') ||
    name.includes('thinkpad') ||
    name.includes('zenbook') ||
    name.includes('xps') ||
    name.includes('latitude') ||
    name.includes('elitebook') ||
    name.includes('vivobook') ||
    name.includes('ideapad') ||
    name.includes('yoga')
  ) {
    return 95;
  }

  // 5. All-in-One PCs & Desktop Workstations
  if (
    cat.includes('all_in_one') ||
    catName.includes('all-in-one') ||
    cat.includes('desktop') ||
    catName.includes('desktop') ||
    name.includes('all in one') ||
    name.includes('optiplex') ||
    name.includes('thinkcentre')
  ) {
    return 90;
  }

  // 6. Servers, Enterprise Racks, Enterprise Networking
  if (cat.includes('server') || catName.includes('server') || cat.includes('network') || catName.includes('network')) {
    return 75;
  }

  // 7. High-End Processors & GPUs
  if (name.includes('rtx') || name.includes('geforce') || name.includes('ryzen') || name.includes('core i9') || name.includes('core i7') || cat.includes('processor')) {
    return 60;
  }
  if (cat.includes('component')) {
    return 50;
  }

  // 8. Displays & Monitors
  if (cat.includes('monitor') || catName.includes('monitor')) {
    return 45;
  }

  // 9. Storage & Drives
  if (cat.includes('storage') || catName.includes('storage')) {
    return 40;
  }

  return 35;
}

export class ProductService {
  /**
   * Full-catalogue list cache (30s TTL).
   *
   * Every catalogue read used to fetch the entire products collection
   * from Atlas and dedupe it in memory (~200ms+ per request, and the
   * product-detail endpoint did this 3-4 times sequentially). The
   * deduped list is now cached briefly and invalidated on every
   * mutation below; stock/price-sensitive paths (cart calculation,
   * checkout) still read documents directly by id, never this cache.
   */
  private static readonly ALL_PRODUCTS_TTL_MS = 30_000;
  private allProductsCache: { at: number; data: Product[] } | null = null;
  private allProductsInflight: Promise<Product[]> | null = null;

  private invalidateProductListCache(): void {
    this.allProductsCache = null;
  }

  private async loadAllProductsCached(): Promise<Product[]> {
    const now = Date.now();
    if (this.allProductsCache && now - this.allProductsCache.at < ProductService.ALL_PRODUCTS_TTL_MS) {
      return [...this.allProductsCache.data];
    }
    if (!this.allProductsInflight) {
      this.allProductsInflight = (async () => {
        const fetched = await productRepository.find();
        const uniqueProducts = new Map<string, Product>();
        for (const product of fetched) {
          const identity = product.id?.trim() || product.sku?.trim() || product.slug?.trim();
          if (!identity) continue;
          if (!uniqueProducts.has(identity)) uniqueProducts.set(identity, product);
        }
        const data = Array.from(uniqueProducts.values());
        this.allProductsCache = { at: Date.now(), data };
        return data;
      })().finally(() => {
        this.allProductsInflight = null;
      });
    }
    return [...(await this.allProductsInflight)];
  }

  /** Deduped full catalogue (cached) for read-only aggregations. */
  async getAllProducts(): Promise<Product[]> {
    return this.loadAllProductsCached();
  }

  async getProducts(filter: ProductFilterQuery = {}): Promise<{
    products: Product[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    facets: {
      categories: Array<{ id: string; name: string; count: number }>;
      brands: Array<{ id: string; name: string; count: number }>;
      priceRange: { min: number; max: number };
    };
  }> {
    let allProducts = await this.loadAllProductsCached();

    // Public storefront catalog: strictly return active and admin-approved products
    // (Admin requests with filter.isAdmin: true bypass this filter to view drafts, pending, and inactive SKUs)
    if (!filter.approvalStatus && !filter.resellerId && !filter.isAdmin) {
      allProducts = allProducts.filter(
        p => p.isActive && (p.approvalStatus === 'APPROVED' || p.approvalStatus === 'ACTIVE')
      );
    }

    // Reseller filter
    if (filter.resellerId) {
      allProducts = allProducts.filter(p => p.resellerId === filter.resellerId);
    }

    // Approval status filter
    if (filter.approvalStatus) {
      allProducts = allProducts.filter(p => p.approvalStatus === filter.approvalStatus);
    }

    // Category filter (resilient matching by ID, slug, or normalized name)
    if (filter.categoryId || filter.categorySlug) {
      const term = (filter.categoryId || filter.categorySlug)!.toLowerCase().trim();
      const bySlug = await categoryRepository.findBySlug(term);
      const targetId = bySlug ? bySlug.id : null;
      allProducts = allProducts.filter(p => this.matchesCategory(p, term, targetId));
    }

    // Brand filter (resilient matching by ID, slug, or normalized name)
    if (filter.brandId || filter.brandSlug) {
      const term = (filter.brandId || filter.brandSlug)!.toLowerCase().trim();
      const bySlug = await brandRepository.findBySlug(term);
      const targetId = bySlug ? bySlug.id : null;
      allProducts = allProducts.filter(p =>
        p.brandId === term ||
        (targetId && p.brandId === targetId) ||
        p.brandName?.toLowerCase() === term ||
        p.brandId?.toLowerCase() === term
      );
    }

    // Search query
    if (filter.search && filter.search.trim()) {
      const q = filter.search.toLowerCase().trim();
      allProducts = allProducts.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(q))) ||
        (p.collections && p.collections.some(c => c.toLowerCase().includes(q))) ||
        (p.variants && p.variants.some(v => v.sku.toLowerCase().includes(q) || v.title.toLowerCase().includes(q)))
      );
    }

    // Collection filter
    if (filter.collection && filter.collection.trim()) {
      const colLower = filter.collection.toLowerCase().trim();
      allProducts = allProducts.filter(p =>
        p.collections?.some(c => c.toLowerCase() === colLower || c.toLowerCase().includes(colLower))
      );
    }

    // Tag filter
    if (filter.tag && filter.tag.trim()) {
      const tagLower = filter.tag.toLowerCase().trim();
      allProducts = allProducts.filter(p =>
        p.tags?.some(t => t.toLowerCase() === tagLower)
      );
    }

    // Price range
    if (filter.minPrice != null) {
      allProducts = allProducts.filter(p => (p.salePrice || p.price) >= filter.minPrice!);
    }
    if (filter.maxPrice != null) {
      allProducts = allProducts.filter(p => (p.salePrice || p.price) <= filter.maxPrice!);
    }

    // Sub-Category / Hardware Use-Case filter
    if (filter.subCategory) {
      const sub = filter.subCategory.toLowerCase().trim();
      allProducts = allProducts.filter(p => {
        const name = (p.name || '').toLowerCase();
        const cat = (p.categoryName || '').toLowerCase();

        if (sub === 'gaming') {
          return (
            name.includes('alienware') ||
            name.includes('omen') ||
            name.includes('rog') ||
            name.includes('legion') ||
            name.includes('katana') ||
            name.includes('nitro') ||
            name.includes('predator') ||
            name.includes('vector') ||
            name.includes('tuf') ||
            cat.includes('gaming laptop')
          );
        } else if (sub === 'work' || sub === 'professional') {
          return (
            name.includes('thinkpad') ||
            name.includes('latitude') ||
            name.includes('expertbook') ||
            name.includes('probook') ||
            name.includes('elitebook') ||
            name.includes('macbook') ||
            name.includes('precision') ||
            name.includes('zbook') ||
            name.includes('xps') ||
            name.includes('commercial')
          );
        } else if (sub === 'basics' || sub === 'everyday') {
          return (
            name.includes('vivobook') ||
            name.includes('zenbook') ||
            name.includes('aspire') ||
            name.includes('inspiron') ||
            name.includes('ideapad') ||
            name.includes('yoga') ||
            name.includes('swift') ||
            name.includes('pavilion') ||
            name.includes('essential') ||
            name.includes('touchscreen') ||
            name.includes('chromebook')
          );
        } else if (sub === 'nvme' || sub === 'ssd') {
          return (
            name.includes('nvme') ||
            name.includes('m.2') ||
            name.includes('ssd') ||
            name.includes('firecuda') ||
            name.includes('crucial')
          );
        } else if (sub === 'hdd') {
          return (
            name.includes('hdd') ||
            name.includes('wd blue') ||
            name.includes('3.5') ||
            name.includes('2.5') ||
            name.includes('hard drive')
          );
        } else if (sub === 'flash') {
          return (
            name.includes('adata') ||
            name.includes('docking') ||
            name.includes('flash') ||
            name.includes('bracket') ||
            name.includes('enclosure')
          );
        } else if (sub === 'aio') {
          return (
            cat.includes('all-in-one') ||
            name.includes('all in one') ||
            name.includes('aio') ||
            name.includes('ideacentre')
          );
        } else if (sub === 'desktop' || sub === 'tower') {
          return (
            cat.includes('desktop') ||
            name.includes('desktop') ||
            name.includes('tower') ||
            name.includes('axc')
          );
        } else if (sub === 'cpu') {
          return (
            name.includes('cpu') ||
            name.includes('processor') ||
            name.includes('intel core') ||
            name.includes('i9-') ||
            name.includes('ryzen')
          );
        } else if (sub === 'ram') {
          return (
            name.includes('ram') ||
            name.includes('ddr5') ||
            name.includes('ddr4') ||
            name.includes('ddr3') ||
            name.includes('ddr2') ||
            name.includes('sodimm')
          );
        } else if (sub === 'network' || sub === 'switch') {
          return (
            name.includes('switch') ||
            name.includes('poe') ||
            cat.includes('network') ||
            name.includes('cisco') ||
            name.includes('aruba') ||
            name.includes('fortinet') ||
            name.includes('ubiquiti')
          );
        }
        return false;
      });
    }

    // In-stock only
    if (filter.inStock) {
      allProducts = allProducts.filter(p => p.stock > 0);
    }

    // Featured only
    if (filter.isFeatured) {
      allProducts = allProducts.filter(p => p.isFeatured);
    }

    // Seller type (OEM Direct vs Verified Reseller)
    if (filter.sellerType) {
      allProducts = allProducts.filter(p => p.sellerType === filter.sellerType);
    }

    // Min customer rating
    if (filter.minRating != null) {
      allProducts = allProducts.filter(p => (p.rating || 0) >= filter.minRating!);
    }

    // On-Sale / Deals filter
    if (filter.onSale) {
      allProducts = allProducts.filter(p => (p.salePrice && p.salePrice < p.price) || (p.compareAtPrice && p.compareAtPrice > p.price));
    }

    // Logistics Hub / UAE Warehouse filter
    if (filter.location) {
      const locLower = filter.location.toLowerCase();
      allProducts = allProducts.filter(p =>
        p.locations?.some(l => (l.city?.toLowerCase().includes(locLower) || l.locationName?.toLowerCase().includes(locLower)) && l.quantity > 0)
      );
    }

    // Custom specification matching
    if (filter.specifications) {
      for (const [specKey, specVal] of Object.entries(filter.specifications)) {
        if (specVal) {
          const valLower = specVal.toLowerCase();
          allProducts = allProducts.filter(p => {
            const prodVal = p.specifications?.[specKey]?.toLowerCase();
            return prodVal && prodVal.includes(valLower);
          });
        }
      }
    }

    // Compute Facets before pagination
    const categoryCounts: Record<string, { id: string; name: string; count: number }> = {};
    const brandCounts: Record<string, { id: string; name: string; count: number }> = {};
    let minP = Infinity;
    let maxP = 0;

    for (const p of allProducts) {
      const effectivePrice = p.salePrice || p.price;
      if (effectivePrice < minP) minP = effectivePrice;
      if (effectivePrice > maxP) maxP = effectivePrice;

      if (!categoryCounts[p.categoryId]) {
        categoryCounts[p.categoryId] = { id: p.categoryId, name: p.categoryName, count: 0 };
      }
      categoryCounts[p.categoryId].count++;

      if (!brandCounts[p.brandId]) {
        brandCounts[p.brandId] = { id: p.brandId, name: p.brandName, count: 0 };
      }
      brandCounts[p.brandId].count++;
    }

    // Sorting
    switch (filter.sortBy) {
      case 'featured':
        allProducts.sort((a, b) => {
          const featDiff = (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
          if (featDiff !== 0) return featDiff;
          const prioDiff = getProductDisplayPriority(b) - getProductDisplayPriority(a);
          if (prioDiff !== 0) return prioDiff;
          return (b.rating || 0) - (a.rating || 0);
        });
        break;
      case 'price_asc':
        allProducts.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
        break;
      case 'price_desc':
        allProducts.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
        break;
      case 'rating':
        allProducts.sort((a, b) => b.rating - a.rating);
        break;
      case 'name_asc':
        allProducts.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'newest':
        allProducts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      default:
        // Default ranking: prioritize featured computing systems (Laptops, All-in-Ones, Desktops),
        // then high-tier hardware, ensuring pull-out RAM & SSDs are not shown first
        allProducts.sort((a, b) => {
          const featDiff = (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
          if (featDiff !== 0) return featDiff;
          const prioDiff = getProductDisplayPriority(b) - getProductDisplayPriority(a);
          if (prioDiff !== 0) return prioDiff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        break;
    }

    const total = allProducts.length;
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 10));
    const totalPages = Math.ceil(total / limit) || 1;
    const offset = (page - 1) * limit;
    const paginatedProducts = allProducts.slice(offset, offset + limit);

    return {
      products: paginatedProducts.map(p => this.attachLocations(p)),
      total,
      page,
      limit,
      totalPages,
      facets: {
        categories: Object.values(categoryCounts),
        brands: Object.values(brandCounts),
        priceRange: { min: minP === Infinity ? 0 : minP, max: maxP },
      },
    };
  }

  public matchesCategory(p: Product, term: string, targetId?: string | null): boolean {
    if (!term) return true;
    const t = term.toLowerCase().trim();
    const tid = targetId ? targetId.toLowerCase().trim() : null;
    const cId = (p.categoryId || '').toLowerCase().trim();
    const cName = (p.categoryName || '').toLowerCase().trim();
    const name = (p.name || '').toLowerCase();
    const desc = (p.description || '').toLowerCase();

    // Direct ID or name match
    if (cId === t || (tid && cId === tid) || cName === t || (tid && cName === tid) || cId.replace(/[^a-z0-9]/g, '') === t.replace(/[^a-z0-9]/g, '')) {
      return true;
    }

    // 1. Processors / CPUs
    if (t === 'cat_processors' || t === 'processors' || t === 'cpu' || t === 'cpus' || t.includes('processor')) {
      if (cId === 'cat_processors' || cName.includes('processor') || cName.includes('cpu')) return true;
      return (name.includes('cpu') || name.includes('processor') || name.includes('core i') || name.includes('ryzen') || name.includes('xeon') || name.includes('lga1700') || name.includes('14900k') || name.includes('7950x') || name.includes('13900k') || name.includes('11900k')) &&
        !name.includes('laptop') && !name.includes('notebook') && !name.includes('aio');
    }

    // 2. Graphics Cards / GPUs
    if (t === 'cat_gpus' || t === 'gpus' || t === 'graphics' || t.includes('graphic') || t.includes('gpu')) {
      if (cId === 'cat_gpus' || cName.includes('graphics') || cName.includes('gpu')) return true;
      return (name.includes('geforce') || name.includes('rtx 40') || name.includes('rtx 30') || name.includes('radeon rx') || name.includes('graphics card') || name.includes('rtx 4090')) &&
        !name.includes('laptop') && !name.includes('notebook');
    }

    // 3. Motherboards
    if (t === 'cat_motherboards' || t === 'motherboards' || t.includes('motherboard') || t.includes('mainboard')) {
      if (cId === 'cat_motherboards' || cName.includes('motherboard')) return true;
      return name.includes('motherboard') || name.includes('mainboard') || name.includes('z790') || name.includes('b650') || name.includes('x670') || name.includes('dark hero');
    }

    // 4. Memory / RAM
    if (t === 'cat_ram' || t === 'ram' || t === 'memory' || t.includes('memory') || t.includes('ram')) {
      if (cId === 'cat_ram' || cName.includes('memory') || cName.includes('ram')) return true;
      return (name.includes('ddr4') || name.includes('ddr5') || name.includes('ddr3') || name.includes('ddr2') || name.includes('ram ') || name.includes('memory') || name.includes('crucial ct') || name.includes('server ram') || name.includes('dominator') || name.includes('dimm')) &&
        !name.includes('laptop') && !name.includes('notebook') && !name.includes('desktop');
    }

    // 5. Storage (NVMe / SSD / HDD)
    if (t === 'cat_storage' || t === 'storage' || t.includes('storage') || t.includes('nvme') || t.includes('ssd') || t.includes('hdd') || t === 'storage-drives') {
      if (cId === 'cat_storage' || cName.includes('storage') || cName.includes('drives')) return true;
      return (name.includes('ssd') || name.includes('hdd') || name.includes('hard disk') || name.includes('nvme') || name.includes('flash drive') || name.includes('optane') || name.includes('990 pro') || name.includes('m.2')) &&
        !name.includes('laptop') && !name.includes('notebook');
    }

    // 6. Power Supplies (PSUs / UPS)
    if (t === 'cat_psus' || t === 'power-supplies' || t.includes('power') || t.includes('psu') || t === 'cat_ups' || t === 'ups-power' || t.includes('ups')) {
      if (cId === 'cat_psus' || cId === 'cat_ups' || cName.includes('power') || cName.includes('ups')) return true;
      return name.includes('power supply') || name.includes('psu') || name.includes('seasonic') || name.includes('smart - ups') || name.includes('ups ') || name.includes('santak') || name.includes('titanium');
    }

    // 7. Enterprise Rackmount Servers
    if (t === 'cat_servers' || t === 'servers' || t.includes('server')) {
      if (cId === 'cat_servers' || cName.includes('server')) return true;
      return name.includes('poweredge') || name.includes('proliant') || name.includes('thinksystem') || name.includes('rack server') || name.includes('1u server') || name.includes('2u server') || name.includes('rackmount') || name.includes('server ram') || desc.includes('rack server');
    }

    // 8. Laptops & Workstations
    if (t === 'cat_laptops' || t === 'laptops' || t.includes('laptop') || t === 'cat_gaming_laptops' || t === 'gaming-laptops') {
      if (cId === 'cat_laptops' || cId === 'cat_gaming_laptops' || cName.includes('laptop')) return true;
      return name.includes('laptop') || name.includes('notebook') || name.includes('macbook') || name.includes('alienware') || name.includes('legion') || name.includes('rog ') || name.includes('strix') || name.includes('thinkpad') || name.includes('zenbook') || name.includes('aspire') || name.includes('probook') || name.includes('expertbook') || name.includes('omen') || name.includes('predator helios');
    }

    // 9. All-in-One & Desktops
    if (t === 'cat_desktops' || t === 'cat_all_in_one' || t.includes('desktop') || t.includes('all-in-one') || t === 'all-in-one-pcs') {
      if (cId === 'cat_desktops' || cId === 'cat_all_in_one' || cName.includes('desktop') || cName.includes('all-in-one')) return true;
      return name.includes('desktop') || name.includes('ideacentre') || name.includes('aio ');
    }

    // 10. Networking
    if (t === 'cat_networking' || t === 'networking' || t.includes('network')) {
      if (cId === 'cat_networking' || cName.includes('network')) return true;
      return name.includes('cisco') || name.includes('ubiquiti') || name.includes('mikrotik') || name.includes('switch') || name.includes('router') || name.includes('sg350');
    }

    // 11. Monitors & Displays
    if (t === 'cat_monitors' || t === 'monitors' || t.includes('monitor') || t.includes('display')) {
      if (cId === 'cat_monitors' || cName.includes('monitor') || cName.includes('display')) return true;
      return name.includes('monitor') || name.includes('display');
    }

    // 12. Components
    if (t === 'cat_components' || t === 'components' || t.includes('component')) {
      return cId === 'cat_components' || cName.includes('component');
    }

    // 13. Accessories & Peripherals
    if (t === 'cat_accessories' || t === 'accessories' || t.includes('accessor') || t.includes('peripheral')) {
      return cId === 'cat_accessories' || cId === 'cat_peripherals' || cId === 'cat_headsets' || cId === 'cat_gaming_accessories' || cId === 'cat_bags_cases' ||
        cName.includes('accessor') || cName.includes('peripheral') || cName.includes('headphone') || cName.includes('headset') || cName.includes('bag');
    }

    return false;
  }

  public async validateProductData(data: Partial<Product>, currentId?: string): Promise<void> {
    // 1. Title / Name validation
    if (data.name !== undefined && (!data.name || typeof data.name !== 'string' || !data.name.trim())) {
      throw new Error('Product title/name is required');
    }

    // 2. Base SKU validation
    if (data.sku !== undefined) {
      if (!data.sku || typeof data.sku !== 'string' || !data.sku.trim()) {
        throw new Error('Valid SKU is required');
      }
      const existingWithSku = await productRepository.findBySku(data.sku.trim());
      if (existingWithSku && existingWithSku.id !== currentId) {
        throw Object.assign(new Error(`SKU "${data.sku}" is already in use by another product ("${existingWithSku.name}").`), { statusCode: 409, code: 'DUPLICATE_SKU' });
      }
    }

    // 3. Price and numbers validation
    if (data.price !== undefined && (typeof data.price !== 'number' || data.price < 0 || isNaN(data.price))) {
      throw new Error('Price must be a non-negative number');
    }
    if (data.compareAtPrice !== undefined && data.compareAtPrice !== null && (typeof data.compareAtPrice !== 'number' || data.compareAtPrice < 0 || isNaN(data.compareAtPrice))) {
      throw new Error('Compare-at price must be a non-negative number');
    }
    if (data.costPrice !== undefined && data.costPrice !== null && (typeof data.costPrice !== 'number' || data.costPrice < 0 || isNaN(data.costPrice))) {
      throw new Error('Cost price must be a non-negative number');
    }
    if (data.stock !== undefined && (typeof data.stock !== 'number' || data.stock < 0 || !Number.isInteger(data.stock))) {
      throw new Error('Stock quantity must be a non-negative integer');
    }

    // 4. Logistics / Shipping validation
    if (data.weight !== undefined && data.weight !== null && (typeof data.weight !== 'number' || data.weight < 0 || isNaN(data.weight))) {
      throw new Error('Product weight must be a non-negative number in kilograms');
    }
    if (data.dimensions) {
      const { length, width, height } = data.dimensions;
      if (length < 0 || width < 0 || height < 0) {
        throw new Error('Package dimensions must be non-negative numbers');
      }
    }
    if (data.hsCode && typeof data.hsCode === 'string') {
      const trimmedHs = data.hsCode.trim();
      if (trimmedHs.length > 0 && !/^[0-9.\-]{4,15}$/.test(trimmedHs)) {
        throw new Error('HS tariff code must contain 4-15 digits, dots, or hyphens (e.g. 8471.30.01)');
      }
    }

    // 5. Variants validation
    if (data.hasVariants && data.variants && data.variants.length > 0) {
      const seenSkus = new Set<string>();
      if (data.sku) seenSkus.add(data.sku.trim().toLowerCase());

      const allProducts = await this.loadAllProductsCached();

      for (let i = 0; i < data.variants.length; i++) {
        const v = data.variants[i];
        if (!v.id) v.id = `var_${uuidv4()}`;
        if (!v.sku || !v.sku.trim()) {
          throw new Error(`Variant #${i + 1} (${v.title || 'Untitled'}) must have a valid SKU`);
        }
        const skuLower = v.sku.trim().toLowerCase();
        if (seenSkus.has(skuLower)) {
          throw new Error(`Duplicate SKU "${v.sku}" detected among product variants`);
        }
        seenSkus.add(skuLower);

        // Check against other products and their variants
        for (const other of allProducts) {
          if (other.id === currentId) continue;
          if (other.sku && other.sku.trim().toLowerCase() === skuLower) {
            throw new Error(`Variant SKU "${v.sku}" conflicts with product "${other.name}"`);
          }
          if (other.variants) {
            for (const otherV of other.variants) {
              if (otherV.sku && otherV.sku.trim().toLowerCase() === skuLower) {
                throw new Error(`Variant SKU "${v.sku}" conflicts with variant in "${other.name}"`);
              }
            }
          }
        }

        if (typeof v.price !== 'number' || v.price < 0 || isNaN(v.price)) {
          throw new Error(`Variant "${v.title}" must have a non-negative price`);
        }
        if (typeof v.stock !== 'number' || v.stock < 0 || !Number.isInteger(v.stock)) {
          throw new Error(`Variant "${v.title}" must have a non-negative integer stock`);
        }
      }
    }
  }

  public attachLocations(product: Product): Product {
    if (!product.locations || product.locations.length === 0) {
      const total = product.stock || 0;
      const dxb = Math.floor(total * 0.6);
      const deira = Math.floor(total * 0.25);
      const auh = Math.max(0, total - dxb - deira);
      product.locations = [
        {
          locationId: 'loc_dxb_main',
          locationName: 'Dubai Logistics Hub (JAFZA)',
          city: 'Dubai',
          quantity: dxb,
          available: dxb,
          onHand: dxb,
          committed: 0,
          unavailable: 0,
        },
        {
          locationId: 'loc_deira_tech',
          locationName: 'Deira Showroom & Tech Center',
          city: 'Dubai',
          quantity: deira,
          available: deira,
          onHand: deira,
          committed: 0,
          unavailable: 0,
        },
        {
          locationId: 'loc_auh_hub',
          locationName: 'Abu Dhabi Regional Hub',
          city: 'Abu Dhabi',
          quantity: auh,
          available: auh,
          onHand: auh,
          committed: 0,
          unavailable: 0,
        },
      ];
    } else {
      product.locations = product.locations.map(loc => {
        const avail = loc.available !== undefined ? loc.available : loc.quantity;
        const comm = loc.committed || 0;
        const unavail = loc.unavailable || 0;
        const onHand = loc.onHand !== undefined ? loc.onHand : (avail + comm);
        return {
          ...loc,
          quantity: avail,
          available: avail,
          committed: comm,
          unavailable: unavail,
          onHand,
        };
      });
    }

    const threshold = product.lowStockThreshold || 5;
    product.stockStatus = product.stock === 0
      ? 'OUT_OF_STOCK'
      : (product.stock <= threshold ? 'LOW_STOCK' : 'IN_STOCK');

    return product;
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    const prod = await this.resolveExistingProduct(slug);
    return prod ? this.attachLocations(prod) : null;
  }

  async resolveExistingProduct(identifier: string): Promise<Product | null> {
    if (!identifier || typeof identifier !== 'string') return null;
    const clean = identifier.trim();
    if (!clean) return null;

    // 1. Direct ID lookup
    let prod = await productRepository.findById(clean);
    if (prod) return prod;

    // 2. Direct Slug lookup
    prod = await productRepository.findBySlug(clean);
    if (prod) return prod;

    // 3. Direct SKU lookup
    prod = await productRepository.findBySku(clean);
    if (prod) return prod;

    // 4. Decoded lookup (in case identifier is URL-encoded)
    let decoded = clean;
    try { decoded = decodeURIComponent(clean).trim(); } catch {}
    if (decoded && decoded !== clean) {
      prod = await productRepository.findById(decoded);
      if (prod) return prod;
      prod = await productRepository.findBySlug(decoded);
      if (prod) return prod;
      prod = await productRepository.findBySku(decoded);
      if (prod) return prod;
    }

    // 5. Normalized / slugified lookup (e.g. from name or hyphenated slug)
    const slugified = decoded.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (slugified && slugified !== clean && slugified !== decoded) {
      prod = await productRepository.findBySlug(slugified);
      if (prod) return prod;
    }

    // 6. Case-insensitive Name / Title / Partial Slug search across all catalog products
    const all = await this.loadAllProductsCached();
    const lowerDecoded = decoded.toLowerCase();
    const found = all.find(p => {
      const pName = (p.name || '').toLowerCase();
      const pTitle = ((p as any).title || '').toLowerCase();
      const pSlug = (p.slug || '').toLowerCase();
      const pSku = (p.sku || '').toLowerCase();
      return (
        pName === lowerDecoded ||
        pTitle === lowerDecoded ||
        (slugified && pSlug === slugified) ||
        pSku === lowerDecoded ||
        (pName.length > 5 && (pName.includes(lowerDecoded) || lowerDecoded.includes(pName)))
      );
    });

    return found || null;
  }

  async getProductById(id: string): Promise<Product | null> {
    const prod = await this.resolveExistingProduct(id);
    return prod ? this.attachLocations(prod) : null;
  }

  async createProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'slug'> & { slug?: string }): Promise<Product> {
    await this.validateProductData(data);

    const slug = (data.slug && data.slug.trim())
      ? data.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : data.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') + `-${Date.now().toString(36)}`;

    // Sanitize collections and tags
    const cleanTags = Array.isArray(data.tags)
      ? Array.from(new Set(data.tags.map(t => String(t).trim()).filter(Boolean)))
      : [];
    const cleanCollections = Array.isArray(data.collections)
      ? Array.from(new Set(data.collections.map(c => String(c).trim()).filter(Boolean)))
      : [];

    // Calculate aggregated stock if variants exist
    let computedStock = data.stock;
    if (data.hasVariants && data.variants && data.variants.length > 0) {
      computedStock = data.variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
    }

    const threshold = data.lowStockThreshold || 5;
    const stockStatus = computedStock === 0
      ? 'OUT_OF_STOCK'
      : (computedStock <= threshold ? 'LOW_STOCK' : 'IN_STOCK');

    const newProduct: Product = {
      ...data,
      id: `prod_${uuidv4()}`,
      slug,
      stock: computedStock,
      stockStatus,
      chargeTax: data.chargeTax !== false,
      isPhysical: data.isPhysical !== false,
      inventoryTracked: data.inventoryTracked !== false,
      allowBackorder: !!data.allowBackorder,
      rating: data.rating || 5.0,
      reviewCount: data.reviewCount || 0,
      reservedStock: data.reservedStock || 0,
      lowStockThreshold: threshold,
      isFeatured: !!data.isFeatured,
      isActive: data.isActive !== false,
      approvalStatus: data.approvalStatus || (data.sellerType === 'ADMIN' ? 'APPROVED' : 'PENDING_APPROVAL'),
      specifications: data.specifications || {},
      features: data.features || [],
      tags: cleanTags,
      collections: cleanCollections,
      images: data.images || [],
      thumbnail: (data.images && data.images.length > 0 && data.images[0]) || data.thumbnail || (data as any).primaryImage || '',
      primaryImage: (data.images && data.images.length > 0 && data.images[0]) || (data as any).primaryImage || data.thumbnail || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const created = await productRepository.create(newProduct);
    this.invalidateProductListCache();
    return created;
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    let existing = await this.resolveExistingProduct(id);
    if (!existing && updates.id) {
      existing = await this.resolveExistingProduct(updates.id);
    }
    if (!existing && updates.slug) {
      existing = await this.resolveExistingProduct(updates.slug);
    }
    if (!existing && (updates.name || (updates as any).title)) {
      existing = await this.resolveExistingProduct(updates.name || (updates as any).title || '');
    }
    if (!existing) {
      return null;
    }

    const targetId = existing.id;
    await this.validateProductData(updates, targetId);

    if (updates.tags && Array.isArray(updates.tags)) {
      updates.tags = Array.from(new Set(updates.tags.map(t => String(t).trim()).filter(Boolean)));
    }
    if (updates.collections && Array.isArray(updates.collections)) {
      updates.collections = Array.from(new Set(updates.collections.map(c => String(c).trim()).filter(Boolean)));
    }
    if (updates.hasVariants && updates.variants && updates.variants.length > 0) {
      updates.stock = updates.variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
    }
    const effectiveStock = updates.stock !== undefined ? updates.stock : existing?.stock;
    const effectiveThreshold = updates.lowStockThreshold !== undefined ? updates.lowStockThreshold : (existing?.lowStockThreshold || 5);
    if (effectiveStock !== undefined) {
      updates.stockStatus = effectiveStock === 0
        ? 'OUT_OF_STOCK'
        : (effectiveStock <= effectiveThreshold ? 'LOW_STOCK' : 'IN_STOCK');
    }

    const primaryImg =
      updates.primaryImage ||
      (updates.images && updates.images.length > 0 && updates.images[0]) ||
      updates.thumbnail ||
      (updates as any).image;
    if (primaryImg) {
      updates.primaryImage = primaryImg;
      updates.thumbnail = primaryImg;
      (updates as any).image = primaryImg;
      if (Array.isArray(updates.images)) {
        const cleanRest = updates.images.filter(x => x !== primaryImg);
        updates.images = [primaryImg, ...cleanRest];
      } else {
        updates.images = [primaryImg];
      }
    }

    updates.updatedAt = new Date().toISOString();

    const updated = await productRepository.update(targetId, updates);
    this.invalidateProductListCache();
    return updated;
  }

  async deleteProduct(id: string): Promise<boolean> {
    const product = (await productRepository.findById(id)) || (await productRepository.findBySlug(id)) || (await productRepository.findBySku(id));
    const targetId = product ? product.id : id;
    const deleted = await productRepository.delete(targetId);
    if (deleted) this.invalidateProductListCache();
    return deleted;
  }

  async setApprovalStatus(id: string, status: ProductApprovalStatus, rejectionReason?: string, adminUserId?: string): Promise<Product | null> {
    const product = (await productRepository.findById(id)) || (await productRepository.findBySlug(id)) || (await productRepository.findBySku(id));
    if (!product) return null;
    const targetId = product.id;

    const updated = await productRepository.update(targetId, {
      approvalStatus: status,
      rejectionReason: status === 'REJECTED' ? rejectionReason : undefined,
      isActive: status === 'APPROVED',
    });
    this.invalidateProductListCache();

    if (adminUserId) {
      const actingAdmin = await userRepository.findById(adminUserId);
      await auditService.log({
        userId: adminUserId,
        userEmail: actingAdmin?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        action: `PRODUCT_STATUS_${status}`,
        resource: 'products',
        resourceId: targetId,
        details: { status, rejectionReason, productName: product.name },
      });
    }

    return updated;
  }
}

export const productService = new ProductService();
