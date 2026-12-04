import assert from 'node:assert/strict';
import test from 'node:test';
import type { Db } from 'mongodb';
import { syncAllBundledDataToMongo } from '../lib/mongodb';

test('bundled bootstrap never writes users because MongoDB is authoritative', async () => {
  let userWrites = 0;
  const collections: Record<string, any> = {
    deleted_admins: {
      find: () => ({ toArray: async () => [] }),
    },
    users: {
      bulkWrite: async () => {
        userWrites++;
        return { upsertedCount: 0, modifiedCount: 0 };
      },
    },
    categories: { countDocuments: async () => Number.MAX_SAFE_INTEGER },
    brands: { countDocuments: async () => Number.MAX_SAFE_INTEGER },
    settings: { updateOne: async () => ({ upsertedCount: 0 }) },
  };
  const db = {
    collection: (name: string) => collections[name],
  } as unknown as Db;

  const result = await syncAllBundledDataToMongo(db);

  assert.equal(userWrites, 0, 'bundled user data must never overwrite the authoritative user collection');
  assert.equal(result.usersSynced, 0);
});
