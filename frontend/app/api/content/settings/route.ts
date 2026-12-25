import { NextRequest, NextResponse } from 'next/server';
import { proxyToBackend } from '@/lib/proxy-helper';
import { getMongoDb } from '@/lib/mongodb';

export async function GET(request: NextRequest) {
  try {
    const upstream = await proxyToBackend(request, '/content/settings');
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

  return NextResponse.json({ success: true, data: {} }, { headers: { 'Cache-Control': 'no-store' } });
}
