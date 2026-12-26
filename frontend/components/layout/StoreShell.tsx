'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { useStoreSettings } from '@/lib/use-store-settings';
import { useAuth } from '@/lib/auth-context';
import { MaintenanceExperience } from '@/components/layout/MaintenanceExperience';
import dynamic from 'next/dynamic';

const AIChatbotModal = dynamic(
  () => import('@/components/ui/AIChatbotModal').then((m) => m.AIChatbotModal),
  { ssr: false }
);
import { NavigationProgress } from '@/components/layout/NavigationProgress';
import { AdvertisementPopup } from '@/components/home/AdvertisementPopup';

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');
  const isReseller = pathname.startsWith('/reseller');
  const isLogin = pathname.startsWith('/login');
  const { settings } = useStoreSettings();
  const { user } = useAuth();

  // Dedicated portal layouts for Admin & Reseller - completely isolated from consumer header, search, and footer
  if (isAdmin || isReseller) {
    return (
      <>
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <main className="flex-1 min-h-screen">
          {children}
        </main>
      </>
    );
  }

  const maintenanceActive = Boolean(settings?.maintenanceMode?.enabled);
  const canAdminBypass =
    maintenanceActive &&
    settings?.maintenanceMode?.allowAdminBypass !== false &&
    user?.role === 'ADMIN';

  if (maintenanceActive && !isLogin && !canAdminBypass && settings) {
    return <MaintenanceExperience settings={settings} />;
  }

  // Standard Storefront Shell
  return (
    <>
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      {canAdminBypass && (
        <div className="bg-amber-500 text-slate-950 text-[11px] font-bold px-4 py-1.5 flex items-center justify-center gap-3 z-[60]">
          <span>Maintenance Mode is currently ACTIVE for customers (Admin Bypass enabled).</span>
          <Link href="/admin/website-settings" className="underline font-black">
            Manage Website Settings &rarr;
          </Link>
        </div>
      )}
      <Navbar />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
      <AIChatbotModal />
      {/* Advertisement pamphlet: pops up with blurred background as soon as a customer opens the site */}
      <AdvertisementPopup />
    </>
  );
}
