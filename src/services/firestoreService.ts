import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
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

function formatTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ---------- Products (Public read, Admin write) ----------

export async function fetchProducts(): Promise<StoreProduct[]> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(60)));
    if (snap.empty) {
      return DEFAULT_STORE_PRODUCTS;
    }
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        collectionId: (data.collectionId as CollectionId) ?? 'aura',
        formatLabel: String(data.formatLabel ?? 'Signature Perfume'),
        sizeMl: String(data.sizeMl ?? '50 ml'),
        price: Number(data.price ?? 0),
        priceRange: String(data.priceRange ?? `₹${data.price ?? 0}`),
        stock: Number(data.stock ?? 0),
        intensity: (data.intensity as IntensityLevel) ?? 'moderate',
        families: Array.isArray(data.families) ? (data.families as ScentFamily[]) : ['fresh'],
        occasions: Array.isArray(data.occasions) ? (data.occasions as OccasionType[]) : ['daily'],
        moodLine: String(data.moodLine ?? ''),
        description: String(data.description ?? ''),
        image: String(data.image ?? DEFAULT_STORE_PRODUCTS[0].image),
        isActive: Boolean(data.isActive ?? true),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function seedDefaultProductsAdmin(): Promise<number> {
  try {
    const batch = writeBatch(db);
    const items = DEFAULT_STORE_PRODUCTS.slice(0, 10);
    for (const product of items) {
      batch.set(doc(db, 'products', product.id), {
        name: product.name,
        collectionId: product.collectionId,
        formatLabel: product.formatLabel,
        sizeMl: product.sizeMl,
        price: product.price,
        priceRange: product.priceRange,
        stock: product.stock,
        intensity: product.intensity,
        families: product.families,
        occasions: product.occasions,
        moodLine: product.moodLine,
        description: product.description,
        image: product.image,
        isActive: product.isActive,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return items.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function saveProductAdmin(product: StoreProduct): Promise<void> {
  try {
    await setDoc(doc(db, 'products', product.id), {
      name: product.name.trim(),
      collectionId: product.collectionId,
      formatLabel: product.formatLabel.trim(),
      sizeMl: product.sizeMl.trim(),
      price: Number(product.price),
      priceRange: product.priceRange.trim(),
      stock: Number(product.stock),
      intensity: product.intensity,
      families: product.families.slice(0, 5),
      occasions: product.occasions.slice(0, 4),
      moodLine: product.moodLine.trim(),
      description: product.description.trim(),
      image: product.image.trim(),
      isActive: product.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function updateProductFieldAdmin(
  productId: string,
  patch: Partial<Pick<StoreProduct, 'stock' | 'isActive' | 'price'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

// ---------- User Profile & Preferences ----------

export async function getOrCreateUserProfile(
  uid: string,
  displayName?: string | null
): Promise<UserProfileData> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileData;
    }
    const cleanName = (displayName || 'SCENTORA Guest').trim().slice(0, 100);
    const payload = {
      uid,
      displayName: cleanName,
      pointsBalance: 50,
      quizCompleted: false,
      orderEmailsEnabled: true,
      restockAlertsEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    // Log welcome reward event once
    const eventId = makeDocId('welcome');
    await setDoc(doc(db, 'users', uid, 'rewardEvents', eventId), {
      userId: uid,
      title: 'Welcome to SCENTORA Rewards',
      delta: 50,
      type: 'earn',
      createdAt: serverTimestamp(),
    });
    return {
      uid,
      displayName: cleanName,
      pointsBalance: 50,
      quizCompleted: false,
      orderEmailsEnabled: true,
      restockAlertsEnabled: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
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
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------- Addresses ----------

export async function listAddresses(uid: string): Promise<AddressRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'addresses'), limit(20))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AddressRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function addAddress(
  uid: string,
  input: Omit<AddressRecord, 'id' | 'userId'>
): Promise<AddressRecord> {
  const id = makeDocId('addr');
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', id), {
      userId: uid,
      label: input.label.trim().slice(0, 40),
      fullName: input.fullName.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 20),
      line1: input.line1.trim().slice(0, 180),
      city: input.city.trim().slice(0, 80),
      state: input.state.trim().slice(0, 80),
      pincode: input.pincode.trim(),
      createdAt: serverTimestamp(),
    });
    return { id, userId: uid, ...input };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/addresses/${id}`);
  }
}

export async function removeAddress(uid: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

// ---------- Wishlist ----------

export async function listWishlist(uid: string): Promise<WishlistRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'wishlist'), limit(40))
    );
    return snap.docs.map((d) => d.data() as WishlistRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/wishlist`);
  }
}

export async function addWishlistItem(
  uid: string,
  product: StoreProduct
): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'wishlist', product.id), {
      userId: uid,
      productId: product.id,
      productName: product.name.slice(0, 100),
      collectionId: product.collectionId,
      price: product.price,
      image: product.image,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/wishlist/${product.id}`);
  }
}

export async function removeWishlistItem(uid: string, productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'wishlist', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/wishlist/${productId}`);
  }
}

// ---------- Wardrobe ----------

export async function listWardrobe(uid: string): Promise<WardrobeRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'wardrobe'), limit(50))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WardrobeRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/wardrobe`);
  }
}

export async function addWardrobeEntry(
  uid: string,
  input: Omit<WardrobeRecord, 'id' | 'userId'>
): Promise<WardrobeRecord> {
  const id = makeDocId('wardrobe');
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      productName: input.productName.trim().slice(0, 100),
      collectionId: input.collectionId,
      status: input.status,
      fillLevel: input.fillLevel,
      updatedAt: serverTimestamp(),
    };
    if (input.productId) payload.productId = input.productId;
    if (input.note && input.note.trim()) payload.note = input.note.trim().slice(0, 240);
    await setDoc(doc(db, 'users', uid, 'wardrobe', id), payload);
    return { id, userId: uid, ...input };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/wardrobe/${id}`);
  }
}

export async function updateWardrobeEntry(
  uid: string,
  entryId: string,
  patch: Pick<WardrobeRecord, 'status' | 'fillLevel' | 'note'>
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      status: patch.status,
      fillLevel: patch.fillLevel,
      updatedAt: serverTimestamp(),
    };
    if (patch.note !== undefined) payload.note = patch.note.trim().slice(0, 240);
    await updateDoc(doc(db, 'users', uid, 'wardrobe', entryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/wardrobe/${entryId}`);
  }
}

export async function removeWardrobeEntry(uid: string, entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'wardrobe', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/wardrobe/${entryId}`);
  }
}

// ---------- Restock Reminders ----------

export async function listReminders(uid: string): Promise<RestockReminderRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'reminders'), limit(30))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RestockReminderRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/reminders`);
  }
}

export async function upsertReminder(
  uid: string,
  input: Omit<RestockReminderRecord, 'id' | 'userId'>
): Promise<RestockReminderRecord> {
  const id = `rem_${input.productId}`;
  try {
    const ref = doc(db, 'users', uid, 'reminders', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        intervalDays: input.intervalDays,
        enabled: input.enabled,
        nextReminderDate: input.nextReminderDate,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        productId: input.productId,
        productName: input.productName.slice(0, 100),
        intervalDays: input.intervalDays,
        enabled: input.enabled,
        nextReminderDate: input.nextReminderDate,
        updatedAt: serverTimestamp(),
      });
    }
    return { id, userId: uid, ...input };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/reminders/${id}`);
  }
}

export async function removeReminder(uid: string, reminderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/reminders/${reminderId}`);
  }
}

// ---------- Reward Events ----------

export async function listRewardEvents(uid: string): Promise<RewardEventRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'rewardEvents'),
        orderBy('createdAt', 'desc'),
        limit(40)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? uid),
        title: String(data.title ?? ''),
        delta: Number(data.delta ?? 0),
        type: (data.type as 'earn' | 'redeem') ?? 'earn',
        code: data.code ? String(data.code) : undefined,
        createdAtText: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/rewardEvents`);
  }
}

export async function logRewardEvent(
  uid: string,
  input: { title: string; delta: number; type: 'earn' | 'redeem'; code?: string }
): Promise<void> {
  const id = makeDocId('rew');
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      title: input.title.slice(0, 120),
      delta: input.delta,
      type: input.type,
      createdAt: serverTimestamp(),
    };
    if (input.code) payload.code = input.code;
    await setDoc(doc(db, 'users', uid, 'rewardEvents', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/rewardEvents/${id}`);
  }
}

// ---------- Reviews (Public read, Verified create) ----------

export async function listAllReviews(): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(80))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        authorName: String(data.authorName ?? 'Customer'),
        productId: String(data.productId ?? ''),
        rating: Number(data.rating ?? 5),
        longevity: (data.longevity as 'light' | 'moderate' | 'long') ?? 'moderate',
        comment: String(data.comment ?? ''),
        verifiedPurchase: Boolean(data.verifiedPurchase ?? false),
        createdAtText: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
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
  const id = makeDocId('rev');
  try {
    await setDoc(doc(db, 'reviews', id), {
      userId: uid,
      authorName: input.authorName.trim().slice(0, 80),
      productId: input.productId,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      longevity: input.longevity,
      comment: input.comment.trim().slice(0, 500),
      verifiedPurchase: input.verifiedPurchase,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      userId: uid,
      authorName: input.authorName.trim(),
      productId: input.productId,
      rating: input.rating,
      longevity: input.longevity,
      comment: input.comment.trim(),
      verifiedPurchase: input.verifiedPurchase,
      createdAtText: formatTimestamp(null),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

// ---------- Orders (Owner isolated / Admin all) ----------

export async function listMyOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('userId', '==', uid),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          orderReference: String(data.orderReference),
          customerName: String(data.customerName),
          customerEmail: String(data.customerEmail),
          customerPhone: String(data.customerPhone),
          shippingAddress: String(data.shippingAddress),
          city: String(data.city),
          pincode: String(data.pincode),
          items: Array.isArray(data.items) ? (data.items as OrderItemLine[]) : [],
          subtotal: Number(data.subtotal ?? 0),
          discount: Number(data.discount ?? 0),
          total: Number(data.total ?? 0),
          rewardCode: data.rewardCode ? String(data.rewardCode) : undefined,
          status: (data.status as OrderStatus) ?? 'pending',
          emailNotificationQueued: Boolean(data.emailNotificationQueued ?? false),
          createdAtText: formatTimestamp(data.createdAt),
        };
      })
      .reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function listAllOrdersAdmin(): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        orderReference: String(data.orderReference),
        customerName: String(data.customerName),
        customerEmail: String(data.customerEmail),
        customerPhone: String(data.customerPhone),
        shippingAddress: String(data.shippingAddress),
        city: String(data.city),
        pincode: String(data.pincode),
        items: Array.isArray(data.items) ? (data.items as OrderItemLine[]) : [],
        subtotal: Number(data.subtotal ?? 0),
        discount: Number(data.discount ?? 0),
        total: Number(data.total ?? 0),
        rewardCode: data.rewardCode ? String(data.rewardCode) : undefined,
        status: (data.status as OrderStatus) ?? 'pending',
        emailNotificationQueued: Boolean(data.emailNotificationQueued ?? false),
        createdAtText: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function createOrder(
  uid: string,
  input: Omit<OrderRecord, 'id' | 'userId' | 'status' | 'createdAtText'>
): Promise<OrderRecord> {
  const id = makeDocId('ord');
  const subtotal = Math.max(0, Math.round(input.subtotal));
  const discount = Math.max(0, Math.min(subtotal, Math.round(input.discount)));
  const total = subtotal - discount;

  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      orderReference: input.orderReference,
      customerName: input.customerName.trim().slice(0, 100),
      customerEmail: input.customerEmail.trim().slice(0, 160),
      customerPhone: input.customerPhone.trim().slice(0, 20),
      shippingAddress: input.shippingAddress.trim().slice(0, 300),
      city: input.city.trim().slice(0, 80),
      pincode: input.pincode.trim(),
      items: input.items.slice(0, 20),
      subtotal,
      discount,
      total,
      status: 'pending',
      emailNotificationQueued: Boolean(input.emailNotificationQueued),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.rewardCode && input.rewardCode.trim()) {
      payload.rewardCode = input.rewardCode.trim().slice(0, 40);
    }

    await setDoc(doc(db, 'orders', id), payload);
    return {
      ...input,
      id,
      userId: uid,
      subtotal,
      discount,
      total,
      status: 'pending',
      createdAtText: formatTimestamp(null),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${id}`);
  }
}

export async function updateOrderStatusAdmin(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function cancelPendingOrder(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---------- Quiz Analytics ----------

export async function recordQuizEvent(
  uid: string,
  input: Omit<QuizEventRecord, 'id' | 'userId'>
): Promise<void> {
  const id = makeDocId('quiz');
  try {
    await setDoc(doc(db, 'quizEvents', id), {
      userId: uid,
      topCollection: input.topCollection,
      families: input.families.slice(0, 5),
      intensity: input.intensity,
      occasion: input.occasion,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizEvents/${id}`);
  }
}

export async function listQuizEventsAdmin(): Promise<QuizEventRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'quizEvents'), limit(150)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        topCollection: (data.topCollection as CollectionId) ?? 'aura',
        families: Array.isArray(data.families) ? (data.families as ScentFamily[]) : [],
        intensity: (data.intensity as IntensityLevel) ?? 'moderate',
        occasion: (data.occasion as OccasionType) ?? 'daily',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizEvents');
  }
}

// ---------- V3 Subscriptions (Owner isolated) ----------

export async function listSubscriptions(uid: string): Promise<SubscriptionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'subscriptions'), limit(20))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/subscriptions`);
  }
}

export async function upsertSubscription(
  uid: string,
  input: Omit<SubscriptionRecord, 'id' | 'userId'>
): Promise<SubscriptionRecord> {
  const id = `sub_${input.planId}`;
  try {
    const ref = doc(db, 'users', uid, 'subscriptions', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        intervalDays: Math.min(180, Math.max(14, Math.round(input.intervalDays))),
        status: input.status,
        nextDeliveryDate: input.nextDeliveryDate,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        planId: input.planId,
        planName: input.planName.slice(0, 100),
        productId: input.productId,
        intervalDays: Math.min(180, Math.max(14, Math.round(input.intervalDays))),
        price: Math.max(0, Math.round(input.price)),
        status: input.status,
        nextDeliveryDate: input.nextDeliveryDate,
        updatedAt: serverTimestamp(),
      });
    }
    return { id, userId: uid, ...input };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/subscriptions/${id}`);
  }
}

export async function removeSubscription(uid: string, subId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', subId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/subscriptions/${subId}`);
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
  const id = makeDocId('ailog');
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      mode: input.mode,
      promptPreview: input.promptPreview.trim().slice(0, 240) || 'Fragrance query',
      suggestedProductIds: input.suggestedProductIds.slice(0, 10),
      groundedCount: Math.max(0, Math.min(20, Math.round(input.groundedCount))),
      reviewStatus: 'pending',
      createdAt: serverTimestamp(),
    };
    if (input.userFeedback) payload.userFeedback = input.userFeedback;
    await setDoc(doc(db, 'aiLogs', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aiLogs/${id}`);
  }
}

export async function listAiLogsAdmin(): Promise<AiLogRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'aiLogs'), orderBy('createdAt', 'desc'), limit(60))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        mode: (data.mode as AiLogMode) ?? 'chat',
        promptPreview: String(data.promptPreview ?? ''),
        suggestedProductIds: Array.isArray(data.suggestedProductIds)
          ? (data.suggestedProductIds as string[])
          : [],
        userFeedback: data.userFeedback as 'helpful' | 'not_helpful' | undefined,
        groundedCount: Number(data.groundedCount ?? 0),
        reviewStatus: (data.reviewStatus as AiReviewStatus) ?? 'pending',
        createdAtText: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'aiLogs');
  }
}

export async function updateAiLogReviewAdmin(
  logId: string,
  reviewStatus: AiReviewStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'aiLogs', logId), { reviewStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `aiLogs/${logId}`);
  }
}
