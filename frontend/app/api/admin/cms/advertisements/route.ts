import { NextRequest, NextResponse } from 'next/server';
import {
  authorizeAuthoritativeRequestRoles,
  getRequestToken,
  proxyToBackend,
  verifyJwtToken,
} from '@/lib/proxy-helper';
import { validateAdvertisementPayload } from '@/lib/advertisements';
import {
  AdvertisementStoreUnavailableError,
  createAdvertisementInMongo,
  listAdvertisementsFromMongo,
} from '@/lib/advertisement-store';

const ALLOWED_ROLES = ['ADMIN', 'PRODUCT_EDITOR'];
const NO_STORE = { 'Cache-Control': 'no-store' };

function getActor(request: NextRequest) {
  const token = getRequestToken(request);
  const user = token ? verifyJwtToken(token) : null;
  return {
    id: user?.id,
    email: user?.email,
    role: user?.role,
  };
}

function storeUnavailableResponse() {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Advertisement storage is temporarily unavailable. Please try again.',
      },
    },
    { status: 503, headers: NO_STORE },
  );
}

export async function GET(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ALLOWED_ROLES);
  if (authError) return authError;

  try {
    const upstream = await proxyToBackend(request, '/admin/cms/advertisements');
    if (upstream.status !== 404) return upstream;
  } catch {
    // Fall through to the direct MongoDB path used by deployments whose API
    // build predates the advertisement routes.
  }

  try {
    const advertisements = await listAdvertisementsFromMongo();
    return NextResponse.json(
      { success: true, data: advertisements },
      { headers: NO_STORE },
    );
  } catch (err: any) {
    if (err instanceof AdvertisementStoreUnavailableError) {
      return storeUnavailableResponse();
    }
    console.error('[Advertisements GET fallback error]:', err?.message || err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to load advertisements.' } },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ALLOWED_ROLES);
  if (authError) return authError;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON request payload.' } },
      { status: 400, headers: NO_STORE },
    );
  }

  const { data, error } = validateAdvertisementPayload(rawBody, { partial: false });
  if (error || !data) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: error || 'Invalid advertisement data.' } },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const upstream = await proxyToBackend(request, '/admin/cms/advertisements', {
      body: JSON.stringify(rawBody),
    });
    if (upstream.status !== 404) return upstream;
  } catch {
    // Fall through to MongoDB.
  }

  try {
    const created = await createAdvertisementInMongo(data, getActor(request));
    return NextResponse.json(
      { success: true, data: created },
      { status: 201, headers: NO_STORE },
    );
  } catch (err: any) {
    if (err instanceof AdvertisementStoreUnavailableError) {
      return storeUnavailableResponse();
    }
    console.error('[Advertisements POST fallback error]:', err?.message || err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to save advertisement.' } },
      { status: 500, headers: NO_STORE },
    );
  }
}

export const dynamic = 'force-dynamic';
