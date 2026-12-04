import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('purchase order receipt only commits when all inventory updates succeed', async (t) => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nextech-po-regression-'));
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

  const { adminController } = await import('../src/controllers/admin.controller.js');
  const { productRepository } = await import('../src/repositories/product.repository.js');
  const { purchaseOrderRepository } = await import('../src/repositories/purchase-order.repository.js');
  const originalFindProduct = productRepository.findById;
  const originalUpdateProduct = productRepository.update;
  const originalFindPO = purchaseOrderRepository.findById;
  const originalFindPOByNumber = purchaseOrderRepository.findByPoNumber;
  const originalUpdatePO = purchaseOrderRepository.update;
  const originalCreatePO = purchaseOrderRepository.create;
  const po = {
    id: 'po_test',
    poNumber: 'PO-TEST',
    status: 'ISSUED',
    items: [
      { productId: 'product-1', orderedQuantity: 2, unitCost: 10 },
      { productId: 'product-2', orderedQuantity: 3, unitCost: 20 },
    ],
  };
  const products = new Map([
    ['product-1', { id: 'product-1', stock: 10, costPrice: 8, price: 12 }],
    ['product-2', { id: 'product-2', stock: 20, costPrice: 15, price: 25 }],
  ]);
  let purchaseOrderWrites = 0;
  let purchaseOrderCreates = 0;
  let failSecondProductUpdate = true;

  t.after(() => {
    productRepository.findById = originalFindProduct;
    productRepository.update = originalUpdateProduct;
    purchaseOrderRepository.findById = originalFindPO;
    purchaseOrderRepository.findByPoNumber = originalFindPOByNumber;
    purchaseOrderRepository.update = originalUpdatePO;
    purchaseOrderRepository.create = originalCreatePO;
  });

  purchaseOrderRepository.findById = async () => po as any;
  purchaseOrderRepository.findByPoNumber = async () => null;
  purchaseOrderRepository.update = async (_id, updates) => {
    purchaseOrderWrites += 1;
    return { ...po, ...updates } as any;
  };
  purchaseOrderRepository.create = async (purchaseOrder) => {
    purchaseOrderCreates += 1;
    return purchaseOrder;
  };
  productRepository.findById = async (id) => products.get(id) as any || null;
  productRepository.update = async (id, updates) => {
    const current = products.get(id);
    if (!current) return null;
    if (failSecondProductUpdate && id === 'product-2' && updates.stock === 23) {
      throw new Error('simulated inventory write failure');
    }
    const updated = { ...current, ...updates };
    products.set(id, updated);
    return updated as any;
  };

  const response = () => ({
    statusCode: 200,
    body: undefined as any,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  });
  const invalidCreateResponse = response();
  await adminController.createPurchaseOrder(
    { body: { status: 'RECEIVED' } } as any,
    invalidCreateResponse as any,
  );
  assert.equal(invalidCreateResponse.statusCode, 400);
  assert.equal(purchaseOrderCreates, 0);

  const request = {
    params: { id: po.id },
    body: { status: 'RECEIVED' },
    user: { id: 'admin', email: 'admin@example.invalid', role: 'ADMIN' },
  };

  po.items = [{ productId: 'missing-product', orderedQuantity: 1, unitCost: 1 }];
  const missingProductResponse = response();
  await adminController.updatePOStatus(request as any, missingProductResponse as any);
  assert.equal(missingProductResponse.statusCode, 409);
  assert.equal(purchaseOrderWrites, 0);
  po.items = [
    { productId: 'product-1', orderedQuantity: 2, unitCost: 10 },
    { productId: 'product-2', orderedQuantity: 3, unitCost: 20 },
  ];

  await assert.rejects(
    adminController.updatePOStatus(request as any, response() as any),
    /simulated inventory write failure/,
  );
  assert.equal(products.get('product-1')?.stock, 10);
  assert.equal(products.get('product-2')?.stock, 20);
  assert.equal(purchaseOrderWrites, 0);

  failSecondProductUpdate = false;
  const successResponse = response();
  await adminController.updatePOStatus(request as any, successResponse as any);
  assert.equal(successResponse.statusCode, 200);
  assert.equal(products.get('product-1')?.stock, 12);
  assert.equal(products.get('product-2')?.stock, 23);
  assert.equal(purchaseOrderWrites, 1);
});
