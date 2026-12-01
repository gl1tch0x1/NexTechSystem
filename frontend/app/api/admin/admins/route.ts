import { NextRequest, NextResponse } from 'next/server';
import {
  proxyToBackend,
  hashPassword,
  authorizeAuthoritativeRequestRoles,
} from '@/lib/proxy-helper';
import { getMongoDb } from '@/lib/mongodb';
import crypto from 'node:crypto';

function sanitizeUser(u: any) {
  return {
    id: u.id || String(u._id),
    name: u.name || 'Administrator',
    email: u.email || '',
    username: u.username || (u.email ? u.email.split('@')[0] : 'admin'),
    role: u.role || 'ADMIN',
    avatar: u.avatar || '',
    phone: u.phone || '',
    isActive: u.isActive !== false,
    createdAt: u.createdAt || new Date().toISOString(),
    updatedAt: u.updatedAt,
  };
}

export async function GET(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  try {
    const db = await getMongoDb();
    if (!db) {
      const upstream = await proxyToBackend(request, '/admin/admins');
      if (upstream.ok) return upstream;
      return NextResponse.json(
        { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator accounts could not be loaded.' } },
        { status: 503 }
      );
    }
    const admins = await db.collection('users').find({ role: 'ADMIN' }).toArray();
    return NextResponse.json({ success: true, data: admins.map(sanitizeUser) });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: err?.message || 'Failed to fetch administrators.' } },
      { status: 500 }
    );
  }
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

    const newAdmin = {
      id: `user_admin_${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      email: cleanEmail,
      username: cleanUsername,
      role: 'ADMIN',
      phone: phone ? String(phone).trim() : '',
      avatar: cleanAvatar,
      addresses: [],
      passwordHash: hashPassword(password),
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const db = await getMongoDb();
    if (!db) {
      const upstream = await proxyToBackend(request, '/admin/admins', {
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          username: cleanUsername,
          password,
          phone: newAdmin.phone,
          avatar: newAdmin.avatar,
        }),
      });
      if (upstream.ok) return upstream;
      const payload = await upstream.json().catch(() => null);
      return NextResponse.json(
        payload || { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator was not created.' } },
        { status: upstream.status }
      );
    }

    const usersCol = db.collection('users');
    const existingUser = await usersCol.findOne({
      $or: [{ email: cleanEmail }, { username: cleanUsername }],
    });
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: { message: existingUser.email?.toLowerCase() === cleanEmail ? 'An account with this email already exists.' : 'An account with this username already exists.' } },
        { status: existingUser.email?.toLowerCase() === cleanEmail ? 400 : 409 }
      );
    }

    await usersCol.insertOne({ ...newAdmin });
    await db.collection('deleted_admins').deleteMany({
      $or: [{ target: cleanEmail }, { email: cleanEmail }, { target: cleanUsername }],
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        data: sanitizeUser(newAdmin),
        message: 'New administrator account created and stored in the database.',
      },
      { status: 201 }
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
