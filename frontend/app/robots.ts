import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site-config';

/**
 * robots.txt: crawl everything public (products, categories, brands,
 * informational pages — including CSS/JS/assets needed for rendering),
 * keep private account/admin/checkout/API surfaces out of crawlers, and
 * advertise the production sitemap. Search/facet crawl control is handled
 * by per-page robots meta (noindex,follow), NOT by blocking here, so
 * crawlers can still discover and drop those URLs from the index.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/api/',
        '/account/',
        '/orders/',
        '/reseller/',
        '/cart',
        '/checkout',
        '/login',
        '/register',
        '/auth',
      ],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
