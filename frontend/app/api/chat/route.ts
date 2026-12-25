import { NextRequest, NextResponse } from 'next/server';
import { proxyToBackend } from '@/lib/proxy-helper';

export async function POST(request: NextRequest) {
  try {
    const upstream = await proxyToBackend(request, '/chat');
    if (upstream.ok) {
      return upstream;
    }
  } catch {
    // Fall back to client-side catalog advisor
  }

  return NextResponse.json({ success: true, data: { fallback: true } });
}
