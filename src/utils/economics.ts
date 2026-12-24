export interface OrderEconomicsInput {
  orderValue: number;
  productAndPackaging: number;
  shippingAndFulfilment: number;
  paymentFees: number;
  marketingAcquisition: number;
  returnsDamageProvision: number;
}

export interface EconomicsLineItem {
  key: keyof Omit<OrderEconomicsInput, 'orderValue'>;
  label: string;
  amount: number;
  sharePercent: number;
  maxSlider: number;
  step: number;
  note: string;
}

export interface OrderEconomicsResult {
  orderValue: number;
  totalListedCosts: number;
  remainingContribution: number;
  costSharePercent: number;
  contributionPercent: number;
  isNegativeContribution: boolean;
  lines: EconomicsLineItem[];
}

export const BASELINE_ECONOMICS: OrderEconomicsInput = {
  orderValue: 2499,
  productAndPackaging: 550,
  shippingAndFulfilment: 100,
  paymentFees: 50,
  marketingAcquisition: 450,
  returnsDamageProvision: 75,
};

export interface EconomicsPreset {
  id: string;
  label: string;
  shortLabel: string;
  values: OrderEconomicsInput;
}

export const ECONOMICS_PRESETS: EconomicsPreset[] = [
  {
    id: 'baseline-2499',
    label: '₹2,499 Baseline',
    shortLabel: 'Baseline',
    values: { ...BASELINE_ECONOMICS },
  },
  {
    id: 'discovery-649',
    label: 'Discovery ₹649',
    shortLabel: 'Discovery',
    values: {
      orderValue: 649,
      productAndPackaging: 170,
      shippingAndFulfilment: 85,
      paymentFees: 15,
      marketingAcquisition: 220,
      returnsDamageProvision: 25,
    },
  },
  {
    id: 'signature-1549',
    label: 'Signature ₹1,549',
    shortLabel: '30 ml',
    values: {
      orderValue: 1549,
      productAndPackaging: 390,
      shippingAndFulfilment: 95,
      paymentFees: 32,
      marketingAcquisition: 380,
      returnsDamageProvision: 50,
    },
  },
  {
    id: 'giftbox-3249',
    label: 'Gift Box ₹3,249',
    shortLabel: 'Gift Box',
    values: {
      orderValue: 3249,
      productAndPackaging: 820,
      shippingAndFulfilment: 130,
      paymentFees: 65,
      marketingAcquisition: 520,
      returnsDamageProvision: 95,
    },
  },
];

export const ECONOMICS_DISCLAIMER =
  'Illustrative only. This is not net profit. Tax treatment, discounts, overheads, salaries and other costs are not fully included. Actual product costs and acquisition costs need supplier quotes and live testing.';

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function formatINRRange(min: number, max: number): string {
  return `${formatINR(min)}–${formatINR(max).replace('₹', '')}`;
}

export function calculateOrderEconomics(input: OrderEconomicsInput): OrderEconomicsResult {
  const orderValue = Math.max(1, Math.round(input.orderValue));
  const productAndPackaging = Math.max(0, Math.round(input.productAndPackaging));
  const shippingAndFulfilment = Math.max(0, Math.round(input.shippingAndFulfilment));
  const paymentFees = Math.max(0, Math.round(input.paymentFees));
  const marketingAcquisition = Math.max(0, Math.round(input.marketingAcquisition));
  const returnsDamageProvision = Math.max(0, Math.round(input.returnsDamageProvision));

  const totalListedCosts =
    productAndPackaging +
    shippingAndFulfilment +
    paymentFees +
    marketingAcquisition +
    returnsDamageProvision;

  const remainingContribution = orderValue - totalListedCosts;
  const costSharePercent = Number(((totalListedCosts / orderValue) * 100).toFixed(1));
  const contributionPercent = Number(((remainingContribution / orderValue) * 100).toFixed(1));

  const lines: EconomicsLineItem[] = [
    {
      key: 'productAndPackaging',
      label: 'Product and packaging',
      amount: productAndPackaging,
      sharePercent: Number(((productAndPackaging / orderValue) * 100).toFixed(1)),
      maxSlider: 1800,
      step: 10,
      note: 'Bottle, juice concentrate, cap, crimp, outer carton',
    },
    {
      key: 'shippingAndFulfilment',
      label: 'Shipping and fulfilment',
      amount: shippingAndFulfilment,
      sharePercent: Number(((shippingAndFulfilment / orderValue) * 100).toFixed(1)),
      maxSlider: 400,
      step: 5,
      note: 'Pick, pack, protective insert, courier slab',
    },
    {
      key: 'paymentFees',
      label: 'Payment fees',
      amount: paymentFees,
      sharePercent: Number(((paymentFees / orderValue) * 100).toFixed(1)),
      maxSlider: 250,
      step: 5,
      note: 'Gateway fee (~2%) on prepaid digital orders',
    },
    {
      key: 'marketingAcquisition',
      label: 'Marketing / acquisition',
      amount: marketingAcquisition,
      sharePercent: Number(((marketingAcquisition / orderValue) * 100).toFixed(1)),
      maxSlider: 1600,
      step: 10,
      note: 'Paid customer acquisition cost assumption',
    },
    {
      key: 'returnsDamageProvision',
      label: 'Returns / damage provision',
      amount: returnsDamageProvision,
      sharePercent: Number(((returnsDamageProvision / orderValue) * 100).toFixed(1)),
      maxSlider: 400,
      step: 5,
      note: 'Glass breakage, RTO, or customer return buffer',
    },
  ];

  return {
    orderValue,
    totalListedCosts,
    remainingContribution,
    costSharePercent,
    contributionPercent,
    isNegativeContribution: remainingContribution < 0,
    lines,
  };
}

// ---------- Formulas A–E: Accessible-Premium Launch Economics ----------

export interface AuraPricingFormulaInput {
  customerPrice: number;
  taxRatePercent: number;
  cogs: number;
  shippingAndFulfilment: number;
  paymentFeePercent: number;
  discount: number;
  marketingCac: number;
  monthlyFixedCosts: number;
}

export interface AuraPricingFormulaResult {
  customerPrice: number;
  netSales: number;
  cogs: number;
  grossMarginPercent: number;
  paymentFee: number;
  shippingAndFulfilment: number;
  discount: number;
  marketingCac: number;
  contributionPerOrder: number;
  contributionMarginPercent: number;
  breakEvenUnits: number | null;
}

export const AURA_50ML_EXAMPLE: AuraPricingFormulaInput = {
  customerPrice: 1699,
  taxRatePercent: 18,
  cogs: 430,
  shippingAndFulfilment: 110,
  paymentFeePercent: 2,
  discount: 0,
  marketingCac: 250,
  monthlyFixedCosts: 150000,
};

export function computeManufacturingCogs(parts: {
  fragrance: number;
  bottle: number;
  pump: number;
  cap: number;
  label: number;
  box: number;
  filling: number;
  qc: number;
  inboundFreight?: number;
  wastage?: number;
}): number {
  return Math.max(
    0,
    Math.round(
      parts.fragrance +
        parts.bottle +
        parts.pump +
        parts.cap +
        parts.label +
        parts.box +
        parts.filling +
        parts.qc +
        (parts.inboundFreight ?? 0) +
        (parts.wastage ?? 0)
    )
  );
}

export function computeNetSalesExTax(customerPrice: number, taxRatePercent: number): number {
  const safeRate = Math.max(0, taxRatePercent) / 100;
  return Math.round(Math.max(0, customerPrice) / (1 + safeRate));
}

export function computeGrossMarginPercent(netSales: number, cogs: number): number {
  if (netSales <= 0) return 0;
  return Number((((netSales - cogs) / netSales) * 100).toFixed(1));
}

export function computeBreakEvenUnits(
  monthlyFixedCosts: number,
  contributionPerUnit: number
): number | null {
  if (contributionPerUnit <= 0) return null;
  return Math.ceil(Math.max(0, monthlyFixedCosts) / contributionPerUnit);
}

export function calculateAuraPricingFormulas(
  input: AuraPricingFormulaInput
): AuraPricingFormulaResult {
  const customerPrice = Math.max(1, Math.round(input.customerPrice));
  const netSales = computeNetSalesExTax(customerPrice, input.taxRatePercent);
  const cogs = Math.max(0, Math.round(input.cogs));
  const shippingAndFulfilment = Math.max(0, Math.round(input.shippingAndFulfilment));
  const paymentFee = Math.round(customerPrice * (Math.max(0, input.paymentFeePercent) / 100));
  const discount = Math.max(0, Math.round(input.discount));
  const marketingCac = Math.max(0, Math.round(input.marketingCac));

  const grossMarginPercent = computeGrossMarginPercent(netSales, cogs);
  const contributionPerOrder =
    netSales - cogs - shippingAndFulfilment - paymentFee - discount - marketingCac;
  const contributionMarginPercent =
    netSales > 0 ? Number(((contributionPerOrder / netSales) * 100).toFixed(1)) : 0;
  const breakEvenUnits = computeBreakEvenUnits(input.monthlyFixedCosts, contributionPerOrder);

  return {
    customerPrice,
    netSales,
    cogs,
    grossMarginPercent,
    paymentFee,
    shippingAndFulfilment,
    discount,
    marketingCac,
    contributionPerOrder,
    contributionMarginPercent,
    breakEvenUnits,
  };
}
