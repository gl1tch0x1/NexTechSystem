import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Authentication utility: keep out of the index, follow links to public pages.
export const metadata = buildNoindexMetadata(
  'Sign In | NexTech Systems',
  'Sign in to your NexTech Systems account to check out faster, track orders and manage your wishlist.'
);

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
