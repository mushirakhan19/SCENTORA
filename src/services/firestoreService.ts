import {
  handleSupabaseError,
  isSupabaseConfigured,
  requireSupabase,
  supabase,
} from '../lib/supabase';
import {
  CollectionId,
  DEFAULT_STORE_PRODUCTS,
  IntensityLevel,
  OccasionType,
  ScentFamily,
  StoreProduct,
} from '../data/catalog';
import { ClimateMood } from '../utils/recommendations';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface UserProfileData {
  uid: string;
  displayName?: string;
  pointsBalance: number;
  quizCompleted: boolean;
  orderEmailsEnabled: boolean;
  restockAlertsEnabled: boolean;
  aiConsentEnabled?: boolean;
  preferredFamilies?: ScentFamily[];
  preferredIntensity?: IntensityLevel;
  preferredOccasion?: OccasionType;
  preferredClimate?: ClimateMood;
  preferredFormat?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddressRecord {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

export interface WishlistRecord {
  productId: string;
  userId: string;
  productName: string;
  collectionId: CollectionId;
  price: number;
  image?: string;
}

export interface WardrobeRecord {
  id: string;
  userId: string;
  productId?: string;
  productName: string;
  collectionId: CollectionId;
  status: 'owned' | 'sampling' | 'favourite' | 'finished';
  fillLevel: 'full' | 'half' | 'low' | 'empty';
  note?: string;
}

export interface RestockReminderRecord {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  intervalDays: number;
  enabled: boolean;
  nextReminderDate: string;
}

export interface RewardEventRecord {
  id: string;
  userId: string;
  title: string;
  delta: number;
  type: 'earn' | 'redeem';
  code?: string;
  createdAtText: string;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  authorName: string;
  productId: string;
  rating: number;
  longevity: 'light' | 'moderate' | 'long';
  comment: string;
  verifiedPurchase: boolean;
  createdAtText: string;
}

export interface OrderItemLine {
  productId: string;
  name: string;
  collectionId: CollectionId;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  image?: string;
}

export interface OrderRecord {
  id: string;
  userId: string;
  orderReference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  pincode: string;
  items: OrderItemLine[];
  subtotal: number;
  discount: number;
  total: number;
  rewardCode?: string;
  status: OrderStatus;
  emailNotificationQueued?: boolean;
  createdAtText: string;
}

export interface QuizEventRecord {
  id: string;
  userId: string;
  topCollection: CollectionId;
  families: ScentFamily[];
  intensity: IntensityLevel;
  occasion: OccasionType;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  productId: string;
  intervalDays: number;
  price: number;
  status: 'active' | 'paused' | 'cancelled';
  nextDeliveryDate: string;
}

export type AiLogMode = 'chat' | 'smart-match' | 'layering' | 'occasion' | 'gift';
export type AiReviewStatus = 'pending' | 'good' | 'needs_review' | 'flagged';

export interface AiLogRecord {
  id: string;
  userId: string;
  mode: AiLogMode;
  promptPreview: string;
  suggestedProductIds: string[];
  userFeedback?: 'helpful' | 'not_helpful';
  groundedCount: number;
  reviewStatus: AiReviewStatus;
  createdAtText: string;
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatDateText(value: unknown): string {
  const date =
    typeof value === 'string' && value.length > 0 ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapProductRow(row: Record<string, unknown>): StoreProduct {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    collectionId: (row.collection_id as CollectionId) ?? 'aura',
    formatLabel: String(row.format_label ?? 'Signature Perfume'),
    sizeMl: String(row.size_ml ?? '50 ml'),
    price: Number(row.price ?? 0),
    priceRange: String(row.price_range ?? `₹${row.price ?? 0}`),
    stock: Number(row.stock ?? 0),
    intensity: (row.intensity as IntensityLevel) ?? 'moderate',
    families: Array.isArray(row.families) ? (row.families as ScentFamily[]) : ['fresh'],
    occasions: Array.isArray(row.occasions) ? (row.occasions as OccasionType[]) : ['daily'],
    moodLine: String(row.mood_line ?? ''),
    description: String(row.description ?? ''),
    image: String(row.image ?? DEFAULT_STORE_PRODUCTS[0].image),
    isActive: Boolean(row.is_active ?? true),
  };
}

function mapProfileRow(row: Record<string, unknown>): UserProfileData {
  return {
    uid: String(row.uid ?? ''),
    displayName: typeof row.display_name === 'string' ? row.display_name : undefined,
    pointsBalance: Number(row.points_balance ?? 0),
    quizCompleted: Boolean(row.quiz_completed ?? false),
    orderEmailsEnabled: Boolean(row.order_emails_enabled ?? true),
    restockAlertsEnabled: Boolean(row.restock_alerts_enabled ?? true),
    aiConsentEnabled: Boolean(row.ai_consent_enabled ?? false),
    preferredFamilies: Array.isArray(row.preferred_families)
      ? (row.preferred_families as ScentFamily[])
      : undefined,
    preferredIntensity:
      typeof row.preferred_intensity === 'string'
        ? (row.preferred_intensity as IntensityLevel)
        : undefined,
    preferredOccasion:
      typeof row.preferred_occasion === 'string'
        ? (row.preferred_occasion as OccasionType)
        : undefined,
    preferredClimate:
      typeof row.preferred_climate === 'string'
        ? (row.preferred_climate as ClimateMood)
        : undefined,
    preferredFormat:
      typeof row.preferred_format === 'string' ? row.preferred_format : undefined,
    createdAt: typeof row.created_at === 'string' ? row.created_at : undefined,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    id: String(row.id ?? ''),
    userId: String(row.user_id ?? ''),
    orderReference: String(row.order_reference ?? ''),
    customerName: String(row.customer_name ?? ''),
    customerEmail: String(row.customer_email ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    shippingAddress: String(row.shipping_address ?? ''),
    city: String(row.city ?? ''),
    pincode: String(row.pincode ?? ''),
    items: Array.isArray(row.items) ? (row.items as OrderItemLine[]) : [],
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total ?? 0),
    rewardCode: typeof row.reward_code === 'string' ? row.reward_code : undefined,
    status: (row.status as OrderStatus) ?? 'pending',
    emailNotificationQueued: Boolean(row.email_notification_queued ?? false),
    createdAtText: formatDateText(row.created_at),
  };
}

// ---------- Products (Public read, Admin write) ----------

export async function fetchProducts(): Promise<StoreProduct[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEFAULT_STORE_PRODUCTS;
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .limit(60);

    if (error) {
      handleSupabaseError(error, 'fetch products', 'products');
    }

    if (!data || data.length === 0) {
      return DEFAULT_STORE_PRODUCTS;
    }

    return data.map((row) => mapProductRow(row as Record<string, unknown>));
  } catch (error) {
    console.warn('Falling back to default catalog:', error);
    return DEFAULT_STORE_PRODUCTS;
  }
}

export async function seedDefaultProductsAdmin(): Promise<number> {
  const client = requireSupabase();
  const items = DEFAULT_STORE_PRODUCTS.slice(0, 10);
  const now = new Date().toISOString();

  const rows = items.map((product) => ({
    id: product.id,
    name: product.name,
    collection_id: product.collectionId,
    format_label: product.formatLabel,
    size_ml: product.sizeMl,
    price: product.price,
    price_range: product.priceRange,
    stock: product.stock,
    intensity: product.intensity,
    families: product.families,
    occasions: product.occasions,
    mood_line: product.moodLine,
    description: product.description,
    image: product.image,
    is_active: product.isActive,
    updated_at: now,
  }));

  const { error } = await client.from('products').upsert(rows, { onConflict: 'id' });
  if (error) {
    handleSupabaseError(error, 'seed products', 'products');
  }
  return items.length;
}

export async function saveProductAdmin(product: StoreProduct): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('products').upsert(
    {
      id: product.id,
      name: product.name.trim(),
      collection_id: product.collectionId,
      format_label: product.formatLabel.trim(),
      size_ml: product.sizeMl.trim(),
      price: Number(product.price),
      price_range: product.priceRange.trim(),
      stock: Number(product.stock),
      intensity: product.intensity,
      families: product.families.slice(0, 5),
      occasions: product.occasions.slice(0, 4),
      mood_line: product.moodLine.trim(),
      description: product.description.trim(),
      image: product.image.trim(),
      is_active: product.isActive,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    handleSupabaseError(error, 'save product', 'products');
  }
}

export async function updateProductFieldAdmin(
  productId: string,
  patch: Partial<Pick<StoreProduct, 'stock' | 'isActive' | 'price'>>
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.stock !== undefined) payload.stock = Number(patch.stock);
  if (patch.isActive !== undefined) payload.is_active = Boolean(patch.isActive);
  if (patch.price !== undefined) payload.price = Number(patch.price);

  const { error } = await client
    .from('products')
    .update(payload)
    .eq('id', productId);

  if (error) {
    handleSupabaseError(error, 'update product', 'products');
  }
}

// ---------- User Profile & Preferences (user_profiles table) ----------

export async function getOrCreateUserProfile(
  uid: string,
  displayName?: string | null
): Promise<UserProfileData> {
  const client = requireSupabase();
  const { data: existing, error: readError } = await client
    .from('user_profiles')
    .select('*')
    .eq('uid', uid)
    .maybeSingle();

  if (readError) {
    handleSupabaseError(readError, 'load profile', 'user_profiles');
  }

  if (existing) {
    return mapProfileRow(existing as Record<string, unknown>);
  }

  const cleanName = (displayName || 'SCENTORA Guest').trim().slice(0, 100);
  const now = new Date().toISOString();
  const { data: created, error: insertError } = await client
    .from('user_profiles')
    .insert({
      uid,
      display_name: cleanName,
      points_balance: 50,
      quiz_completed: false,
      order_emails_enabled: true,
      restock_alerts_enabled: true,
      ai_consent_enabled: false,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  if (insertError) {
    handleSupabaseError(insertError, 'create profile', 'user_profiles');
  }

  // Log welcome reward event once
  await client.from('reward_events').insert({
    id: makeDocId('welcome'),
    user_id: uid,
    title: 'Welcome to SCENTORA Rewards',
    delta: 50,
    type: 'earn',
    created_at: now,
  });

  return mapProfileRow(created as Record<string, unknown>);
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfileData,
      | 'displayName'
      | 'pointsBalance'
      | 'quizCompleted'
      | 'orderEmailsEnabled'
      | 'restockAlertsEnabled'
      | 'aiConsentEnabled'
      | 'preferredFamilies'
      | 'preferredIntensity'
      | 'preferredOccasion'
      | 'preferredClimate'
      | 'preferredFormat'
    >
  >
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.displayName !== undefined) payload.display_name = patch.displayName.trim().slice(0, 100);
  if (patch.pointsBalance !== undefined) payload.points_balance = Math.max(0, Math.round(patch.pointsBalance));
  if (patch.quizCompleted !== undefined) payload.quiz_completed = Boolean(patch.quizCompleted);
  if (patch.orderEmailsEnabled !== undefined) payload.order_emails_enabled = Boolean(patch.orderEmailsEnabled);
  if (patch.restockAlertsEnabled !== undefined) payload.restock_alerts_enabled = Boolean(patch.restockAlertsEnabled);
  if (patch.aiConsentEnabled !== undefined) payload.ai_consent_enabled = Boolean(patch.aiConsentEnabled);
  if (patch.preferredFamilies !== undefined) payload.preferred_families = patch.preferredFamilies.slice(0, 5);
  if (patch.preferredIntensity !== undefined) payload.preferred_intensity = patch.preferredIntensity;
  if (patch.preferredOccasion !== undefined) payload.preferred_occasion = patch.preferredOccasion;
  if (patch.preferredClimate !== undefined) payload.preferred_climate = patch.preferredClimate;
  if (patch.preferredFormat !== undefined) payload.preferred_format = patch.preferredFormat;

  const { error } = await client
    .from('user_profiles')
    .update(payload)
    .eq('uid', uid);

  if (error) {
    handleSupabaseError(error, 'update profile', 'user_profiles');
  }
}

// ---------- Addresses ----------

export async function listAddresses(uid: string): Promise<AddressRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('addresses')
    .select('*')
    .eq('user_id', uid)
    .limit(20);

  if (error) {
    handleSupabaseError(error, 'load addresses', 'addresses');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    label: String(row.label ?? ''),
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    line1: String(row.line1 ?? ''),
    city: String(row.city ?? ''),
    state: String(row.state ?? ''),
    pincode: String(row.pincode ?? ''),
  }));
}

export async function addAddress(
  uid: string,
  input: Omit<AddressRecord, 'id' | 'userId'>
): Promise<AddressRecord> {
  const client = requireSupabase();
  const id = makeDocId('addr');
  const { error } = await client.from('addresses').insert({
    id,
    user_id: uid,
    label: input.label.trim().slice(0, 40),
    full_name: input.fullName.trim().slice(0, 100),
    phone: input.phone.trim().slice(0, 20),
    line1: input.line1.trim().slice(0, 180),
    city: input.city.trim().slice(0, 80),
    state: input.state.trim().slice(0, 80),
    pincode: input.pincode.trim(),
    created_at: new Date().toISOString(),
  });

  if (error) {
    handleSupabaseError(error, 'save address', 'addresses');
  }
  return { id, userId: uid, ...input };
}

export async function removeAddress(uid: string, addressId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('addresses')
    .delete()
    .eq('user_id', uid)
    .eq('id', addressId);

  if (error) {
    handleSupabaseError(error, 'remove address', 'addresses');
  }
}

// ---------- Wishlist (wishlist table) ----------

export async function listWishlist(uid: string): Promise<WishlistRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('wishlist')
    .select('*')
    .eq('user_id', uid)
    .order('added_at', { ascending: false })
    .limit(40);

  if (error) {
    handleSupabaseError(error, 'load wishlist', 'wishlist');
  }

  return (data ?? []).map((row) => ({
    productId: String(row.product_id),
    userId: String(row.user_id),
    productName: String(row.product_name ?? ''),
    collectionId: (row.collection_id as CollectionId) ?? 'aura',
    price: Number(row.price ?? 0),
    image: typeof row.image === 'string' ? row.image : undefined,
  }));
}

export async function addWishlistItem(
  uid: string,
  product: StoreProduct
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('wishlist').upsert(
    {
      user_id: uid,
      product_id: product.id,
      product_name: product.name.slice(0, 100),
      collection_id: product.collectionId,
      price: Math.max(0, Math.round(product.price)),
      image: product.image,
      added_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,product_id' }
  );

  if (error) {
    handleSupabaseError(error, 'add wishlist item', 'wishlist');
  }
}

export async function removeWishlistItem(uid: string, productId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('wishlist')
    .delete()
    .eq('user_id', uid)
    .eq('product_id', productId);

  if (error) {
    handleSupabaseError(error, 'remove wishlist item', 'wishlist');
  }
}

// ---------- Wardrobe ----------

export async function listWardrobe(uid: string): Promise<WardrobeRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('wardrobe')
    .select('*')
    .eq('user_id', uid)
    .limit(50);

  if (error) {
    handleSupabaseError(error, 'load wardrobe', 'wardrobe');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    productId: typeof row.product_id === 'string' ? row.product_id : undefined,
    productName: String(row.product_name ?? ''),
    collectionId: (row.collection_id as CollectionId) ?? 'aura',
    status: (row.status as WardrobeRecord['status']) ?? 'owned',
    fillLevel: (row.fill_level as WardrobeRecord['fillLevel']) ?? 'full',
    note: typeof row.note === 'string' ? row.note : undefined,
  }));
}

export async function addWardrobeEntry(
  uid: string,
  input: Omit<WardrobeRecord, 'id' | 'userId'>
): Promise<WardrobeRecord> {
  const client = requireSupabase();
  const id = makeDocId('wardrobe');
  const payload: Record<string, unknown> = {
    id,
    user_id: uid,
    product_name: input.productName.trim().slice(0, 100),
    collection_id: input.collectionId,
    status: input.status,
    fill_level: input.fillLevel,
    updated_at: new Date().toISOString(),
  };
  if (input.productId) payload.product_id = input.productId;
  if (input.note && input.note.trim()) payload.note = input.note.trim().slice(0, 240);

  const { error } = await client.from('wardrobe').insert(payload);
  if (error) {
    handleSupabaseError(error, 'add wardrobe entry', 'wardrobe');
  }
  return { id, userId: uid, ...input };
}

export async function updateWardrobeEntry(
  uid: string,
  entryId: string,
  patch: Pick<WardrobeRecord, 'status' | 'fillLevel' | 'note'>
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    status: patch.status,
    fill_level: patch.fillLevel,
    updated_at: new Date().toISOString(),
  };
  if (patch.note !== undefined) payload.note = patch.note.trim().slice(0, 240);

  const { error } = await client
    .from('wardrobe')
    .update(payload)
    .eq('user_id', uid)
    .eq('id', entryId);

  if (error) {
    handleSupabaseError(error, 'update wardrobe entry', 'wardrobe');
  }
}

export async function removeWardrobeEntry(uid: string, entryId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('wardrobe')
    .delete()
    .eq('user_id', uid)
    .eq('id', entryId);

  if (error) {
    handleSupabaseError(error, 'remove wardrobe entry', 'wardrobe');
  }
}

// ---------- Restock Reminders ----------

export async function listReminders(uid: string): Promise<RestockReminderRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('reminders')
    .select('*')
    .eq('user_id', uid)
    .limit(30);

  if (error) {
    handleSupabaseError(error, 'load reminders', 'reminders');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    productId: String(row.product_id ?? ''),
    productName: String(row.product_name ?? ''),
    intervalDays: Number(row.interval_days ?? 60),
    enabled: Boolean(row.enabled ?? true),
    nextReminderDate: String(row.next_reminder_date ?? ''),
  }));
}

export async function upsertReminder(
  uid: string,
  input: Omit<RestockReminderRecord, 'id' | 'userId'>
): Promise<RestockReminderRecord> {
  const client = requireSupabase();
  const id = `rem_${uid}_${input.productId}`;
  const { error } = await client.from('reminders').upsert(
    {
      id,
      user_id: uid,
      product_id: input.productId,
      product_name: input.productName.slice(0, 100),
      interval_days: Math.min(180, Math.max(14, Math.round(input.intervalDays))),
      enabled: Boolean(input.enabled),
      next_reminder_date: input.nextReminderDate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    handleSupabaseError(error, 'save reminder', 'reminders');
  }
  return { id, userId: uid, ...input };
}

export async function removeReminder(uid: string, reminderId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('reminders')
    .delete()
    .eq('user_id', uid)
    .eq('id', reminderId);

  if (error) {
    handleSupabaseError(error, 'remove reminder', 'reminders');
  }
}

// ---------- Reward Events ----------

export async function listRewardEvents(uid: string): Promise<RewardEventRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('reward_events')
    .select('*')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    handleSupabaseError(error, 'load reward history', 'reward_events');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id ?? uid),
    title: String(row.title ?? ''),
    delta: Number(row.delta ?? 0),
    type: (row.type as 'earn' | 'redeem') ?? 'earn',
    code: typeof row.code === 'string' ? row.code : undefined,
    createdAtText: formatDateText(row.created_at),
  }));
}

export async function logRewardEvent(
  uid: string,
  input: { title: string; delta: number; type: 'earn' | 'redeem'; code?: string }
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    id: makeDocId('rew'),
    user_id: uid,
    title: input.title.slice(0, 120),
    delta: Math.round(input.delta),
    type: input.type,
    created_at: new Date().toISOString(),
  };
  if (input.code) payload.code = input.code.slice(0, 40);

  const { error } = await client.from('reward_events').insert(payload);
  if (error) {
    handleSupabaseError(error, 'log reward event', 'reward_events');
  }
}

// ---------- Reviews (Public read, Verified create) ----------

export async function listAllReviews(): Promise<ReviewRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(80);

    if (error) {
      handleSupabaseError(error, 'load reviews', 'reviews');
    }

    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id ?? ''),
      authorName: String(row.author_name ?? 'Customer'),
      productId: String(row.product_id ?? ''),
      rating: Number(row.rating ?? 5),
      longevity: (row.longevity as 'light' | 'moderate' | 'long') ?? 'moderate',
      comment: String(row.comment ?? ''),
      verifiedPurchase: Boolean(row.verified_purchase ?? false),
      createdAtText: formatDateText(row.created_at),
    }));
  } catch (error) {
    console.warn('Unable to load reviews yet:', error);
    return [];
  }
}

export async function createReview(
  uid: string,
  input: {
    authorName: string;
    productId: string;
    rating: number;
    longevity: 'light' | 'moderate' | 'long';
    comment: string;
    verifiedPurchase: boolean;
  }
): Promise<ReviewRecord> {
  const client = requireSupabase();
  const id = makeDocId('rev');
  const now = new Date().toISOString();
  const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));

  const { error } = await client.from('reviews').insert({
    id,
    user_id: uid,
    author_name: input.authorName.trim().slice(0, 80),
    product_id: input.productId,
    rating: safeRating,
    longevity: input.longevity,
    comment: input.comment.trim().slice(0, 500),
    verified_purchase: Boolean(input.verifiedPurchase),
    created_at: now,
  });

  if (error) {
    handleSupabaseError(error, 'submit review', 'reviews');
  }

  return {
    id,
    userId: uid,
    authorName: input.authorName.trim(),
    productId: input.productId,
    rating: safeRating,
    longevity: input.longevity,
    comment: input.comment.trim(),
    verifiedPurchase: input.verifiedPurchase,
    createdAtText: formatDateText(now),
  };
}

// ---------- Orders (orders table: Owner isolated / Admin all) ----------

export async function listMyOrders(uid: string): Promise<OrderRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    handleSupabaseError(error, 'load orders', 'orders');
  }

  return (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>));
}

export async function listAllOrdersAdmin(): Promise<OrderRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    handleSupabaseError(error, 'load all orders', 'orders');
  }

  return (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>));
}

export async function createOrder(
  uid: string,
  input: Omit<OrderRecord, 'id' | 'userId' | 'status' | 'createdAtText'>
): Promise<OrderRecord> {
  const client = requireSupabase();
  const id = makeDocId('ord');
  const subtotal = Math.max(0, Math.round(input.subtotal));
  const discount = Math.max(0, Math.min(subtotal, Math.round(input.discount)));
  const total = subtotal - discount;
  const now = new Date().toISOString();

  const payload: Record<string, unknown> = {
    id,
    user_id: uid,
    order_reference: input.orderReference,
    customer_name: input.customerName.trim().slice(0, 100),
    customer_email: input.customerEmail.trim().slice(0, 160),
    customer_phone: input.customerPhone.trim().slice(0, 20),
    shipping_address: input.shippingAddress.trim().slice(0, 300),
    city: input.city.trim().slice(0, 80),
    pincode: input.pincode.trim(),
    items: input.items.slice(0, 20),
    subtotal,
    discount,
    total,
    status: 'pending',
    email_notification_queued: Boolean(input.emailNotificationQueued),
    created_at: now,
    updated_at: now,
  };
  if (input.rewardCode && input.rewardCode.trim()) {
    payload.reward_code = input.rewardCode.trim().slice(0, 40);
  }

  const { error } = await client.from('orders').insert(payload);
  if (error) {
    handleSupabaseError(error, 'place order', 'orders');
  }

  return {
    ...input,
    id,
    userId: uid,
    subtotal,
    discount,
    total,
    status: 'pending',
    createdAtText: formatDateText(now),
  };
}

export async function updateOrderStatusAdmin(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId);

  if (error) {
    handleSupabaseError(error, 'update order status', 'orders');
  }
}

export async function cancelPendingOrder(orderId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('orders')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('status', 'pending');

  if (error) {
    handleSupabaseError(error, 'cancel order', 'orders');
  }
}

// ---------- Quiz Analytics ----------

export async function recordQuizEvent(
  uid: string,
  input: Omit<QuizEventRecord, 'id' | 'userId'>
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('quiz_events').insert({
    id: makeDocId('quiz'),
    user_id: uid,
    top_collection: input.topCollection,
    families: input.families.slice(0, 5),
    intensity: input.intensity,
    occasion: input.occasion,
    created_at: new Date().toISOString(),
  });

  if (error) {
    handleSupabaseError(error, 'record quiz event', 'quiz_events');
  }
}

export async function listQuizEventsAdmin(): Promise<QuizEventRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('quiz_events')
    .select('*')
    .limit(150);

  if (error) {
    handleSupabaseError(error, 'load quiz analytics', 'quiz_events');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id ?? ''),
    topCollection: (row.top_collection as CollectionId) ?? 'aura',
    families: Array.isArray(row.families) ? (row.families as ScentFamily[]) : [],
    intensity: (row.intensity as IntensityLevel) ?? 'moderate',
    occasion: (row.occasion as OccasionType) ?? 'daily',
  }));
}

// ---------- V3 Subscriptions (Owner isolated) ----------

export async function listSubscriptions(uid: string): Promise<SubscriptionRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('subscriptions')
    .select('*')
    .eq('user_id', uid)
    .limit(20);

  if (error) {
    handleSupabaseError(error, 'load subscriptions', 'subscriptions');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id ?? uid),
    planId: String(row.plan_id ?? ''),
    planName: String(row.plan_name ?? ''),
    productId: String(row.product_id ?? ''),
    intervalDays: Number(row.interval_days ?? 60),
    price: Number(row.price ?? 0),
    status: (row.status as SubscriptionRecord['status']) ?? 'active',
    nextDeliveryDate: String(row.next_delivery_date ?? ''),
  }));
}

export async function upsertSubscription(
  uid: string,
  input: Omit<SubscriptionRecord, 'id' | 'userId'>
): Promise<SubscriptionRecord> {
  const client = requireSupabase();
  const id = `sub_${uid}_${input.planId}`;
  const { error } = await client.from('subscriptions').upsert(
    {
      id,
      user_id: uid,
      plan_id: input.planId,
      plan_name: input.planName.slice(0, 100),
      product_id: input.productId,
      interval_days: Math.min(180, Math.max(14, Math.round(input.intervalDays))),
      price: Math.max(0, Math.round(input.price)),
      status: input.status,
      next_delivery_date: input.nextDeliveryDate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    handleSupabaseError(error, 'save subscription', 'subscriptions');
  }

  return { id, userId: uid, ...input };
}

export async function removeSubscription(uid: string, subId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('subscriptions')
    .delete()
    .eq('user_id', uid)
    .eq('id', subId);

  if (error) {
    handleSupabaseError(error, 'remove subscription', 'subscriptions');
  }
}

// ---------- V3 AI Interaction Logs (Admin Quality Review) ----------

export async function logAiInteraction(
  uid: string,
  input: {
    mode: AiLogMode;
    promptPreview: string;
    suggestedProductIds: string[];
    userFeedback?: 'helpful' | 'not_helpful';
    groundedCount: number;
  }
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    id: makeDocId('ailog'),
    user_id: uid,
    mode: input.mode,
    prompt_preview: input.promptPreview.trim().slice(0, 240) || 'Fragrance query',
    suggested_product_ids: input.suggestedProductIds.slice(0, 10),
    grounded_count: Math.max(0, Math.min(20, Math.round(input.groundedCount))),
    review_status: 'pending',
    created_at: new Date().toISOString(),
  };
  if (input.userFeedback) payload.user_feedback = input.userFeedback;

  const { error } = await client.from('ai_logs').insert(payload);
  if (error) {
    handleSupabaseError(error, 'log AI interaction', 'ai_logs');
  }
}

export async function listAiLogsAdmin(): Promise<AiLogRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('ai_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    handleSupabaseError(error, 'load AI logs', 'ai_logs');
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id ?? ''),
    mode: (row.mode as AiLogMode) ?? 'chat',
    promptPreview: String(row.prompt_preview ?? ''),
    suggestedProductIds: Array.isArray(row.suggested_product_ids)
      ? (row.suggested_product_ids as string[])
      : [],
    userFeedback:
      typeof row.user_feedback === 'string'
        ? (row.user_feedback as 'helpful' | 'not_helpful')
        : undefined,
    groundedCount: Number(row.grounded_count ?? 0),
    reviewStatus: (row.review_status as AiReviewStatus) ?? 'pending',
    createdAtText: formatDateText(row.created_at),
  }));
}

export async function updateAiLogReviewAdmin(
  logId: string,
  reviewStatus: AiReviewStatus
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('ai_logs')
    .update({ review_status: reviewStatus })
    .eq('id', logId);

  if (error) {
    handleSupabaseError(error, 'update AI log review', 'ai_logs');
  }
}
