import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

test('legacy ComNet storeName is migrated to NexTech Systems with logo on read', async () => {
  const cwd = process.cwd();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nextech-settings-brand-'));
  fs.mkdirSync(path.join(root, 'backend', 'data_store'), { recursive: true });
  process.chdir(root);

  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_SECRET: 'settings-branding-test-key',
    ENABLE_MONGODB: 'false',
    CLOUDFLARE_SECURITY_ENABLED: 'false',
  });

  try {
    const { settingsRepository } = await import('../src/repositories/settings.repository.js');

    // Seed the legacy row exactly as older builds/bundled data left it.
    await (settingsRepository as any).create({
      id: 'global_settings',
      storeName: 'ComNet International L.L.C.',
      supportEmail: 'support@nextechsystem.com',
      supportPhone: '+971 4 800 TECH',
      defaultCurrency: 'AED',
      currencySymbol: 'AED ',
      taxRate: 5,
      standardShippingFee: 25,
      freeShippingThreshold: 500,
      address: 'Dubai, UAE',
      taxRegistrationNumber: 'TRN-TEST',
      isAnnouncementActive: true,
    });

    const corrected = await settingsRepository.getSettings();
    assert.equal(corrected.storeName, 'NexTech Systems');
    assert.equal(corrected.logoUrl, '/images/nextech-logo.webp');

    // Correction is persisted, not just in-memory.
    const persisted = await (settingsRepository as any).findById('global_settings');
    assert.equal(persisted.storeName, 'NexTech Systems');
    assert.equal(persisted.logoUrl, '/images/nextech-logo.webp');

    // A deliberately customised (non-legacy) name/logo is preserved.
    await settingsRepository.updateSettings({ storeName: 'NexTech Systems', logoUrl: '/images/custom-logo.webp' } as any);
    const preserved = await settingsRepository.getSettings();
    assert.equal(preserved.storeName, 'NexTech Systems');
    assert.equal(preserved.logoUrl, '/images/custom-logo.webp');
  } finally {
    process.chdir(cwd);
    try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows lock */ }
  }
});
