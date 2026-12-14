import { buildPageMetadata } from '@/lib/seo/metadata';

// Lead-generation form: followable for discovery, not an index target.
export const metadata = buildPageMetadata({
  title: 'Request a Quote | NexTech Systems',
  description: 'Request a B2B quotation for laptops, servers, workstations and networking hardware in Dubai, UAE.',
  canonicalPath: '/request-quote',
  indexing: false,
});

export default function RequestQuoteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
