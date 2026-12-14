import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Tax invoice pages (per-order documents behind auth): never indexed.
export const metadata = buildNoindexMetadata(
  'Tax Invoice | NexTech Systems',
  'Your NexTech Systems electronic tax invoice. Sign in to view official UAE VAT e-bills for your orders.'
);

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
