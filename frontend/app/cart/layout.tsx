import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Transactional utility (per-user state): never indexed.
export const metadata = buildNoindexMetadata(
  'Shopping Cart | NexTech Systems',
  'Review your NexTech Systems cart, apply coupons and proceed to secure UAE checkout.'
);

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
