import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const robotsPath = path.join(root, 'frontend', 'public', 'robots.txt');
const sitemapPath = path.join(root, 'frontend', 'app', 'sitemap.ts');
const robotsTsPath = path.join(root, 'frontend', 'app', 'robots.ts');

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`OK: ${message}`);
}

const robots = fs.readFileSync(robotsPath, 'utf8');
assert(fs.existsSync(robotsPath), 'public/robots.txt exists');
assert(!fs.existsSync(robotsTsPath), 'app/robots.ts removed so static robots.txt is served');
assert(robots.includes('User-agent: Googlebot'), 'contains Googlebot rule');
assert(robots.includes('User-agent: OAI-SearchBot'), 'contains OAI-SearchBot rule');
assert(robots.includes('User-agent: GPTBot'), 'contains GPTBot rule');
assert(robots.includes('User-agent: ClaudeBot'), 'contains ClaudeBot rule');
assert(robots.includes('User-agent: PerplexityBot'), 'contains PerplexityBot rule');
assert(robots.includes('Sitemap: https://www.nextechsystem.com/sitemap.xml'), 'contains canonical sitemap URL');
assert(robots.includes('Disallow: /admin/'), 'disallows admin');
assert(robots.includes('Disallow: /api/'), 'disallows api');
assert(robots.includes('Disallow: /checkout/'), 'disallows checkout');
assert(robots.includes('Disallow: /cart/'), 'disallows cart');
assert(!/Disallow:\s*\/\*?\?.*=/i.test(robots), 'does not globally block query parameters');
assert(!robots.includes('Disallow: /_next/'), 'does not block Next.js assets');
assert(!robots.includes('Disallow: /images/'), 'does not block images');
assert(!robots.includes('Disallow: /uploads/'), 'does not block uploads');

const sitemap = fs.readFileSync(sitemapPath, 'utf8');
assert(sitemap.includes('export default function sitemap'), 'sitemap default export exists (serves /sitemap.xml)');
assert(!sitemap.includes('generateSitemaps'), 'does not use generateSitemaps (root route would not serve /sitemap.xml)');
assert(sitemap.includes('isPublishableProduct'), 'filters publishable products');
assert(sitemap.includes('getAuthenticProductImage'), 'includes product image sitemap support');
assert(sitemap.includes('dedupe'), 'dedupes sitemap URLs');
assert(sitemap.includes('xmlEscapeUrl'), 'escapes ampersands for valid XML sitemap output');
assert(!sitemap.includes('priority:'), 'omits unnecessary priority field');
assert(!sitemap.includes('changeFrequency'), 'omits unnecessary changefreq field');
assert(sitemap.includes('validDate'), 'uses real-date validation for lastmod');
assert(!sitemap.includes('new Date().toISOString()'), 'does not fabricate lastmod timestamps');

console.log('\nSEO validation passed.');
