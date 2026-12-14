import { buildNoindexMetadata } from '@/lib/seo/metadata';

export const metadata = buildNoindexMetadata(
  'Wallet & Credits | NexTech Systems',
  'Your NexTech Systems wallet balance and credit history. Sign in to top up and review wallet transactions.'
);

export default function AccountWalletLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
