import type {
  CollectionId,
  IntensityLevel,
  OccasionType,
  ScentFamily,
  StoreProduct,
} from '../data/catalog.ts';

export interface VerifiedCatalogItem {
  id: string;
  name: string;
  collectionId: CollectionId;
  formatLabel: string;
  sizeMl: string;
  price: number;
  intensity: IntensityLevel;
  families: ScentFamily[];
  occasions: OccasionType[];
  moodLine: string;
  description: string;
}

export interface OccasionPreset {
  id: string;
  label: string;
  subtitle: string;
  preferredFamilies: ScentFamily[];
  preferredIntensity: IntensityLevel;
  mappedOccasion: OccasionType;
}

export const OCCASION_PRESETS: OccasionPreset[] = [
  {
    id: 'office',
    label: 'Office & Work',
    subtitle: 'Crisp, clean, unobtrusive for close desks and meetings.',
    preferredFamilies: ['fresh', 'citrus'],
    preferredIntensity: 'moderate',
    mappedOccasion: 'daily',
  },
  {
    id: 'date-night',
    label: 'Date Night',
    subtitle: 'Soft petals or warm woods meant for closer evenings.',
    preferredFamilies: ['woody', 'floral', 'sweet'],
    preferredIntensity: 'bold',
    mappedOccasion: 'evening',
  },
  {
    id: 'travel',
    label: 'Travel & Commute',
    subtitle: 'Portable formats built for cabin bags and midday lifts.',
    preferredFamilies: ['fresh', 'citrus'],
    preferredIntensity: 'moderate',
    mappedOccasion: 'casual',
  },
  {
    id: 'parties',
    label: 'Parties & Dinners',
    subtitle: 'Grounded presence that holds up in lively night air.',
    preferredFamilies: ['woody', 'sweet'],
    preferredIntensity: 'bold',
    mappedOccasion: 'evening',
  },
  {
    id: 'weddings',
    label: 'Weddings & Festive',
    subtitle: 'Refined floral-woody balance and two-bottle gifting.',
    preferredFamilies: ['floral', 'woody', 'sweet'],
    preferredIntensity: 'moderate',
    mappedOccasion: 'gifting',
  },
  {
    id: 'everyday',
    label: 'Everyday Wear',
    subtitle: 'Calm, effortless mood from morning errands to home.',
    preferredFamilies: ['fresh', 'floral'],
    preferredIntensity: 'soft',
    mappedOccasion: 'daily',
  },
];

export interface SubscriptionPlanTemplate {
  id: string;
  name: string;
  cadenceLabel: string;
  defaultIntervalDays: number;
  price: number;
  productId: string;
  description: string;
}

export const REPLENISH_DISCOUNT_RATE = 0.05;
export const REPLENISH_FREQUENCIES = [30, 45, 60, 90, 120] as const;

export const REPLENISH_BENEFITS = [
  '5% recurring-order discount',
  'Free standard delivery',
  'Priority access to new launches',
  'Option to switch fragrance',
  'Flexible pause, skip or cancel',
  'Reminder before every renewal',
];

export function computeReplenishTotal(unitPrice: number, quantity: number): {
  regularTotal: number;
  discountAmount: number;
  discountedTotal: number;
} {
  const safePrice = Math.max(0, Math.round(unitPrice));
  const safeQty = Math.max(1, Math.min(3, Math.round(quantity)));
  const regularTotal = safePrice * safeQty;
  const discountAmount = Math.round(regularTotal * REPLENISH_DISCOUNT_RATE);
  return {
    regularTotal,
    discountAmount,
    discountedTotal: regularTotal - discountAmount,
  };
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanTemplate[] = [
  {
    id: 'travel-10ml',
    name: '10 ml Travel Spray',
    cadenceLabel: 'Every 30–45 days',
    defaultIntervalDays: 30,
    price: 449,
    productId: 'travel-atomizer-12',
    description: 'Compact everyday carry bottle ideal for frequent commuters.',
  },
  {
    id: 'edp-50ml',
    name: '50 ml Eau de Parfum',
    cadenceLabel: 'Every 60 or 90 days (recommended)',
    defaultIntervalDays: 60,
    price: 1699,
    productId: 'aura-premium-50',
    description: 'Our launch hero size — 60 or 90 days suggested for everyday wear, with 120 days available.',
  },
  {
    id: 'edp-100ml',
    name: '100 ml Eau de Parfum',
    cadenceLabel: 'Every 90 or 120 days',
    defaultIntervalDays: 90,
    price: 2699,
    productId: 'aura-edp-100',
    description: 'Later-phase larger bottle size with flexible pause, skip, or fragrance switch.',
  },
];

export function toVerifiedCatalogSlice(products: StoreProduct[]): VerifiedCatalogItem[] {
  return products
    .filter((p) => p.isActive)
    .slice(0, 20)
    .map((p) => ({
      id: p.id,
      name: p.name.slice(0, 80),
      collectionId: p.collectionId,
      formatLabel: p.formatLabel.slice(0, 60),
      sizeMl: p.sizeMl.slice(0, 30),
      price: Math.max(0, Math.round(p.price)),
      intensity: p.intensity,
      families: p.families.slice(0, 5),
      occasions: p.occasions.slice(0, 4),
      moodLine: p.moodLine.slice(0, 120),
      description: p.description.slice(0, 280),
    }));
}

export function sanitizeAiProductIds(
  rawIds: unknown,
  catalog: Array<{ id: string }>
): string[] {
  if (!Array.isArray(rawIds)) return [];
  const allowed = new Set(catalog.map((c) => c.id));
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of rawIds) {
    if (typeof item === 'string' && allowed.has(item) && !seen.has(item)) {
      seen.add(item);
      clean.push(item);
    }
  }
  return clean;
}

export function filterProductsByBudget<T extends { price: number; isActive?: boolean }>(
  products: T[],
  maxBudget: number
): T[] {
  const safeMax = Number.isFinite(maxBudget) ? Math.max(0, maxBudget) : 50000;
  return products.filter((p) => (p.isActive ?? true) && p.price <= safeMax);
}

export interface CustomerInsightsSummary {
  totalOrders: number;
  totalSpend: number;
  avgOrderValue: number;
  wardrobeCount: number;
  lowBottlesCount: number;
  wishlistCount: number;
  dominantCollection: CollectionId | 'none';
  familyShares: Array<{ family: ScentFamily; count: number; percent: number }>;
  collectionShares: Array<{ collectionId: CollectionId; count: number; percent: number }>;
  preferenceSummary: string;
}

export function buildCustomerInsights(params: {
  orders: Array<{
    status: string;
    total: number;
    items: Array<{ productId: string; collectionId: CollectionId; quantity: number }>;
  }>;
  wardrobe: Array<{ collectionId: CollectionId; fillLevel: string; status: string }>;
  wishlistIds: Set<string>;
  preferredFamilies: ScentFamily[];
  products: StoreProduct[];
}): CustomerInsightsSummary {
  const validOrders = params.orders.filter((o) => o.status !== 'cancelled');
  const totalOrders = validOrders.length;
  const totalSpend = validOrders.reduce((sum, o) => sum + o.total, 0);
  const avgOrderValue = totalOrders > 0 ? Math.round(totalSpend / totalOrders) : 0;

  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const famCounts: Record<ScentFamily, number> = {
    fresh: 0,
    floral: 0,
    woody: 0,
    citrus: 0,
    sweet: 0,
  };
  const colCounts: Record<CollectionId, number> = {
    bloom: 0,
    noir: 0,
    aura: 0,
  };

  // Seed gently with quiz preferences
  for (const fam of params.preferredFamilies) {
    famCounts[fam] += 2;
  }

  // Add real order items
  for (const order of validOrders) {
    for (const item of order.items) {
      if (item.collectionId in colCounts) {
        colCounts[item.collectionId] += item.quantity * 2;
      }
      const p = productMap.get(item.productId);
      if (p) {
        for (const fam of p.families) {
          famCounts[fam] += item.quantity;
        }
      }
    }
  }

  // Add wardrobe signals
  for (const w of params.wardrobe) {
    if (w.collectionId in colCounts) {
      colCounts[w.collectionId] += w.status === 'favourite' ? 2 : 1;
    }
  }

  // Add wishlist signals
  for (const id of params.wishlistIds) {
    const p = productMap.get(id);
    if (p) {
      colCounts[p.collectionId] += 1;
      for (const fam of p.families) {
        famCounts[fam] += 1;
      }
    }
  }

  const totalFam = Math.max(
    1,
    Object.values(famCounts).reduce((a, b) => a + b, 0)
  );
  const familyShares = (Object.keys(famCounts) as ScentFamily[])
    .map((family) => ({
      family,
      count: famCounts[family],
      percent: Math.round((famCounts[family] / totalFam) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const totalColRaw = Object.values(colCounts).reduce((a, b) => a + b, 0);
  const totalCol = Math.max(1, totalColRaw);
  const collectionShares = (Object.keys(colCounts) as CollectionId[])
    .map((collectionId) => ({
      collectionId,
      count: colCounts[collectionId],
      percent: totalColRaw > 0 ? Math.round((colCounts[collectionId] / totalCol) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const dominantCollection =
    totalColRaw > 0 ? collectionShares[0].collectionId : 'none';
  const lowBottlesCount = params.wardrobe.filter(
    (w) => w.fillLevel === 'low' || w.fillLevel === 'empty'
  ).length;

  let preferenceSummary =
    'Complete the Scent Quiz, save wishlist items, or add bottles to your wardrobe to unlock deeper preference trends.';
  if (familyShares[0].count > 0 && dominantCollection !== 'none') {
    preferenceSummary = `Your signals lean toward ${familyShares[0].family} notes and the ${dominantCollection.toUpperCase()} direction${
      lowBottlesCount > 0
        ? `, with ${lowBottlesCount} bottle${lowBottlesCount === 1 ? '' : 's'} nearing refill.`
        : '.'
    }`;
  } else if (familyShares[0].count > 0) {
    preferenceSummary = `Based on your selected quiz preferences, you gravitate toward ${familyShares[0].family} scents.`;
  }

  return {
    totalOrders,
    totalSpend,
    avgOrderValue,
    wardrobeCount: params.wardrobe.length,
    lowBottlesCount,
    wishlistCount: params.wishlistIds.size,
    dominantCollection,
    familyShares,
    collectionShares,
    preferenceSummary,
  };
}

export function evaluateCatalogGrounding(products: StoreProduct[]): {
  totalActive: number;
  fullyGroundedCount: number;
  gaps: Array<{ id: string; name: string; missing: string[] }>;
} {
  const active = products.filter((p) => p.isActive);
  const gaps: Array<{ id: string; name: string; missing: string[] }> = [];

  for (const p of active) {
    const missing: string[] = [];
    if (!p.moodLine || p.moodLine.trim().length < 5) missing.push('moodLine');
    if (!p.description || p.description.trim().length < 20) missing.push('description');
    if (!p.families || p.families.length === 0) missing.push('families');
    if (!p.occasions || p.occasions.length === 0) missing.push('occasions');
    if (missing.length > 0) {
      gaps.push({ id: p.id, name: p.name, missing });
    }
  }

  return {
    totalActive: active.length,
    fullyGroundedCount: active.length - gaps.length,
    gaps,
  };
}
