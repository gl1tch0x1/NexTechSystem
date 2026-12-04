import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('duplicate order lines deduct stock as a single aggregated quantity', async (t) => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nextech-inventory-lines-'));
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
  const { inventoryService } = await import('../src/services/inventory.service.js');
  await dbStore.create('products', {
    id: 'duplicate-stock-product',
    name: 'Duplicate Stock Test',
    stock: 3,
    variants: [],
  });

  await assert.rejects(
    inventoryService.deductStock([
      { productId: 'duplicate-stock-product', quantity: 2 },
      { productId: 'duplicate-stock-product', quantity: 2 },
    ]),
    /Insufficient inventory/,
  );

  assert.equal(
    (await dbStore.findById<{ id: string; stock: number }>('products', 'duplicate-stock-product'))?.stock,
    3,
  );
});
