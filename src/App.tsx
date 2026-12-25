import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppView, Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { HomeView } from './components/HomeView';
import { ShopView } from './components/ShopView';
import { QuizView } from './components/QuizView';
import { IntelligenceView } from './components/IntelligenceView';
import { ReplenishView } from './components/ReplenishView';
import { ProfileTab, ProfileView } from './components/ProfileView';
import { RewardsView } from './components/RewardsView';
import { AdminDashboard } from './components/AdminDashboard';
import { ProductModal } from './components/ProductModal';
import { BagDrawer } from './components/BagDrawer';
import { SignInModal } from './components/SignInModal';
import { isSupabaseConfigured } from './lib/supabase';
import {
  CollectionId,
  DEFAULT_STORE_PRODUCTS,
  StoreProduct,
} from './data/catalog';
import {
  BagItem,
  addItemToBag,
  computeBagTotals,
  removeItemFromBag,
  updateBagQuantity,
} from './utils/bag';
import {
  FragranceProfileDraft,
  inferTopCollection,
  scoreProducts,
} from './utils/recommendations';
import {
  RewardCoupon,
  RewardOption,
  calculateEarnedPoints,
  computeNextReminderISO,
  generateCouponCode,
} from './utils/rewards';
import {
  SubscriptionPlanTemplate,
  buildCustomerInsights,
} from './utils/intelligence';
import {
  AddressRecord,
  AiLogMode,
  AiLogRecord,
  AiReviewStatus,
  OrderRecord,
  OrderStatus,
  QuizEventRecord,
  RestockReminderRecord,
  ReviewRecord,
  RewardEventRecord,
  SubscriptionRecord,
  UserProfileData,
  WardrobeRecord,
  addAddress,
  addWardrobeEntry,
  addWishlistItem,
  createOrder,
  createReview,
  fetchProducts,
  getOrCreateUserProfile,
  listAddresses,
  listAiLogsAdmin,
  listAllOrdersAdmin,
  listAllReviews,
  listMyOrders,
  listQuizEventsAdmin,
  listReminders,
  listRewardEvents,
  listSubscriptions,
  listWardrobe,
  listWishlist,
  logAiInteraction,
  logRewardEvent,
  recordQuizEvent,
  removeAddress,
  removeReminder,
  removeSubscription,
  removeWardrobeEntry,
  removeWishlistItem,
  saveProductAdmin,
  seedDefaultProductsAdmin,
  updateAiLogReviewAdmin,
  updateOrderStatusAdmin,
  updateProductFieldAdmin,
  updateUserProfile,
  updateWardrobeEntry,
  upsertReminder,
  upsertSubscription,
} from './services/firestoreService';

const LS_KEYS = {
  bag: 'scentora_v2_bag',
  recent: 'scentora_v2_recent',
  quiz: 'scentora_v2_quiz',
  quizDone: 'scentora_v2_quiz_done',
  wishlist: 'scentora_v2_wishlist',
  wardrobe: 'scentora_v2_wardrobe',
  coupons: 'scentora_v2_coupons',
  aiConsent: 'scentora_v3_ai_consent',
  orders: 'scentora_local_orders_v1',
  addresses: 'scentora_local_addresses_v1',
  points: 'scentora_local_points_v1',
  rewards: 'scentora_local_rewards_v1',
  reminders: 'scentora_local_reminders_v1',
  subscriptions: 'scentora_local_subs_v1',
  catalog: 'scentora_local_catalog_v1',
};

const DEFAULT_QUIZ_DRAFT: FragranceProfileDraft = {
  preferredFamilies: ['fresh', 'citrus'],
  preferredIntensity: 'moderate',
  preferredOccasion: 'daily',
  preferredClimate: 'morning',
  preferredFormat: 'Any',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function ScentoraApp() {
  const {
    user,
    authReady,
    isAdmin,
    isLocalSession,
    authError,
    openAuthModal,
    signOutUser,
    clearAuthError,
  } = useAuth();

  const isCloudUser = Boolean(user && !isLocalSession);

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/admin' || window.location.hash === '#admin') {
        return 'admin';
      }
    }
    return 'home';
  });
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileTab>('profile');
  const [shopCollection, setShopCollection] = useState<CollectionId | 'all'>('all');
  const [products, setProducts] = useState<StoreProduct[]>(() =>
    !isSupabaseConfigured
      ? readLS<StoreProduct[]>(LS_KEYS.catalog, DEFAULT_STORE_PRODUCTS)
      : DEFAULT_STORE_PRODUCTS
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Guest / synced client states
  const [bag, setBag] = useState<BagItem[]>(() => readLS<BagItem[]>(LS_KEYS.bag, []));
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readLS<string[]>(LS_KEYS.recent, [])
  );
  const [scentDraft, setScentDraft] = useState<FragranceProfileDraft>(() =>
    readLS<FragranceProfileDraft>(LS_KEYS.quiz, DEFAULT_QUIZ_DRAFT)
  );
  const [quizCompleted, setQuizCompleted] = useState<boolean>(() =>
    readLS<boolean>(LS_KEYS.quizDone, false)
  );
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(
    () => new Set(readLS<string[]>(LS_KEYS.wishlist, []))
  );
  const [wardrobe, setWardrobe] = useState<WardrobeRecord[]>(() =>
    readLS<WardrobeRecord[]>(LS_KEYS.wardrobe, [])
  );
  const [ownedCoupons, setOwnedCoupons] = useState<RewardCoupon[]>(() =>
    readLS<RewardCoupon[]>(LS_KEYS.coupons, [])
  );

  // Cloud / local user data
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [addresses, setAddresses] = useState<AddressRecord[]>(() =>
    readLS<AddressRecord[]>(LS_KEYS.addresses, [])
  );
  const [reminders, setReminders] = useState<RestockReminderRecord[]>(() =>
    readLS<RestockReminderRecord[]>(LS_KEYS.reminders, [])
  );
  const [rewardEvents, setRewardEvents] = useState<RewardEventRecord[]>(() =>
    readLS<RewardEventRecord[]>(LS_KEYS.rewards, [])
  );
  const [localPoints, setLocalPoints] = useState<number>(() =>
    readLS<number>(LS_KEYS.points, 0)
  );
  const [myOrders, setMyOrders] = useState<OrderRecord[]>(() =>
    readLS<OrderRecord[]>(LS_KEYS.orders, [])
  );
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>(() =>
    readLS<SubscriptionRecord[]>(LS_KEYS.subscriptions, [])
  );
  const [aiConsentEnabled, setAiConsentEnabled] = useState<boolean>(() =>
    readLS<boolean>(LS_KEYS.aiConsent, true)
  );

  // Admin data
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [quizEvents, setQuizEvents] = useState<QuizEventRecord[]>([]);
  const [aiLogs, setAiLogs] = useState<AiLogRecord[]>([]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  // Persist lightweight local caches
  useEffect(() => writeLS(LS_KEYS.bag, bag), [bag]);
  useEffect(() => writeLS(LS_KEYS.recent, recentIds), [recentIds]);
  useEffect(() => writeLS(LS_KEYS.quiz, scentDraft), [scentDraft]);
  useEffect(() => writeLS(LS_KEYS.quizDone, quizCompleted), [quizCompleted]);
  useEffect(() => writeLS(LS_KEYS.coupons, ownedCoupons), [ownedCoupons]);
  useEffect(() => writeLS(LS_KEYS.aiConsent, aiConsentEnabled), [aiConsentEnabled]);

  useEffect(() => {
    if (!isCloudUser) {
      writeLS(LS_KEYS.wishlist, [...wishlistIds]);
      writeLS(LS_KEYS.wardrobe, wardrobe);
      writeLS(LS_KEYS.orders, myOrders);
      writeLS(LS_KEYS.addresses, addresses);
      writeLS(LS_KEYS.points, localPoints);
      writeLS(LS_KEYS.rewards, rewardEvents);
      writeLS(LS_KEYS.reminders, reminders);
      writeLS(LS_KEYS.subscriptions, subscriptions);
    }
  }, [
    isCloudUser,
    wishlistIds,
    wardrobe,
    myOrders,
    addresses,
    localPoints,
    rewardEvents,
    reminders,
    subscriptions,
  ]);

  const navigateView = useCallback((view: AppView) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const targetPath = view === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ view }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const isAdminPath =
        window.location.pathname === '/admin' || window.location.hash === '#admin';
      setActiveView(isAdminPath ? 'admin' : 'home');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      writeLS(LS_KEYS.catalog, products);
    }
  }, [products]);

  // Load public catalog & reviews on boot
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (!isSupabaseConfigured) {
          const loadedReviews = await listAllReviews();
          if (active) setReviews(loadedReviews);
          return;
        }
        const [loadedProducts, loadedReviews] = await Promise.all([
          fetchProducts(),
          listAllReviews(),
        ]);
        if (active) {
          setProducts(loadedProducts);
          setReviews(loadedReviews);
        }
      } catch {
        // Fallback keeps default curated catalog visible cleanly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load signed-in user private collections
  useEffect(() => {
    if (!authReady) return;
    if (!user || isLocalSession) {
      setProfile(
        user && isLocalSession
          ? {
              uid: user.uid,
              displayName: user.displayName ?? 'SCENTORA Guest',
              pointsBalance: readLS<number>(LS_KEYS.points, 50),
              quizCompleted: readLS<boolean>(LS_KEYS.quizDone, false),
              orderEmailsEnabled: true,
              restockAlertsEnabled: true,
              aiConsentEnabled: readLS<boolean>(LS_KEYS.aiConsent, true),
            }
          : null
      );
      setAdminOrders([]);
      setQuizEvents([]);
      setAiLogs([]);
      return;
    }

    let active = true;
    void (async () => {
      try {
        const [
          userProf,
          userAddrs,
          userWish,
          userWardrobe,
          userReminders,
          userRewards,
          userOrders,
          userSubs,
        ] = await Promise.all([
          getOrCreateUserProfile(user.uid, user.displayName),
          listAddresses(user.uid),
          listWishlist(user.uid),
          listWardrobe(user.uid),
          listReminders(user.uid),
          listRewardEvents(user.uid),
          listMyOrders(user.uid),
          listSubscriptions(user.uid),
        ]);

        if (!active) return;
        setProfile(userProf);
        if (typeof userProf.aiConsentEnabled === 'boolean') {
          setAiConsentEnabled(userProf.aiConsentEnabled);
        }
        setAddresses(userAddrs);
        setWishlistIds(new Set(userWish.map((w) => w.productId)));
        setWardrobe(userWardrobe);
        setReminders(userReminders);
        setRewardEvents(userRewards);
        setMyOrders(userOrders);
        setSubscriptions(userSubs);

        // Extract active coupon codes logged in rewardEvents
        const fromLedger: RewardCoupon[] = userRewards
          .filter((ev) => ev.type === 'redeem' && ev.code)
          .map((ev) => ({
            code: ev.code!,
            title: ev.title.replace(/^Redeemed:\s*/i, ''),
            discountAmount: ev.code!.startsWith('AURA250')
              ? 250
              : ev.code!.startsWith('MINI150')
              ? 150
              : 100,
          }));
        if (fromLedger.length > 0) {
          setOwnedCoupons(fromLedger);
        }

        if (userProf.quizCompleted && userProf.preferredFamilies?.length) {
          setQuizCompleted(true);
          setScentDraft({
            preferredFamilies: userProf.preferredFamilies,
            preferredIntensity: userProf.preferredIntensity ?? 'moderate',
            preferredOccasion: userProf.preferredOccasion ?? 'daily',
            preferredClimate: userProf.preferredClimate ?? 'morning',
            preferredFormat: userProf.preferredFormat ?? 'Any',
          });
        }
      } catch {
        // ErrorBoundary handles fatal errors; keep UI responsive
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authReady, isLocalSession]);

  // Load admin data only when verified cloud admin
  useEffect(() => {
    if (!authReady || !isCloudUser || !isAdmin) return;
    let active = true;
    void (async () => {
      try {
        const [allOrd, allQuiz, allLogs] = await Promise.all([
          listAllOrdersAdmin(),
          listQuizEventsAdmin(),
          listAiLogsAdmin(),
        ]);
        if (active) {
          setAdminOrders(allOrd);
          setQuizEvents(allQuiz);
          setAiLogs(allLogs);
        }
      } catch {
        // Permission denials stay isolated
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, isAdmin]);

  const recommendations = useMemo(
    () => scoreProducts(products, scentDraft),
    [products, scentDraft]
  );

  const recentlyViewed = useMemo(() => {
    return recentIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is StoreProduct => Boolean(p))
      .slice(0, 6);
  }, [recentIds, products]);

  const bagTotals = useMemo(() => computeBagTotals(bag), [bag]);

  const customerInsights = useMemo(
    () =>
      buildCustomerInsights({
        orders: myOrders,
        wardrobe,
        wishlistIds,
        preferredFamilies: scentDraft.preferredFamilies,
        products,
      }),
    [myOrders, wardrobe, wishlistIds, scentDraft.preferredFamilies, products]
  );

  const aiProfileContext = useMemo(
    () => ({
      preferredFamilies: scentDraft.preferredFamilies,
      preferredIntensity: scentDraft.preferredIntensity,
      preferredOccasion: scentDraft.preferredOccasion,
      preferredClimate: scentDraft.preferredClimate,
      preferredFormat: scentDraft.preferredFormat,
      dominantCollection: customerInsights.dominantCollection,
      ownedCount: wardrobe.length,
    }),
    [scentDraft, customerInsights.dominantCollection, wardrobe.length]
  );

  const handleToggleAiConsent = async (next: boolean) => {
    setAiConsentEnabled(next);
    if (isCloudUser && user) {
      await updateUserProfile(user.uid, { aiConsentEnabled: next });
      setProfile((prev) => (prev ? { ...prev, aiConsentEnabled: next } : prev));
    }
    showToast(next ? 'AI profile personalisation enabled' : 'AI profile sharing turned off');
  };

  const handleLogAi = (
    mode: AiLogMode,
    promptPreview: string,
    suggestedIds: string[],
    feedback?: 'helpful' | 'not_helpful'
  ) => {
    if (!isCloudUser || !user || !aiConsentEnabled) return;
    void logAiInteraction(user.uid, {
      mode,
      promptPreview,
      suggestedProductIds: suggestedIds,
      userFeedback: feedback,
      groundedCount: suggestedIds.length,
    }).catch(() => {});
  };

  const handleStartSubscription = async (
    plan: SubscriptionPlanTemplate,
    intervalDays: number
  ) => {
    const nextDeliveryDate = computeNextReminderISO(intervalDays);
    if (isCloudUser && user) {
      const saved = await upsertSubscription(user.uid, {
        planId: plan.id,
        planName: plan.name,
        productId: plan.productId,
        intervalDays,
        price: plan.price,
        status: 'active',
        nextDeliveryDate,
      });
      setSubscriptions((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
    } else {
      const saved: SubscriptionRecord = {
        id: `local_sub_${plan.id}`,
        userId: user?.uid ?? 'guest',
        planId: plan.id,
        planName: plan.name,
        productId: plan.productId,
        intervalDays,
        price: plan.price,
        status: 'active',
        nextDeliveryDate,
      };
      setSubscriptions((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
    }
    showToast(`Saved ${plan.name} (${intervalDays} days)`);
  };

  const handleSelectProduct = (product: StoreProduct) => {
    setSelectedProduct(product);
    setRecentIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 8));
  };

  const handleQuickAdd = (product: StoreProduct) => {
    setBag((prev) =>
      addItemToBag(prev, {
        formatId: product.id,
        formatName: product.name,
        collectionId: product.collectionId,
        collectionName: product.collectionId.toUpperCase(),
        sizeId: product.sizeMl,
        sizeLabel: product.sizeMl,
        unitPrice: product.price,
        image: product.image,
      })
    );
    showToast(`Added ${product.name} to bag`);
  };

  const handleToggleWishlist = async (product: StoreProduct) => {
    const exists = wishlistIds.has(product.id);
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (exists) next.delete(product.id);
      else next.add(product.id);
      return next;
    });

    if (isCloudUser && user) {
      if (exists) {
        await removeWishlistItem(user.uid, product.id);
        showToast('Removed from wishlist');
      } else {
        await addWishlistItem(user.uid, product);
        showToast(`Saved ${product.name} to wishlist`);
      }
    } else {
      showToast(exists ? 'Removed from wishlist' : `Saved ${product.name} to wishlist`);
    }
  };

  const handleCompleteQuiz = async (draft: FragranceProfileDraft) => {
    const wasAlreadyDone = quizCompleted;
    setScentDraft(draft);
    setQuizCompleted(true);

    if (isCloudUser && user && profile) {
      const bonus = wasAlreadyDone ? 0 : 25;
      const nextPoints = profile.pointsBalance + bonus;
      await updateUserProfile(user.uid, {
        quizCompleted: true,
        preferredFamilies: draft.preferredFamilies,
        preferredIntensity: draft.preferredIntensity,
        preferredOccasion: draft.preferredOccasion,
        preferredClimate: draft.preferredClimate,
        preferredFormat: draft.preferredFormat,
        pointsBalance: nextPoints,
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              quizCompleted: true,
              ...draft,
              pointsBalance: nextPoints,
            }
          : prev
      );

      if (bonus > 0) {
        await logRewardEvent(user.uid, {
          title: 'Completed Scent Finder Quiz',
          delta: bonus,
          type: 'earn',
        });
        setRewardEvents(await listRewardEvents(user.uid));
      }

      await recordQuizEvent(user.uid, {
        topCollection: inferTopCollection(draft),
        families: draft.preferredFamilies,
        intensity: draft.preferredIntensity,
        occasion: draft.preferredOccasion,
      });
      showToast(bonus > 0 ? 'Profile saved · +25 reward pts!' : 'Scent profile updated');
    } else {
      if (!wasAlreadyDone) {
        setLocalPoints((p) => p + 25);
        setRewardEvents((prev) => [
          {
            id: `local_rew_${Date.now()}`,
            userId: user?.uid ?? 'guest',
            title: 'Completed Scent Finder Quiz',
            delta: 25,
            type: 'earn',
            createdAtText: new Date().toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
          },
          ...prev,
        ]);
      }
      showToast(!wasAlreadyDone ? 'Matches updated · +25 reward pts!' : 'Matches updated on this device');
    }
  };

  const handleAddToWardrobeFromProduct = async (product: StoreProduct) => {
    const existing = wardrobe.find((w) => w.productId === product.id);
    if (existing) {
      showToast(`${product.name} is already in your wardrobe`);
      return;
    }
    if (isCloudUser && user) {
      const saved = await addWardrobeEntry(user.uid, {
        productId: product.id,
        productName: product.name,
        collectionId: product.collectionId,
        status: 'sampling',
        fillLevel: 'full',
      });
      setWardrobe((prev) => [saved, ...prev]);
    } else {
      setWardrobe((prev) => [
        {
          id: `local_${Date.now()}`,
          userId: user?.uid ?? 'guest',
          productId: product.id,
          productName: product.name,
          collectionId: product.collectionId,
          status: 'sampling',
          fillLevel: 'full',
        },
        ...prev,
      ]);
    }
    showToast(`Added ${product.name} to wardrobe`);
  };

  const handleSetReminder = async (product: StoreProduct, intervalDays: number) => {
    const nextReminderDate = computeNextReminderISO(intervalDays);
    if (isCloudUser && user) {
      const saved = await upsertReminder(user.uid, {
        productId: product.id,
        productName: product.name,
        intervalDays,
        enabled: true,
        nextReminderDate,
      });
      setReminders((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    } else {
      const saved: RestockReminderRecord = {
        id: `local_rem_${product.id}`,
        userId: user?.uid ?? 'guest',
        productId: product.id,
        productName: product.name,
        intervalDays,
        enabled: true,
        nextReminderDate,
      };
      setReminders((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    }
    showToast(`Restock reminder set (${intervalDays} days)`);
  };

  const handleSubmitReview = async (input: {
    productId: string;
    rating: number;
    longevity: 'light' | 'moderate' | 'long';
    comment: string;
    verifiedPurchase: boolean;
  }) => {
    if (!isCloudUser || !user) {
      openAuthModal('Sign in to post a verified product review.');
      return;
    }
    const saved = await createReview(user.uid, {
      authorName: user.displayName || 'SCENTORA Customer',
      ...input,
    });
    setReviews((prev) => [saved, ...prev]);
  };

  const handleRedeemReward = async (option: RewardOption) => {
    const activeBalance = isCloudUser ? (profile?.pointsBalance ?? 0) : localPoints;
    if (activeBalance < option.pointsCost) return;
    const code = generateCouponCode(option.codePrefix);
    const nextBalance = activeBalance - option.pointsCost;

    if (isCloudUser && user && profile) {
      await updateUserProfile(user.uid, { pointsBalance: nextBalance });
      await logRewardEvent(user.uid, {
        title: `Redeemed: ${option.title}`,
        delta: -option.pointsCost,
        type: 'redeem',
        code,
      });
      setProfile((prev) => (prev ? { ...prev, pointsBalance: nextBalance } : prev));
      setRewardEvents(await listRewardEvents(user.uid));
    } else {
      setLocalPoints(nextBalance);
      setRewardEvents((prev) => [
        {
          id: `local_rew_${Date.now()}`,
          userId: user?.uid ?? 'guest',
          title: `Redeemed: ${option.title}`,
          delta: -option.pointsCost,
          type: 'redeem',
          code,
          createdAtText: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
        },
        ...prev,
      ]);
    }

    setOwnedCoupons((prev) => [
      { code, title: option.title, discountAmount: option.discountAmount },
      ...prev,
    ]);
    showToast(`Code ready: ${code}`);
  };

  const handlePlaceOrder = async (input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    city: string;
    pincode: string;
    subtotal: number;
    discount: number;
    rewardCode?: string;
  }): Promise<OrderRecord> => {
    const orderReference = `SC-${Math.floor(100000 + Math.random() * 900000)}`;
    const lineItems = bag.map((item) => ({
      productId: item.formatId,
      name: item.formatName,
      collectionId: item.collectionId,
      sizeLabel: item.sizeLabel,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      image: item.image,
    }));
    const total = Math.max(0, input.subtotal - input.discount);
    const earned = calculateEarnedPoints(input.subtotal);

    let order: OrderRecord;

    if (isCloudUser && user) {
      order = await createOrder(user.uid, {
        orderReference,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        shippingAddress: input.shippingAddress,
        city: input.city,
        pincode: input.pincode,
        items: lineItems,
        subtotal: input.subtotal,
        discount: input.discount,
        total,
        rewardCode: input.rewardCode,
        emailNotificationQueued: profile?.orderEmailsEnabled ?? true,
      });

      if (earned > 0 && profile) {
        try {
          const nextBalance = profile.pointsBalance + earned;
          await updateUserProfile(user.uid, { pointsBalance: nextBalance });
          await logRewardEvent(user.uid, {
            title: `Order ${orderReference}`,
            delta: earned,
            type: 'earn',
          });
          setProfile((prev) => (prev ? { ...prev, pointsBalance: nextBalance } : prev));
          setRewardEvents(await listRewardEvents(user.uid));
        } catch {
          // Order already saved; do not block confirmation screen
        }
      }
    } else {
      order = {
        id: `local_ord_${Date.now()}`,
        userId: user?.uid ?? 'guest',
        orderReference,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        shippingAddress: input.shippingAddress,
        city: input.city,
        pincode: input.pincode,
        items: lineItems,
        subtotal: input.subtotal,
        discount: input.discount,
        total,
        rewardCode: input.rewardCode,
        status: 'confirmed',
        emailNotificationQueued: false,
        createdAtText: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      };

      if (earned > 0) {
        setLocalPoints((prev) => prev + earned);
        setRewardEvents((prev) => [
          {
            id: `local_rew_${Date.now()}`,
            userId: user?.uid ?? 'guest',
            title: `Order ${orderReference}`,
            delta: earned,
            type: 'earn',
            createdAtText: order.createdAtText,
          },
          ...prev,
        ]);
      }
    }

    setMyOrders((prev) => [order, ...prev]);
    if (isAdmin && isCloudUser) {
      setAdminOrders((prev) => [order, ...prev]);
    }
    setBag([]);
    setToast(null);
    return order;
  };

  const handleReorder = (order: OrderRecord) => {
    setBag((prev) => {
      let next = prev;
      for (const item of order.items) {
        next = addItemToBag(next, {
          formatId: item.productId,
          formatName: item.name,
          collectionId: item.collectionId,
          collectionName: item.collectionId.toUpperCase(),
          sizeId: item.sizeLabel,
          sizeLabel: item.sizeLabel,
          unitPrice: item.unitPrice,
          image: item.image ?? DEFAULT_STORE_PRODUCTS[0].image,
        });
      }
      return next;
    });
    setBagOpen(true);
    showToast(`Added ${order.orderReference} back to bag`);
  };

  const selectedRec = selectedProduct
    ? recommendations.find((r) => r.product.id === selectedProduct.id)
    : undefined;

  const selectedReviews = selectedProduct
    ? reviews.filter((r) => r.productId === selectedProduct.id)
    : [];

  const hasPurchasedSelected = selectedProduct
    ? myOrders.some((o) => o.items.some((i) => i.productId === selectedProduct.id))
    : false;

  // Dedicated standalone Admin Dashboard shell (separate from storefront Header/Footer/MobileNav)
  if (activeView === 'admin') {
    return (
      <>
        <AdminDashboard
          isSignedIn={Boolean(user)}
          isAdmin={isAdmin}
          userEmail={user?.email}
          products={products}
          orders={isSupabaseConfigured ? adminOrders : myOrders}
          quizEvents={quizEvents}
          aiLogs={aiLogs}
          onSignIn={() => openAuthModal('Sign in with your verified admin account.')}
          onExitAdmin={() => navigateView('home')}
          onSeedCatalog={async () => {
            if (isSupabaseConfigured && isCloudUser) {
              const count = await seedDefaultProductsAdmin();
              setProducts(await fetchProducts());
              return count;
            }
            setProducts(DEFAULT_STORE_PRODUCTS);
            return DEFAULT_STORE_PRODUCTS.length;
          }}
          onSaveProduct={async (product) => {
            if (isSupabaseConfigured && isCloudUser) {
              await saveProductAdmin(product);
              setProducts(await fetchProducts());
            } else {
              setProducts((prev) => [product, ...prev.filter((p) => p.id !== product.id)]);
            }
          }}
          onUpdateProductField={async (id, patch) => {
            if (isSupabaseConfigured && isCloudUser) {
              await updateProductFieldAdmin(id, patch);
            }
            setProducts((prev) =>
              prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
            );
          }}
          onDeleteProduct={async (id) => {
            if (!isSupabaseConfigured) {
              setProducts((prev) => prev.filter((p) => p.id !== id));
            }
          }}
          onUpdateOrderStatus={async (orderId, status: OrderStatus) => {
            if (isSupabaseConfigured && isCloudUser) {
              await updateOrderStatusAdmin(orderId, status);
              setAdminOrders((prev) =>
                prev.map((o) => (o.id === orderId ? { ...o, status } : o))
              );
            } else {
              setMyOrders((prev) =>
                prev.map((o) => (o.id === orderId ? { ...o, status } : o))
              );
            }
          }}
          onUpdateAiLogReview={async (logId, status: AiReviewStatus) => {
            if (isSupabaseConfigured && isCloudUser) {
              await updateAiLogReviewAdmin(logId, status);
            }
            setAiLogs((prev) =>
              prev.map((l) => (l.id === logId ? { ...l, reviewStatus: status } : l))
            );
          }}
        />
        <SignInModal />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-ivory text-charcoal flex flex-col pb-20 md:pb-0">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'profile') setProfileInitialTab('profile');
          navigateView(view);
        }}
        onOpenWishlist={() => {
          setProfileInitialTab('wishlist');
          navigateView('profile');
        }}
        bagCount={bagTotals.itemCount}
        wishlistCount={wishlistIds.size}
        onOpenBag={() => {
          setToast(null);
          setBagOpen(true);
        }}
        user={user}
        isAdmin={isAdmin}
      />

      {authError && (
        <div className="mx-auto mt-3 max-w-4xl px-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] text-forest">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="text-[12px] underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            quizCompleted={quizCompleted}
            recommendations={recommendations}
            recentlyViewed={recentlyViewed}
            wishlistIds={wishlistIds}
            onNavigate={setActiveView}
            onSelectCollection={(col) => {
              setShopCollection(col);
              setActiveView('shop');
            }}
            onSelectProduct={handleSelectProduct}
            onToggleWishlist={(p) => void handleToggleWishlist(p)}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'shop' && (
          <ShopView
            products={products}
            recommendations={recommendations}
            quizCompleted={quizCompleted}
            initialCollection={shopCollection}
            onCollectionChange={setShopCollection}
            wishlistIds={wishlistIds}
            onSelectProduct={handleSelectProduct}
            onToggleWishlist={(p) => void handleToggleWishlist(p)}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'quiz' && (
          <QuizView
            initialProfile={scentDraft}
            quizCompleted={quizCompleted}
            recommendations={recommendations}
            wishlistIds={wishlistIds}
            onCompleteQuiz={handleCompleteQuiz}
            onSelectProduct={handleSelectProduct}
            onToggleWishlist={(p) => void handleToggleWishlist(p)}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'ai' && (
          <IntelligenceView
            isSignedIn={Boolean(user)}
            aiConsentEnabled={aiConsentEnabled}
            products={products}
            profileContext={aiProfileContext}
            insights={customerInsights}
            subscriptions={subscriptions}
            onSignIn={() => openAuthModal('Sign in to save AI fragrance insights & schedules.')}
            onToggleAiConsent={handleToggleAiConsent}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={handleQuickAdd}
            onLogAi={handleLogAi}
            onStartSubscription={handleStartSubscription}
            onToggleSubscription={async (sub) => {
              const nextStatus = sub.status === 'active' ? 'paused' : 'active';
              if (isCloudUser && user) {
                const saved = await upsertSubscription(user.uid, {
                  planId: sub.planId,
                  planName: sub.planName,
                  productId: sub.productId,
                  intervalDays: sub.intervalDays,
                  price: sub.price,
                  status: nextStatus,
                  nextDeliveryDate: sub.nextDeliveryDate,
                });
                setSubscriptions((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
              } else {
                setSubscriptions((prev) =>
                  prev.map((s) => (s.id === sub.id ? { ...s, status: nextStatus } : s))
                );
              }
            }}
            onRemoveSubscription={async (id) => {
              if (isCloudUser && user) {
                await removeSubscription(user.uid, id);
              }
              setSubscriptions((prev) => prev.filter((s) => s.id !== id));
              showToast('Schedule removed');
            }}
          />
        )}

        {activeView === 'replenish' && (
          <ReplenishView
            isSignedIn={Boolean(user)}
            products={products}
            addresses={addresses}
            subscriptions={subscriptions}
            dominantCollection={customerInsights.dominantCollection}
            onSignIn={() => openAuthModal('Sign in to manage recurring Replenish deliveries.')}
            onSaveSubscription={async (input) => {
              if (isCloudUser && user) {
                const saved = await upsertSubscription(user.uid, {
                  planId: input.planId,
                  planName: input.planName,
                  productId: input.productId,
                  intervalDays: input.intervalDays,
                  price: input.price,
                  status: 'active',
                  nextDeliveryDate: input.nextDeliveryDate,
                });
                setSubscriptions((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
              } else {
                const saved: SubscriptionRecord = {
                  id: `local_sub_${input.planId}`,
                  userId: user?.uid ?? 'guest',
                  planId: input.planId,
                  planName: input.planName,
                  productId: input.productId,
                  intervalDays: input.intervalDays,
                  price: input.price,
                  status: 'active',
                  nextDeliveryDate: input.nextDeliveryDate,
                };
                setSubscriptions((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
              }
              showToast(`Saved ${input.planName}`);
            }}
            onToggleSubscription={async (sub) => {
              const nextStatus = sub.status === 'active' ? 'paused' : 'active';
              if (isCloudUser && user) {
                const saved = await upsertSubscription(user.uid, {
                  planId: sub.planId,
                  planName: sub.planName,
                  productId: sub.productId,
                  intervalDays: sub.intervalDays,
                  price: sub.price,
                  status: nextStatus,
                  nextDeliveryDate: sub.nextDeliveryDate,
                });
                setSubscriptions((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
              } else {
                setSubscriptions((prev) =>
                  prev.map((s) => (s.id === sub.id ? { ...s, status: nextStatus } : s))
                );
              }
              showToast(nextStatus === 'paused' ? 'Replenish paused' : 'Replenish resumed');
            }}
            onSkipSubscription={async (sub) => {
              const base = new Date(`${sub.nextDeliveryDate}T00:00:00.000Z`);
              const nextDate = Number.isNaN(base.getTime())
                ? computeNextReminderISO(sub.intervalDays)
                : computeNextReminderISO(sub.intervalDays, base);
              if (isCloudUser && user) {
                const saved = await upsertSubscription(user.uid, {
                  planId: sub.planId,
                  planName: sub.planName,
                  productId: sub.productId,
                  intervalDays: sub.intervalDays,
                  price: sub.price,
                  status: sub.status,
                  nextDeliveryDate: nextDate,
                });
                setSubscriptions((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
              } else {
                setSubscriptions((prev) =>
                  prev.map((s) => (s.id === sub.id ? { ...s, nextDeliveryDate: nextDate } : s))
                );
              }
              showToast(`Skipped — next delivery ${nextDate}`);
            }}
            onRemoveSubscription={async (id) => {
              if (isCloudUser && user) {
                await removeSubscription(user.uid, id);
              }
              setSubscriptions((prev) => prev.filter((s) => s.id !== id));
              showToast('Replenish schedule cancelled');
            }}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            initialTab={profileInitialTab}
            userSignedIn={Boolean(user)}
            userEmail={user?.email}
            userName={user?.displayName}
            userPhoto={user?.photoURL}
            profile={
              isCloudUser
                ? profile
                : {
                    uid: user?.uid ?? 'guest',
                    displayName: user?.displayName ?? 'SCENTORA Guest',
                    pointsBalance: localPoints,
                    quizCompleted,
                    orderEmailsEnabled: true,
                    restockAlertsEnabled: true,
                    aiConsentEnabled,
                  }
            }
            scentDraft={scentDraft}
            products={products}
            addresses={addresses}
            wishlistIds={wishlistIds}
            wardrobe={wardrobe}
            orders={myOrders}
            reminders={reminders}
            aiConsentEnabled={aiConsentEnabled}
            onSignIn={() => openAuthModal('Sign in to your SCENTORA account.')}
            onSignOut={() => void signOutUser()}
            onNavigate={navigateView}
            onUpdateNotifications={async (patch) => {
              if (typeof patch.aiConsentEnabled === 'boolean') {
                setAiConsentEnabled(patch.aiConsentEnabled);
              }
              if (isCloudUser && user) {
                await updateUserProfile(user.uid, patch);
                setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
              }
              showToast('Preferences updated');
            }}
            onAddAddress={async (addr) => {
              if (isCloudUser && user) {
                const saved = await addAddress(user.uid, addr);
                setAddresses((prev) => [...prev, saved]);
              } else {
                const saved: AddressRecord = {
                  id: `local_addr_${Date.now()}`,
                  userId: user?.uid ?? 'guest',
                  ...addr,
                };
                setAddresses((prev) => [...prev, saved]);
              }
              showToast('Address saved');
            }}
            onRemoveAddress={async (id) => {
              if (isCloudUser && user && !id.startsWith('local_')) {
                await removeAddress(user.uid, id);
              }
              setAddresses((prev) => prev.filter((a) => a.id !== id));
            }}
            onToggleWishlist={(p) => void handleToggleWishlist(p)}
            onAddWardrobe={async (entry) => {
              if (isCloudUser && user) {
                const saved = await addWardrobeEntry(user.uid, entry);
                setWardrobe((prev) => [saved, ...prev]);
              } else {
                setWardrobe((prev) => [
                  { id: `local_${Date.now()}`, userId: user?.uid ?? 'guest', ...entry },
                  ...prev,
                ]);
              }
              showToast('Added to fragrance wardrobe');
            }}
            onUpdateWardrobe={async (id, patch) => {
              setWardrobe((prev) =>
                prev.map((w) => (w.id === id ? { ...w, ...patch } : w))
              );
              if (isCloudUser && user && !id.startsWith('local_')) {
                await updateWardrobeEntry(user.uid, id, patch);
              }
            }}
            onRemoveWardrobe={async (id) => {
              setWardrobe((prev) => prev.filter((w) => w.id !== id));
              if (isCloudUser && user && !id.startsWith('local_')) {
                await removeWardrobeEntry(user.uid, id);
              }
            }}
            onQuickAdd={handleQuickAdd}
            onReorder={handleReorder}
            onToggleReminder={async (rem) => {
              if (isCloudUser && user && !rem.id.startsWith('local_')) {
                const saved = await upsertReminder(user.uid, {
                  productId: rem.productId,
                  productName: rem.productName,
                  intervalDays: rem.intervalDays,
                  enabled: !rem.enabled,
                  nextReminderDate: rem.nextReminderDate,
                });
                setReminders((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
              } else {
                setReminders((prev) =>
                  prev.map((r) => (r.id === rem.id ? { ...r, enabled: !r.enabled } : r))
                );
              }
            }}
            onRemoveReminder={async (id) => {
              if (isCloudUser && user && !id.startsWith('local_')) {
                await removeReminder(user.uid, id);
              }
              setReminders((prev) => prev.filter((r) => r.id !== id));
            }}
          />
        )}

        {activeView === 'rewards' && (
          <RewardsView
            isSignedIn={Boolean(user)}
            pointsBalance={isCloudUser ? (profile?.pointsBalance ?? 0) : localPoints}
            rewardEvents={rewardEvents}
            ownedCoupons={ownedCoupons}
            onSignIn={() => openAuthModal('Sign in to track & redeem SCENTORA points.')}
            onRedeem={handleRedeemReward}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-line bg-mist/50">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-serif text-2xl font-medium tracking-[0.06em] text-forest">
              SCENTORA
            </p>
            <p className="mt-1 text-[12px] text-muted max-w-md">
              AURA pre-launch direction featuring proposed collections (01 BLOOM, 02 NOIR,
              03 AURA). Temporary mood photography and illustrative ₹ pricing shown while
              formulas and packaging are finalised.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-[12px] text-muted">
            <button type="button" onClick={() => setActiveView('shop')} className="hover:text-forest">
              Shop
            </button>
            <button type="button" onClick={() => setActiveView('ai')} className="hover:text-forest">
              AI Studio
            </button>
            <button type="button" onClick={() => setActiveView('quiz')} className="hover:text-forest">
              Scent Quiz
            </button>
            <button type="button" onClick={() => setActiveView('rewards')} className="hover:text-forest">
              Rewards
            </button>
          </div>
        </div>
      </footer>

      <MobileNav
        activeView={activeView}
        onNavigate={setActiveView}
      />

      <ProductModal
        product={selectedProduct}
        recommendation={quizCompleted ? selectedRec : undefined}
        isWishlisted={selectedProduct ? wishlistIds.has(selectedProduct.id) : false}
        isSignedIn={Boolean(user)}
        hasPurchased={hasPurchasedSelected}
        reviews={selectedReviews}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleQuickAdd}
        onToggleWishlist={(p) => void handleToggleWishlist(p)}
        onAddToWardrobe={(p) => void handleAddToWardrobeFromProduct(p)}
        onSetReminder={(p, days) => void handleSetReminder(p, days)}
        onSubmitReview={handleSubmitReview}
        onRequireSignIn={() => openAuthModal('Sign in to post a verified review.')}
      />

      <BagDrawer
        open={bagOpen}
        items={bag}
        isSignedIn={Boolean(user)}
        userEmail={user?.email}
        userName={user?.displayName}
        savedAddresses={addresses}
        ownedCoupons={ownedCoupons}
        onClose={() => setBagOpen(false)}
        onUpdateQty={(key, delta) => setBag((prev) => updateBagQuantity(prev, key, delta))}
        onRemove={(key) => setBag((prev) => removeItemFromBag(prev, key))}
        onClearBag={() => setBag([])}
        onAddGiftBox={() => {
          const gift = products.find((p) => p.id === 'luxury-gift-duo');
          if (gift) handleQuickAdd(gift);
        }}
        onSaveAddress={async (addr) => {
          const duplicate = addresses.some(
            (a) =>
              a.line1.trim().toLowerCase() === addr.line1.trim().toLowerCase() &&
              a.pincode.trim() === addr.pincode.trim()
          );
          if (duplicate) return;
          if (isCloudUser && user) {
            const saved = await addAddress(user.uid, addr);
            setAddresses((prev) => [...prev, saved]);
          } else {
            const saved: AddressRecord = {
              id: `local_addr_${Date.now()}`,
              userId: user?.uid ?? 'guest',
              ...addr,
            };
            setAddresses((prev) => [...prev, saved]);
          }
        }}
        onSignIn={() => openAuthModal('Sign in to sync your order & saved addresses.')}
        onPlaceOrder={handlePlaceOrder}
      />

      <SignInModal />

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:top-20 md:right-6 z-[80] rounded-full bg-forest px-4 py-2 text-[12px] font-medium text-white shadow-sm whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ScentoraApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
