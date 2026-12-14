import type { Metadata } from 'next';
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_ALT,
  absoluteUrl,
} from './site-config';
import type { Product, Category, Brand } from '@/types';
import { getAuthenticProductImage, isPlaceholderImageUrl } from '@/lib/product-image-url';

/* ------------------------------------------------------------------ */
/* Text hygiene                                                        */
/* ------------------------------------------------------------------ */

/**
 * Collapses arbitrary stored text (spec tables with tabs/newlines,
 * marketing copy with markdown) into clean single-line prose suitable
 * for titles, descriptions and structured data. Never invents content.
 */
export function cleanSeoText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[#*_`>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Truncates at a word boundary so titles/descriptions never end
 * mid-word or mid-model-number. Model tokens are single whitespace-
 * separated words, so word-boundary truncation keeps them intact
 * whenever they fit.
 */
export function truncateAtWord(text: string, max: number): string {
  const clean = cleanSeoText(text);
  if (clean.length <= max) return clean;
  if (max <= 0) return '';
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  // Require at least 55% of the budget to survive the word-boundary cut,
  // otherwise hard-cut (very long single tokens such as model numbers).
  const cut = lastSpace >= Math.floor(max * 0.55) ? lastSpace : max;
  return clean.slice(0, cut).trim();
}

/**
 * Builds a title of the form "<name><suffix>" capped at `max` chars.
 * The name is truncated at a word boundary; the suffix (which carries
 * the location/brand intent) is always preserved in full.
 */
export function fitTitle(name: string, suffix: string, max = 60): string {
  const cleanName = cleanSeoText(name);
  const cleanSuffix = cleanSeoText(suffix);
  if (!cleanName) return cleanSuffix;
  const full = `${cleanName} ${cleanSuffix}`;
  if (full.length <= max) return full;
  const budget = max - cleanSuffix.length - 1;
  if (budget < 12) {
    // Suffix alone nearly fills the budget: keep the name's first words.
    return truncateAtWord(full, max);
  }
  return `${truncateAtWord(cleanName, budget)} ${cleanSuffix}`;
}

/**
 * Builds a meta description capped at `max` (default 160) characters,
 * preferring the primary text and appending genuine contextual
 * sentences supplied by the caller only while they fit.
 */
export function fitDescription(primary: string, extraSentences: string[] = [], max = 155): string {
  let result = truncateAtWord(primary, max);
  for (const sentence of extraSentences) {
    const clean = cleanSeoText(sentence);
    if (!clean) continue;
    const candidate = result ? `${result} ${clean}` : clean;
    if (candidate.length <= max) {
      result = candidate;
    } else if (result.length < 100) {
      // Floor avoidance: allow a word-boundary fit of the sentence
      // when the base text alone would be too thin (<100 chars).
      const fitted = truncateAtWord(candidate, max);
      if (fitted.length > result.length) result = fitted;
    }
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Generic page metadata                                               */
/* ------------------------------------------------------------------ */

export interface PageSeoInput {
  /** Complete final title text (rendered with Next's absolute title). */
  title: string;
  description: string;
  /** Site-relative canonical path, without query string unless intended. */
  canonicalPath: string;
  /** Open Graph / Twitter image (absolute or site-relative). */
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  type?: 'website' | 'article';
  indexing?: boolean;
  keywords?: string[];
}

/**
 * The one metadata builder every public page should use. Guarantees:
 * - exactly one title (absolute, so the root layout template never
 *   doubles the brand suffix),
 * - a self-consistent absolute canonical URL,
 * - complete Open Graph + Twitter card tags inside <head> (Next renders
 *   Metadata into <head> in server HTML, never the body),
 * - explicit robots directives (records follow for noindex pages).
 */
export function buildPageMetadata(input: PageSeoInput): Metadata {
  const title = cleanSeoText(input.title);
  const description = fitDescription(input.description);
  const canonical = absoluteUrl(input.canonicalPath);
  const imagePath = input.image || DEFAULT_OG_IMAGE_PATH;
  const image = imagePath.startsWith('http') ? imagePath : absoluteUrl(imagePath);
  const imageWidth = input.imageWidth ?? (input.image ? undefined : DEFAULT_OG_IMAGE_WIDTH);
  const imageHeight = input.imageHeight ?? (input.image ? undefined : DEFAULT_OG_IMAGE_HEIGHT);
  const imageAlt = input.imageAlt || DEFAULT_OG_IMAGE_ALT;
  const indexing = input.indexing !== false;

  return {
    title: { absolute: title },
    description,
    keywords: input.keywords,
    alternates: { canonical },
    robots: indexing
      ? { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } }
      : { index: false, follow: true, googleBot: { index: false, follow: true } },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale: 'en_AE',
      type: input.type || 'website',
      images: [{ url: image, width: imageWidth, height: imageHeight, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

/** Metadata for intentionally non-indexable utility pages (cart, account…). */
export function buildNoindexMetadata(title: string, description?: string): Metadata {
  const cleanTitle = cleanSeoText(title);
  const cleanDescription = description
    ? fitDescription(description)
    : 'This page is a NexTech Systems account or checkout utility and is not part of the public catalogue.';
  const image = absoluteUrl(DEFAULT_OG_IMAGE_PATH);
  return {
    title: { absolute: cleanTitle },
    description: cleanDescription,
    robots: { index: false, follow: false },
    // Page-specific social tags so utility sections don't all inherit the
    // same root OG/Twitter description (duplicate social meta warnings).
    openGraph: {
      title: cleanTitle,
      description: cleanDescription,
      siteName: SITE_NAME,
      locale: 'en_AE',
      type: 'website',
      images: [{ url: image, alt: DEFAULT_OG_IMAGE_ALT }],
    },
    twitter: {
      card: 'summary_large_image',
      title: cleanTitle,
      description: cleanDescription,
      images: [image],
    },
  };
}

/* ------------------------------------------------------------------ */
/* Product metadata                                                    */
/* ------------------------------------------------------------------ */

export interface ProductSeo {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
}

/**
 * Compact differentiator built from verified specification values, used
 * to keep titles unique when several catalogue records share one product
 * name (same model sold with different CPU/RAM/storage). Returns '' when
 * no usable spec exists — callers then fall back to the SKU for short
 * names. Never invents values: every token comes from the record.
 */
function productDifferentiator(product: Product): string {
  const specs = product.specifications || {};
  // Ranked lookup: keys like "RAM Capacity" must not win the storage slot
  // over "Storage Capacity". Higher score = more specific key wins.
  const findSpec = (scored: Array<{ re: RegExp; score: number }>): string => {
    let best = '';
    let bestScore = -1;
    for (const [key, value] of Object.entries(specs)) {
      if (typeof value !== 'string' || !cleanSeoText(value)) continue;
      const lowerKey = key.toLowerCase();
      for (const { re, score } of scored) {
        if (re.test(lowerKey) && score > bestScore) {
          best = cleanSeoText(value);
          bestScore = score;
        }
      }
    }
    return best;
  };

  const procRaw = findSpec([
    { re: /processor/, score: 2 },
    { re: /\bcpu\b/, score: 1 },
  ]);
  const procMatch = procRaw.match(
    /(ryzen\s*\d\s*\d{3,4}[a-z]*|i[3579]-\d+[a-z]*|ultra\s*\d[\s-]?\d+[a-z]*|xeon\s*[a-z0-9-]+|epyc\s*\d+|core\s*\d-\d+[a-z]*)/i
  );
  const proc = procMatch ? cleanSeoText(procMatch[1]) : '';

  const ramMatch = findSpec([
    { re: /(^|\|\s*| )ram(\s|$|\||capacity)/, score: 3 },
    { re: /\bram\b/, score: 2 },
    { re: /memory/, score: 1 },
  ]).match(/(\d+)\s*GB/i);
  const ram = ramMatch ? `${ramMatch[1]}GB` : '';

  const storageRaw = findSpec([
    { re: /storage/, score: 3 },
    { re: /\bssd\b|\bnvme\b/, score: 2 },
    { re: /\bhdd\b/, score: 2 },
    { re: /capacity/, score: 1 },
  ]);
  const storageMatch = storageRaw.match(/(\d+)\s*(TB|GB)/i);
  const storage = storageMatch
    ? `${storageMatch[1]}${storageMatch[2].toUpperCase()}${/ssd|nvme/i.test(storageRaw) ? ' SSD' : ''}`
    : '';

  const gpuMatch = findSpec([
    { re: /graphics|\bgpu\b/, score: 2 },
    { re: /video memory|vram/, score: 1 },
  ]).match(/(\d+)\s*GB/i);
  const gpuSize = gpuMatch ? `${gpuMatch[1]}GB` : '';

  const parts = proc && ram
    ? [proc, ram]
    : proc && storage
      ? [proc, storage]
      : ram && storage
        ? [ram, storage]
        : storage && gpuSize
          ? [storage, gpuSize]
          : [proc || ram || storage || gpuSize].filter(Boolean);
  // Dedupe (e.g. RAM and storage both resolving to "32GB") before joining.
  return truncateAtWord([...new Set(parts)].join(' · '), 24);
}

export interface ProductSeoOptions {
  /**
   * Set when another catalogue record shares this product's exact name:
   * the title then carries a compact verified spec differentiator (or SKU
   * for short spec-less names) so the variants don't collide. Unique-name
   * products keep the clean "<Name> Price in UAE | NexTech" form.
   */
  differentiate?: boolean;
}

/** Derives unique, database-backed SEO copy for one product. */
export function buildProductSeo(product: Product, options: ProductSeoOptions = {}): ProductSeo {
  const name = cleanSeoText(product.name || product.title);
  const brand = cleanSeoText(product.brandName);
  const category = cleanSeoText(product.categoryName);

  // Prefer <=60 chars, but never amputate a model-bearing product name
  // to hit an arbitrary pixel target: complete names up to 70 chars win.
  // Same-name catalogue variants are differentiated by a compact,
  // verified spec token (or the SKU for short spec-less names) whenever
  // the enriched title still fits the 70-char budget.
  const productSuffix = 'Price in UAE | NexTech';
  const differentiator = options.differentiate ? productDifferentiator(product) : '';
  const sku = cleanSeoText(product.sku);
  const skuSuffix =
    options.differentiate && !differentiator && sku && name.length <= 30 && !name.toUpperCase().includes(sku.toUpperCase())
      ? `(${sku})`
      : '';
  const enrichedBase = differentiator
    ? `${name} — ${differentiator}`
    : skuSuffix
      ? `${name} ${skuSuffix}`
      : name;
  let title: string;
  if (differentiator && `${enrichedBase} ${productSuffix}`.length <= 70) {
    title = `${enrichedBase} ${productSuffix}`;
  } else if (differentiator) {
    // Enriched title overflows: shorten the NAME (word-boundary) so the
    // differentiator always survives — it is what keeps same-name
    // variants unique. Target stays within the 70-char budget.
    const diffPart = ` — ${differentiator}`;
    const nameBudget = 70 - productSuffix.length - 1 - diffPart.length;
    title =
      nameBudget >= 10
        ? `${truncateAtWord(name, nameBudget)}${diffPart} ${productSuffix}`
        : `${name} ${productSuffix}`.length <= 70
          ? `${name} ${productSuffix}`
          : fitTitle(name, productSuffix, 60);
  } else {
    title =
      `${enrichedBase} ${productSuffix}`.length <= 70
        ? `${enrichedBase} ${productSuffix}`
        : `${name} ${productSuffix}`.length <= 70
          ? `${name} ${productSuffix}`
          : fitTitle(name, productSuffix, 60);
  }

  const contextual: string[] = [];
  if (brand && category) {
    contextual.push(`Buy this ${brand} ${category.toLowerCase()} online in Dubai, UAE at NexTech Systems.`);
  } else if (category) {
    contextual.push(`Buy this ${category.toLowerCase()} online in Dubai, UAE at NexTech Systems.`);
  } else if (brand) {
    contextual.push(`Buy this ${brand} product online in Dubai, UAE at NexTech Systems.`);
  } else {
    contextual.push('Buy computer hardware online in Dubai, UAE at NexTech Systems.');
  }
  if (product.sku) contextual.push(`SKU ${cleanSeoText(product.sku)}.`);

  const primary = cleanSeoText(product.shortDescription) || cleanSeoText(product.description);
  let description = fitDescription(primary, contextual, 155);
  if (description.length < 70) {
    // Thin source copy: fall back to a factual sentence built purely
    // from verified record fields (name, brand, category, SKU).
    const parts = [name, brand, category].filter(Boolean);
    const factual = parts.length
      ? `${parts.join(' - ')} available at NexTech Systems in Dubai, UAE.`
      : 'Computer hardware available at NexTech Systems in Dubai, UAE.';
    description = fitDescription(factual, contextual, 155);
  }

  const rawImage = getAuthenticProductImage(product);
  const image = rawImage && !isPlaceholderImageUrl(rawImage) ? rawImage : undefined;

  return {
    title,
    description,
    canonicalPath: `/products/${(product.slug || '').toLowerCase()}`,
    image,
  };
}

export function buildProductMetadata(product: Product, options: ProductSeoOptions = {}): Metadata {
  const seo = buildProductSeo(product, options);
  return buildPageMetadata({
    title: seo.title,
    description: seo.description,
    canonicalPath: seo.canonicalPath,
    image: seo.image,
    imageAlt: cleanSeoText(product.name),
    // Next's Metadata typing does not accept og:type "product" here;
    // the Product JSON-LD carries the commerce semantics instead.
    type: 'website',
  });
}

/* ------------------------------------------------------------------ */
/* Catalogue (category / brand / search / pagination) metadata         */
/* ------------------------------------------------------------------ */

export interface CatalogParams {
  category?: string;
  subCategory?: string;
  subType?: string;
  brand?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  inStock?: string;
  onSale?: string;
  sellerType?: string;
  minRating?: string;
  location?: string;
  socket?: string;
  featured?: string;
  sort?: string;
  page?: string;
}

export interface CatalogSeo {
  title: string;
  description: string;
  /** Site-relative canonical URL (normalized category/brand id + page). */
  canonicalPath: string;
  indexing: boolean;
  h1: string;
  intro: string | null;
  isSearch: boolean;
}

/**
 * Deliberate indexation strategy for the faceted catalogue:
 *
 * INDEXABLE (self-referencing canonical):
 *   - /products and its paginated pages (?page=N keeps its own canonical;
 *     never canonicalized to page 1, which would hide listings)
 *   - a single category filter (?category=<id>, canonicalized to the
 *     category id form so slug/id variants converge), optionally paginated
 *   - a single brand filter (?brand=<id>), optionally paginated
 *
 * NOINDEX,FOLLOW (canonical to the clean parent landing page):
 *   - internal search (?search=) — utility, not landing content
 *   - non-default sorts (?sort=price_asc …) — same inventory, reordered
 *   - price/stock/sale/seller/rating/location/socket/featured filters
 *   - category+brand and sub-category combinations — thin permutations
 *     that would multiply crawlable duplicates without unique content
 *
 * Tracking/campaign parameters are stripped from every canonical.
 */
export function resolveCatalogSeo(
  params: CatalogParams,
  categories: Category[],
  brands: Brand[],
  counts?: { categoryCount?: number; brandCount?: number }
): CatalogSeo {
  const page = Math.max(1, Number.parseInt(params.page || '1', 10) || 1);
  const pageSuffix = page > 1 ? `Page ${page} | ` : '';

  const category = params.category
    ? categories.find(
        (c) =>
          c.id.toLowerCase() === params.category!.toLowerCase() ||
          c.slug.toLowerCase() === params.category!.toLowerCase()
      )
    : undefined;
  const brand = params.brand
    ? brands.find(
        (b) =>
          b.id.toLowerCase() === params.brand!.toLowerCase() ||
          b.slug.toLowerCase() === params.brand!.toLowerCase() ||
          b.name.toLowerCase() === params.brand!.toLowerCase()
      )
    : undefined;

  const has = (v?: string) => Boolean(v && String(v).trim() !== '' && String(v) !== 'undefined');
  const subCategory = params.subCategory || params.subType;
  const isSearch = has(params.search);
  const hasFacets =
    has(params.minPrice) || has(params.maxPrice) || has(params.inStock) || has(params.onSale) ||
    has(params.sellerType) || has(params.minRating) || has(params.location) || has(params.socket) ||
    has(params.featured);
  const sort = (params.sort || '').toLowerCase();
  const hasNonDefaultSort = has(sort) && sort !== 'newest' && sort !== 'featured';

  const onlyCategory = Boolean(category && !brand && !subCategory && !isSearch && !hasFacets && !hasNonDefaultSort);
  const onlyBrand = Boolean(brand && !category && !subCategory && !isSearch && !hasFacets && !hasNonDefaultSort);
  const baseCatalogue = !category && !brand && !subCategory && !isSearch && !hasFacets && !hasNonDefaultSort;

  const indexing = onlyCategory || onlyBrand || baseCatalogue;

  let canonicalPath: string;
  if (onlyCategory && category) {
    canonicalPath = `/products?category=${encodeURIComponent(category.slug || category.id)}${page > 1 ? `&page=${page}` : ''}`;
  } else if (onlyBrand && brand) {
    canonicalPath = `/products?brand=${encodeURIComponent(brand.slug || brand.id)}${page > 1 ? `&page=${page}` : ''}`;
  } else if (category && !brand) {
    canonicalPath = `/products?category=${encodeURIComponent(category.slug || category.id)}${page > 1 ? `&page=${page}` : ''}`;
  } else if (brand && !category) {
    canonicalPath = `/products?brand=${encodeURIComponent(brand.slug || brand.id)}${page > 1 ? `&page=${page}` : ''}`;
  } else {
    canonicalPath = `/products${page > 1 && !isSearch ? `?page=${page}` : ''}`;
  }

  // ---- Title / H1 / description per landing-page type ----
  let title: string;
  let h1: string;
  let description: string;
  let intro: string | null = null;

  if (isSearch) {
    const query = cleanSeoText(params.search);
    h1 = `Search results for "${query}"`;
    title = fitTitle(`Search: ${query}`, '| NexTech Systems', 60);
    description = fitDescription(
      `Search results for "${query}" at NexTech Systems. Browse matching computer hardware, components and accessories in Dubai, UAE.`
    );
  } else if (category && brand) {
    h1 = `${brand.name} ${category.name}`;
    title = fitTitle(`${brand.name} ${category.name}`, 'UAE | NexTech Systems', 60);
    description = fitDescription(
      cleanSeoText(category.description) ||
        `Browse ${brand.name} ${category.name.toLowerCase()} at NexTech Systems in Dubai, UAE.`
    );
  } else if (category) {
    h1 = category.name;
    title = fitTitle(category.name, 'in Dubai, UAE | NexTech Systems', 60);
    const count = counts?.categoryCount;
    const countText = count && count > 0 ? ` Browse ${count} products` : ' Browse products';
    description = fitDescription(
      cleanSeoText(category.description) ||
        `${countText} in ${category.name} at NexTech Systems in Dubai, UAE.`,
      [`${countText} with UAE warranty options and delivery across the Emirates.`]
    );
    intro = cleanSeoText(category.description) || null;
  } else if (brand) {
    h1 = `${brand.name} Products`;
    title = fitTitle(`${brand.name} Products`, 'in UAE | NexTech Systems', 60);
    const count = counts?.brandCount;
    const countText = count && count > 0 ? `${count} products` : 'products';
    description = fitDescription(
      cleanSeoText(brand.description) ||
        `Shop ${countText} from ${brand.name} at NexTech Systems in Dubai, UAE.`,
      [`Genuine ${brand.name} hardware sourced for UAE businesses and builders.`]
    );
    intro = cleanSeoText(brand.description) || null;
  } else {
    h1 = 'Computer Hardware & Components';
    title = page > 1
      ? fitTitle('Computer Hardware & Components', `Page ${page} | NexTech Systems`, 60)
      : 'Computer Hardware Store in UAE | NexTech Systems';
    description = fitDescription(
      'Browse computer hardware, laptops, CPUs, GPUs, servers, storage and networking equipment in Dubai, UAE at NexTech Systems.',
      [page > 1 ? `Page ${page} of the NexTech Systems catalogue.` : undefined].filter(Boolean) as string[]
    );
  }

  if (page > 1 && !isSearch && (onlyCategory || onlyBrand)) {
    title = `${pageSuffix}${title}`.length <= 65 ? `${pageSuffix}${title}` : title;
  }
  if (page > 1 && baseCatalogue) {
    // Title already carries the page number via fitTitle above.
  }

  // Paginated landings keep a self-canonical; make their H1 unique too
  // (otherwise every page of a category shares one duplicate H1).
  if (page > 1 && !isSearch) {
    h1 = `${h1} — Page ${page}`;
  }

  return { title, description, canonicalPath, indexing, h1, intro, isSearch };
}

export function buildCatalogMetadata(seo: CatalogSeo): Metadata {
  return buildPageMetadata({
    title: seo.title,
    description: seo.description,
    canonicalPath: seo.canonicalPath,
    indexing: seo.indexing,
  });
}

/* ------------------------------------------------------------------ */
/* Static informational pages                                          */
/* ------------------------------------------------------------------ */

export function buildStaticPageMetadata(input: {
  title: string;
  description: string;
  canonicalPath: string;
  keywords?: string[];
}): Metadata {
  // Accept titles with or without the brand suffix; emit exactly one.
  const bareTitle = cleanSeoText(input.title).replace(/\s*\|\s*NexTech Systems\s*$/i, '');
  return buildPageMetadata({
    title: fitTitle(bareTitle, '| NexTech Systems', 60),
    description: input.description,
    canonicalPath: input.canonicalPath,
    keywords: input.keywords,
  });
}

export const HOME_SEO = {
  title: 'Computer Hardware Store in Dubai | NexTech Systems',
  description:
    'Buy laptops, CPUs, GPUs, servers, storage and networking gear in Dubai, UAE. Enterprise hardware at NexTech Systems with GCC delivery.',
  canonicalPath: '/',
};
