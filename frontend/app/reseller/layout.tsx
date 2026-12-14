import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Parent server layout for the whole reseller portal (the [code] layout is
// a client component and cannot export metadata). Private vendor area:
// explicitly noindex so authenticated utilities never enter the index.
export const metadata = buildNoindexMetadata(
  'Reseller Portal | NexTech Systems',
  'NexTech Systems reseller portal for verified partners to manage products, orders and payouts.'
);

export default function ResellerRootLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
