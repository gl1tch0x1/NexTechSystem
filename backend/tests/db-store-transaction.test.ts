import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('database writes inside a transaction reuse its lock', async (t) => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nextech-db-transaction-'));
  const originalDataDir = process.env.DATA_DIR;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalMongoUri = process.env.MONGODB_URI;
  process.env.DATA_DIR = tempDir;
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = '';
  process.env.ENABLE_MONGODB = 'false';

  t.after(async () => {
    if (originalDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = originalDataDir;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalMongoUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalMongoUri;
    await fs.rm(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  const { dbStore } = await import('../src/config/db-store.js');
  await dbStore.create('lock_regressions', { id: 'product', stock: 10 });

  await dbStore.runTransaction(async () => {
    const updated = await dbStore.update('lock_regressions', 'product', { stock: 9 });
    assert.equal(updated?.stock, 9);
  });

  assert.equal((await dbStore.findById<{ id: string; stock: number }>('lock_regressions', 'product'))?.stock, 9);
});
