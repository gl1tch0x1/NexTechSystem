import { buildStaticPageMetadata } from '@/lib/seo/metadata';

// Server wrapper so the client-rendered warranty page gets crawlable,
// page-specific metadata in <head>.
export const metadata = buildStaticPageMetadata({
  title: 'Warranty Verification & Claims',
  description:
    'Verify hardware serial numbers, check manufacturer warranty coverage and start warranty claims for products bought from NexTech Systems in the UAE.',
  canonicalPath: '/warranty',
});

export default function WarrantyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
