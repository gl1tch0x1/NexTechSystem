import { buildNoindexMetadata } from '@/lib/seo/metadata';

// Distinct social/robots metadata per account section (inherited parent
// metadata would otherwise make every account page a duplicate).
export const metadata = buildNoindexMetadata(
  'Order History & E-Bills | NexTech Systems',
  'View your NexTech Systems order history, download UAE VAT e-bills and track deliveries from your account.'
);

export default function AccountOrdersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
