import { NextRequest } from 'next/server';
import {
  proxyToBackend,
  authorizeAuthoritativeRequestRoles,
} from '@/lib/proxy-helper';

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  return proxyToBackend(request, `/admin/admins/${path.join('/')}`);
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  return proxyToBackend(request, `/admin/admins/${path.join('/')}`, {
    body: await request.text(),
  });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  return proxyToBackend(request, `/admin/admins/${path.join('/')}`);
}
