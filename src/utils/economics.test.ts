import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AURA_50ML_EXAMPLE,
  BASELINE_ECONOMICS,
  calculateAuraPricingFormulas,
  calculateOrderEconomics,
  clampNumber,
  computeManufacturingCogs,
  formatINR,
  formatINRRange,
} from './economics';
import { computeReplenishTotal } from './intelligence';
import {
  addItemToBag,
  computeBagTotals,
  removeItemFromBag,
  updateBagQuantity,
  validateSampleOrderForm,
} from './bag';

test('baseline ₹2,499 order economics matches exact brief figures', () => {
  const result = calculateOrderEconomics(BASELINE_ECONOMICS);
  assert.equal(result.orderValue, 2499);
  assert.equal(result.totalListedCosts, 1225);
  assert.equal(result.remainingContribution, 1274);
  assert.equal(result.isNegativeContribution, false);
  assert.equal(result.costSharePercent, 49);
  assert.equal(result.contributionPercent, 51);
});

test('adjusting marketing cost recalculates total costs and remaining contribution', () => {
  const result = calculateOrderEconomics({
    ...BASELINE_ECONOMICS,
    marketingAcquisition: 650,
  });
  assert.equal(result.totalListedCosts, 1425);
  assert.equal(result.remainingContribution, 1074);
  assert.equal(result.isNegativeContribution, false);
});

test('costs exceeding order value flag negative contribution', () => {
  const result = calculateOrderEconomics({
    orderValue: 1000,
    productAndPackaging: 600,
    shippingAndFulfilment: 100,
    paymentFees: 50,
    marketingAcquisition: 400,
    returnsDamageProvision: 50,
  });
  assert.equal(result.totalListedCosts, 1200);
  assert.equal(result.remainingContribution, -200);
  assert.equal(result.isNegativeContribution, true);
});

test('formatINR formats Indian rupee amounts and ranges accurately', () => {
  assert.equal(formatINR(2499), '₹2,499');
  assert.equal(formatINR(1274), '₹1,274');
  assert.equal(formatINR(-200), '-₹200');
  assert.equal(formatINRRange(1999, 2999), '₹1,999–2,999');
  assert.equal(clampNumber(9999, 0, 1000), 1000);
  assert.equal(clampNumber(NaN, 100, 1000), 100);
});

test('bag helpers add, merge, increment, decrement, remove, and compute totals', () => {
  const sampleItem = {
    formatId: 'premium-perfume',
    formatName: 'Premium Perfume',
    collectionId: 'noir' as const,
    collectionName: 'NOIR',
    sizeId: '50ml-baseline',
    sizeLabel: '50 ml (baseline)',
    unitPrice: 2499,
    image: '/src/assets/images/test.jpg',
  };

  let bag = addItemToBag([], sampleItem);
  assert.equal(bag.length, 1);
  assert.equal(computeBagTotals(bag).itemCount, 1);
  assert.equal(computeBagTotals(bag).subtotal, 2499);

  // Adding same SKU increments quantity
  bag = addItemToBag(bag, sampleItem);
  assert.equal(bag.length, 1);
  assert.equal(computeBagTotals(bag).itemCount, 2);
  assert.equal(computeBagTotals(bag).subtotal, 4998);

  // Decrementing updates quantity, dropping to 0 removes item
  const key = bag[0].key;
  bag = updateBagQuantity(bag, key, -1);
  assert.equal(computeBagTotals(bag).itemCount, 1);

  bag = updateBagQuantity(bag, key, -1);
  assert.equal(bag.length, 0);

  // Remove helper removes matching item cleanly
  const bag2 = addItemToBag([], sampleItem);
  assert.equal(removeItemFromBag(bag2, bag2[0].key).length, 0);
});

test('validateSampleOrderForm rejects invalid inputs and accepts valid details', () => {
  const invalid = validateSampleOrderForm({ name: 'A', email: 'bad', city: '' });
  assert.ok(invalid.name);
  assert.ok(invalid.email);
  assert.ok(invalid.city);

  const valid = validateSampleOrderForm({
    name: 'Meera Nair',
    email: 'meera@example.com',
    city: 'Mumbai',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('Formulas A–E match the illustrative ₹1,699 50 ml AURA unit economics table', () => {
  const cogs = computeManufacturingCogs({
    fragrance: 180,
    bottle: 95,
    pump: 25,
    cap: 30,
    label: 15,
    box: 45,
    filling: 20,
    qc: 20,
  });
  assert.equal(cogs, 430);

  const res = calculateAuraPricingFormulas(AURA_50ML_EXAMPLE);
  assert.equal(res.customerPrice, 1699);
  assert.equal(res.netSales, 1440);
  assert.equal(res.paymentFee, 34);
  assert.equal(res.contributionPerOrder, 616);
  assert.equal(res.contributionMarginPercent, 42.8);
  assert.equal(res.grossMarginPercent, 70.1);
  assert.equal(res.breakEvenUnits, 244);
});

test('SCENTORA Replenish computes 5% recurring discount accurately', () => {
  const single = computeReplenishTotal(1699, 1);
  assert.equal(single.regularTotal, 1699);
  assert.equal(single.discountAmount, 85);
  assert.equal(single.discountedTotal, 1614);

  const clamped = computeReplenishTotal(1699, 5);
  assert.equal(clamped.regularTotal, 5097);
});
