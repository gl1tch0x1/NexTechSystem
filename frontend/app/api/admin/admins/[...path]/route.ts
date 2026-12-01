import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getMongoDb } from '@/lib/mongodb';
import {
  proxyToBackend,
  authorizeAuthoritativeRequestRoles,
  getRequestToken,
  verifyJwtToken,
} from '@/lib/proxy-helper';

type RouteContext = { params: Promise<{ path: string[] }> };

function sanitizeUser(user: any) {
  return {
    id: user.id || String(user._id),
    name: user.name || 'Administrator',
    email: user.email || '',
    username: user.username || (user.email ? user.email.split('@')[0] : 'admin'),
    role: user.role || 'ADMIN',
    avatar: user.avatar || '',
    phone: user.phone || '',
    isActive: user.isActive !== false,
    createdAt: user.createdAt || new Date().toISOString(),
    updatedAt: user.updatedAt,
  };
}

function getAdminIdentifier(value: string): Record<string, unknown> {
  const conditions: Record<string, unknown>[] = [
    { id: value },
    { email: value.toLowerCase() },
    { username: value.toLowerCase() },
  ];
  if (ObjectId.isValid(value) && value.length === 24) {
    conditions.push({ _id: new ObjectId(value) });
  }
  return { role: 'ADMIN', $or: conditions };
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  const [adminId] = path;
  const db = await getMongoDb();
  if (!db) {
    const upstream = await proxyToBackend(request, `/admin/admins/${path.join('/')}`);
    if (upstream.ok) return upstream;
    return NextResponse.json(
      { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable.' } },
      { status: 503 }
    );
  }
  const admin = await db.collection('users').findOne(getAdminIdentifier(adminId));
  if (!admin) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Administrator not found.' } },
      { status: 404 }
    );
  }
  return NextResponse.json({ success: true, data: sanitizeUser(admin) });
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  const [adminId, subAction] = path;

  if (subAction !== 'status') {
    return proxyToBackend(request, `/admin/admins/${path.join('/')}`);
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator status was not changed.' } },
      { status: 503 }
    );
  }

  const admin = await db.collection('users').findOne(getAdminIdentifier(adminId));
  if (!admin) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Administrator not found.' } },
      { status: 404 }
    );
  }
  const isActive = admin.isActive === false;
  await db.collection('users').updateOne(
    { id: admin.id },
    { $set: { isActive, updatedAt: new Date().toISOString() } }
  );

  return NextResponse.json({
    success: true,
    data: sanitizeUser({ ...admin, isActive }),
    message: `Administrator status updated to ${isActive ? 'Active' : 'Suspended'}.`,
  });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const authError = await authorizeAuthoritativeRequestRoles(request);
  if (authError) return authError;
  const { path } = await params;
  const [adminId] = path;
  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable. Administrator was not deleted.' } },
      { status: 503 }
    );
  }

  const admin = await db.collection('users').findOne(getAdminIdentifier(adminId));
  if (!admin) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Administrator not found.' } },
      { status: 404 }
    );
  }
  const token = getRequestToken(request);
  const requester = token ? verifyJwtToken(token) : null;
  if (requester?.id === admin.id) {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'You cannot delete your own administrator account.' } },
      { status: 400 }
    );
  }

  const activeAdminCount = await db.collection('users').countDocuments({
    role: 'ADMIN',
    isActive: { $ne: false },
  });
  if (activeAdminCount <= 1) {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Cannot delete the only active administrator.' } },
      { status: 400 }
    );
  }

  await db.collection('users').deleteOne({ id: admin.id });
  await db.collection('deleted_admins').deleteMany({
    $or: [{ id: admin.id }, { target: admin.email }, { email: admin.email }],
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: 'Administrator permanently removed from the database.',
  });
}
