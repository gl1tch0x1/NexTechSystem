'use client';

import dynamic from 'next/dynamic';

// Code-split wrapper: the command palette (search index UI) is not part of
// the initial bundle for any route; it loads on the client after hydration.
const GlobalCommandPaletteInner = dynamic(
  () => import('./GlobalCommandPalette').then((m) => m.GlobalCommandPalette),
  { ssr: false }
);

export function GlobalCommandPalette() {
  return <GlobalCommandPaletteInner />;
}
