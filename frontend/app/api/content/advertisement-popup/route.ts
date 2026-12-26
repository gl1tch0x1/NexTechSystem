import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { proxyToBackend } from '@/lib/proxy-helper';
import {
  AdvertisementStoreUnavailableError,
  listActiveAdvertisementsFromMongo,
} from '@/lib/advertisement-store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const upstream = await proxyToBackend(request, '/content/advertisement-popup');
    if (upstream.status !== 404) return upstream;
  } catch {
    // Fall through to MongoDB when the deployed API build predates this route.
  }

  try {
    const advertisements = await listActiveAdvertisementsFromMongo();
    return NextResponse.json(
      {
        success: true,
        data: {
          advertisement: advertisements[0] || null,
          advertisements,
        },
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
        },
      },
    );
  } catch (err: any) {
    if (err instanceof AdvertisementStoreUnavailableError) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'DATABASE_UNAVAILABLE', message: 'Advertisement storage is temporarily unavailable.' },
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    console.error('[Advertisement popup fallback error]:', err?.message || err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch advertisement popup.' } },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
