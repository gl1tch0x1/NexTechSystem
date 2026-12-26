import { Product, Category, Brand } from '@/types';
import { matchesCategoryFilter, getProductDisplayPriority } from './category-match';
import { productMatchesAdvancedFilters } from './catalog-filters';

export { matchesCategoryFilter, getProductDisplayPriority } from './category-match';
import productsData from '@/data/products.json';
import categoriesData from '@/data/categories.json';
import brandsData from '@/data/brands.json';

const rawProducts = (productsData as unknown as Product[]) || [];
let catalogProductsStore: Product[] = [...rawProducts];
let lastCatalogMtime = 0;
/** Throttles disk-stat syncs (blocking fs calls) to at most every 2s per process. */
let lastSyncCheckAt = 0;
/** Memoized sorted catalogue, recomputed only when the source file changes. */
let sortedCatalogCache: { mtime: number; data: Product[] } | null = null;
const rawCategories = (categoriesData as unknown as Category[]) || [];
const rawBrands = (brandsData as unknown as Brand[]) || [];

/**
 * Synchronizes catalogProductsStore directly with verified data file on disk if modified.
 * Avoids TOCTOU race conditions (CWE-367 / js/file-system-race) by using file descriptors.
 */
function syncCatalogStoreFromDisk(): void {
  if (typeof window === 'undefined') {
    const now = Date.now();
    if (now - lastSyncCheckAt < 2000) return;
    lastSyncCheckAt = now;
    try {
      const fs = require('fs');
      const path = require('path');
      const candidatePaths = [
        // Runtime catalog cache kept OUTSIDE the Next.js module graph so that
        // reads/writes never trigger Turbopack rebuilds and dev page reloads.
        path.resolve(process.cwd(), '.next', 'cache', 'catalog', 'products.json'),
        path.resolve(process.cwd(), 'frontend', 'data', 'products.json'),
        path.resolve(process.cwd(), 'data', 'products.json'),
        path.resolve(process.cwd(), 'backend', 'data_store', 'products.json'),
        path.resolve(process.cwd(), '..', 'backend', 'data_store', 'products.json'),
      ];
      // Last-writer-wins: select the newest candidate so both backend store
      // updates and local fallback edits are observed regardless of order.
      let newestPath: string | null = null;
      let newestMtime = lastCatalogMtime;
      for (const p of candidatePaths) {
        let fd: number | null = null;
        try {
          fd = fs.openSync(/*turbopackIgnore: true*/ p, 'r');
          const stat = fs.fstatSync(fd);
          if (stat.mtimeMs > newestMtime) {
            newestMtime = stat.mtimeMs;
            newestPath = p;
          }
        } catch {
          // File does not exist or unreadable; continue to next path
        } finally {
          if (fd !== null) {
            try { fs.closeSync(fd); } catch {}
          }
        }
      }
      if (newestPath) {
        let readFd: number | null = null;
        try {
          readFd = fs.openSync(/*turbopackIgnore: true*/ newestPath, 'r');
          const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ readFd, 'utf8'));
          if (Array.isArray(parsed) && parsed.length > 0) {
            catalogProductsStore = parsed;
            lastCatalogMtime = newestMtime;
          }
        } catch {
          // Corrupt or unreadable file; keep the current in-memory store
        } finally {
          if (readFd !== null) {
            try { fs.closeSync(readFd); } catch {}
          }
        }
      }
    } catch {
      // Non-fatal if filesystem is restricted
    }
  }
}

export function getSortedCatalog(): Product[] {
  syncCatalogStoreFromDisk();
  if (sortedCatalogCache && sortedCatalogCache.mtime === lastCatalogMtime) {
    return [...sortedCatalogCache.data];
  }
  const unique = new Map<string, Product>();
  for (const product of catalogProductsStore) {
    const identity = product.id?.trim() || product.sku?.trim() || product.slug?.trim();
    if (!identity) continue;
    if (!unique.has(identity)) unique.set(identity, product);
  }
  const sorted = [...unique.values()].sort((a, b) => {
    const featA = a.isFeatured ? 1 : 0;
    const featB = b.isFeatured ? 1 : 0;
    if (featB !== featA) return featB - featA;

    const prioA = getProductDisplayPriority(a);
    const prioB = getProductDisplayPriority(b);
    if (prioB !== prioA) return prioB - prioA;

    return 0;
  });
  sortedCatalogCache = { mtime: lastCatalogMtime, data: sorted };
  return [...sorted];
}

export function getAllCatalogProducts(): Product[] {
  return getSortedCatalog();
}

export function getCatalogCategories(): Category[] {
  return rawCategories;
}

export function getCatalogBrands(): Brand[] {
  return rawBrands;
}

export function getCatalogProductBySlug(slug: string): Product | null {
  if (!slug) return null;
  syncCatalogStoreFromDisk();
  const clean = slug.toLowerCase().trim();
  let decoded = clean;
  try { decoded = decodeURIComponent(slug).toLowerCase().trim(); } catch {}
  const slugified = decoded.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const normalizeForCompare = (v?: string) =>
    (v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  return (
    catalogProductsStore.find(
      p =>
        p.slug?.toLowerCase() === clean ||
        p.slug?.toLowerCase() === decoded ||
        (slugified && p.slug?.toLowerCase() === slugified) ||
        (slugified && normalizeForCompare(p.slug) === slugified) ||
        p.id?.toLowerCase() === clean ||
        p.id?.toLowerCase() === decoded ||
        p.sku?.toLowerCase() === clean ||
        p.sku?.toLowerCase() === decoded ||
        p.name?.toLowerCase() === clean ||
        p.name?.toLowerCase() === decoded ||
        p.title?.toLowerCase() === clean ||
        p.title?.toLowerCase() === decoded
    ) || null
  );
}

function persistCatalogToFile(): void {
  try {
    if (typeof window === 'undefined') {
      const fs = require('fs');
      const path = require('path');
      // Persist ONLY outside the Next.js source tree. Files inside the project
      // (notably frontend/data/products.json) are part of the Turbopack module
      // graph — writing them at runtime rebuilds the app and reloads every open
      // page in dev, producing a continuous "site is reloading" loop.
      const targetPaths = [
        path.resolve(process.cwd(), '.next', 'cache', 'catalog', 'products.json'),
        path.resolve(process.cwd(), 'backend', 'data_store', 'products.json'),
        path.resolve(process.cwd(), '..', 'backend', 'data_store', 'products.json'),
        path.resolve(process.cwd(), 'data_store', 'products.json'),
        path.resolve(process.cwd(), '..', 'data_store', 'products.json'),
      ];
      const dataBuf = Buffer.from(JSON.stringify(catalogProductsStore, null, 2), 'utf8');
      for (const p of targetPaths) {
        let fd: number | null = null;
        try {
          const isRuntimeCache = p.indexOf(`${path.sep}.next${path.sep}`) !== -1;
          if (isRuntimeCache) {
            // Runtime cache is created on first write; it is not a source file.
            fs.mkdirSync(path.dirname(p), { recursive: true });
            fd = fs.openSync(/*turbopackIgnore: true*/ p, 'w');
          } else {
            // Open with 'r+' which atomically requires the file to exist, avoiding TOCTOU race conditions (CWE-367 / js/file-system-race)
            fd = fs.openSync(/*turbopackIgnore: true*/ p, 'r+');
            fs.ftruncateSync(fd, 0);
          }
          fs.writeSync(fd, dataBuf, 0, dataBuf.length, 0);
        } catch {
          // Path does not exist or is not accessible in current environment; proceed
        } finally {
          if (fd !== null) {
            try {
              fs.closeSync(fd);
            } catch {
              // Ignore descriptor close errors
            }
          }
        }
      }
      lastCatalogMtime = Date.now();
    }
  } catch {
    // Non-fatal if serverless filesystem is read-only
  }
}

export function deleteCatalogProduct(id: string, options: { persist?: boolean } = {}): boolean {
  if (!id) return false;
  syncCatalogStoreFromDisk();
  const cleanId = id.trim().toLowerCase();
  let decodedId = cleanId;
  try { decodedId = decodeURIComponent(id).trim().toLowerCase(); } catch {}
  const slugifiedId = decodedId.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const initialLength = catalogProductsStore.length;
  catalogProductsStore = catalogProductsStore.filter(p => {
    const pId = p.id?.toLowerCase() || '';
    const pSlug = p.slug?.toLowerCase() || '';
    const pSku = p.sku?.toLowerCase() || '';

    if (cleanId && (pId === cleanId || pSlug === cleanId || pSku === cleanId)) return false;
    if (decodedId && (pId === decodedId || pSlug === decodedId || pSku === decodedId)) return false;
    if (slugifiedId && (pSlug === slugifiedId || pId === slugifiedId)) return false;

    return true;
  });

  const deleted = catalogProductsStore.length < initialLength;
  if (deleted && options.persist !== false) {
    persistCatalogToFile();
  }
  return deleted;
}

export function updateCatalogProduct(
  id: string,
  updates: Partial<Product> & { status?: string },
  options: { persist?: boolean } = {}
): Product | null {
  if (!id && !updates.id && !updates.slug && !updates.name && !updates.title && !updates.sku) return null;
  syncCatalogStoreFromDisk();
  const cleanId = (id || '').trim().toLowerCase();
  let decodedId = cleanId;
  try { decodedId = decodeURIComponent(id || '').trim().toLowerCase(); } catch {}
  const slugifiedId = decodedId.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  // Normalize status / approvalStatus
  const rawStatus = (updates.status || updates.approvalStatus || '').toUpperCase();
  if (rawStatus === 'APPROVED' || rawStatus === 'ACTIVE') {
    updates.approvalStatus = 'APPROVED';
    updates.status = 'ACTIVE';
    updates.isActive = true;
  } else if (rawStatus === 'REJECTED') {
    updates.approvalStatus = 'REJECTED';
    updates.status = 'ARCHIVED';
    updates.isActive = false;
  } else if (rawStatus === 'PENDING' || rawStatus === 'PENDING_APPROVAL') {
    updates.approvalStatus = 'PENDING_APPROVAL';
    updates.status = 'DRAFT';
    updates.isActive = false;
  }

  const updateId = (updates.id || '').trim().toLowerCase();
  const updateSlug = (updates.slug || '').trim().toLowerCase();
  const updateSku = (updates.sku || '').trim().toLowerCase();
  const updateName = (updates.name || updates.title || '').trim().toLowerCase();

  const idx = catalogProductsStore.findIndex(p => {
    const pId = p.id?.toLowerCase() || '';
    const pSlug = p.slug?.toLowerCase() || '';
    const pSku = p.sku?.toLowerCase() || '';
    const pName = p.name?.toLowerCase() || '';
    const pTitle = p.title?.toLowerCase() || '';

    // Match by ID, slug, sku, name against id parameter
    if (cleanId && (pId === cleanId || pSlug === cleanId || pSku === cleanId || pName === cleanId || pTitle === cleanId)) return true;
    if (decodedId && (pId === decodedId || pSlug === decodedId || pSku === decodedId || pName === decodedId || pTitle === decodedId)) return true;
    if (slugifiedId && (pSlug === slugifiedId || pId === slugifiedId)) return true;

    // Match by updates payload properties
    if (updateId && pId === updateId) return true;
    if (updateSlug && (pSlug === updateSlug || pId === updateSlug)) return true;
    if (updateSku && pSku === updateSku) return true;
    if (updateName && (pName === updateName || pTitle === updateName)) return true;

    return false;
  });

  const primaryImg =
    (updates.images && updates.images.length > 0 && updates.images[0]) ||
    updates.primaryImage ||
    updates.thumbnail ||
    (updates as any).image ||
    '';

  if (idx === -1) {
    if (updates.name || updates.title) {
      const newImages = updates.images && updates.images.length > 0
        ? updates.images
        : (primaryImg ? [primaryImg] : []);
      const newProd = {
        id: updates.id || `prod_${Date.now()}`,
        slug:
          updates.slug ||
          (updates.name || updates.title || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-'),
        name: updates.name || updates.title || '',
        price: updates.price || 0,
        ...updates,
        primaryImage: primaryImg || (updates as any).primaryImage || '',
        thumbnail: primaryImg || (updates as any).thumbnail || '',
        images: newImages,
        updatedAt: new Date().toISOString(),
      } as Product;
      catalogProductsStore.unshift(newProd);
      if (options.persist !== false) persistCatalogToFile();
      return newProd;
    }
    return null;
  }

  const existing = catalogProductsStore[idx];
  const finalPrimaryImg =
    primaryImg ||
    (existing.images && existing.images.length > 0 && existing.images[0]) ||
    existing.primaryImage ||
    existing.thumbnail ||
    (existing as any).image ||
    '';

  const finalImages =
    updates.images !== undefined && Array.isArray(updates.images)
      ? (finalPrimaryImg ? [finalPrimaryImg, ...updates.images.filter(x => x !== finalPrimaryImg)] : updates.images)
      : (existing.images && existing.images.length > 0
        ? existing.images
        : (finalPrimaryImg ? [finalPrimaryImg] : []));

  const updated: Product = {
    ...existing,
    ...updates,
    title: updates.title || updates.name || existing.title || existing.name || '',
    name: updates.name || updates.title || existing.name || existing.title || '',
    primaryImage: finalPrimaryImg,
    thumbnail: finalPrimaryImg,
    image: finalPrimaryImg,
    images: finalImages,
    updatedAt: new Date().toISOString(),
  };

  catalogProductsStore[idx] = updated;
  if (options.persist !== false) persistCatalogToFile();

  return updated;
}

export interface CatalogFilterOptions {
  category?: string;
  subCategory?: string;
  brand?: string;
  search?: string;
  minPrice?: number | string;
  maxPrice?: number | string;
  inStock?: boolean | string;
  onSale?: boolean | string;
  sellerType?: string;
  featured?: boolean | string;
  sort?: string;
  status?: string;
  page?: number | string;
  limit?: number | string;
  [key: string]: string | number | boolean | undefined;
}

export interface CatalogFilterResult {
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
}

export function filterCatalogProducts(options: CatalogFilterOptions = {}): CatalogFilterResult {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Number(options.limit) || 10);

  const q = options.search ? String(options.search).toLowerCase().trim() : '';
  const categoryFilter = options.category ? String(options.category).toLowerCase().trim() : '';
  const brandFilter = options.brand ? String(options.brand).toLowerCase().trim() : '';
  const minPrice = options.minPrice !== undefined && options.minPrice !== '' ? Number(options.minPrice) : null;
  const maxPrice = options.maxPrice !== undefined && options.maxPrice !== '' ? Number(options.maxPrice) : null;
  const inStockOnly = options.inStock === true || options.inStock === 'true' || options.inStock === '1';
  const onSaleOnly = options.onSale === true || options.onSale === 'true' || options.onSale === '1';
  const featuredOnly = options.featured === true || options.featured === 'true' || options.featured === '1';
  const sellerTypeFilter = options.sellerType ? String(options.sellerType).toUpperCase().trim() : '';

  const advancedParams = new URLSearchParams();
  for (const [k, v] of Object.entries(options)) {
    if (v === undefined || v === null || v === '') continue;
    advancedParams.set(k, String(v));
  }

  let filtered = getSortedCatalog().filter(p => {
    if (featuredOnly && !p.isFeatured) return false;
    if (inStockOnly && (p.stock || 0) <= 0) return false;
    if (onSaleOnly) {
      const hasDiscount = (p.salePrice && p.salePrice < p.price) || (p.compareAtPrice && p.compareAtPrice > p.price);
      if (!hasDiscount) return false;
    }
    if (sellerTypeFilter && (p.sellerType || 'ADMIN').toUpperCase() !== sellerTypeFilter) return false;

    // Sub-Category / Use-Case precision filtering
    if (options.subCategory) {
      const sub = options.subCategory.toLowerCase().trim();
      const name = (p.name || p.title || '').toLowerCase();
      const cat = (p.categoryName || '').toLowerCase();

      let matchesSub = false;
      if (sub === 'gaming') {
        matchesSub =
          cat.includes('gaming') ||
          name.includes('alienware') ||
          name.includes('omen') ||
          name.includes('rog') ||
          name.includes('legion') ||
          name.includes('katana') ||
          name.includes('nitro') ||
          name.includes('predator') ||
          name.includes('vector') ||
          name.includes('tuf') ||
          name.includes('cyborg') ||
          name.includes('loq');
      } else if (sub === 'work' || sub === 'professional') {
        matchesSub =
          name.includes('thinkpad') ||
          name.includes('latitude') ||
          name.includes('expertbook') ||
          name.includes('probook') ||
          name.includes('elitebook') ||
          name.includes('macbook') ||
          name.includes('precision') ||
          name.includes('zbook') ||
          name.includes('xps') ||
          name.includes('commercial');
      } else if (sub === 'basics' || sub === 'everyday') {
        matchesSub =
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
          name.includes('chromebook');
      } else if (sub === 'nvme' || sub === 'ssd') {
        matchesSub =
          name.includes('nvme') ||
          name.includes('m.2') ||
          name.includes('ssd') ||
          name.includes('firecuda') ||
          name.includes('crucial');
      } else if (sub === 'hdd') {
        matchesSub =
          name.includes('hdd') ||
          name.includes('wd blue') ||
          name.includes('3.5') ||
          name.includes('2.5') ||
          name.includes('hard drive');
      } else if (sub === 'flash') {
        matchesSub =
          name.includes('adata') ||
          name.includes('docking') ||
          name.includes('flash') ||
          name.includes('bracket') ||
          name.includes('enclosure');
      } else if (sub === 'aio') {
        matchesSub =
          cat.includes('all-in-one') ||
          name.includes('all in one') ||
          name.includes('aio') ||
          name.includes('ideacentre');
      } else if (sub === 'desktop' || sub === 'tower') {
        matchesSub =
          cat.includes('desktop') ||
          name.includes('desktop') ||
          name.includes('tower') ||
          name.includes('axc');
      } else if (sub === 'cpu') {
        matchesSub =
          name.includes('cpu') ||
          name.includes('processor') ||
          name.includes('intel core') ||
          name.includes('i9-') ||
          name.includes('ryzen');
      } else if (sub === 'ram') {
        matchesSub =
          name.includes('ram') ||
          name.includes('ddr5') ||
          name.includes('ddr4') ||
          name.includes('ddr3') ||
          name.includes('ddr2') ||
          name.includes('sodimm');
      } else if (sub === 'network' || sub === 'switch') {
        matchesSub =
          name.includes('switch') ||
          name.includes('poe') ||
          cat.includes('network') ||
          name.includes('cisco') ||
          name.includes('aruba') ||
          name.includes('fortinet') ||
          name.includes('ubiquiti');
      } else if (sub === 'gaming_monitor' || sub === 'gaming-display') {
        matchesSub =
          cat.includes('monitor') &&
          (name.includes('gaming') || name.includes('144hz') || name.includes('165hz') || name.includes('240hz') || name.includes('curved') || name.includes('predator') || name.includes('nitro'));
      } else if (sub === 'pro_monitor' || sub === 'work-display') {
        matchesSub =
          cat.includes('monitor') &&
          !name.includes('gaming') && !name.includes('144hz') && !name.includes('165hz');
      }

      if (!matchesSub) return false;
    }

    // Status filter (for Admin & Vendor views)
    if (options.status && options.status !== 'ALL') {
      const targetStatus = options.status.toUpperCase();
      if (targetStatus === 'APPROVED') {
        if (p.approvalStatus !== 'APPROVED' && p.approvalStatus !== 'ACTIVE') return false;
      } else if (targetStatus === 'PENDING' || targetStatus === 'PENDING_APPROVAL') {
        if (p.approvalStatus !== 'PENDING_APPROVAL') return false;
      } else if (targetStatus === 'REJECTED') {
        if (p.approvalStatus !== 'REJECTED') return false;
      } else if (targetStatus === 'LOW_STOCK') {
        if ((p.stock || 0) > (p.lowStockThreshold || 5)) return false;
      }
    }

    const price = p.salePrice || p.price || 0;
    if (minPrice !== null && !isNaN(minPrice) && price < minPrice) return false;
    if (maxPrice !== null && !isNaN(maxPrice) && price > maxPrice) return false;

    if (categoryFilter) {
      if (!matchesCategoryFilter(p, categoryFilter)) return false;
    }

    if (brandFilter) {
      const matchBrand =
        p.brandId?.toLowerCase() === brandFilter ||
        p.brandName?.toLowerCase() === brandFilter ||
        p.brandName?.toLowerCase().includes(brandFilter);
      if (!matchBrand) return false;
    }

    if (q) {
      const name = (p.name || '').toLowerCase();
      const sku = (p.sku || '').toLowerCase();
      const bName = (p.brandName || '').toLowerCase();
      const cName = (p.categoryName || '').toLowerCase();
      const desc = (p.description || '').toLowerCase();
      const match =
        name.includes(q) ||
        sku.includes(q) ||
        bName.includes(q) ||
        cName.includes(q) ||
        desc.includes(q);
      if (!match) return false;
    }

    // Advanced spec/attribute filters (600+ options across groups)
    if (!productMatchesAdvancedFilters(p, advancedParams)) return false;

    return true;
  });

  // Sorting
  const sort = (options.sort || 'featured').toLowerCase();
  filtered = [...filtered].sort((a, b) => {
    const priceA = a.salePrice || a.price || 0;
    const priceB = b.salePrice || b.price || 0;

    if (sort === 'price_asc' || sort === 'price-asc') return priceA - priceB;
    if (sort === 'price_desc' || sort === 'price-desc') return priceB - priceA;
    if (sort === 'stock_desc' || sort === 'stock-desc') return (b.stock || 0) - (a.stock || 0);
    if (sort === 'stock_asc' || sort === 'stock-asc') return (a.stock || 0) - (b.stock || 0);
    if (sort === 'name_asc' || sort === 'name-asc') return (a.name || a.title || '').localeCompare(b.name || b.title || '');
    if (sort === 'newest') {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA;
    }

    // Default 'featured': Laptops & systems first, featured first
    const featA = a.isFeatured ? 1 : 0;
    const featB = b.isFeatured ? 1 : 0;
    if (featB !== featA) return featB - featA;

    const prioA = getProductDisplayPriority(a);
    const prioB = getProductDisplayPriority(b);
    if (prioB !== prioA) return prioB - prioA;

    return 0;
  });

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const pagedProducts = filtered.slice(startIndex, startIndex + limit);

  // Calculate facets
  const catCounts: Record<string, number> = {};
  const brandCounts: Record<string, number> = {};
  let minP = Infinity;
  let maxP = -Infinity;

  for (const p of catalogProductsStore) {
    if (p.categoryId) catCounts[p.categoryId] = (catCounts[p.categoryId] || 0) + 1;
    if (p.brandId) brandCounts[p.brandId] = (brandCounts[p.brandId] || 0) + 1;
    const pPrice = p.salePrice || p.price || 0;
    if (pPrice < minP) minP = pPrice;
    if (pPrice > maxP) maxP = pPrice;
  }

  const categoryFacets = rawCategories.map(c => {
    const matchedCount = catalogProductsStore.filter(p => matchesCategoryFilter(p, c.id)).length;
    return {
      id: c.id,
      name: c.name,
      count: matchedCount > 0 ? matchedCount : (catCounts[c.id] || c.productCount || 0),
    };
  });

  const brandFacets = rawBrands.map(b => ({
    id: b.id,
    name: b.name,
    count: brandCounts[b.id] || 0,
  }));

  return {
    products: pagedProducts,
    total,
    page,
    limit,
    totalPages,
    facets: {
      categories: categoryFacets,
      brands: brandFacets,
      priceRange: {
        min: minP === Infinity ? 0 : minP,
        max: maxP === -Infinity ? 50000 : maxP,
      },
    },
  };
}
