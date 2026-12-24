import { CollectionId } from '../data/catalog';

export interface BagItem {
  key: string;
  formatId: string;
  formatName: string;
  collectionId: CollectionId;
  collectionName: string;
  sizeId: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  image: string;
}

export interface SampleOrderDraft {
  name: string;
  email: string;
  city: string;
}

export interface ValidationErrors {
  name?: string;
  email?: string;
  city?: string;
}

export interface SavedSampleOrder {
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  city: string;
  itemCount: number;
  subtotal: number;
  items: BagItem[];
}

export function makeBagKey(formatId: string, collectionId: CollectionId, sizeId: string): string {
  return `${formatId}::${collectionId}::${sizeId}`;
}

export function addItemToBag(bag: BagItem[], newItem: Omit<BagItem, 'key' | 'quantity'>): BagItem[] {
  const key = makeBagKey(newItem.formatId, newItem.collectionId, newItem.sizeId);
  const existing = bag.find((item) => item.key === key);
  if (existing) {
    return bag.map((item) =>
      item.key === key ? { ...item, quantity: item.quantity + 1 } : item
    );
  }
  return [...bag, { ...newItem, key, quantity: 1 }];
}

export function updateBagQuantity(bag: BagItem[], key: string, delta: number): BagItem[] {
  return bag
    .map((item) =>
      item.key === key ? { ...item, quantity: item.quantity + delta } : item
    )
    .filter((item) => item.quantity > 0);
}

export function removeItemFromBag(bag: BagItem[], key: string): BagItem[] {
  return bag.filter((item) => item.key !== key);
}

export function computeBagTotals(bag: BagItem[]): { itemCount: number; subtotal: number } {
  return bag.reduce(
    (acc, item) => ({
      itemCount: acc.itemCount + item.quantity,
      subtotal: acc.subtotal + item.unitPrice * item.quantity,
    }),
    { itemCount: 0, subtotal: 0 }
  );
}

export function validateSampleOrderForm(draft: SampleOrderDraft): ValidationErrors {
  const errors: ValidationErrors = {};
  const trimmedName = draft.name.trim();
  const trimmedEmail = draft.email.trim();
  const trimmedCity = draft.city.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Enter your full name (at least 2 characters).';
  }

  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.';
  }

  if (trimmedCity.length < 2) {
    errors.city = 'Enter a delivery city.';
  }

  return errors;
}
