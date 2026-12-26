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
  deleteAdvertisementFromMongo,
  findAdvertisementByIdFromMongo,
  updateAdvertisementInMongo,
} from '@/lib/advertisement-store';

const ALLOWED_ROLES = ['ADMIN', 'PRODUCT_EDITOR'];
const NO_STORE = { 'Cache-Control': 'no-store' };
const ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

type RouteContext = { params: Promise<{ id: string }> };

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

function notFoundResponse() {
  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: 'Advertisement not found.' } },
    { status: 404, headers: NO_STORE },
  );
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ALLOWED_ROLES);
  if (authError) return authError;

  const { id } = await params;
  if (!ID_RE.test(id)) return notFoundResponse();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid JSON request payload.' } },
      { status: 400, headers: NO_STORE },
    );
  }

  const { data, error } = validateAdvertisementPayload(rawBody, { partial: true });
  if (error || !data) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: error || 'Invalid advertisement data.' } },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const upstream = await proxyToBackend(request, `/admin/cms/advertisements/${encodeURIComponent(id)}`, {
      body: JSON.stringify(rawBody),
    });
    if (upstream.status !== 404) return upstream;
  } catch {
    // Fall through to MongoDB.
  }

  try {
    const existing = await findAdvertisementByIdFromMongo(id);
    if (!existing) return notFoundResponse();
    const updated = await updateAdvertisementInMongo(id, data, getActor(request));
    if (!updated) return notFoundResponse();
    return NextResponse.json({ success: true, data: updated }, { headers: NO_STORE });
  } catch (err: any) {
    if (err instanceof AdvertisementStoreUnavailableError) {
      return storeUnavailableResponse();
    }
    console.error('[Advertisement PUT fallback error]:', err?.message || err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to update advertisement.' } },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ALLOWED_ROLES);
  if (authError) return authError;

  const { id } = await params;
  if (!ID_RE.test(id)) return notFoundResponse();

  try {
    const upstream = await proxyToBackend(request, `/admin/cms/advertisements/${encodeURIComponent(id)}`);
    if (upstream.status !== 404) return upstream;
  } catch {
    // Fall through to MongoDB.
  }

  try {
    const deleted = await deleteAdvertisementFromMongo(id, getActor(request));
    if (!deleted) return notFoundResponse();
    return NextResponse.json(
      { success: true, message: 'Advertisement deleted successfully.' },
      { headers: NO_STORE },
    );
  } catch (err: any) {
    if (err instanceof AdvertisementStoreUnavailableError) {
      return storeUnavailableResponse();
    }
    console.error('[Advertisement DELETE fallback error]:', err?.message || err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to delete advertisement.' } },
      { status: 500, headers: NO_STORE },
    );
  }
}

export const dynamic = 'force-dynamic';
