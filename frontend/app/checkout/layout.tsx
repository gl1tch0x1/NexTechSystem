import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Transactional utility (contains payment flow): never indexed.
export const metadata = buildNoindexMetadata('Checkout | NexTech Systems');

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
