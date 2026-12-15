# NexTech Systems — Technical SEO Implementation Report

Date: 2026-12-14 · Scope: existing Next.js storefront (no redesign, no URL-scheme change for
categories/brands, no backend/API changes). Canonical host: `https://www.nextechsystem.com`
(overridable via `NEXT_PUBLIC_SITE_URL`; localhost overrides are rejected in production).

## A. Repository audit (before changes)

- **Stack:** monorepo — `frontend` Next.js **16.4.6** (App Router, React 19, Turbopack),
  `backend` Node/Express API (untouched). Frontend data flows server-side from
  `/api/products*` with a bundled catalogue fallback (`frontend/data/*.json`, 310 products,
  18 categories, 53 brands) via `lib/catalog-service.ts`.
- **Rendering:** product/category/home pages are server-rendered on demand (`ƒ`),
  informational pages static (`○`). Server HTML is complete (no JS-only content), but
  **dynamic product metadata was streamed outside `<head>`** (Next streaming metadata) —
  the root cause of the audit's "title/description/OG outside head: 114 URLs".
- **Pre-existing SEO state:** only the product page had `generateMetadata` (and it double-
  appended the brand via the root template, used the wrong domain `nextechsystems.ae` in
  JSON-LD, invented `mpn = sku`, a fixed `priceValidUntil`, and fake aggregate ratings).
  The catalogue page had **no metadata at all** (every filter/search/pagination URL inherited
  one duplicate title/description), **no canonical anywhere**, **no sitemap, no robots.txt**,
  and `metadataBase` fell back to `http://localhost:3000` because `NEXT_PUBLIC_SITE_URL`
  is unset — the source of the audit's localhost links and wrong-domain URLs.
- **Headings:** catalogue H1 was the same hardcoded string on every URL; footer category
  links for CPUs/GPUs/motherboards all pointed at `cat_components` (wrong destinations);
  several components used `<h4>` before any `<h1>/<h2>` existed (non-sequential headings);
  product names were not headings, so listing pages had no meaningful H2/H3 structure.

## B. Issue-resolution matrix

Statuses: **V** = fixed and verified in rendered HTML on the production build ·
**E** = fixed in code, needs external/live verification (live crawl, Search Console, field CWV) ·
**P** = partially fixed · **R** = residual (documented below).

| # | Audit issue (count) | Root cause | Fix | Status |
|---|---|---|---|---|
| 1 | Internal 4xx (3) | Wrong footer category destinations; unknown SKUs soft-404 | Corrected footer hrefs to `cat_processors/cat_gpus/cat_motherboards/cat_ram`; branded `app/not-found.tsx` with noindex | P (see §F1) |
| 2 | Internal redirects (1) | `/auth` only; otherwise none needed | Kept single 301; added apex→www host 301 | V |
| 3 | External no-response (1) | Not identifiable from report data provided | No blind change (external UAE consumer-rights link retained) | R — needs live URL |
| 4 | Localhost links (6) | `metadataBase` localhost fallback; localhost image URLs kept in prod | Production `getSiteUrl()`; localhost rejected in prod; prod image-URL guard; localhost `remotePatterns` dev-only | V |
| 5 | Duplicate titles (288) | Catalogue had no `generateMetadata`; product template doubling | Central `lib/seo/metadata.ts`; per-type titles (home/product/category/brand/search/pagination) | V |
| 6–7 | Titles >60 chars / >561px (391) | 71-char default + appended names | Word-boundary `fitTitle` (≤60 target; complete product names kept to ≤70 rather than amputating model tokens) | V |
| 8 | Titles outside head (114) | Streaming metadata on dynamic product pages | `htmlLimitedBots: /.*/` in `next.config.mjs` → blocking metadata in initial `<head>` | V |
| 9 | Duplicate descriptions (292) | One inherited description everywhere | Database-derived unique descriptions per product/category/brand/static page | V |
| 10–13 | Description length/pixel flags (~471) | Generic 168-char default; mid-word product slices | `fitDescription` word-boundary clamp ≤160, thin copy enriched only from verified fields | V |
| 14 | Descriptions outside head (114) | Same as #8 | Same fix | V |
| 15 | Missing H1 (3) | Tool/utility pages without headings | Verified public pages have one H1; `not-found.tsx` adds H1 | V/E |
| 16 | Duplicate H1 (276) | Hardcoded catalogue H1 on all filter URLs | Dynamic H1 from resolved category/brand/search (`resolveCatalogSeo`) | V |
| 17 | Missing H2 (383) | Product cards = plain links; no section headings | Category intro H2 (real category copy), filter H2, product-name H3s, spec/reviews/related H2s | V |
| 18–20 | Multiple/non-sequential H2, long H1 (16) | `<h4>` in Navbar/Hero/footer/testimonials before H1/H2; specs h3→h4 skips | Demoted decorative headings to `<p>`/correct levels; sequential h1→h2→h3 | V |
| 21 | Exact duplicate content (2) | Slug/id/SKU case variants serving the same product | Proxy 308s legacy segments (id/SKU/uppercase) → canonical slug; page-level permanent redirect as backstop | V |
| 22 | Missing canonicals (391) | Never implemented | Self-referencing absolute canonicals on every indexable page; normalized ids for category/brand | V |
| 23 | Uppercase URLs (209) | Case-variant product segments | Proxy 308 case-fold (+ map to canonical slug) | V |
| 24 | Parameterized URLs (264) | Facets/search/sort combos all indexable duplicates | Indexation strategy: only clean category/brand/page landings index; search/sorts/facets/combos `noindex,follow` with clean canonical (§C) | V |
| 25 | Underscores (106) | `cat_*`/`brand_*` ids in query + legacy id paths | Path underscores fixed via 308s; query ids **kept** (existing public URL scheme — changing them would break indexed links) | P (deliberate) |
| 26 | Spaces in URLs (12) | Encoded-space slug variants | Page-level redirect to canonical slug; proxy slug map | V/E |
| 27 | URLs >115 chars (2) | Long-tail facet combos | Facet combos noindexed + canonical consolidation | V |
| 28 | Internal search URLs (220) | `?search=` crawlable | `noindex,follow`, canonical `/products` | V |
| 29 | Incomplete OG (391) | Root OG had no image/url per page; product OG type generic | Complete per-page OG (title/desc/url/type/image/dims/alt) via one builder | V |
| 30–31 | Duplicate OG title/desc (586) | Inherited root OG | Per-page OG from the same unique copy as title/description | V |
| 32 | OG outside head (114) | Streaming metadata | Blocking metadata | V |
| 33 | Incomplete X cards (391) | No twitter tags at all | `summary_large_image` cards on every public page | V |
| 34–35 | Duplicate X title/desc (586) | Absent/inherited | Per-page Twitter tags | V |
| 36 | X tags outside head (114) | Streaming metadata | Blocking metadata | V |
| 37 | Missing image sizes (76) | Raw `<img>` without width/height | Explicit width/height on cards, gallery, thumbs, hero lightbox (+ footer logo already had them) | V |
| 38 | Images >100 KB (30) | Raw `<img>` bypasses Next image optimization; large originals | AVIF/WebP already configured for `next/image`; remaining raw-`<img>` assets need per-image migration (risky for `/api/upload` paths) — see §G | P |
| 39 | Missing image titles (78) | No `title` attrs | Intentionally **not** added wholesale: alt text is the correct mechanism; titles added only where useful (product name links) | P (deliberate, per brief §6) |
| 40 | Links missing anchor text (391) | Icon-only links (wishlist/cart/search), image-only footer emblem link | `aria-label` + sr-only text on icon links; descriptive brand/category/product links added on cards and PDP | V |
| 41 | Sitemap absent | No `sitemap.ts` | Dynamic `app/sitemap.ts` (377 URLs: publishable products, non-empty category/brand landings, static pages; hourly revalidate) | V |
| 42 | Robots.txt absent/unoptimized | No `robots.ts` | `app/robots.ts`: allow public, disallow admin/api/account/cart/checkout/auth/reseller/orders, sitemap ref; search/facets handled by meta-noindex (not robots) | V |
| 43 | Readability / thin content | Spec-table text dumped as descriptions; fake hardcoded reviews | Descriptions cleaned to prose; fabricated review/rating fallbacks removed (real reviews only) | V/P |
| 44 | Performance/CWV flags | Missing image dims (CLS), lazy-load everything risk, huge payloads | Dims everywhere above; LCP image `fetchPriority=high` (never lazy), thumbs/cards lazy; fonts already `display:swap` | E (field data needed) |

## C. Technical implementation

**New `frontend/lib/seo/` (single SEO architecture, reused everywhere):**
- `site-config.ts` — production host resolution (localhost rejected in prod),
  `absoluteUrl()`, slug normalization.
- `metadata.ts` — `cleanSeoText`, `truncateAtWord`, `fitTitle`, `fitDescription`,
  `buildPageMetadata` (the one builder: absolute title, canonical, robots, OG, Twitter),
  `buildNoindexMetadata`, `buildProductMetadata/Seo`, `resolveCatalogSeo` +
  `buildCatalogMetadata`, `buildStaticPageMetadata`, `HOME_SEO`.
  *Catalogue indexation strategy:* clean category (`?category=<id>`), clean brand
  (`?brand=<id>`) and paginated landings are indexable with self-canonicals (pagination
  never canonicalized to page 1); search, non-default sorts, price/stock/sale/seller/
  rating/location/socket/featured filters and category+brand/subCategory combos are
  `noindex,follow` canonicalizing to the clean parent. Tracking params stripped.
- `structured-data.ts` — Organization, WebSite (+SearchAction), BreadcrumbList, ItemList
  (catalogue pages), Product. Product schema uses **verified record values only**:
  SKU as `sku` (no invented MPN), `gtin` only from a plausible barcode, offers with real
  price/currency/availability, no `priceValidUntil`, **AggregateRating/Review only when
  genuine reviews were fetched** (computed from those reviews), specs as
  `additionalProperty`. Correct production domain everywhere (was `nextechsystems.ae`).
- `components/seo/JsonLd.tsx` — escaped `<script type="application/ld+json">` renderer.

**Routing/status fixes:** `proxy.ts` 308-redirects legacy product segments (id/SKU/uppercase
→ canonical slug, bundled-catalogue map with safe fall-through for post-deploy products);
page-level permanent redirect as backstop; `htmlLimitedBots: /.*/`; apex→www 301.
**Sitemap/robots:** dynamic `app/sitemap.ts` (publishable-only filter shared with tests),
`app/robots.ts`.
**Pages:** root layout (prod `metadataBase`, Org/WebSite schema, complete fallback OG/Twitter,
shorter default title), home, catalogue (`generateMetadata`, dynamic H1/intro, ItemList +
Breadcrumb schema, `rel=prev/next`), product (canonical metadata, honest schema/reviews,
local-first existence check), privacy/terms/shipping (builder metadata), server layouts for
client pages (warranty, pc-builder indexed; compare, request-quote noindex), noindex layouts
for account/cart/checkout/login/register/reseller, branded `not-found.tsx`.
**Components:** ProductCard (img dims/lazy, H3 names, linked brand/category, no fake rating
fallback — SKU shown instead), ProductDetailClient (LCP `fetchPriority`, dims, lazy thumbs,
linked brand/category, aria-labels), Navbar/Footer (real category hrefs, heading levels,
labelled icon links), filter/spec/home heading-order fixes.
**Safety incident caught in QA:** an existing 858-line client `app/admin/layout.tsx` was
accidentally overwritten during implementation; detected via `git status`, restored verbatim,
and re-verified (final diff does not touch it). Admin pages therefore rely on robots
disallow + proxy auth (no head noindex possible inside a client layout).

## D. Performance

- Baseline Lighthouse/CWV numbers were **not** available (no baseline recorded pre-change and
  no field data in-repo), so no before/after scores are claimed.
- Measured locally (production build, backend API down → catalogue fallback path):
  TTFB ≈13–42 ms for `/`, `/products`, product page on loopback. These are **not** field CWV.
- Structural wins: explicit image dimensions (CLS), correct lazy/eager split (LCP not lazy),
  blocking metadata (no post-load tag injection), sitemap/robots caching (`revalidate=3600`).
- Remaining cost: home HTML is large (~943 KB with RSC payload, pre-existing) — see §G.

## E. Testing results (actual, this environment)

- `npm run lint` (tsc --noEmit): **pass** (final run).
- `npm run build` (Next 16.4.6): **pass**; routes include static `/robots.txt`, `/sitemap.xml`
  (1h revalidate).
- **Rendered-HTML verification against `next start`** (Googlebot UA, manual redirects):
  **56/57 checks pass** covering home/catalogue/category/brand/search/sort/pagination/
  product/static/tool/private pages, robots.txt, and sitemap (377 URLs, no duplicates,
  no localhost/search/facet entries, all production host). Product checks confirm:
  single brand suffix in title, canonical, absolute OG image, exactly one H1, all JSON-LD
  parses, no `aggregateRating`/`mpn`/`priceValidUntil`, no fabricated review names,
  all product `<img>` carry width/height, LCP `fetchpriority` present.
  Legacy URLs verified: product-id, SKU and uppercase segments → **308** to canonical slug.
  Sample titles across 9 page types: all unique.
- **The 1 failing check:** an unknown product slug returns the correct 404 **page**
  (title “Page Not Found”, `noindex`, branded content) but with HTTP **200** instead of 404
  because Next streams the shell before the async data fetch settles (verified identical
  with and without the route `loading.tsx`, which was restored). Unmatched routes
  (`/no-such-page`) correctly return 404. See §F1.
- New regression tests: `frontend/tests/seo-metadata.test.ts` (12 tests: text fitting,
  catalogue indexation matrix, prod-host guarantee, slug rules, honest Product schema,
  sitemap eligibility). **Not executed here:** the repo's frontend tests cannot run under
  plain Node (`ERR_UNKNOWN_FILE_EXTENSION` for `.ts`; pre-existing — CI runs only
  lint+build for frontend). The equivalent assertions were instead verified end-to-end
  against the built server (above). Backend was not modified; backend test suite not run.
- Environment limitation: local backend API (`localhost:5000`) was down during verification,
  so pages exercised the existing catalogue-fallback path. API-backed rendering (live prices,
  real reviews → AggregateRating) is code-verified but **not externally verified**.

## F. Remaining issues

1. **Soft-404 status for unknown product slugs** (content correct, status 200). Fix requires
   resolving existence before shell stream (e.g. proxy/API check) — deferred because a
   bundle-only check could wrongly 404 products published after deployment.
2. **External no-response URL (1)** and the exact 3 internal-4xx URLs cannot be identified
   without the Screaming Frog export; re-crawl to confirm none remain.
3. **Query-param underscores** (`cat_*` ids) intentionally retained for URL compatibility.
4. **Image weight:** 30 oversized images need individual migration to `next/image`
   (or source compression); dimensions/lazy-loading are in place meanwhile.
5. **Not verified externally:** live sitemap submission, Search Console indexing/coverage,
   rich-results eligibility (needs live product URL + real reviews), field Core Web Vitals,
   apex→www redirect (DNS/hosting-dependent), API-backed review schema.

## G. Next recommendations (priority order)

1. Re-run Screaming Frog + submit `sitemap.xml` in Search Console; check coverage for
   soft-404 product URLs and fix §F1 if Google flags them.
2. Collect 28-day field CWV (CrUX/Search Console) before further perf work; then migrate
   ProductCard/gallery `<img>` to `next/image` with explicit sizes to cut bytes + CLS.
3. Publish genuine reviews flow so AggregateRating can be earned honestly on top products.
4. Compress/replace the >100 KB source images; consider a dedicated clean `/categories/<slug>`
   and `/brands/<slug>` landing route **only** with 301-safe migration (current param URLs work).
5. Trim home-page payload (943 KB) via code-splitting below-fold sections.
6. Wire `frontend/tests/seo-metadata.test.ts` into CI once a TS test runner is adopted
   (e.g. Node ≥22 type-stripping or tsx) — tests are written and typecheck today.

---

## Addendum — full-codebase audit (2026-12-14, post-SEO)

Scope: frontend + backend static analysis, runtime crawl of all 377 sitemap URLs,
backend unit+e2e suites, frontend suites. Findings fixed in this pass:

1. **Broken link:** `/warranty` CTA linked to `/orders` (no such route → 404). Fixed to
   `/account/orders`. Static href audit of all pages/components found no other broken
   internal targets; 126 internal links extracted from rendered pages all resolve.
2. **Dead admin link:** “Preview Sample E-Bill” pointed at a hardcoded order id that does
   not exist in any datastore. Repointed to `/admin/orders` (the settings page already has
   a live in-page e-bill preview).
3. **Critical — product images 401 for guests:** `frontend/lib/proxy-helper.ts` treated
   every `/upload/*` request as protected despite the backend GET being public by design,
   so anonymous visitors/crawlers received 401 and placeholder images. Fixed: only
   mutating upload requests require auth; public reads also now preserve the backend's
   immutable cache headers. Verified live: guest GET → `200 image/png` + public cache,
   guest POST → 401, guest admin API → 401.
4. **Critical — IN_STORE checkout always failed:** the storefront computed the OTP total
   as (total incl. full VAT) − 5% discount, while backend pricing discounts *before* VAT;
   totals differed by 5% of the discount, so OTP verification rejected every in-store
   order (and the backend e2e failed at TEST 5.5). Fixed the storefront formula (VAT
   recomputed on the discounted amount, display tax aligned) and corrected the e2e
   expectation (`expectedInStoreTotal`). Backend e2e now passes end-to-end.
5. **Duplicate product titles:** 13 groups → **1 remaining**. Added spec differentiators
   (processor/RAM/storage) with name-budget truncation so the differentiator survives;
   SKU suffix for short spec-less names. The last pair (`HP ELITEBOOK 630 G9` ×2) has
   identical name, specs and price — only SKU/slug differ (duplicate catalogue records,
   a data issue, not code).
6. **Accessibility:** 5 modal close buttons had no accessible name — added
   `aria-label="Close dialog"`.

Verified clean: all 377 sitemap URLs return 200 with exactly one H1; no missing public
assets; no `<img>` without alt; no tracked secrets (only `.env.example` files); every
client/server API call path (77 distinct) resolves to a frontend BFF or backend route
(79 + 163 patterns). Suites: frontend `tsc` ✅, backend `tsc` ✅, backend unit **214/214** ✅,
backend e2e ✅ (after fix), frontend tests **28/28** ✅ (15 pre-existing + 13 SEO, run via
the backend's `tsx` loader: `node --import ../backend/node_modules/tsx/dist/loader.mjs --test tests/*.test.ts`).

---

## Addendum 2 — second Screaming Frog audit (`issues_overview_report1.csv`)

Fixes applied this round (each verified on the production build):

- **H1/H2 non-sequential + duplicate H2:** footer column headings (rendered as `<h2>` in the
  streamed shell before `<main>`) reverted to styled `<p>` labels; hero product-name
  `motion.h3` → `motion.p`; cart guest/empty states now emit `<h1>`; request-quote tier
  cards promoted `h3`→`h2`. Heading sequence now starts at H1 with no level skips on all
  sampled page types.
- **Images missing size attributes (26 URLs):** added width/height to every remaining public
  `<img>` (hero stage = LCP, enquiry modal, command palette, compare, wishlist, cart,
  checkout, PC builder, chatbot/header avatars). Home page: 125/138 → **0/138** missing.
  Descriptive `title` attributes added to product imagery (missing-title count on home
  133 → 5 decorative logos).
- **Images over 100 kB:** recompressed public assets with sharp — site logo 182 kB → 30 kB
  WebP (all references updated, incl. Organization schema), Ryzen hero photo 601 kB → 92 kB,
  Seasonic PSU photo 374 kB → 66 kB (references updated in catalogue data). Remaining large
  images are API-hosted uploads / external CDN URLs (backend already WebP-converts uploads).
- **Internal blocked by robots.txt (6):** robots.txt now disallows only `/admin/`, `/api/`,
  `/reseller/` (auth-gated portals). Cart/checkout/login/register/account/orders are
  crawlable so crawlers can *see* their noindex (blocking them prevented that). Footer no
  longer links to `/admin` or the reseller dashboard. Added `app/orders/layout.tsx` noindex.
- **Duplicate meta/OG/Twitter descriptions (6 each):** utility pages shared one inherited
  description. `buildNoindexMetadata` now emits page-specific OG/Twitter, and every utility
  segment (account, account/orders|wishlist|wallet, cart, checkout, login, register,
  reseller, orders, 404) carries its own title + description.
- **Page titles >60 chars (74 → 26 locally):** product suffix shortened to
  `Price in UAE | NexTech`; spec differentiators now only applied to genuine same-name
  variants (catalogue-aware in `generateMetadata`); ranked spec matching fixes
  differentiators like “32GB · 32GB”. Duplicate title groups: 13 → **1** (identical
  HP EliteBook 630 G9 records differing only by SKU — data duplicate).
- **Meta descriptions >155 chars / >985px:** description cap tightened 160 → 155.
- **H1 duplicate (18):** paginated catalogue H1s now suffix `— Page N`; footer/template
  heading collisions removed.
- **URL uppercase / spaces:** BrandMarquee now links by brand id instead of free-text
  search (`?search=Dell%20Technologies`); Navbar search links lowercased; 404 popular
  chips use category links; all generated product links lowercase the slug; proxy 308s
  space-containing product segments to the hyphenated form.
- **URL underscores:** canonical + sitemap category/brand URLs switched from ids
  (`cat_processors`, `brand_dell`) to slugs (`processors`, `dell`) — verified resolvable
  by both frontend and backend filters (slug lookups). Navbar/TaxonomyExplorer/footer
  links use slugs and correct categories (mega-menu Processor/GPU/PSU/RAM destinations
  fixed from generic `cat_components`). Card-level PDP links still use ids where only the
  id is known (functional; canonical form consolidates).
- **Low content (1) / readability (3):** `/compare` gained genuine always-visible guidance
  sections (~31 → ~198 words, SSR); PC Builder intro expanded; plain-language summary
  lines added to Privacy/Terms (legal text itself unchanged).

Deliberately unchanged (documented in the first report): facet/search `noindex` strategy
(226 noindex / 233 canonicalised / 279 parameterized URLs are the intentional
consolidation surface, not indexing mistakes), remaining `>60`-char titles for long
model-bearing product names, and template section labels repeated across product pages
(e.g. “Technical Specifications”).

---

## Addendum 3 — single internal 4xx (`report.csv`, 1 URL)

Deep live crawl (all 308 product pages + internal link/src harvest) found exactly two
distinct 404 assets behind the report:

1. `/images/amd_ryzen_7950x.jpg` — original file was deleted during the Addendum-2
   compression pass while the live catalogue still references the original filename.
   Restored at the original path (optimized bytes, 92 kB); Seasonic originals restored
   the same way. Verified `200 image/jpeg` on the production build.
2. `/api/upload/<64-hex>.webp` for `server-ram-64gb` (and the same legacy-hash pattern
   on the Acer Aspire record) — assets exist only on the old local disk, not on the live
   API host (404). Neither record exists in the repo seed files, so the durable fix is
   code-side: new `lib/server-product-images.ts` HEAD-verifies every same-origin image
   field (`primaryImage`, `thumbnail`, `image`, `images[]`, `imageAssets[].url`) during
   server rendering (home/catalogue/product data loaders, 5-minute in-memory cache) and
   strips unreachable references so the placeholder fallback renders instead of a 404
   image. Verified: broken hash → stripped to placeholder; existing asset → kept;
   external URLs untouched; no `<img>` with a broken hash in rendered output, OG clean.

Recommended admin follow-up (optional, not code-blocking): re-upload the missing images
for `server-ram-64gb` and `acer-aspire-14-ai-a14-52mt-94h5-c75epf` in the live admin so
the real photos appear instead of placeholders.

---

## Addendum 4 — performance audit & optimisation

Baseline (production build, local backend) → after fixes:

| Surface | Before | After |
|---|---|---|
| `GET /api/products?limit=10` (warm) | ~203 ms | **~16 ms** (30 s list cache) |
| `GET /api/products/:slug` | ~762 ms | **~190 ms** (indexes + parallel reviews/related + cache) |
| `GET /api/products/categories` | ~230 ms | ~53 ms |
| Homepage TTFB (warm) | ~527 ms | **~42–64 ms** (ISR) |
| PDP TTFB (warm) | ~48 ms (fetch-cache) | ~20 ms |
| Largest client JS chunk | **512 kB** (bundled products.json) | **223 kB** (framework) |
| Unique initial JS (home) | ~1.9 MB | ~1.1 MB |

Root causes & fixes:

1. **Entire catalogue bundled into client JS (512 kB chunk).**
   `TaxonomyExplorer` (client) imported `matchesCategoryFilter` from `catalog-service`,
   dragging `data/products.json` (~1 MB) into the browser bundle. Extracted the pure
   helpers (`matchesCategoryFilter`, `getProductDisplayPriority`) into
   `lib/category-match.ts`; `catalog-service` re-exports them for server callers.
2. **Backend full-collection scans per request.** Only `products.id` was indexed; every
   slug/SKU/category/brand lookup scanned Atlas, and `getProducts` re-fetched + deduped
   the whole collection on every call (detail endpoint: 3–4 sequential scans).
   Added indexes (products slug/sku/categoryId/brandId/isActive+approvalStatus/resellerId,
   categories/brands slug, users email, orders userId, reviews productId — created on
   connect, idempotent), a 30 s TTL deduped-list cache in `ProductService` (invalidated on
   create/update/delete/approval changes; cart/checkout pricing still reads by id), and
   parallelised reviews+related in the detail controller.
3. **Homepage uncached.** Was `force-dynamic` with four `no-store` API fetches per hit.
   Now ISR (`revalidate = 60`, fetches cached 60–300 s): warm TTFB 527 ms → ~50 ms.
4. **Blocking fsync in the request path.** `syncCatalogStoreFromDisk` fstat-ed 5 candidate
   files on *every* catalogue call; throttled to ≥2 s/process. `getSortedCatalog` (dedupe +
   priority sort) memoized by source mtime.
5. **Un-optimised images.** ProductCard, PDP gallery main image, and the hero stage now use
   `next/image` (responsive srcset, AVIF/WebP negotiation, `priority` on LCP images) with
   data-URI placeholder fallback preserved; added the external hosts the catalogue
   actually uses (Amazon media, ASUS CDN, Intel Scene7, Samsung, WorldVectorLogo) to
   `remotePatterns`.
6. **Non-critical JS in the initial bundle.** AI chatbot and the ⌘K command palette are
   now `next/dynamic` client-split; below-fold homepage sections (hardware matrix,
   benchmarks, taxonomy, bento grid, testimonials, compatibility teaser) are code-split
   while remaining server-rendered to HTML (SEO/content unchanged, verified).

Verification: backend unit **214/214** ✅, backend e2e ✅, frontend tests **28/28** ✅,
frontend/backend `tsc` ✅, production build ✅; timed re-measurement (10/10 checks):
backend list ~16 ms warm, detail ~190 ms, home warm TTFB ~42 ms, PDP warm ~20 ms,
optimizer serves resized WebP (54 kB sample), no JS chunk >300 kB, below-fold SSR intact.
Remaining known cost: `GET /api/content/homepage` ~296 ms (only paid on ISR regeneration,
every 60 s, off the user path) and the 276 kB Tailwind stylesheet (~35 kB gzipped).
