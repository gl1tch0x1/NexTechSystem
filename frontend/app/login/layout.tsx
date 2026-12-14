import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Authentication utility: keep out of the index, follow links to public pages.
export const metadata = buildNoindexMetadata('Sign In | NexTech Systems');

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
