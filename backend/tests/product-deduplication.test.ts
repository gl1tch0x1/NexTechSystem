import { test } from 'node:test';
import assert from 'node:assert/strict';

test('product service removes duplicate catalog IDs and SKUs', async (t) => {
  const { productRepository } = await import('../src/repositories/product.repository.js');
  const { productService } = await import('../src/services/product.service.js');
  const originalFind = productRepository.find;

  t.after(() => {
    productRepository.find = originalFind;
  });

  productRepository.find = async () =>
    [
      {
        id: 'prod_duplicate',
        sku: 'SKU-DUPLICATE',
        name: 'Duplicate Product',
        slug: 'duplicate-product',
        categoryId: 'cat_components',
        categoryName: 'Components',
        brandId: 'brand_test',
        brandName: 'Test Brand',
        price: 100,
        stock: 10,
        isActive: true,
        approvalStatus: 'APPROVED',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'prod_duplicate',
        sku: 'SKU-DUPLICATE',
        name: 'Duplicate Product',
        slug: 'duplicate-product',
        categoryId: 'cat_components',
        categoryName: 'Components',
        brandId: 'brand_test',
        brandName: 'Test Brand',
        price: 100,
        stock: 10,
        isActive: true,
        approvalStatus: 'APPROVED',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'prod_second',
        sku: 'SKU-SECOND',
        name: 'Second Product',
        slug: 'second-product',
        categoryId: 'cat_components',
        categoryName: 'Components',
        brandId: 'brand_test',
        brandName: 'Test Brand',
        price: 200,
        stock: 5,
        isActive: true,
        approvalStatus: 'APPROVED',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ] as any;

  const result = await productService.getProducts({ isAdmin: true, limit: 100 });
  assert.equal(result.products.length, 2);
  assert.equal(result.total, 2);
  assert.equal(new Set(result.products.map(product => product.id)).size, 2);
});
