import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Transactional utility (contains payment flow): never indexed.
export const metadata = buildNoindexMetadata(
  'Checkout | NexTech Systems',
  'Complete your NexTech Systems purchase securely with card, BNPL, COD or in-store payment in the UAE.'
);

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
