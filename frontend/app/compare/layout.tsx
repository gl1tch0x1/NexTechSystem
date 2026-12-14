import { buildPageMetadata } from '@/lib/seo/metadata';

// The comparison tool starts empty and its state lives in the URL/session,
// so it is crawlable but deliberately not indexed (no standalone content).
export const metadata = buildPageMetadata({
  title: 'Compare Hardware | NexTech Systems',
  description: 'Compare computer hardware specifications side by side at NexTech Systems UAE.',
  canonicalPath: '/compare',
  indexing: false,
});

export default function CompareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
