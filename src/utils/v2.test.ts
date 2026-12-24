import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STORE_PRODUCTS } from '../data/catalog.ts';
import {
  inferTopCollection,
  scoreProducts,
  validateCheckoutDetails,
  validatePincode,
} from './recommendations.ts';
import {
  calculateEarnedPoints,
  computeNextReminderISO,
  generateCouponCode,
  getLoyaltyTier,
  resolveCouponDiscount,
} from './rewards.ts';

describe('SCENTORA V2 recommendations engine', () => {
  it('infers NOIR for woody bold evening profiles', () => {
    const top = inferTopCollection({
      preferredFamilies: ['woody', 'sweet'],
      preferredIntensity: 'bold',
      preferredOccasion: 'evening',
      preferredClimate: 'cool',
      preferredFormat: 'Premium Perfume',
    });
    assert.equal(top, 'noir');
  });

  it('infers AURA for fresh citrus daily profiles', () => {
    const top = inferTopCollection({
      preferredFamilies: ['fresh', 'citrus'],
      preferredIntensity: 'moderate',
      preferredOccasion: 'daily',
      preferredClimate: 'warm',
      preferredFormat: 'Any',
    });
    assert.equal(top, 'aura');
  });

  it('ranks matching products first with explanations and bounded scores', () => {
    const recs = scoreProducts(DEFAULT_STORE_PRODUCTS, {
      preferredFamilies: ['floral'],
      preferredIntensity: 'soft',
      preferredOccasion: 'gifting',
      preferredClimate: 'morning',
      preferredFormat: 'Premium Perfume',
    });
    assert.ok(recs.length >= 6);
    assert.equal(recs[0].product.collectionId, 'bloom');
    assert.ok(recs[0].matchScore >= recs[recs.length - 1].matchScore);
    assert.ok(recs[0].matchScore <= 98 && recs[0].matchScore >= 52);
    assert.ok(recs[0].reasons.length >= 1);
  });

  it('validates 6-digit Indian pincodes and checkout fields strictly', () => {
    assert.equal(validatePincode('400001'), true);
    assert.equal(validatePincode('40001'), false);
    assert.equal(validatePincode('40000A'), false);

    const invalid = validateCheckoutDetails({
      customerName: 'A',
      customerEmail: 'bad-email',
      customerPhone: '123',
      shippingAddress: 'No',
      city: '',
      pincode: '12',
    });
    assert.ok(invalid.customerName);
    assert.ok(invalid.customerEmail);
    assert.ok(invalid.customerPhone);
    assert.ok(invalid.shippingAddress);
    assert.ok(invalid.city);
    assert.ok(invalid.pincode);
  });
});

describe('SCENTORA V2 rewards & replenishment', () => {
  it('calculates earned points and caps per-order write at 500', () => {
    assert.equal(calculateEarnedPoints(2499), 249);
    assert.equal(calculateEarnedPoints(649), 64);
    assert.equal(calculateEarnedPoints(10000), 500);
    assert.equal(calculateEarnedPoints(-50), 0);
  });

  it('resolves loyalty tiers accurately', () => {
    assert.equal(getLoyaltyTier(0).name, 'Leaf');
    assert.equal(getLoyaltyTier(250).name, 'Botanical');
    assert.equal(getLoyaltyTier(650).name, 'Atelier');
  });

  it('validates generated coupon codes and caps discount at subtotal', () => {
    const code = generateCouponCode('SCENT100', '9K2M');
    assert.equal(code, 'SCENT100-9K2M');
    const resolved = resolveCouponDiscount(code, 80);
    assert.equal(resolved.valid, true);
    assert.equal(resolved.discount, 80);

    const bad = resolveCouponDiscount('INVALID', 1000);
    assert.equal(bad.valid, false);
    assert.equal(bad.discount, 0);
  });

  it('computes future restock reminder ISO dates clamped to rule bounds', () => {
    const base = new Date('2026-01-01T00:00:00.000Z');
    assert.equal(computeNextReminderISO(30, base), '2026-01-31');
    assert.equal(computeNextReminderISO(1, base), '2026-01-08');
    assert.equal(computeNextReminderISO(900, base), '2027-01-01');
  });
});
