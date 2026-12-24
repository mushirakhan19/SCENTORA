export type CollectionId = 'bloom' | 'noir' | 'aura';
export type ScentFamily = 'fresh' | 'floral' | 'woody' | 'citrus' | 'sweet';
export type IntensityLevel = 'soft' | 'moderate' | 'bold';
export type OccasionType = 'daily' | 'evening' | 'casual' | 'gifting';

export interface CollectionDirection {
  id: CollectionId;
  index: string;
  name: string;
  mood: string;
  summary: string;
  directionNote: string;
  bottleCue: string;
  families: ScentFamily[];
  defaultIntensity: IntensityLevel;
  image: string;
  imageAlt: string;
}

export interface ProductSizeOption {
  id: string;
  label: string;
  volumeNote: string;
  price: number;
}

export interface FormatTier {
  id: string;
  name: string;
  roleLabel: string;
  priceMin: number;
  priceMax: number;
  defaultPrice: number;
  suggestedFormat: string;
  description: string;
  bottleDetail: string;
  image: string;
  imageAlt: string;
  imageClassName?: string;
  usesCollectionImage?: boolean;
  sizeOptions: ProductSizeOption[];
  isCoreRevenue?: boolean;
}

export interface StoreProduct {
  id: string;
  name: string;
  collectionId: CollectionId;
  formatLabel: string;
  sizeMl: string;
  price: number;
  priceRange: string;
  stock: number;
  intensity: IntensityLevel;
  families: ScentFamily[];
  occasions: OccasionType[];
  moodLine: string;
  description: string;
  image: string;
  isActive: boolean;
}

export const HERO_IMAGE = '/src/assets/images/editorial_aura_lifestyle_1798129034084.jpg';
export const EDITORIAL_BANNER_IMAGE = '/src/assets/images/editorial_hero_campaign_1798129031688.jpg';
export const GIFT_FEATURE_IMAGE = '/src/assets/images/editorial_gift_atelier_1798129035144.jpg';
export const DISCOVERY_IMAGE = '/src/assets/images/editorial_discovery_hands_1798129034822.jpg';
export const TRAVEL_IMAGE = '/src/assets/images/aura_discovery_travel_1798128170803.jpg';

export const COLLECTIONS: CollectionDirection[] = [
  {
    id: 'bloom',
    index: '01',
    name: 'BLOOM',
    mood: 'Floral · Soft · Romantic',
    summary: 'White petals on warm cotton linen. Built for calm daytime wear with a soft skin-scent trail.',
    directionNote:
      'Proposed collection identity. Exact floral formula, oil load, and raw materials are in lab development.',
    bottleCue: 'Clear cylindrical glass, raw cotton label, brushed brass cap',
    families: ['floral', 'sweet'],
    defaultIntensity: 'soft',
    image: '/src/assets/images/editorial_bloom_lifestyle_1798129033041.jpg',
    imageAlt:
      'Temporary mood photography of a glass perfume bottle on white cotton linen beside fresh jasmine sprigs (placeholder bottle text visible)',
  },
  {
    id: 'noir',
    index: '02',
    name: 'NOIR',
    mood: 'Woody · Warm · Bold',
    summary: 'Dry sandalwood, smoked resin, and rain-damp slate. Grounded presence for cool evenings and dinners.',
    directionNote:
      'Proposed collection identity. Exact woody dry-down and longevity testing are pending formulation.',
    bottleCue: 'Smoked amber square glass, matte black cap, textured paper label',
    families: ['woody', 'sweet'],
    defaultIntensity: 'bold',
    image: '/src/assets/images/editorial_noir_lifestyle_1798129033889.jpg',
    imageAlt:
      'Temporary mood photography of a dark amber glass perfume bottle on wet slate beside sandalwood sticks and faint incense smoke',
  },
  {
    id: 'aura',
    index: '03',
    name: 'AURA',
    mood: 'Fresh · Clean · Energetic',
    summary: 'Green bergamot peel, morning air, and cool glass condensation designed for crisp everyday lift.',
    directionNote:
      'Proposed collection identity. Citrus/fresh formula balance will be finalised after skin trials.',
    bottleCue: 'Crystal-clear heavy base glass, brushed steel cap, sharp shoulders',
    families: ['fresh', 'citrus'],
    defaultIntensity: 'moderate',
    image: '/src/assets/images/editorial_aura_lifestyle_1798129034084.jpg',
    imageAlt:
      'Temporary mood photography of a clear glass perfume bottle with water condensation beside fresh green bergamot peel and palm shadows on sunlit concrete',
  },
];

export const FORMAT_TIERS: FormatTier[] = [
  {
    id: 'discovery-kit',
    name: 'Discovery Kit',
    roleLabel: 'First trial',
    priceMin: 499,
    priceMax: 799,
    defaultPrice: 649,
    suggestedFormat: '3–5 miniature vials',
    description:
      'Wear the proposed scent directions on skin across a week before choosing a full bottle.',
    bottleDetail: '3–5 × 2 ml glass spray vials inside an unbleached cotton-paper sleeve',
    image: DISCOVERY_IMAGE,
    imageAlt: 'Hands holding a miniature 2 ml glass perfume sample vial above a perfumer bench',
    sizeOptions: [
      { id: '3-vials', label: '3 miniature vials', volumeNote: '3 × 2 ml · Trio preview', price: 499 },
      { id: '4-vials', label: '4 miniature vials', volumeNote: '4 × 2 ml · Core edit', price: 649 },
      { id: '5-vials', label: '5 miniature vials', volumeNote: '5 × 2 ml · Full edit', price: 799 },
    ],
  },
  {
    id: 'travel-perfume',
    name: 'Travel Perfume',
    roleLabel: 'Everyday carry',
    priceMin: 699,
    priceMax: 999,
    defaultPrice: 849,
    suggestedFormat: '10–15 ml atomizer',
    description:
      'Refillable pocket spray built for commutes, flights, and desk drawers.',
    bottleDetail: 'Brushed aluminum sleeve holding a 10 ml or 15 ml spray vial',
    image: TRAVEL_IMAGE,
    imageAlt: 'Matte brushed aluminum pocket travel perfume atomizer resting on stone surface',
    imageClassName: 'object-[84%_56%] scale-[1.58] origin-[80%_56%]',
    sizeOptions: [
      { id: '10ml', label: '10 ml', volumeNote: '0.34 fl oz · Pocket spray', price: 699 },
      { id: '12ml', label: '12 ml', volumeNote: '0.4 fl oz · Mid travel tube', price: 849 },
      { id: '15ml', label: '15 ml', volumeNote: '0.5 fl oz · Extended travel', price: 999 },
    ],
  },
  {
    id: 'signature-perfume',
    name: 'Signature Perfume',
    roleLabel: 'Entry full-size',
    priceMin: 1299,
    priceMax: 1799,
    defaultPrice: 1549,
    suggestedFormat: '30 ml (~1 fl oz)',
    description:
      'Full-size everyday retail bottle positioned cleanly across all three proposed collections.',
    bottleDetail: 'Heavy 30 ml architectural glass flacon with matte metal cap',
    image: HERO_IMAGE,
    imageAlt: 'Clear glass 30 ml Signature Perfume bottle resting on a sunlit concrete ledge',
    usesCollectionImage: true,
    sizeOptions: [
      { id: '30ml-entry', label: '30 ml (floor)', volumeNote: '~1.0 fl oz · Entry test price', price: 1299 },
      { id: '30ml-target', label: '30 ml (target)', volumeNote: '~1.0 fl oz · Planned retail price', price: 1549 },
      { id: '30ml-upper', label: '30 ml (upper)', volumeNote: '~1.0 fl oz · Upper band test', price: 1799 },
    ],
  },
  {
    id: 'premium-perfume',
    name: 'Premium Perfume',
    roleLabel: 'Flagship volume',
    priceMin: 1999,
    priceMax: 2999,
    defaultPrice: 2499,
    suggestedFormat: '50 ml (~1.7 fl oz) · 100 ml option',
    description:
      'Core flagship bottle anchoring the ₹2,499 assumed order economics, with 100 ml planned as the larger retail size.',
    bottleDetail: '50 ml standard flagship bottle; 100 ml retail option pending supplier quotes',
    image: '/src/assets/images/editorial_noir_lifestyle_1798129033889.jpg',
    imageAlt: 'Dark amber 50 ml Premium Perfume bottle on wet slate beside sandalwood',
    usesCollectionImage: true,
    isCoreRevenue: true,
    sizeOptions: [
      { id: '50ml-entry', label: '50 ml (entry)', volumeNote: '~1.7 fl oz · Entry flagship', price: 1999 },
      { id: '50ml-baseline', label: '50 ml (baseline)', volumeNote: '~1.7 fl oz · Baseline ₹2,499', price: 2499 },
      { id: '100ml-plan', label: '100 ml (option)', volumeNote: '~3.4 fl oz · Full retail size', price: 2999 },
    ],
  },
  {
    id: 'luxury-gift-box',
    name: 'Luxury Gift Box',
    roleLabel: 'Two-bottle edition',
    priceMin: 2499,
    priceMax: 3999,
    defaultPrice: 3249,
    suggestedFormat: 'Two fragrances + personalised wrap',
    description:
      'Ivory-and-charcoal rigid gift box with moulded paper pulp inserts, cotton twill ribbon, and a personalised note card.',
    bottleDetail: 'Rigid box housing two paired bottles of your choice',
    image: GIFT_FEATURE_IMAGE,
    imageAlt: 'Open rigid fragrance gift box with two glass perfume bottles and cotton twill ribbon',
    sizeOptions: [
      { id: 'duo-30', label: 'Duo 2 × 30 ml', volumeNote: 'Two Signature bottles + box', price: 2499 },
      { id: 'duo-30-50', label: 'Paired 30 + 50 ml', volumeNote: 'Two fragrances + note card', price: 3249 },
      { id: 'duo-50', label: 'Duo 2 × 50 ml', volumeNote: 'Two Premium bottles + full wrap', price: 3999 },
    ],
  },
];

export const DEFAULT_STORE_PRODUCTS: StoreProduct[] = [
  {
    id: 'aura-premium-50',
    name: 'AURA 03 Eau de Parfum',
    collectionId: 'aura',
    formatLabel: 'Premium Perfume',
    sizeMl: '50 ml',
    price: 1699,
    priceRange: '₹1,699 launch test price',
    stock: 30,
    intensity: 'moderate',
    families: ['fresh', 'citrus'],
    occasions: ['daily', 'casual'],
    moodLine: 'Fresh · Clean · Energetic (50 ml launch)',
    description: 'Accessible-premium 50 ml everyday launch direction exploring bright citrus/bergamot opening, fresh floral/green heart, and soft musk/woods base. Proposed 15–20% EDP trial brief — final formula and testing pending.',
    image: '/src/assets/images/editorial_aura_lifestyle_1798129034084.jpg',
    isActive: true,
  },
  {
    id: 'bloom-premium-50',
    name: 'BLOOM 01 Eau de Parfum',
    collectionId: 'bloom',
    formatLabel: 'Premium Perfume',
    sizeMl: '50 ml',
    price: 1699,
    priceRange: '₹1,699 planned',
    stock: 22,
    intensity: 'soft',
    families: ['floral', 'sweet'],
    occasions: ['daily', 'gifting'],
    moodLine: 'Floral · Soft · Everyday linen',
    description: 'Proposed soft white-petal direction for calm daytime wear. Temporary mood imagery shown while real bottle photography and lab testing are completed.',
    image: '/src/assets/images/editorial_bloom_lifestyle_1798129033041.jpg',
    isActive: true,
  },
  {
    id: 'noir-premium-50',
    name: 'NOIR 02 Eau de Parfum',
    collectionId: 'noir',
    formatLabel: 'Premium Perfume',
    sizeMl: '50 ml',
    price: 1699,
    priceRange: '₹1,699 planned',
    stock: 19,
    intensity: 'bold',
    families: ['woody', 'sweet'],
    occasions: ['evening', 'gifting'],
    moodLine: 'Woody · Warm · Bold evening',
    description: 'Proposed dry woody and warm resin direction suited for dinners and cooler evenings. Longevity testing and IFRA documentation pending formulation.',
    image: '/src/assets/images/editorial_noir_lifestyle_1798129033889.jpg',
    isActive: true,
  },
  {
    id: 'aura-edp-100',
    name: 'AURA 03 Eau de Parfum (100 ml)',
    collectionId: 'aura',
    formatLabel: 'Signature Retail',
    sizeMl: '100 ml',
    price: 2699,
    priceRange: '₹2,699 later size',
    stock: 12,
    intensity: 'moderate',
    families: ['fresh', 'citrus'],
    occasions: ['daily', 'casual'],
    moodLine: 'Later-phase full retail bottle',
    description: 'Planned 100 ml size option to introduce once 50 ml launch demand, repeat orders, and supplier unit economics are validated.',
    image: '/src/assets/images/aura_fresh_collection_1798128171209.jpg',
    isActive: true,
  },
  {
    id: 'discovery-kit-trio',
    name: 'Discovery Set (4 × 2 ml)',
    collectionId: 'aura',
    formatLabel: 'Discovery Kit',
    sizeMl: '4 × 2 ml',
    price: 499,
    priceRange: '₹499 trial set',
    stock: 50,
    intensity: 'soft',
    families: ['fresh', 'floral', 'woody', 'citrus'],
    occasions: ['daily', 'casual', 'gifting'],
    moodLine: 'Test all directions before buying',
    description: 'Entry-level exploration kit with four 2 ml glass spray vials so buyers can wear-test AURA, BLOOM, and NOIR directions on skin before purchasing a 50 ml bottle.',
    image: DISCOVERY_IMAGE,
    isActive: true,
  },
  {
    id: 'aura-sample-2ml',
    name: 'AURA 03 Sample Vial',
    collectionId: 'aura',
    formatLabel: 'Sample Vial',
    sizeMl: '2 ml',
    price: 179,
    priceRange: '₹149–199',
    stock: 80,
    intensity: 'moderate',
    families: ['fresh', 'citrus'],
    occasions: ['daily', 'casual'],
    moodLine: 'Single 2 ml skin-test spray',
    description: 'Low-commitment 2 ml trial spray to test our fresh citrus everyday direction across workdays and humid Indian commutes.',
    image: DISCOVERY_IMAGE,
    isActive: true,
  },
  {
    id: 'travel-atomizer-12',
    name: 'Travel Spray 10 ml',
    collectionId: 'aura',
    formatLabel: 'Travel Perfume',
    sizeMl: '10 ml',
    price: 449,
    priceRange: '₹399–499',
    stock: 36,
    intensity: 'moderate',
    families: ['fresh', 'citrus', 'floral'],
    occasions: ['casual', 'daily'],
    moodLine: 'Portable pocket-size everyday spray',
    description: 'Compact 10 ml everyday carry atomizer suited for commutes, cabin bags, and midday refresh.',
    image: TRAVEL_IMAGE,
    isActive: true,
  },
  {
    id: 'bloom-signature-30',
    name: 'BLOOM 01 Travel 10 ml',
    collectionId: 'bloom',
    formatLabel: 'Travel Perfume',
    sizeMl: '10 ml',
    price: 449,
    priceRange: '₹399–499',
    stock: 26,
    intensity: 'soft',
    families: ['floral', 'fresh'],
    occasions: ['daily', 'casual'],
    moodLine: 'Soft floral pocket carry',
    description: 'Compact 10 ml travel atomizer in our proposed soft floral BLOOM direction.',
    image: '/src/assets/images/aura_bloom_collection_1798128170033.jpg',
    isActive: true,
  },
  {
    id: 'noir-signature-30',
    name: 'NOIR 02 Travel 10 ml',
    collectionId: 'noir',
    formatLabel: 'Travel Perfume',
    sizeMl: '10 ml',
    price: 449,
    priceRange: '₹399–499',
    stock: 24,
    intensity: 'bold',
    families: ['woody'],
    occasions: ['evening', 'casual'],
    moodLine: 'Warm woody pocket carry',
    description: 'Compact 10 ml evening spray sized for dinners and weekend travel.',
    image: '/src/assets/images/aura_noir_collection_1798128171090.jpg',
    isActive: true,
  },
  {
    id: 'luxury-gift-duo',
    name: 'SCENTORA Gift Set',
    collectionId: 'bloom',
    formatLabel: 'Gift Set',
    sizeMl: '2 × 50 ml + Box',
    price: 3299,
    priceRange: '₹2,999–3,499',
    stock: 14,
    intensity: 'moderate',
    families: ['floral', 'woody', 'fresh', 'sweet'],
    occasions: ['gifting', 'evening'],
    moodLine: 'Two bottles · Personalised wrap',
    description: 'Rigid presentation gift box pairing two full-size directions with ribbon wrap and a personalised note card.',
    image: GIFT_FEATURE_IMAGE,
    isActive: true,
  },
];

export const SIZE_GUIDE_ITEMS = [
  {
    size: '2 ml / 4×2 ml',
    approx: 'Trial vials',
    role: 'Discovery',
    note: 'Sample ₹149–199 · Discovery set ₹499.',
  },
  {
    size: '10 ml',
    approx: '0.34 fl oz',
    role: 'Travel Spray',
    note: 'Portable ₹399–499 for everyday carry.',
  },
  {
    size: '50 ml',
    approx: 'about 1.7 fl oz',
    role: 'Launch Hero EDP',
    note: 'Test price ₹1,699 (accessible premium).',
  },
  {
    size: '100 ml',
    approx: 'about 3.4 fl oz',
    role: 'Later Retail Size',
    note: 'Planned ₹2,699 once demand is proven.',
  },
];

export const PHOTOGRAPHY_SHOT_LIST = [
  {
    index: '01',
    title: 'Product packshot',
    spec: 'Front-facing bottle, neutral background',
    ratio: '4:5 / 1:1',
  },
  {
    index: '02',
    title: 'AURA hero image',
    spec: 'Actual bottle with citrus and green botanicals',
    ratio: '16:9 landscape',
  },
  {
    index: '03',
    title: 'Detail shot',
    spec: 'Glass weight, cap finish, sprayer & real label',
    ratio: '1:1 square',
  },
  {
    index: '04',
    title: 'Lifestyle shot',
    spec: 'Everyday use in natural morning light',
    ratio: '4:5 portrait',
  },
];

export const IMAGE_SPEC_TABLE = [
  { placement: 'Home hero', format: '16:9 landscape' },
  { placement: 'Product card', format: '4:5 portrait' },
  { placement: 'Product gallery', format: '1:1 or 4:5' },
  { placement: 'Fragrance notes', format: '1:1' },
  { placement: 'Campaign banner', format: '16:9' },
];

export const AURA_FORMULATION_BRIEF = [
  { label: 'Fragrance type', value: 'Eau de Parfum (~15–20% trial concentrate)' },
  { label: 'Fragrance direction', value: 'Fresh, clean, energetic' },
  { label: 'Top-note direction', value: 'Citrus / bergamot' },
  { label: 'Heart-note direction', value: 'Fresh floral / green' },
  { label: 'Base-note direction', value: 'Soft musk / woods' },
  { label: 'Intensity', value: 'Moderate, everyday wearable' },
  { label: 'Target customer', value: 'India-first premium everyday fragrance buyer' },
];

export const MANUFACTURER_CHECKLIST = [
  'Final approved formula and batch specification',
  'IFRA conformity documentation for intended product use',
  'Allergen and ingredient information for labelling',
  'Stability and packaging compatibility testing',
  'Safety documentation and QC release reports',
  'Batch traceability and shelf-life support',
];

export function getCollectionById(id: CollectionId): CollectionDirection {
  return COLLECTIONS.find((c) => c.id === id) ?? COLLECTIONS[2];
}
