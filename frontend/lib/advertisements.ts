import type { Advertisement } from '@/types';

/** Managed media assets are served as /api/upload/<24-char GridFS id>. */
const MANAGED_IMAGE_RE = /^\/api\/upload\/[a-f0-9]{24}$/i;
/** Safe same-site relative path (not protocol-relative, no whitespace/quotes). */
const RELATIVE_PATH_RE = /^\/(?!\/)[^\s"'<>\\]*$/;

function isSafeAdvertisementUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
  if (MANAGED_IMAGE_RE.test(trimmed)) return trimmed;
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' ? trimmed : '';
    } catch {
      return '';
    }
  }
  if (RELATIVE_PATH_RE.test(trimmed)) return trimmed;
  return '';
}

export function safeAdvertisementImageUrl(value: unknown): string {
  return isSafeAdvertisementUrl(value);
}

export function safeAdvertisementLinkUrl(value: unknown): string {
  return isSafeAdvertisementUrl(value);
}

/** Normalizes legacy banner fields (image/link/badgeText) to the canonical popup shape. */
export function normalizeAdvertisement(rawInput: Record<string, any>): Advertisement {
  const raw = rawInput || {};
  const imageUrl = safeAdvertisementImageUrl(raw.imageUrl || raw.image);
  const linkUrl = safeAdvertisementLinkUrl(raw.linkUrl || raw.link || '');
  const badge = String(raw.badge || raw.badgeText || '').trim() || undefined;
  const normalized: Advertisement = {
    id: String(raw.id || ''),
    title: String(raw.title || '').trim(),
    subtitle: raw.subtitle ? String(raw.subtitle).trim() : undefined,
    linkUrl,
    link: linkUrl || undefined,
    buttonText: String(raw.buttonText || '').trim(),
    imageUrl,
    image: imageUrl,
    badge,
    badgeText: badge,
    altText: raw.altText ? String(raw.altText).trim() : undefined,
    position: 'POPUP',
    order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : 0,
    isActive: raw.isActive !== false,
    startDate: raw.startDate ? String(raw.startDate) : undefined,
    endDate: raw.endDate ? String(raw.endDate) : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
  return normalized;
}

export function isAdvertisementCurrentlyActive(
  advertisement: Advertisement | Record<string, any>,
  now: Date = new Date(),
): boolean {
  const raw = advertisement as Record<string, any>;
  if (raw.position && raw.position !== 'POPUP') return false;
  if (raw.isActive === false) return false;
  if (!safeAdvertisementImageUrl(raw.imageUrl || raw.image)) return false;
  if (raw.startDate && new Date(String(raw.startDate)) > now) return false;
  if (raw.endDate && new Date(String(raw.endDate)) < now) return false;
  return true;
}

export interface AdvertisementValidationResult {
  data?: Partial<Advertisement>;
  error?: string;
}

/**
 * Mirrors the backend validation so admin/product-editor requests are validated
 * consistently even when the cPanel API build does not yet expose the routes.
 * The only required field is the uploaded pamphlet image.
 */
export function validateAdvertisementPayload(
  bodyInput: unknown,
  options: { partial?: boolean } = {},
): AdvertisementValidationResult {
  const body = bodyInput && typeof bodyInput === 'object' && !Array.isArray(bodyInput)
    ? (bodyInput as Record<string, any>)
    : {};
  const partial = Boolean(options.partial);
  const data: Partial<Advertisement> = { position: 'POPUP' };

  const imageProvided = body.imageUrl !== undefined || body.image !== undefined;
  const imageUrl = safeAdvertisementImageUrl(body.imageUrl ?? body.image);
  if (!partial || imageProvided) {
    if (!imageUrl) {
      return { error: 'A valid advertisement pamphlet image is required. Upload an image first.' };
    }
    data.imageUrl = imageUrl;
    data.image = imageUrl;
  }

  if (!partial || body.title !== undefined) {
    const title = String(body.title ?? '').trim() || 'Advertisement Pamphlet';
    if (title.length > 120) return { error: 'Advertisement title must be 120 characters or fewer.' };
    data.title = title;
  }

  if (body.linkUrl !== undefined || body.link !== undefined) {
    const rawLink = body.linkUrl ?? body.link ?? '';
    const linkUrl = rawLink === '' || rawLink == null ? '' : safeAdvertisementLinkUrl(rawLink);
    if (rawLink !== '' && rawLink != null && !linkUrl) {
      return { error: 'Advertisement link must be a safe relative path (e.g. /products) or an https:// URL.' };
    }
    data.linkUrl = linkUrl;
    data.link = linkUrl || undefined;
  } else if (!partial) {
    data.linkUrl = '';
  }

  if (body.subtitle !== undefined) data.subtitle = String(body.subtitle || '').trim() || undefined;
  if (body.badge !== undefined || body.badgeText !== undefined) {
    const badge = String(body.badge || body.badgeText || '').trim();
    if (badge.length > 60) return { error: 'Advertisement badge must be 60 characters or fewer.' };
    data.badge = badge || undefined;
    data.badgeText = badge || undefined;
  }
  if (body.buttonText !== undefined) {
    const buttonText = String(body.buttonText || '').trim();
    if (buttonText.length > 60) return { error: 'Advertisement button text must be 60 characters or fewer.' };
    data.buttonText = buttonText;
  } else if (!partial) {
    data.buttonText = '';
  }
  if (body.altText !== undefined) {
    const altText = String(body.altText || '').trim();
    if (altText.length > 200) return { error: 'Advertisement alt text must be 200 characters or fewer.' };
    data.altText = altText || undefined;
  }
  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isFinite(order)) return { error: 'Advertisement order must be a number.' };
    data.order = order;
  } else if (!partial) {
    data.order = 0;
  }
  if (body.isActive !== undefined) data.isActive = body.isActive !== false;
  else if (!partial) data.isActive = true;

  const startDate = body.startDate ? String(body.startDate) : undefined;
  const endDate = body.endDate ? String(body.endDate) : undefined;
  if (startDate && Number.isNaN(new Date(startDate).getTime())) return { error: 'Invalid advertisement start date.' };
  if (endDate && Number.isNaN(new Date(endDate).getTime())) return { error: 'Invalid advertisement end date.' };
  if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
    return { error: 'Advertisement end date must be after the start date.' };
  }
  if (body.startDate !== undefined) data.startDate = startDate;
  if (body.endDate !== undefined) data.endDate = endDate;

  return { data };
}
