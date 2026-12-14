import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site-config';

/**
 * robots.txt: crawl everything public (products, categories, brands,
 * informational pages — including CSS/JS/assets needed for rendering) and
 * advertise the production sitemap.
 *
 * Only genuinely private, auth-gated portals are disallowed here
 * (/admin/, /api/, /reseller/). Account/checkout/cart/auth utilities are
 * deliberately NOT blocked: they carry their own noindex meta (see the
 * segment layouts), and a page blocked in robots.txt can never be crawled
 * to *see* that noindex — which is how disallowed utility URLs end up
 * indexed as bare URLs ("blocked by robots.txt" linking warnings).
 * Search/facet crawl control likewise uses noindex,follow + canonicals.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/api/', '/reseller/'],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
