import { NextRequest, NextResponse } from 'next/server';
import {
  proxyToBackend,
  authorizeAuthoritativeRequestRoles,
} from '@/lib/proxy-helper';
import crypto from 'node:crypto';

export async function GET(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const upstream = await proxyToBackend(request, '/admin/admins');
  if (upstream.ok) return upstream;
  if (upstream.status === 503) {
    return NextResponse.json(
      { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator accounts could not be loaded.' } },
      { status: 503 }
    );
  }
  return upstream;
}

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/api/upload/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed.startsWith('data:image/') ? trimmed.slice(0, 5 * 1024 * 1024) : trimmed.slice(0, 2048);
  }
  return '';
}

export async function POST(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  try {
    let body: any = null;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: { message: 'Invalid JSON request payload.' } },
        { status: 400 }
      );
    }

    const { name, email, username, password, phone, avatar } = body || {};

    if (!name || !email || !password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json(
        { success: false, error: { message: 'Name, valid email, and password of at least 8 characters are required.' } },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();
    const derivedUsername = (username ? String(username).trim().toLowerCase() : cleanEmail.split('@')[0])
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30);
    const cleanUsername = derivedUsername || `admin_${crypto.randomUUID().slice(0, 6)}`;

    if (!cleanName || cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: { message: 'Please provide a valid full name and email address.' } },
        { status: 400 }
      );
    }

    const cleanAvatar = sanitizeAvatarUrl(avatar);

    const upstream = await proxyToBackend(request, '/admin/admins', {
      body: JSON.stringify({
        name: cleanName,
        email: cleanEmail,
        username: cleanUsername,
        password,
        phone: phone ? String(phone).trim() : '',
        avatar: cleanAvatar,
      }),
    });
    if (upstream.ok) return upstream;
    const payload = await upstream.json().catch(() => null);
    return NextResponse.json(
      payload || { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator was not created.' } },
      { status: upstream.status }
    );
  } catch (err: any) {
    console.error('[Admins POST Error]:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: err?.message || 'Failed to create administrator account.',
        },
      },
      { status: 500 }
    );
  }
}
