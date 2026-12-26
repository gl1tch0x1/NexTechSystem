import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { ThemeProvider } from '@/lib/theme-context';
import { AuthProvider } from '@/lib/auth-context';
import { CartProvider } from '@/lib/cart-context';
import { CurrencyProvider } from '@/lib/currency-context';
import { ProductEnquiryProvider } from '@/lib/product-enquiry-context';
import { StoreShell } from '@/components/layout/StoreShell';
import { GlobalCommandPalette } from '@/components/layout/GlobalCommandPaletteLazy';
import GoogleAnalytics from '@/components/analytics/GoogleAnalytics';
import SecurityDeterrent from '@/components/security/SecurityDeterrent';
import { JsonLd } from '@/components/seo/JsonLd';
import { getSiteUrl, SITE_NAME } from '@/lib/seo/site-config';
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from '@/lib/seo/structured-data';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
  weight: ['500', '600', '700', '800'],
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
  weight: ['400', '500', '600'],
});

// Production metadataBase: never localhost (a missing NEXT_PUBLIC_SITE_URL
// previously caused canonical/OG URLs to be emitted as http://localhost:3000).
// Individual pages override title/description/canonical via lib/seo builders;
// this layout default is only the fallback for routes without their own metadata.
export const metadata: Metadata = {
  title: {
    default: 'Computer Hardware Store in Dubai | NexTech Systems',
    template: '%s | NexTech Systems',
  },
  description:
    'Buy laptops, CPUs, GPUs, servers, storage and networking gear in Dubai, UAE. Enterprise hardware at NexTech Systems with GCC delivery.',
  keywords: ['computer hardware', 'PC builder', 'enterprise servers', 'GPUs', 'workstations', 'B2B technology', 'Dell servers UAE', 'NVIDIA RTX GPU UAE', 'Cisco networking UAE'],
  authors: [{ name: SITE_NAME }],
  metadataBase: new URL(getSiteUrl()),
  // NOTE: no layout-level canonical — it would cascade to every route and
  // canonicalize the whole site to "/". Each public page sets its own
  // self-referencing canonical via lib/seo (home page included).
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: '/favicon.ico?v=3', type: 'image/x-icon' },
      { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Computer Hardware Store in Dubai | NexTech Systems',
    description:
      'Buy laptops, CPUs, GPUs, servers, storage and networking gear in Dubai, UAE. Enterprise hardware at NexTech Systems with GCC delivery.',
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_AE',
    type: 'website',
    images: [
      {
        url: '/images/hero_rtx4090.jpg',
        width: 996,
        height: 732,
        alt: 'NexTech Systems - computer hardware and IT infrastructure in Dubai, UAE',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Computer Hardware Store in Dubai | NexTech Systems',
    description:
      'Buy laptops, CPUs, GPUs, servers, storage and networking gear in Dubai, UAE. Enterprise hardware at NexTech Systems with GCC delivery.',
    images: ['/images/hero_rtx4090.jpg'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable} light`}>
      <body suppressHydrationWarning className="font-sans min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased selection:bg-tech-blue selection:text-white transition-colors duration-200 w-full max-w-full overflow-x-clip">
        <JsonLd data={[buildOrganizationJsonLd(), buildWebSiteJsonLd()]} />
        <SecurityDeterrent />
        <GoogleAnalytics />
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "zz612lpoio");`}
        </Script>
        <ThemeProvider>
          <AuthProvider>
            <CartProvider>
              <CurrencyProvider>
                <ProductEnquiryProvider>
                  <GlobalCommandPalette />
                  <StoreShell>
                    {children}
                  </StoreShell>
                </ProductEnquiryProvider>
              </CurrencyProvider>
            </CartProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
