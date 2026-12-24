import {
  CollectionId,
  IntensityLevel,
  OccasionType,
  ScentFamily,
  StoreProduct,
} from '../data/catalog';

export type ClimateMood = 'morning' | 'warm' | 'cool';

export interface FragranceProfileDraft {
  preferredFamilies: ScentFamily[];
  preferredIntensity: IntensityLevel;
  preferredOccasion: OccasionType;
  preferredClimate: ClimateMood;
  preferredFormat: string;
}

export interface ProductRecommendation {
  product: StoreProduct;
  matchScore: number;
  reasons: string[];
}

export const FAMILY_LABELS: Record<ScentFamily, string> = {
  fresh: 'Fresh',
  floral: 'Floral',
  woody: 'Woody',
  citrus: 'Citrus',
  sweet: 'Sweet',
};

export const INTENSITY_LABELS: Record<IntensityLevel, string> = {
  soft: 'Soft & Skin-close',
  moderate: 'Balanced Everyday',
  bold: 'Warm & Bold',
};

export const OCCASION_LABELS: Record<OccasionType, string> = {
  daily: 'Daily Work & Study',
  casual: 'Day Out & Travel',
  evening: 'Evenings & Dinners',
  gifting: 'Gifting Someone',
};

export const CLIMATE_LABELS: Record<ClimateMood, string> = {
  morning: 'Crisp Morning Air',
  warm: 'Bright Afternoon Heat',
  cool: 'Cool Night & Rain',
};

export function inferTopCollection(profile: FragranceProfileDraft): CollectionId {
  const familySet = new Set(profile.preferredFamilies);
  let bloom = 0;
  let noir = 0;
  let aura = 0;

  if (familySet.has('floral')) bloom += 3;
  if (familySet.has('sweet')) {
    bloom += 1.5;
    noir += 1.5;
  }
  if (familySet.has('woody')) noir += 3;
  if (familySet.has('fresh')) aura += 3;
  if (familySet.has('citrus')) aura += 2.5;

  if (profile.preferredIntensity === 'soft') bloom += 2;
  if (profile.preferredIntensity === 'moderate') aura += 2;
  if (profile.preferredIntensity === 'bold') noir += 2;

  if (profile.preferredOccasion === 'evening') noir += 2;
  if (profile.preferredOccasion === 'gifting') bloom += 1.5;
  if (profile.preferredOccasion === 'daily' || profile.preferredOccasion === 'casual') aura += 1.5;

  if (profile.preferredClimate === 'cool') noir += 1.5;
  if (profile.preferredClimate === 'warm') aura += 1.5;
  if (profile.preferredClimate === 'morning') {
    aura += 1;
    bloom += 1;
  }

  if (noir >= bloom && noir >= aura) return 'noir';
  if (bloom >= aura) return 'bloom';
  return 'aura';
}

export function scoreProducts(
  products: StoreProduct[],
  profile: FragranceProfileDraft
): ProductRecommendation[] {
  const active = products.filter((p) => p.isActive);
  const targetCollection = inferTopCollection(profile);

  return active
    .map((product) => {
      let score = 48;
      const reasons: string[] = [];

      const matchingFamilies = product.families.filter((f) =>
        profile.preferredFamilies.includes(f)
      );
      if (matchingFamilies.length > 0) {
        score += Math.min(28, matchingFamilies.length * 14);
        const labelText = matchingFamilies
          .slice(0, 2)
          .map((f) => FAMILY_LABELS[f])
          .join(' & ');
        reasons.push(`Matches your ${labelText} preference`);
      }

      if (product.intensity === profile.preferredIntensity) {
        score += 12;
        reasons.push(`${INTENSITY_LABELS[product.intensity]} intensity fit`);
      } else if (
        (product.intensity === 'moderate' && profile.preferredIntensity !== 'moderate') ||
        profile.preferredIntensity === 'moderate'
      ) {
        score += 4;
      }

      if (product.occasions.includes(profile.preferredOccasion)) {
        score += 9;
        reasons.push(`Suits ${OCCASION_LABELS[profile.preferredOccasion].toLowerCase()}`);
      }

      if (product.collectionId === targetCollection) {
        score += 7;
        reasons.push(`Aligned with ${targetCollection.toUpperCase()} direction`);
      }

      if (
        profile.preferredFormat &&
        profile.preferredFormat !== 'Any' &&
        product.formatLabel.toLowerCase().includes(profile.preferredFormat.toLowerCase())
      ) {
        score += 6;
        reasons.push(`Matches your preferred ${product.formatLabel}`);
      }

      if (profile.preferredClimate === 'cool' && product.collectionId === 'noir') {
        score += 4;
      } else if (profile.preferredClimate === 'warm' && product.collectionId === 'aura') {
        score += 4;
      } else if (profile.preferredClimate === 'morning' && product.collectionId === 'bloom') {
        score += 3;
      }

      if (reasons.length === 0) {
        reasons.push(`Balanced ${product.moodLine.toLowerCase()} profile`);
      }

      if (product.formatLabel === 'Premium Perfume') {
        score += 2;
      } else if (product.formatLabel === 'Signature Perfume') {
        score += 0;
      } else if (product.formatLabel === 'Discovery Kit') {
        score -= 2;
      } else if (product.formatLabel === 'Travel Perfume') {
        score -= 3;
      }

      return {
        product,
        matchScore: Math.max(52, Math.min(97, Math.round(score - 2))),
        reasons: reasons.slice(0, 3),
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore || a.product.price - b.product.price);
}

export function validatePincode(pincode: string): boolean {
  return /^[0-9]{6}$/.test(pincode.trim());
}

export function validateCheckoutDetails(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  pincode: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.customerName.trim().length < 2) {
    errors.customerName = 'Enter your full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail.trim())) {
    errors.customerEmail = 'Enter a valid email address.';
  }
  const digits = input.customerPhone.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    errors.customerPhone = 'Enter a valid contact number.';
  }
  if (input.shippingAddress.trim().length < 6) {
    errors.shippingAddress = 'Enter street address, flat, or landmark.';
  }
  if (input.city.trim().length < 2) {
    errors.city = 'Enter delivery city.';
  }
  if (!validatePincode(input.pincode)) {
    errors.pincode = 'Enter a valid 6-digit PIN code.';
  }
  return errors;
}
