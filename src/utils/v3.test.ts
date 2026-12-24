import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STORE_PRODUCTS } from '../data/catalog.ts';
import {
  buildCustomerInsights,
  evaluateCatalogGrounding,
  filterProductsByBudget,
  sanitizeAiProductIds,
  toVerifiedCatalogSlice,
} from './intelligence.ts';

describe('SCENTORA V3 intelligence helpers', () => {
  it('sanitizes AI-suggested product IDs strictly against verified catalog', () => {
    const slice = toVerifiedCatalogSlice(DEFAULT_STORE_PRODUCTS);
    const clean = sanitizeAiProductIds(
      ['aura-premium-50', 'hallucinated-scent', 'aura-premium-50', 42, 'noir-signature-30'],
      slice
    );
    assert.deepEqual(clean, ['aura-premium-50', 'noir-signature-30']);
  });

  it('filters catalog strictly within budget', () => {
    const under1000 = filterProductsByBudget(DEFAULT_STORE_PRODUCTS, 1000);
    assert.ok(under1000.length >= 2);
    assert.ok(under1000.every((p) => p.price <= 1000));
    assert.equal(filterProductsByBudget(DEFAULT_STORE_PRODUCTS, 100).length, 0);
  });

  it('builds deterministic customer insights from orders, wardrobe, and wishlist', () => {
    const summary = buildCustomerInsights({
      orders: [
        {
          status: 'delivered',
          total: 2499,
          items: [{ productId: 'noir-premium-50', collectionId: 'noir', quantity: 1 }],
        },
        {
          status: 'cancelled',
          total: 1549,
          items: [{ productId: 'bloom-signature-30', collectionId: 'bloom', quantity: 1 }],
        },
      ],
      wardrobe: [{ collectionId: 'noir', fillLevel: 'low', status: 'favourite' }],
      wishlistIds: new Set(['noir-signature-30']),
      preferredFamilies: ['woody'],
      products: DEFAULT_STORE_PRODUCTS,
    });

    assert.equal(summary.totalOrders, 1);
    assert.equal(summary.totalSpend, 2499);
    assert.equal(summary.avgOrderValue, 2499);
    assert.equal(summary.dominantCollection, 'noir');
    assert.equal(summary.lowBottlesCount, 1);
    assert.equal(summary.familyShares[0].family, 'woody');
  });

  it('evaluates catalog grounding completeness accurately', () => {
    const healthy = evaluateCatalogGrounding(DEFAULT_STORE_PRODUCTS);
    assert.equal(healthy.gaps.length, 0);
    assert.equal(healthy.fullyGroundedCount, healthy.totalActive);

    const withGap = evaluateCatalogGrounding([
      ...DEFAULT_STORE_PRODUCTS,
      {
        ...DEFAULT_STORE_PRODUCTS[0],
        id: 'incomplete-item',
        description: 'Short',
        families: [],
      },
    ]);
    assert.equal(withGap.gaps.length, 1);
    assert.ok(withGap.gaps[0].missing.includes('description'));
    assert.ok(withGap.gaps[0].missing.includes('families'));
  });
});
