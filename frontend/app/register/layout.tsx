import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Authentication utility: keep out of the index, follow links to public pages.
export const metadata = buildNoindexMetadata('Create Account | NexTech Systems');

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
