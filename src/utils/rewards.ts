export interface RewardOption {
  id: string;
  title: string;
  pointsCost: number;
  discountAmount: number;
  codePrefix: string;
  description: string;
}

export interface RewardCoupon {
  code: string;
  discountAmount: number;
  title: string;
}

export const REWARD_CATALOG: RewardOption[] = [
  {
    id: 'reward-100',
    title: '₹100 Off Next Order',
    pointsCost: 100,
    discountAmount: 100,
    codePrefix: 'SCENT100',
    description: 'Applies immediately on Discovery Kit, Travel, or full bottles.',
  },
  {
    id: 'reward-150',
    title: 'Discovery Mini Credit (₹150)',
    pointsCost: 150,
    discountAmount: 150,
    codePrefix: 'MINI150',
    description: 'Try a new AURA scent direction on skin for less.',
  },
  {
    id: 'reward-250',
    title: '₹250 Signature Credit',
    pointsCost: 250,
    discountAmount: 250,
    codePrefix: 'AURA250',
    description: 'Best value for 30 ml, 50 ml, or Luxury Gift Box orders.',
  },
];

export interface LoyaltyTier {
  name: 'Leaf' | 'Botanical' | 'Atelier';
  minPoints: number;
  nextTierPoints: number | null;
  perk: string;
}

export function getLoyaltyTier(points: number): LoyaltyTier {
  const safe = Math.max(0, Math.floor(points));
  if (safe >= 500) {
    return {
      name: 'Atelier',
      minPoints: 500,
      nextTierPoints: null,
      perk: 'Early access to new seasonal lab editions and priority wrapping.',
    };
  }
  if (safe >= 200) {
    return {
      name: 'Botanical',
      minPoints: 200,
      nextTierPoints: 500,
      perk: 'Complimentary blotter cards and double points on refill orders.',
    };
  }
  return {
    name: 'Leaf',
    minPoints: 0,
    nextTierPoints: 200,
    perk: 'Earn 1 point per ₹10 spent plus welcome bonus for quiz completion.',
  };
}

/**
 * Earned points capped at 500 per order write to match Firestore security rules invariant.
 */
export function calculateEarnedPoints(subtotal: number): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return 0;
  return Math.min(500, Math.floor(subtotal / 10));
}

export function generateCouponCode(prefix: string, seed?: string): string {
  const suffix = (seed ?? Math.random().toString(36).slice(2, 6))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'X');
  return `${prefix}-${suffix}`;
}

export function resolveCouponDiscount(
  rawCode: string,
  subtotal: number,
  ownedCoupons: RewardCoupon[] = []
): { valid: boolean; discount: number; label: string } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discount: 0, label: 'Enter a reward code.' };
  }

  const ownedMatch = ownedCoupons.find((c) => c.code.toUpperCase() === normalized);
  if (ownedMatch) {
    const capped = Math.min(subtotal, ownedMatch.discountAmount);
    return { valid: true, discount: capped, label: ownedMatch.title };
  }

  for (const option of REWARD_CATALOG) {
    if (normalized.startsWith(`${option.codePrefix}-`) && normalized.length >= option.codePrefix.length + 5) {
      const capped = Math.min(subtotal, option.discountAmount);
      return { valid: true, discount: capped, label: option.title };
    }
  }

  return { valid: false, discount: 0, label: 'Code not recognised. Redeem points in Rewards.' };
}

export function computeNextReminderISO(intervalDays: number, fromDate = new Date()): string {
  const clamped = Math.min(365, Math.max(7, Math.round(intervalDays)));
  const next = new Date(fromDate.getTime() + clamped * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}
