import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongodb';
import {
  verifyJwtToken,
} from '@/lib/proxy-helper';

function sanitizeUser(u: any) {
  return {
    id: u.id || String(u._id),
    name: u.name || 'Administrator',
    email: u.email || '',
    username: u.username || (u.email ? u.email.split('@')[0] : 'admin'),
    role: u.role || 'CUSTOMER',
    avatar: u.avatar || '',
    phone: u.phone || '',
    isActive: u.isActive !== false,
    createdAt: u.createdAt || new Date().toISOString(),
    updatedAt: u.updatedAt,
  };
}

export async function GET(request: NextRequest) {
  const token =
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
    request.cookies.get('auth_token')?.value;

  if (!token) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated.' } },
      { status: 401 }
    );
  }

  const decoded = verifyJwtToken(token);

  if (decoded && decoded.id) {
    // Token is valid — look up the user in MongoDB only
    let user: any = null;

    // 1. MongoDB Atlas
    try {
      const db = await getMongoDb();
      if (db) {
        user = await db.collection('users').findOne({ id: decoded.id });
      }
    } catch {}

    if (user && user.isActive !== false) {
      return NextResponse.json({
        success: true,
        data: {
          user: sanitizeUser(user),
          reseller: null,
        },
      });
    }
  }

  // ─── BACKEND PROXY FALLBACK ───────────────────────────────────────────────────
  // If the frontend couldn't verify the token (e.g. it was issued by the backend
  // with a different secret), try the backend as a fallback.
  // ──────────────────────────────────────────────────────────────────────────────

  try {
    const { proxyAuth } = await import('../../../../lib/auth-proxy');
    const upstream = await proxyAuth(request, 'me');

    if (upstream.ok) {
      return upstream;
    }

    if (upstream.status === 401 || upstream.status === 403) {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_TOKEN', message: 'Token is invalid or has expired.' } },
        { status: 401 }
      );
    }

    // A throttled upstream is a temporary outage, not an invalid session.
    // Surfacing it as 503 keeps the signed-in shell mounted instead of forcing
    // the browser back to the login form.
    if (upstream.status === 404 || upstream.status === 429 || upstream.status === 502 || upstream.status === 503 || upstream.status === 504) {
      return NextResponse.json(
        { success: false, error: { code: 'AUTH_SERVICE_UNAVAILABLE', message: 'Unable to verify session right now. Please try again.' } },
        { status: 503 }
      );
    }

    return upstream;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: 'AUTH_SERVICE_UNAVAILABLE', message: 'Unable to verify session right now. Please try again.' } },
      { status: 503 }
    );
  }
}
