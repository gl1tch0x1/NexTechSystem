import { NextRequest, NextResponse } from 'next/server';
import {
  proxyToBackend,
  fetchBackendSettings,
  saveBackendSettings,
  hashPassword,
  readLocalStoreJson,
  registerDynamicAdmin,
  getDynamicAdmins,
  isDeletedAdmin,
  createVaultToken,
  verifyVaultToken,
  authorizeAuthoritativeRequestRoles,
  getRequestToken,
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
  const token = getRequestToken(request)!;

  try {
    const mergedMap = new Map<string, any>();

    // 1. Attempt to fetch administrators from upstream Express backend
    try {
      const upstream = await proxyToBackend(request, '/admin/admins');
      if (upstream.ok) {
        const json = await upstream.json();
        if (json && Array.isArray(json.data)) {
          for (const a of json.data) {
            if (a?.email || a?.id) mergedMap.set((a.email || a.id).toLowerCase(), a);
          }
        }
      }
    } catch {}

    // 2. Direct MongoDB query: authoritative cluster data in nextech_ecommerce database
    try {
      const db = await getMongoDb();
      if (db) {
        const mongoAdmins = await db.collection('users').find({ role: 'ADMIN' }).toArray();
        for (const a of mongoAdmins) {
          if (a?.email || a?.id) {
            const k = (a.email || a.id).toLowerCase();
            if (!mergedMap.has(k)) mergedMap.set(k, a);
          }
        }
      }
    } catch (err: any) {
      console.warn('[Admins GET Mongo Warning]:', err?.message || err);
    }

    // 3. Fallback: coAdmins stored in backend settings repository
    try {
      const settings = await fetchBackendSettings(token);
      const coAdmins: any[] = settings?.coAdmins || [];
      for (const a of coAdmins) {
        if (a?.email || a?.id) {
          const k = (a.email || a.id).toLowerCase();
          if (!mergedMap.has(k)) mergedMap.set(k, a);
        }
      }
    } catch {}

    // 4. Fallback: Bundled and local users.json data store
    try {
      const users = await readLocalStoreJson<any[]>('users.json');
      if (Array.isArray(users)) {
        for (const a of users.filter((u: any) => u.role === 'ADMIN')) {
          if (a?.email || a?.id) {
            const k = (a.email || a.id).toLowerCase();
            if (!mergedMap.has(k)) mergedMap.set(k, a);
          }
        }
      }
    } catch {}

    // 5. Dynamic in-memory administrator registry (active warm instance)
    for (const a of getDynamicAdmins()) {
      if (a?.email || a?.id) {
        const k = (a.email || a.id).toLowerCase();
        if (!mergedMap.has(k)) mergedMap.set(k, a);
      }
    }

    // 6. Resilient cookie vault for browser persistence
    const vaultCookie = request.cookies.get('nextech_coadmins_vault')?.value;
    if (vaultCookie) {
      try {
        const vaultList = verifyVaultToken(vaultCookie);
        for (const a of vaultList) {
          if (a?.email || a?.id) {
            const k = (a.email || a.id).toLowerCase();
            if (!mergedMap.has(k)) mergedMap.set(k, a);
          }
        }
      } catch {}
    }

    // 7. Filter out any administrator accounts recorded in deleted_admins registry
    const deletedIdentifiers = new Set<string>();
    try {
      const db = await getMongoDb();
      if (db) {
        const deletedDocs = await db.collection('deleted_admins').find().toArray();
        for (const doc of deletedDocs) {
          if (doc.target) deletedIdentifiers.add(String(doc.target).toLowerCase().trim());
          if (doc.id) deletedIdentifiers.add(String(doc.id).toLowerCase().trim());
          if (doc.email) deletedIdentifiers.add(String(doc.email).toLowerCase().trim());
        }
      }
    } catch {}

    const allAdmins = Array.from(mergedMap.values())
      .filter((a: any) => {
        const emailKey = (a.email || '').toLowerCase().trim();
        const idKey = (a.id || '').toLowerCase().trim();
        const userKey = (a.username || '').toLowerCase().trim();

        if (emailKey && (deletedIdentifiers.has(emailKey) || isDeletedAdmin(emailKey))) return false;
        if (idKey && (deletedIdentifiers.has(idKey) || isDeletedAdmin(idKey))) return false;
        if (userKey && (deletedIdentifiers.has(userKey) || isDeletedAdmin(userKey))) return false;
        return true;
      })
      .map(sanitizeUser);

    return NextResponse.json({ success: true, data: allAdmins });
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
  const token = getRequestToken(request)!;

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

    let mongoSaved = false;
    let backendSaved = false;
    let settingsSaved = false;

    // 1. Authoritative direct insert into MongoDB Atlas database "nextech_ecommerce", collection "users"
    try {
      const db = await getMongoDb();
      if (db) {
        const usersCol = db.collection('users');
        const existingUser = await usersCol.findOne({
          $or: [{ email: cleanEmail }, { username: cleanUsername }],
        });

        if (existingUser) {
          if (existingUser.email?.toLowerCase() === cleanEmail) {
            return NextResponse.json(
              { success: false, error: { message: 'An account with this email already exists.' } },
              { status: 400 }
            );
          }
          if (existingUser.username?.toLowerCase() === cleanUsername) {
            return NextResponse.json(
              { success: false, error: { message: 'An account with this username already exists.' } },
              { status: 409 }
            );
          }
        }

        await usersCol.insertOne({ ...newAdmin });
        mongoSaved = true;
        console.log(`[MongoDB] Created admin directly in nextech_ecommerce.users (id: ${newAdmin.id})`);

        // Clear from deleted_admins registry if previously removed
        try {
          await db.collection('deleted_admins').deleteMany({
            $or: [
              { target: cleanEmail },
              { email: cleanEmail },
              { target: cleanUsername },
            ],
          });
        } catch {}

        // Also persist to settings collection coAdmins with passwordHash intact (NEVER sanitize when storing)
        try {
          const settingsCol = db.collection('settings');
          await settingsCol.updateOne(
            { id: 'global_settings' },
            {
              $pull: {
                coAdmins: {
                  $or: [{ email: cleanEmail }, { username: cleanUsername }, { id: newAdmin.id }],
                },
              },
            } as any
          );
          await settingsCol.updateOne(
            { id: 'global_settings' },
            { $push: { coAdmins: newAdmin } } as any,
            { upsert: false }
          );
        } catch {}
      }
    } catch (mongoErr: any) {
      console.warn('[MongoDB Insert Admin Warning]:', mongoErr?.message || mongoErr);
    }

    // 2. Save into backend settings coAdmins
    try {
      const settings = await fetchBackendSettings(token);
      if (settings) {
        const existingCoAdmins: any[] = settings?.coAdmins || [];
        const updatedCoAdmins = [
          ...existingCoAdmins.filter((a: any) => a.id !== newAdmin.id && a.email?.toLowerCase() !== cleanEmail),
          newAdmin,
        ];
        settingsSaved = await saveBackendSettings(token, { coAdmins: updatedCoAdmins });
      }
    } catch {}

    // 3. Relay to Express only when direct persistence was unavailable.
    // Direct Mongo/settings persistence is authoritative for serverless deployments,
    // so an unreachable or older upstream must not turn a successful creation into a 404.
    if (!mongoSaved && !settingsSaved) {
      try {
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
        if (upstream.ok) {
          backendSaved = true;
        } else {
          try {
            const errPayload = await upstream.json();
            if (errPayload?.error?.message && upstream.status !== 404) {
              return NextResponse.json(
                { success: false, error: { message: errPayload.error.message } },
                { status: upstream.status }
              );
            }
          } catch {}
        }
      } catch {}
    }

    if (!mongoSaved && !backendSaved && !settingsSaved && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Unable to persist new administrator to database or backend service. Please try again.',
          },
        },
        { status: 503 }
      );
    }

    // 4. Register dynamically in memory
    registerDynamicAdmin(newAdmin);

    // 5. Best-effort browser cookie vault update (never fail if JWT_SECRET is omitted on frontend runtime)
    let vaultToken = '';
    try {
      const currentVault = request.cookies.get('nextech_coadmins_vault')?.value;
      const existingVaultAdmins = currentVault ? verifyVaultToken(currentVault) : [];
      const updatedVaultAdmins = [
        ...existingVaultAdmins.filter((a: any) => a.id !== newAdmin.id && a.email?.toLowerCase() !== cleanEmail),
        newAdmin,
      ];
      vaultToken = createVaultToken(updatedVaultAdmins);
    } catch {}

    const response = NextResponse.json(
      {
        success: true,
        data: sanitizeUser(newAdmin),
        message: 'New administrator account created successfully with full administrative permissions.',
      },
      { status: 201 }
    );

    if (vaultToken) {
      response.cookies.set('nextech_coadmins_vault', vaultToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60,
        path: '/',
      });
    }

    return response;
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
