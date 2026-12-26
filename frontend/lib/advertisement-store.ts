import crypto from 'node:crypto';
import { getMongoDb } from '@/lib/mongodb';
import {
  isAdvertisementCurrentlyActive,
  normalizeAdvertisement,
} from '@/lib/advertisements';
import type { Advertisement } from '@/types';

const ADVERTISEMENTS_COLLECTION = 'banners';
const AUDIT_COLLECTION = 'audit_logs';

export class AdvertisementStoreUnavailableError extends Error {
  constructor() {
    super('Advertisement database is unavailable.');
    this.name = 'AdvertisementStoreUnavailableError';
  }
}

export interface AdvertisementActor {
  id?: string;
  email?: string;
  role?: string;
}

async function requireDb() {
  const db = await getMongoDb();
  if (!db) throw new AdvertisementStoreUnavailableError();
  return db;
}

function stripUndefined(input: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

function compareAdvertisements(a: Advertisement, b: Advertisement): number {
  const byOrder = (Number(a.order) || 0) - (Number(b.order) || 0);
  if (byOrder !== 0) return byOrder;
  return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
}

async function writeAuditLog(
  db: Awaited<ReturnType<typeof requireDb>>,
  actor: AdvertisementActor,
  action: 'CREATE' | 'UPDATE' | 'DELETE',
  resourceId: string,
  details: Record<string, any>,
): Promise<void> {
  try {
    await db.collection(AUDIT_COLLECTION).insertOne({
      id: `audit_${crypto.randomUUID()}`,
      userId: actor.id || 'admin',
      userEmail: actor.email || 'admin@nextechsystem.com',
      userRole: actor.role || 'ADMIN',
      action,
      resource: 'ADVERTISEMENT_POPUP',
      resourceId,
      details,
      createdAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.warn('[Advertisement fallback] Failed to write audit log:', err?.message || err);
  }
}

export async function listAdvertisementsFromMongo(): Promise<Advertisement[]> {
  const db = await requireDb();
  const docs = await db
    .collection(ADVERTISEMENTS_COLLECTION)
    .find({ position: 'POPUP' }, { projection: { _id: 0 } })
    .toArray();
  return docs.map((doc) => normalizeAdvertisement(doc)).sort(compareAdvertisements);
}

export async function listActiveAdvertisementsFromMongo(): Promise<Advertisement[]> {
  const all = await listAdvertisementsFromMongo();
  const now = new Date();
  return all
    .filter((ad) => isAdvertisementCurrentlyActive(ad, now))
    .sort(compareAdvertisements);
}

export async function findAdvertisementByIdFromMongo(id: string): Promise<Advertisement | null> {
  const db = await requireDb();
  const doc = await db
    .collection(ADVERTISEMENTS_COLLECTION)
    .findOne({ id, position: 'POPUP' }, { projection: { _id: 0 } });
  return doc ? normalizeAdvertisement(doc) : null;
}

export async function createAdvertisementInMongo(
  data: Partial<Advertisement>,
  actor: AdvertisementActor,
): Promise<Advertisement> {
  const db = await requireDb();
  const now = new Date().toISOString();
  const doc = stripUndefined({
    ...data,
    id: `advertisement_${crypto.randomUUID()}`,
    position: 'POPUP',
    createdAt: now,
    updatedAt: now,
  });
  await db.collection(ADVERTISEMENTS_COLLECTION).insertOne(doc as any);
  await writeAuditLog(db, actor, 'CREATE', String(doc.id), {
    title: doc.title,
    isActive: doc.isActive,
  });
  return normalizeAdvertisement(doc);
}

export async function updateAdvertisementInMongo(
  id: string,
  data: Partial<Advertisement>,
  actor: AdvertisementActor,
): Promise<Advertisement | null> {
  const db = await requireDb();
  const collection = db.collection(ADVERTISEMENTS_COLLECTION);
  const existing = await collection.findOne(
    { id, position: 'POPUP' },
    { projection: { _id: 0 } },
  );
  if (!existing) return null;

  const updatedAt = new Date().toISOString();
  const updates = stripUndefined({
    ...data,
    position: 'POPUP',
    updatedAt,
  });
  await collection.updateOne(
    { id, position: 'POPUP' },
    { $set: updates },
  );
  const updated = await collection.findOne(
    { id, position: 'POPUP' },
    { projection: { _id: 0 } },
  );
  if (!updated) return null;
  const normalized = normalizeAdvertisement(updated);
  await writeAuditLog(db, actor, 'UPDATE', id, {
    title: normalized.title,
    isActive: normalized.isActive,
  });
  return normalized;
}

export async function deleteAdvertisementFromMongo(
  id: string,
  actor: AdvertisementActor,
): Promise<boolean> {
  const db = await requireDb();
  const collection = db.collection(ADVERTISEMENTS_COLLECTION);
  const existing = await collection.findOne(
    { id, position: 'POPUP' },
    { projection: { _id: 0 } },
  );
  if (!existing) return false;
  const result = await collection.deleteOne({ id, position: 'POPUP' });
  if (result.deletedCount === 0) return false;
  await writeAuditLog(db, actor, 'DELETE', id, { title: existing.title });
  return true;
}
