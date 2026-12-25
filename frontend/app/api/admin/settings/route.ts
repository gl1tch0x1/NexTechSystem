import { NextRequest, NextResponse } from 'next/server';
import { authorizeAuthoritativeRequestRoles, proxyToBackend } from '@/lib/proxy-helper';
import { getMongoDb } from '@/lib/mongodb';

export async function GET(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ['ADMIN']);
  if (authError) return authError;

  try {
    const upstream = await proxyToBackend(request, '/admin/settings');
    if (upstream.ok) return upstream;
  } catch {}

  try {
    const db = await getMongoDb();
    if (db) {
      const doc = await db.collection('settings').findOne({ id: 'global_settings' });
      if (doc) {
        return NextResponse.json({ success: true, data: doc }, { headers: { 'Cache-Control': 'no-store' } });
      }
    }
  } catch {}

  return NextResponse.json(
    { success: false, error: { message: 'Settings service temporarily unavailable.' } },
    { status: 503 }
  );
}

export async function PUT(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ['ADMIN']);
  if (authError) return authError;

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: { message: 'Invalid JSON payload.' } }, { status: 400 });
  }

  // Persist directly to MongoDB if available and relay to backend
  let mongoUpdated: any = null;
  try {
    const db = await getMongoDb();
    if (db) {
      const existing = (await db.collection('settings').findOne({ id: 'global_settings' })) || { id: 'global_settings' };
      const merged = {
        ...existing,
        ...body,
        id: 'global_settings',
        updatedAt: new Date().toISOString(),
      };
      await db.collection('settings').updateOne({ id: 'global_settings' }, { $set: merged }, { upsert: true });
      mongoUpdated = merged;
    }
  } catch {}

  try {
    const upstream = await proxyToBackend(request, '/admin/settings', {
      body: JSON.stringify(body),
    });
    if (upstream.ok) return upstream;
  } catch {}

  if (mongoUpdated) {
    return NextResponse.json({ success: true, data: mongoUpdated }, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json(
    { success: false, error: { message: 'Unable to save settings.' } },
    { status: 503 }
  );
}
