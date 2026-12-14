import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Transactional utility (per-user state): never indexed.
export const metadata = buildNoindexMetadata('Shopping Cart | NexTech Systems');

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
