import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import jwt from 'jsonwebtoken';

const MANAGED_IMAGE = `/api/upload/${'a'.repeat(24)}`;
const MANAGED_IMAGE_2 = `/api/upload/${'b'.repeat(24)}`;

test('advertisement pamphlet popup: only ADMIN/PRODUCT_EDITOR can add an image; public popup honours active+schedule', async () => {
  const cwd = process.cwd();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nextech-ad-test-'));
  fs.mkdirSync(path.join(root, 'backend', 'data_store'), { recursive: true });
  process.chdir(root);

  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_SECRET: 'advertisement-test-key',
    ENABLE_MONGODB: 'false',
    CLOUDFLARE_SECURITY_ENABLED: 'false',
    ALLOWED_ORIGINS: 'http://localhost:3000',
    ALLOW_DEV_OTP: 'true',
    ALLOW_DEV_WEBHOOK_BYPASS: 'true',
  });

  const { userRepository } = await import('../src/repositories/user.repository.js');
  const { productRepository } = await import('../src/repositories/product.repository.js');
  await userRepository.create({ id: 'ad_admin', name: 'Admin', email: 'admin@ad.invalid', role: 'ADMIN', isActive: true } as any);
  await userRepository.create({ id: 'ad_editor', name: 'Editor', email: 'editor@ad.invalid', role: 'PRODUCT_EDITOR', isActive: true } as any);
  await userRepository.create({ id: 'ad_customer', name: 'Customer', email: 'customer@ad.invalid', role: 'CUSTOMER', isActive: true } as any);
  await userRepository.create({ id: 'ad_reseller', name: 'Reseller', email: 'reseller@ad.invalid', role: 'RESELLER', isActive: true } as any);
  productRepository.find = async () => [] as any;

  const { createApp } = await import('../src/app.js');
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const sign = (id: string, email: string, role: string) =>
    jwt.sign({ id, email, role }, process.env.JWT_SECRET!);
  const adminToken = sign('ad_admin', 'admin@ad.invalid', 'ADMIN');
  const editorToken = sign('ad_editor', 'editor@ad.invalid', 'PRODUCT_EDITOR');
  const customerToken = sign('ad_customer', 'customer@ad.invalid', 'CUSTOMER');
  const resellerToken = sign('ad_reseller', 'reseller@ad.invalid', 'RESELLER');
  const origin = { Origin: 'http://localhost:3000' };

  const call = async (method: string, urlPath: string, token?: string, body?: any) => {
    const res = await fetch(base + urlPath, {
      method,
      headers: {
        ...origin,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = {};
    try { json = JSON.parse(text); } catch { /* keep empty */ }
    return { status: res.status, json, text };
  };

  try {
    // No pamphlet yet: public popup is empty (customer sees nothing).
    const empty = await call('GET', '/api/content/advertisement-popup');
    assert.equal(empty.status, 200, empty.text);
    assert.equal(empty.json.data.advertisement, null);
    assert.deepEqual(empty.json.data.advertisements, []);

    // Customer, reseller and anonymous visitors cannot add an advertisement.
    const customerCreate = await call('POST', '/api/admin/cms/advertisements', customerToken, {
      imageUrl: MANAGED_IMAGE,
    });
    assert.equal(customerCreate.status, 403, customerCreate.text);
    const resellerCreate = await call('POST', '/api/admin/cms/advertisements', resellerToken, {
      imageUrl: MANAGED_IMAGE,
    });
    assert.equal(resellerCreate.status, 403, resellerCreate.text);
    const anonCreate = await call('POST', '/api/admin/cms/advertisements', undefined, {
      imageUrl: MANAGED_IMAGE,
    });
    assert.ok(anonCreate.status === 401 || anonCreate.status === 403, anonCreate.text);

    // Missing or unsafe image URL is rejected even for a Product Editor.
    const noImage = await call('POST', '/api/admin/cms/advertisements', editorToken, {});
    assert.equal(noImage.status, 400, noImage.text);
    const badImage = await call('POST', '/api/admin/cms/advertisements', editorToken, {
      imageUrl: 'javascript:alert(1)',
    });
    assert.equal(badImage.status, 400, badImage.text);

    // Product Editor CAN add the pamphlet image (image-only payload).
    const created = await call('POST', '/api/admin/cms/advertisements', editorToken, {
      imageUrl: MANAGED_IMAGE,
    });
    assert.equal(created.status, 201, created.text);
    assert.equal(created.json.data.position, 'POPUP');
    assert.equal(created.json.data.imageUrl, MANAGED_IMAGE);
    assert.equal(created.json.data.isActive, true);
    const adId = created.json.data.id;
    assert.ok(adId);

    // It now pops up publicly for customers.
    const popup = await call('GET', '/api/content/advertisement-popup');
    assert.equal(popup.status, 200, popup.text);
    assert.equal(popup.json.data.advertisement.id, adId);
    assert.equal(popup.json.data.advertisement.imageUrl, MANAGED_IMAGE);

    // Product Editor still cannot use the ADMIN-only CMS layout endpoints.
    const layout = await call('GET', '/api/admin/cms/layout', editorToken);
    assert.equal(layout.status, 403, layout.text);

    // Replacing the image works with an image-only partial payload.
    const replaced = await call('PUT', `/api/admin/cms/advertisements/${adId}`, editorToken, {
      imageUrl: MANAGED_IMAGE_2,
    });
    assert.equal(replaced.status, 200, replaced.text);
    assert.equal(replaced.json.data.imageUrl, MANAGED_IMAGE_2);
    const afterReplace = await call('GET', '/api/content/advertisement-popup');
    assert.equal(afterReplace.json.data.advertisement.imageUrl, MANAGED_IMAGE_2);

    // Deactivating hides it from the popup immediately.
    const deactivated = await call('PUT', `/api/admin/cms/advertisements/${adId}`, adminToken, { isActive: false });
    assert.equal(deactivated.status, 200, deactivated.text);
    const afterOff = await call('GET', '/api/content/advertisement-popup');
    assert.equal(afterOff.json.data.advertisement, null);

    // A future-scheduled pamphlet does not pop up yet.
    const scheduled = await call('POST', '/api/admin/cms/advertisements', adminToken, {
      imageUrl: MANAGED_IMAGE,
      startDate: new Date(Date.now() + 86400000).toISOString(),
    });
    assert.equal(scheduled.status, 201, scheduled.text);
    const afterSchedule = await call('GET', '/api/content/advertisement-popup');
    assert.equal(afterSchedule.json.data.advertisement, null);

    // Delete works for Product Editor and clears the scheduled ad.
    const deleted = await call('DELETE', `/api/admin/cms/advertisements/${scheduled.json.data.id}`, editorToken);
    assert.equal(deleted.status, 200, deleted.text);
    const list = await call('GET', '/api/admin/cms/advertisements', editorToken);
    assert.equal(list.status, 200, list.text);
    assert.equal(list.json.data.length, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    process.chdir(cwd);
    try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows lock */ }
  }
});
