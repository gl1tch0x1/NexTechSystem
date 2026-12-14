import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Private customer account area: never indexed.
export const metadata = buildNoindexMetadata('My Account | NexTech Systems');

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
