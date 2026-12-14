import { buildStaticPageMetadata } from '@/lib/seo/metadata';

// Server wrapper so the client-rendered PC builder gets crawlable metadata.
export const metadata = buildStaticPageMetadata({
  title: 'Custom PC Builder in UAE',
  description:
    'Build a custom PC online with compatible CPUs, GPUs, memory, storage and power supplies. Real-time socket and wattage checks at NexTech Systems UAE.',
  canonicalPath: '/pc-builder',
  keywords: ['custom PC builder UAE', 'build your own PC Dubai', 'gaming PC builder'],
});

export default function PcBuilderLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
