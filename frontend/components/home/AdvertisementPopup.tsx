'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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

function sessionKey(ad: Advertisement): string {
  return `nextech_ad_seen_${ad.id}_${ad.updatedAt || ad.createdAt || ad.imageUrl}`;
}

/**
 * Advertisement pamphlet popup.
 * Pops up as soon as a customer opens the storefront (first storefront page
 * load of the browser session, for the current version of the pamphlet).
 * The image, link, schedule and active flag are managed by an ADMIN or
 * PRODUCT_EDITOR in /admin/cms → Advertisement tab (Banner position POPUP).
 */
export function AdvertisementPopup() {
  const pathname = usePathname();
  const [advertisement, setAdvertisement] = useState<Advertisement | null>(null);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const excluded = EXCLUDED_PREFIXES.some((prefix) => pathname?.startsWith(prefix));

  useEffect(() => {
    if (excluded) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(getApiUrl('/content/advertisement-popup'), {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        const data: AdvertisementPopupResponse | undefined = json?.data;
        const ad = data?.advertisement;
        if (!ad || cancelled) return;

        const imageUrl = safeUrl(ad.imageUrl || ad.image);
        if (!imageUrl) return;
        // Show once per session per pamphlet version — a replaced/updated
        // pamphlet (new updatedAt) pops up again for returning customers.
        try {
          if (sessionStorage.getItem(sessionKey(ad)) === '1') return;
        } catch {
          /* sessionStorage unavailable — fall through and show */
        }

        const normalized: Advertisement = {
          ...ad,
          imageUrl,
          image: imageUrl,
          linkUrl: safeUrl(ad.linkUrl || ad.link || ''),
        };

        // Preload so the pamphlet appears whole, not as a broken/partial image.
        const img = new Image();
        img.onload = () => {
          if (!cancelled) {
            setAdvertisement(normalized);
            setOpen(true);
          }
        };
        img.onerror = () => {
          if (!cancelled) {
            setAdvertisement(normalized);
            setOpen(true);
          }
        };
        img.src = imageUrl;
      } catch {
        /* Popup is non-critical: never break the storefront on fetch failure. */
      }
    })();

    return () => {
      cancelled = true;
    };
    // Re-checks on navigation (e.g. landing on an excluded page first), but the
    // sessionStorage guard above means it still pops only once per session/version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const close = useCallback(() => {
    setOpen(false);
    if (advertisement) {
      try {
        sessionStorage.setItem(sessionKey(advertisement), '1');
      } catch {
        /* ignore */
      }
    }
  }, [advertisement]);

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
  const linkUrl = advertisement.linkUrl;
  const title = advertisement.title || 'NexTech Systems';

  const image = (
    // Plain <img>: pamphlet is an arbitrary portrait/uploaded asset served via /api/upload.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={advertisement.altText || title}
      className="max-h-[78vh] w-auto max-w-full object-contain"
      draggable={false}
    />
  );

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={close}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label="Close advertisement"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/70 text-white shadow-lg backdrop-blur transition hover:bg-slate-950 cursor-pointer focus:outline-none focus:ring-2 focus:ring-white"
        >
          <X className="h-5 w-5" />
        </button>

        {linkUrl ? (
          <Link href={linkUrl} onClick={close} className="block bg-slate-950" aria-label={title}>
            {image}
          </Link>
        ) : (
          <div className="bg-slate-950 flex items-center justify-center">{image}</div>
        )}

        {(advertisement.subtitle || (linkUrl && advertisement.buttonText)) && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5">
            {advertisement.subtitle ? (
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-2">
                {advertisement.subtitle}
              </p>
            ) : (
              <span />
            )}
            {linkUrl && advertisement.buttonText && (
              <Link
                href={linkUrl}
                onClick={close}
                className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-500"
              >
                {advertisement.buttonText}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
