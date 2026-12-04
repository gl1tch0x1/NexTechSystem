import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/lib/proxy-helper';

type RouteContext = { params: Promise<{ path: string[] }> };

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const { path } = await params;
  const body = await request.clone().text();
  return proxyToBackend(request, `/admin/purchase-orders/${path.join('/')}`, {
    body,
  });
}
