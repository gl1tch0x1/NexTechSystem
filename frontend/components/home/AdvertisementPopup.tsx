'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { getApiUrl } from '@/lib/api-client';
import type { Advertisement, AdvertisementPopupResponse } from '@/types';

/** Pages where the pamphlet must never interrupt the customer. */
const EXCLUDED_PREFIXES = ['/admin', '/reseller', '/checkout', '/login'];

function safeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
  if (/^\/api\/upload\/[a-f0-9]{24}$/i.test(trimmed)) return trimmed;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(trimmed)) return trimmed;
  return '';
}

/**
 * Advertisement pamphlet popup.
 * Pops up with a blurred storefront background as soon as a customer opens the
 * website. The pamphlet image is managed by an ADMIN or PRODUCT_EDITOR in
 * /admin/cms -> Advertisement (stored as a POPUP banner).
 */
export function AdvertisementPopup() {
  const pathname = usePathname();
  const [advertisement, setAdvertisement] = useState<Advertisement | null>(null);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const checkedRef = useRef(false);

  const excluded = EXCLUDED_PREFIXES.some((prefix) => pathname?.startsWith(prefix));

  useEffect(() => {
    if (excluded || checkedRef.current) return;
    checkedRef.current = true;

    (async () => {
      try {
        const res = await fetch(getApiUrl('/content/advertisement-popup'), {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        const data: AdvertisementPopupResponse | undefined = json?.data;
        const ad = data?.advertisement || data?.advertisements?.[0];
        if (!ad) return;

        const imageUrl = safeUrl(ad.imageUrl || ad.image);
        if (!imageUrl) return;

        const normalized: Advertisement = {
          ...ad,
          imageUrl,
          image: imageUrl,
          linkUrl: safeUrl(ad.linkUrl || ad.link || ''),
        };

        setAdvertisement(normalized);
        setOpen(true);
      } catch {
        /* Popup is non-critical: never break the storefront on fetch failure. */
      }
    })();
    // Only run once per full storefront load (when first landing on an eligible page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excluded]);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close]);

  if (!open || !advertisement || excluded) return null;

  const imageUrl = advertisement.imageUrl;
  const title = advertisement.title || 'NexTech Systems Advertisement';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xl"
      style={{ WebkitBackdropFilter: 'blur(16px)', backdropFilter: 'blur(16px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={close}
    >
      <div
        className="relative flex max-h-[86vh] flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 55% viewport width x 60% viewport height (~50-60% of the page) */}
        <div className="relative flex h-[60vh] w-[90vw] items-center justify-center sm:w-[55vw]">
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close advertisement"
            title="Close advertisement"
            className="absolute -right-2 -top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15 transition hover:scale-105 hover:bg-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 sm:-right-4 sm:-top-4"
          >
            <X className="h-6 w-6" strokeWidth={2.5} />
          </button>

          {/* Plain <img>: pamphlet is an arbitrary uploaded asset served via /api/upload. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={advertisement.altText || title}
            className="h-full w-full rounded-2xl object-contain drop-shadow-2xl"
            draggable={false}
            onError={close}
          />
        </div>

        <button
          type="button"
          onClick={close}
          className="rounded-full bg-white/95 px-6 py-2 text-xs font-black uppercase tracking-wider text-slate-900 shadow-xl transition hover:bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
