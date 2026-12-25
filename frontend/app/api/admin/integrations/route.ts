import { NextRequest, NextResponse } from 'next/server';
import { authorizeAuthoritativeRequestRoles, proxyToBackend } from '@/lib/proxy-helper';
import {
  maskIntegrationsDoc,
  readRawIntegrationsFromMongo,
  saveIntegrationsToMongo,
} from '@/lib/integrations-helper';

export async function GET(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ['ADMIN']);
  if (authError) return authError;

  try {
    const upstream = await proxyToBackend(request, '/admin/integrations');
    if (upstream.ok) {
      return upstream;
    }
  } catch {
    // Fall back to direct MongoDB store
  }

  const raw = await readRawIntegrationsFromMongo();
  return NextResponse.json(
    { success: true, data: maskIntegrationsDoc(raw) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ['ADMIN']);
  if (authError) return authError;

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { message: 'Invalid JSON request payload.' } },
      { status: 400 }
    );
  }

  // Persist to MongoDB directly and relay to backend if available
  const saved = await saveIntegrationsToMongo(body);
  try {
    const upstream = await proxyToBackend(request, '/admin/integrations', {
      body: JSON.stringify(body),
    });
    if (upstream.ok) {
      return upstream;
    }
  } catch {
    // MongoDB already saved authoritatively
  }

  return NextResponse.json(
    { success: true, data: saved, message: 'API integration settings saved securely.' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
