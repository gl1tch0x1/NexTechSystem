import { buildNoindexMetadata } from '@/lib/seo/metadata';

export const metadata = buildNoindexMetadata(
  'Saved Wishlist | NexTech Systems',
  'Your saved NexTech Systems wishlist. Sign in to keep favourite hardware, compare prices and check stock.'
);

export default function AccountWishlistLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
