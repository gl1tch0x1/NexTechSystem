import { NextRequest, NextResponse } from 'next/server';
import { proxyToBackend } from '@/lib/proxy-helper';
import { getMongoDb } from '@/lib/mongodb';

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { path } = await params;
  const id = path[0];

  try {
    const db = await getMongoDb();
    if (db) {
      const quote = await db.collection('quotes').findOne({
        $or: [{ id }, { quoteNumber: id }],
      });
      if (quote) {
        return NextResponse.json({ success: true, data: quote });
      }
    }
  } catch {}

  return proxyToBackend(request, `/quotes/${path.join('/')}`);
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const { path } = await params;
  let body: any = {};
  try {
    body = await request.json();
  } catch {}

  return proxyToBackend(request, `/quotes/${path.join('/')}`, {
    body: JSON.stringify(body),
  });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { path } = await params;
  const isConvert = path[1] === 'convert';

  if (isConvert) {
    return proxyToBackend(request, `/quotes/${path.join('/')}`);
  }

  return proxyToBackend(request, `/quotes/${path.join('/')}`);
}
