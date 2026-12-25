import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  ChevronRight,
  Gift,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Repeat,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { CollectionId, COLLECTIONS, StoreProduct } from '../data/catalog';
import {
  AddressRecord,
  OrderRecord,
  RestockReminderRecord,
  UserProfileData,
  WardrobeRecord,
} from '../services/firestoreService';
import {
  FAMILY_LABELS,
  FragranceProfileDraft,
  INTENSITY_LABELS,
  OCCASION_LABELS,
  validatePincode,
} from '../utils/recommendations';
import { formatINR } from '../utils/economics';
import { ResilientImage } from './ResilientImage';
import { AppView } from './Header';

export type ProfileTab = 'menu' | 'profile' | 'wishlist' | 'wardrobe' | 'orders';

interface ProfileViewProps {
  initialTab?: ProfileTab;
  userSignedIn: boolean;
  userEmail?: string | null;
  userName?: string | null;
  userPhoto?: string | null;
  profile: UserProfileData | null;
  scentDraft: FragranceProfileDraft;
  products: StoreProduct[];
  addresses: AddressRecord[];
  wishlistIds: Set<string>;
  wardrobe: WardrobeRecord[];
  orders: OrderRecord[];
  reminders: RestockReminderRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onNavigate: (view: AppView) => void;
  onUpdateNotifications: (patch: {
    orderEmailsEnabled?: boolean;
    restockAlertsEnabled?: boolean;
    aiConsentEnabled?: boolean;
  }) => Promise<void>;
  aiConsentEnabled: boolean;
  onAddAddress: (addr: Omit<AddressRecord, 'id' | 'userId'>) => Promise<void>;
  onRemoveAddress: (id: string) => Promise<void>;
  onToggleWishlist: (product: StoreProduct) => void;
  onAddWardrobe: (entry: Omit<WardrobeRecord, 'id' | 'userId'>) => Promise<void>;
  onUpdateWardrobe: (
    id: string,
    patch: Pick<WardrobeRecord, 'status' | 'fillLevel' | 'note'>
  ) => Promise<void>;
  onRemoveWardrobe: (id: string) => Promise<void>;
  onQuickAdd: (product: StoreProduct) => void;
  onReorder: (order: OrderRecord) => void;
  onToggleReminder: (reminder: RestockReminderRecord) => Promise<void>;
  onRemoveReminder: (id: string) => Promise<void>;
}

function getPersonaTitle(families: FragranceProfileDraft['preferredFamilies']): string {
  if (families.includes('floral')) return 'The Floral Romantic';
  if (families.includes('woody')) return 'The Woody Minimalist';
  if (families.includes('sweet')) return 'The Warm Gourmand';
  return 'The Fresh Explorer';
}

export function ProfileView({
  initialTab = 'profile',
  userSignedIn,
  userEmail,
  userName,
  userPhoto,
  profile,
  scentDraft,
  products,
  addresses,
  wishlistIds,
  wardrobe,
  orders,
  reminders,
  onSignIn,
  onSignOut,
  onNavigate,
  onUpdateNotifications,
  aiConsentEnabled,
  onAddAddress,
  onRemoveAddress,
  onToggleWishlist,
  onAddWardrobe,
  onUpdateWardrobe,
  onRemoveWardrobe,
  onQuickAdd,
  onReorder,
  onToggleReminder,
  onRemoveReminder,
}: ProfileViewProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [mobileShowDetail, setMobileShowDetail] = useState(
    initialTab !== 'profile' && initialTab !== 'menu'
  );

  useEffect(() => {
    setTab(initialTab);
    setMobileShowDetail(initialTab !== 'profile' && initialTab !== 'menu');
  }, [initialTab]);

  // Address form
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Maharashtra');
  const [addrPin, setAddrPin] = useState('');
  const [addrError, setAddrError] = useState<string | null>(null);

  // Wardrobe form
  const [wName, setWName] = useState('');
  const [wCollection, setWCollection] = useState<CollectionId>('aura');
  const [wStatus, setWStatus] = useState<WardrobeRecord['status']>('owned');
  const [wFill, setWFill] = useState<WardrobeRecord['fillLevel']>('full');
  const [wNote, setWNote] = useState('');

  const wishlistedProducts = products.filter((p) => wishlistIds.has(p.id));
  const points = profile?.pointsBalance ?? 0;
  const displayName = userName || profile?.displayName || 'SCENTORA Guest';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const bannerImage = COLLECTIONS.find((c) => c.id === 'bloom')?.image ?? '';
  const personaTitle = getPersonaTitle(scentDraft.preferredFamilies);

  const openSection = (next: ProfileTab) => {
    setTab(next);
    setMobileShowDetail(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userSignedIn) {
      onSignIn();
      return;
    }
    if (addrName.trim().length < 2 || addrLine1.trim().length < 3 || addrCity.trim().length < 2) {
      setAddrError('Fill in name, street address, and city.');
      return;
    }
    if (!validatePincode(addrPin)) {
      setAddrError('Enter a valid 6-digit PIN code.');
      return;
    }
    setAddrError(null);
    await onAddAddress({
      label: addrLabel || 'Home',
      fullName: addrName.trim(),
      phone: addrPhone.trim() || '9876543210',
      line1: addrLine1.trim(),
      city: addrCity.trim(),
      state: addrState.trim() || 'India',
      pincode: addrPin.trim(),
    });
    setAddrName('');
    setAddrPhone('');
    setAddrLine1('');
    setAddrCity('');
    setAddrPin('');
  };

  const handleAddWardrobeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wName.trim().length < 2) return;
    await onAddWardrobe({
      productName: wName.trim(),
      collectionId: wCollection,
      status: wStatus,
      fillLevel: wFill,
      note: wNote.trim() || undefined,
    });
    setWName('');
    setWNote('');
  };

  const menuRows = [
    {
      id: 'orders' as const,
      label: 'My Orders',
      sub: `${orders.length} order${orders.length === 1 ? '' : 's'} & reminders`,
      icon: Package,
      action: () => openSection('orders'),
    },
    {
      id: 'wishlist' as const,
      label: 'My Wishlist',
      sub: `${wishlistedProducts.length} saved fragrance${wishlistedProducts.length === 1 ? '' : 's'}`,
      icon: Heart,
      action: () => openSection('wishlist'),
    },
    {
      id: 'wardrobe' as const,
      label: 'My Fragrance Wardrobe',
      sub: `${wardrobe.length} bottle${wardrobe.length === 1 ? '' : 's'} tracked`,
      icon: Bookmark,
      action: () => openSection('wardrobe'),
    },
    {
      id: 'profile' as const,
      label: 'Addresses & Preferences',
      sub: `${addresses.length} saved address${addresses.length === 1 ? '' : 'es'}`,
      icon: MapPin,
      action: () => openSection('profile'),
    },
    {
      id: 'rewards' as const,
      label: 'Rewards & Benefits',
      sub: 'Redeem points at checkout',
      icon: Gift,
      badge: `${points} pts`,
      action: () => onNavigate('rewards'),
    },
    {
      id: 'replenish' as const,
      label: 'Replenish Subscriptions',
      sub: '5% off flexible refill deliveries',
      icon: Repeat,
      action: () => onNavigate('replenish'),
    },
  ];

  const activeTabTitle =
    tab === 'wishlist'
      ? `My Wishlist (${wishlistedProducts.length})`
      : tab === 'wardrobe'
        ? 'My Fragrance Wardrobe'
        : tab === 'orders'
          ? 'My Orders & Restocks'
          : 'Addresses & Preferences';

  return (
    <section className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 sm:py-10">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Screen 7: Left Account Menu Column (full screen on mobile until a row is tapped) */}
        <div
          className={`lg:col-span-4 space-y-5 ${
            mobileShowDetail ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between lg:block">
            <h1 className="font-serif text-[30px] sm:text-4xl font-medium text-forest">
              My Account
            </h1>
          </div>

          {/* Avatar & Name Row */}
          <div className="flex items-center gap-4">
            {userPhoto ? (
              <img
                src={userPhoto}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover border border-line bg-mist shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-forest text-white font-serif text-2xl font-medium">
                {initials || 'S'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-sans text-[18px] font-semibold text-charcoal truncate">
                {displayName}
              </h2>
              <p className="text-[13px] text-muted truncate">
                {userSignedIn ? userEmail || 'Signed in' : 'Local guest draft'}
              </p>
              {!userSignedIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-1.5 rounded-full bg-forest px-4 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </div>

          {/* Signature Botanical Fragrance Profile Banner (Screen 7) */}
          <div className="relative overflow-hidden rounded-2xl border border-line/80 bg-mist soft-card">
            <div className="absolute inset-y-0 right-0 w-[44%] overflow-hidden pointer-events-none">
              <ResilientImage
                src={bannerImage}
                alt=""
                className="h-full w-full object-cover opacity-80"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#e4ebe2] via-[#e4ebe2]/60 to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="relative p-4 sm:p-5 max-w-[75%]">
              <p className="text-[11px] font-medium text-sage-deep">
                Fragrance Profile
              </p>
              <h3 className="mt-0.5 font-serif text-[22px] font-medium text-forest leading-tight">
                {personaTitle}
              </h3>
              <p className="mt-1 text-[12px] text-charcoal/80 line-clamp-1">
                {scentDraft.preferredFamilies.map((f) => FAMILY_LABELS[f]).join(', ')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-forest hover:underline underline-offset-4"
              >
                <span>View Details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Clean Icon List Rows with Right Chevrons */}
          <div className="rounded-2xl border border-line/80 bg-surface divide-y divide-line/80 overflow-hidden soft-card">
            {menuRows.map((row) => {
              const Icon = row.icon;
              const isActive =
                row.id === tab && (row.id === 'profile' || row.id === 'wishlist' || row.id === 'wardrobe' || row.id === 'orders');
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={row.action}
                  className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors min-h-[58px] ${
                    isActive ? 'lg:bg-mist/70' : 'hover:bg-ivory'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mist text-forest">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-charcoal truncate">
                      {row.label}
                    </p>
                    <p className="text-[11px] text-muted truncate">{row.sub}</p>
                  </div>
                  {row.badge && (
                    <span className="shrink-0 rounded-full bg-citrus px-2.5 py-0.5 text-[11px] font-semibold text-forest tabular-nums">
                      {row.badge}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
                </button>
              );
            })}

            {userSignedIn && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-ivory transition-colors min-h-[56px]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ivory text-forest">
                  <LogOut className="h-4.5 w-4.5" strokeWidth={1.8} />
                </div>
                <span className="flex-1 text-[14px] font-medium text-charcoal">
                  Log Out
                </span>
                <ChevronRight className="h-4 w-4 text-subtle" />
              </button>
            )}
          </div>
        </div>

        {/* Right Detail Panel (mobile shows with ← Back to Account bar) */}
        <div
          className={`lg:col-span-8 space-y-5 ${
            mobileShowDetail ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Mobile Back Header */}
          <div className="flex items-center gap-2 lg:hidden border-b border-line pb-3">
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-forest"
              aria-label="Back to My Account"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            <h2 className="font-serif text-2xl font-medium text-forest">
              {activeTabTitle}
            </h2>
          </div>

          <h2 className="hidden lg:block font-serif text-3xl font-medium text-forest">
            {activeTabTitle}
          </h2>

          {/* TAB 1: Profile & Addresses */}
          {(tab === 'profile' || tab === 'menu') && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-line bg-surface p-5 space-y-4 soft-card">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-medium text-forest">
                    Fragrance profile
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('quiz')}
                    className="text-[12px] font-semibold text-forest underline underline-offset-4"
                  >
                    Edit quiz
                  </button>
                </div>
                <dl className="grid sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-xl bg-ivory p-3">
                    <dt className="text-[11px] text-muted">Preferred families</dt>
                    <dd className="font-medium text-charcoal mt-0.5">
                      {scentDraft.preferredFamilies.map((f) => FAMILY_LABELS[f]).join(', ')}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-ivory p-3">
                    <dt className="text-[11px] text-muted">Intensity</dt>
                    <dd className="font-medium text-charcoal mt-0.5">
                      {INTENSITY_LABELS[scentDraft.preferredIntensity]}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-ivory p-3">
                    <dt className="text-[11px] text-muted">Main occasion</dt>
                    <dd className="font-medium text-charcoal mt-0.5">
                      {OCCASION_LABELS[scentDraft.preferredOccasion]}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-ivory p-3">
                    <dt className="text-[11px] text-muted">Format preference</dt>
                    <dd className="font-medium text-charcoal mt-0.5">
                      {scentDraft.preferredFormat}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-line bg-mist/60 p-5 space-y-3">
                <h3 className="font-serif text-xl font-medium text-forest">
                  Notifications & privacy
                </h3>
                <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer min-h-[36px]">
                  <span>Order confirmation & dispatch emails</span>
                  <input
                    type="checkbox"
                    checked={profile?.orderEmailsEnabled ?? true}
                    onChange={(e) =>
                      onUpdateNotifications({ orderEmailsEnabled: e.target.checked })
                    }
                    className="h-4.5 w-4.5 accent-[#243B30]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer min-h-[36px]">
                  <span>Restock & refill reminder emails</span>
                  <input
                    type="checkbox"
                    checked={profile?.restockAlertsEnabled ?? true}
                    onChange={(e) =>
                      onUpdateNotifications({ restockAlertsEnabled: e.target.checked })
                    }
                    className="h-4.5 w-4.5 accent-[#243B30]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer border-t border-line pt-3 min-h-[36px]">
                  <span>Share profile & wardrobe with SCENTORA AI</span>
                  <input
                    type="checkbox"
                    checked={aiConsentEnabled}
                    onChange={(e) =>
                      onUpdateNotifications({ aiConsentEnabled: e.target.checked })
                    }
                    className="h-4.5 w-4.5 accent-[#243B30]"
                  />
                </label>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 space-y-4 soft-card">
                <h3 className="font-serif text-2xl font-medium text-forest">
                  Saved addresses
                </h3>

                {addresses.length === 0 ? (
                  <p className="text-[13px] text-muted">
                    No delivery addresses saved yet.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="rounded-xl border border-line bg-ivory p-4 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-forest">
                            <MapPin className="h-3.5 w-3.5" />
                            {addr.label}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${addr.label}`}
                            onClick={() => onRemoveAddress(addr.id)}
                            className="text-subtle hover:text-forest"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-[13px] font-medium text-charcoal">{addr.fullName}</p>
                        <p className="text-[12px] text-muted">
                          {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                        <p className="text-[12px] text-subtle">{addr.phone}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSaveAddress} className="border-t border-line pt-4 space-y-3">
                  <p className="text-[13px] font-semibold text-forest">Add new address</p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <input
                      placeholder="Label (Home)"
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                    />
                    <input
                      placeholder="Full name"
                      value={addrName}
                      onChange={(e) => setAddrName(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                    />
                    <input
                      placeholder="Phone"
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                    />
                  </div>
                  <input
                    placeholder="Street address, flat, landmark"
                    value={addrLine1}
                    onChange={(e) => setAddrLine1(e.target.value)}
                    className="w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                  />
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <input
                      placeholder="City"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                    />
                    <input
                      placeholder="State"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                    />
                    <input
                      placeholder="6-digit PIN"
                      value={addrPin}
                      onChange={(e) => setAddrPin(e.target.value)}
                      maxLength={6}
                      className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] tabular-nums"
                    />
                  </div>
                  {addrError && <p className="text-[12px] text-red-700">{addrError}</p>}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{userSignedIn ? 'Save address' : 'Sign in to save'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: Wishlist */}
          {tab === 'wishlist' && (
            <div>
              {wishlistedProducts.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-10 text-center space-y-3 soft-card">
                  <Heart className="h-7 w-7 mx-auto text-sage-deep" />
                  <p className="font-serif text-2xl text-forest">Your wishlist is empty</p>
                  <p className="text-[13px] text-muted">
                    Tap the heart on any fragrance while browsing to save it here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="rounded-full bg-forest px-5 py-2.5 text-[13px] font-medium text-white"
                  >
                    Explore fragrances
                  </button>
                </div>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {wishlistedProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-3.5 soft-card"
                    >
                      <ResilientImage
                        src={product.image}
                        alt={product.name}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover bg-mist"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                          {product.collectionId}
                        </p>
                        <p className="truncate text-[14px] font-semibold text-charcoal">
                          {product.name}
                        </p>
                        <p className="text-[14px] font-semibold text-forest tabular-nums mt-0.5">
                          {formatINR(product.price)}
                        </p>
                        <div className="mt-2 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onQuickAdd(product)}
                            className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1.5 text-[11px] font-medium text-white"
                          >
                            <ShoppingBag className="h-3 w-3" />
                            <span>Add</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product)}
                            className="text-[12px] text-muted hover:text-forest underline underline-offset-2"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Wardrobe */}
          {tab === 'wardrobe' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddWardrobeSubmit}
                className="rounded-2xl border border-line bg-surface p-5 space-y-3 soft-card"
              >
                <h3 className="font-serif text-2xl font-medium text-forest">
                  Add to wardrobe
                </h3>
                <input
                  placeholder="Fragrance name"
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  required
                  className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                />
                <div className="grid grid-cols-3 gap-2.5">
                  <select
                    value={wCollection}
                    onChange={(e) => setWCollection(e.target.value as CollectionId)}
                    className="rounded-xl border border-line bg-ivory px-2.5 py-2.5 text-[12px]"
                  >
                    <option value="aura">AURA</option>
                    <option value="bloom">BLOOM</option>
                    <option value="noir">NOIR</option>
                  </select>
                  <select
                    value={wStatus}
                    onChange={(e) => setWStatus(e.target.value as WardrobeRecord['status'])}
                    className="rounded-xl border border-line bg-ivory px-2.5 py-2.5 text-[12px]"
                  >
                    <option value="owned">Owned</option>
                    <option value="sampling">Sampling</option>
                    <option value="favourite">Favourite</option>
                    <option value="finished">Finished</option>
                  </select>
                  <select
                    value={wFill}
                    onChange={(e) => setWFill(e.target.value as WardrobeRecord['fillLevel'])}
                    className="rounded-xl border border-line bg-ivory px-2.5 py-2.5 text-[12px]"
                  >
                    <option value="full">Full</option>
                    <option value="half">Half</option>
                    <option value="low">Low</option>
                    <option value="empty">Empty</option>
                  </select>
                </div>
                <input
                  placeholder="Short note (optional)"
                  value={wNote}
                  onChange={(e) => setWNote(e.target.value)}
                  className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto rounded-full bg-forest px-6 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
                >
                  Add bottle
                </button>
              </form>

              {wardrobe.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-10 text-center">
                  <p className="font-serif text-2xl text-forest">Your shelf is waiting</p>
                  <p className="mt-1 text-[13px] text-muted">
                    Track bottles you own, are sampling, or plan to repurchase.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {wardrobe.map((entry) => {
                    const fillPct =
                      entry.fillLevel === 'full'
                        ? 100
                        : entry.fillLevel === 'half'
                          ? 55
                          : entry.fillLevel === 'low'
                            ? 20
                            : 0;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-line bg-surface p-4 space-y-3 soft-card"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                              {entry.collectionId}
                            </p>
                            <h4 className="text-[15px] font-semibold text-forest">
                              {entry.productName}
                            </h4>
                            {entry.note && (
                              <p className="text-[12px] text-muted mt-0.5">{entry.note}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveWardrobe(entry.id)}
                            aria-label={`Remove ${entry.productName}`}
                            className="text-subtle hover:text-forest"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-mist overflow-hidden">
                          <div
                            className="h-full rounded-full bg-forest transition-all"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>

                        <div className="flex gap-2">
                          <select
                            value={entry.status}
                            onChange={(e) =>
                              onUpdateWardrobe(entry.id, {
                                status: e.target.value as WardrobeRecord['status'],
                                fillLevel: entry.fillLevel,
                                note: entry.note,
                              })
                            }
                            className="rounded-full border border-line bg-ivory px-3 py-1 text-[12px]"
                          >
                            <option value="owned">Owned</option>
                            <option value="sampling">Sampling</option>
                            <option value="favourite">Favourite</option>
                            <option value="finished">Finished</option>
                          </select>

                          <select
                            value={entry.fillLevel}
                            onChange={(e) =>
                              onUpdateWardrobe(entry.id, {
                                status: entry.status,
                                fillLevel: e.target.value as WardrobeRecord['fillLevel'],
                                note: entry.note,
                              })
                            }
                            className="rounded-full border border-line bg-ivory px-3 py-1 text-[12px]"
                          >
                            <option value="full">Full</option>
                            <option value="half">Half</option>
                            <option value="low">Low</option>
                            <option value="empty">Empty</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Orders & Reorder + Reminders */}
          {tab === 'orders' && (
            <div className="space-y-6">
              {!userSignedIn ? (
                <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-3 soft-card">
                  <p className="text-[14px] text-muted">
                    Sign in with Google to view your private order history and reorder past bottles.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="rounded-full bg-forest px-6 py-2.5 text-[13px] font-medium text-white"
                  >
                    Sign in
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-8 text-center text-[13px] text-muted soft-card">
                  No orders yet. Completed checkouts appear here with one-tap reorder.
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-line bg-surface p-5 space-y-3 soft-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[13px] font-semibold text-forest">
                            #{order.orderReference}
                          </p>
                          <p className="text-[12px] text-muted">{order.createdAtText}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-forest">
                            {order.status}
                          </span>
                          <span className="text-[15px] font-semibold text-forest tabular-nums">
                            {formatINR(order.total)}
                          </span>
                        </div>
                      </div>
                      <div className="border-t border-line pt-2.5 text-[13px] text-charcoal space-y-1">
                        {order.items.map((item, idx) => (
                          <div key={`${item.productId}-${idx}`} className="flex justify-between">
                            <span>
                              {item.name} ({item.sizeLabel}) × {item.quantity}
                            </span>
                            <span className="tabular-nums text-muted">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                        <p className="text-[11px] text-subtle">
                          Deliver to {order.city} — {order.pincode}
                        </p>
                        <button
                          type="button"
                          onClick={() => onReorder(order)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reorder items</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="font-serif text-2xl font-medium text-forest">
                  Restock reminders
                </h3>
                {reminders.length === 0 ? (
                  <p className="text-[13px] text-muted">
                    Enable optional reminders inside any product card to stay ahead of empty bottles.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {reminders.map((rem) => (
                      <div
                        key={rem.id}
                        className="rounded-2xl border border-line bg-surface p-4 flex items-center justify-between gap-3 soft-card"
                      >
                        <div>
                          <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-forest">
                            <Bell className="h-3.5 w-3.5" />
                            {rem.productName}
                          </p>
                          <p className="text-[12px] text-muted mt-0.5 tabular-nums">
                            Every {rem.intervalDays}d · Next: {rem.nextReminderDate}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleReminder(rem)}
                            className="rounded-full border border-line px-3 py-1 text-[11px] font-medium text-forest"
                          >
                            {rem.enabled ? 'Pause' : 'Resume'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete reminder for ${rem.productName}`}
                            onClick={() => onRemoveReminder(rem.id)}
                            className="text-subtle hover:text-forest"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
