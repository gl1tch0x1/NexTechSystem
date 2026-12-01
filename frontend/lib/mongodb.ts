import { MongoClient, Db } from 'mongodb';
import bundledCategoriesData from '@/data/categories.json';
import bundledBrandsData from '@/data/brands.json';
import bundledSettingsData from '@/data/settings.json';

const uri = process.env.MONGODB_URI || '';
const dbName = process.env.MONGODB_DB_NAME || 'nextech_ecommerce';

let client: MongoClient | null = null;
let clientPromise: Promise<MongoClient> | null = null;

// Mongo is optional in local/offline deployments. After a failed connection,
// stay quiet for a short cooldown so every request does not pay the 5s timeout.
const MONGO_RETRY_COOLDOWN_MS = 15_000;
let mongoUnavailableUntil = 0;

export async function syncAllBundledDataToMongo(db: Db): Promise<{
  usersSynced: number;
  categoriesSynced: number;
  brandsSynced: number;
  settingsSynced: number;
}> {
  let usersSynced = 0;
  let categoriesSynced = 0;
  let brandsSynced = 0;
  let settingsSynced = 0;

  try {
    // 2. Synchronize categories taxonomy if collection is underpopulated
    const categoriesCol = db.collection('categories');
    const catCount = await categoriesCol.countDocuments({});
    const allBundledCategories = Array.isArray(bundledCategoriesData) ? (bundledCategoriesData as any[]) : [];
    if (catCount < allBundledCategories.length) {
      const catOps = allBundledCategories.map(cat => ({
        updateOne: {
          filter: { $or: [{ id: cat.id }, { slug: cat.slug }] },
          update: { $setOnInsert: cat },
          upsert: true,
        },
      }));
      if (catOps.length > 0) {
        const res = await categoriesCol.bulkWrite(catOps, { ordered: false });
        categoriesSynced = res.upsertedCount || 0;
      }
    }

    // 3. Synchronize hardware brands & enterprise vendors if underpopulated
    const brandsCol = db.collection('brands');
    const brandCount = await brandsCol.countDocuments({});
    const allBundledBrands = Array.isArray(bundledBrandsData) ? (bundledBrandsData as any[]) : [];
    if (brandCount < allBundledBrands.length) {
      const brandOps = allBundledBrands.map(brand => ({
        updateOne: {
          filter: { $or: [{ id: brand.id }, { slug: brand.slug }] },
          update: { $setOnInsert: brand },
          upsert: true,
        },
      }));
      if (brandOps.length > 0) {
        const res = await brandsCol.bulkWrite(brandOps, { ordered: false });
        brandsSynced = res.upsertedCount || 0;
      }
    }

    // 4. Synchronize system governance & global settings if missing
    const settingsCol = db.collection('settings');
    const allBundledSettings = Array.isArray(bundledSettingsData) ? (bundledSettingsData as any[]) : [];
    for (const setting of allBundledSettings) {
      if (!setting.id) continue;
      const res = await settingsCol.updateOne(
        { id: setting.id },
        { $setOnInsert: setting },
        { upsert: true }
      );
      if (res.upsertedCount) settingsSynced++;
    }
  } catch (err: any) {
    console.warn('[MongoDB Full Auto-Sync Warning]:', err?.message || err);
  }

  return { usersSynced, categoriesSynced, brandsSynced, settingsSynced };
}

export async function getMongoDb(): Promise<Db | null> {
  if (!uri) return null;
  if (Date.now() < mongoUnavailableUntil) return null;

  try {
    if (!clientPromise) {
      client = new MongoClient(uri, {
        connectTimeoutMS: 5000,
        socketTimeoutMS: 8000,
        serverSelectionTimeoutMS: 5000,
      });
      clientPromise = client.connect();
    }
    const c = await clientPromise;
    const db = c.db(dbName);
    mongoUnavailableUntil = 0;

    return db;
  } catch (err: any) {
    console.warn('[MongoDB Frontend Client Warning]:', err?.message || err);
    clientPromise = null;
    mongoUnavailableUntil = Date.now() + MONGO_RETRY_COOLDOWN_MS;
    return null;
  }
}
