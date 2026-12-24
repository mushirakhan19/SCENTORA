import { useEffect, useState } from 'react';
import {
  Trash2,
  Plus,
  RotateCcw,
  Bell,
  Heart,
  ShoppingBag,
  LogOut,
  MapPin,
} from 'lucide-react';
import { CollectionId, StoreProduct } from '../data/catalog';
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

export type ProfileTab = 'profile' | 'wishlist' | 'wardrobe' | 'orders';

interface ProfileViewProps {
  initialTab?: ProfileTab;
  userSignedIn: boolean;
  userEmail?: string | null;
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

export function ProfileView({
  initialTab = 'profile',
  userSignedIn,
  userEmail,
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

  useEffect(() => {
    setTab(initialTab);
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

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
            Personal space
          </p>
          <h1 className="mt-1 font-serif text-4xl font-medium text-forest">
            My fragrance space
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {userSignedIn
              ? `Signed in as ${userEmail ?? 'SCENTORA member'}`
              : 'Viewing local draft. Sign in with Google to sync orders, addresses, and cloud history.'}
          </p>
        </div>

        {userSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] text-charcoal hover:border-forest/40"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-xl bg-forest px-4 py-2 text-[13px] font-medium text-white hover:bg-forest-hover"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {(
          [
            { id: 'profile', label: 'Profile & Addresses' },
            { id: 'wishlist', label: `Wishlist (${wishlistedProducts.length})` },
            { id: 'wardrobe', label: `Wardrobe (${wardrobe.length})` },
            { id: 'orders', label: `Orders & Reorder (${orders.length})` },
          ] as { id: ProfileTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-3.5 py-1.5 text-[13px] transition-colors ${
              tab === item.id
                ? 'bg-forest font-medium text-white'
                : 'border border-line bg-surface text-charcoal hover:border-forest/40'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Profile & Addresses */}
      {tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-medium text-forest">
                  Fragrance profile
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('quiz')}
                  className="text-[12px] font-medium text-forest underline underline-offset-4"
                >
                  Edit quiz
                </button>
              </div>
              <dl className="space-y-3 text-[13px]">
                <div className="flex justify-between gap-4 border-b border-line pb-2">
                  <dt className="text-muted">Preferred families</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {scentDraft.preferredFamilies.map((f) => FAMILY_LABELS[f]).join(', ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-line pb-2">
                  <dt className="text-muted">Intensity</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {INTENSITY_LABELS[scentDraft.preferredIntensity]}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-line pb-2">
                  <dt className="text-muted">Main occasion</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {OCCASION_LABELS[scentDraft.preferredOccasion]}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Format preference</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {scentDraft.preferredFormat}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-line bg-mist/60 p-5 space-y-3">
              <h3 className="font-serif text-xl font-medium text-forest">
                Email notifications
              </h3>
              <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer">
                <span>Order confirmation & dispatch emails</span>
                <input
                  type="checkbox"
                  checked={profile?.orderEmailsEnabled ?? true}
                  onChange={(e) =>
                    onUpdateNotifications({ orderEmailsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#263C32]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer">
                <span>Restock & refill reminder emails</span>
                <input
                  type="checkbox"
                  checked={profile?.restockAlertsEnabled ?? true}
                  onChange={(e) =>
                    onUpdateNotifications({ restockAlertsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#263C32]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-[13px] text-charcoal cursor-pointer border-t border-line pt-3">
                <span>Share profile & wardrobe with SCENTORA AI</span>
                <input
                  type="checkbox"
                  checked={aiConsentEnabled}
                  onChange={(e) =>
                    onUpdateNotifications({ aiConsentEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#263C32]"
                />
              </label>
              <p className="text-[11px] text-subtle">
                Preferences save to your account. Turning off AI sharing limits suggestions to your current question only.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Saved addresses
              </h2>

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
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-forest">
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
                <p className="text-[13px] font-medium text-forest">Add new address</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    placeholder="Label (Home)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                  />
                  <input
                    placeholder="Full name"
                    value={addrName}
                    onChange={(e) => setAddrName(e.target.value)}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                  />
                  <input
                    placeholder="Phone"
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                  />
                </div>
                <input
                  placeholder="Street address, flat, landmark"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  className="w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                />
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    placeholder="City"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                  />
                  <input
                    placeholder="State"
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                  />
                  <input
                    placeholder="6-digit PIN"
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value)}
                    maxLength={6}
                    className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] tabular-nums"
                  />
                </div>
                {addrError && <p className="text-[12px] text-red-700">{addrError}</p>}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-[13px] font-medium text-white hover:bg-forest-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{userSignedIn ? 'Save address' : 'Sign in to save'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Wishlist */}
      {tab === 'wishlist' && (
        <div>
          {wishlistedProducts.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-3">
              <Heart className="h-6 w-6 mx-auto text-sage-deep" />
              <p className="font-serif text-2xl text-forest">Your wishlist is empty</p>
              <p className="text-[13px] text-muted">
                Tap the heart on any fragrance while browsing to save it for later.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="rounded-xl bg-forest px-4 py-2 text-[13px] font-medium text-white"
              >
                Explore fragrances
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistedProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3.5 rounded-xl border border-line bg-surface p-3.5"
                >
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover bg-mist"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                      {product.collectionId}
                    </p>
                    <p className="truncate text-[14px] font-medium text-charcoal">
                      {product.name}
                    </p>
                    <p className="text-[13px] font-semibold text-forest tabular-nums mt-0.5">
                      {formatINR(product.price)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onQuickAdd(product)}
                        className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        <ShoppingBag className="h-3 w-3" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product)}
                        className="text-[11px] text-muted hover:text-forest underline underline-offset-2"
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

      {/* Tab 3: Wardrobe */}
      {tab === 'wardrobe' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <form
              onSubmit={handleAddWardrobeSubmit}
              className="rounded-xl border border-line bg-surface p-5 space-y-3"
            >
              <h2 className="font-serif text-2xl font-medium text-forest">
                Add to wardrobe
              </h2>
              <p className="text-[12px] text-muted">
                Track bottles you own, are sampling, or plan to repurchase.
              </p>
              <input
                placeholder="Fragrance name"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={wCollection}
                  onChange={(e) => setWCollection(e.target.value as CollectionId)}
                  className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                >
                  <option value="aura">AURA</option>
                  <option value="bloom">BLOOM</option>
                  <option value="noir">NOIR</option>
                </select>
                <select
                  value={wStatus}
                  onChange={(e) => setWStatus(e.target.value as WardrobeRecord['status'])}
                  className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
                >
                  <option value="owned">Owned</option>
                  <option value="sampling">Sampling</option>
                  <option value="favourite">Favourite</option>
                  <option value="finished">Finished</option>
                </select>
              </div>
              <select
                value={wFill}
                onChange={(e) => setWFill(e.target.value as WardrobeRecord['fillLevel'])}
                className="w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              >
                <option value="full">Bottle level: Full</option>
                <option value="half">Bottle level: Half</option>
                <option value="low">Bottle level: Running low</option>
                <option value="empty">Bottle level: Empty</option>
              </select>
              <input
                placeholder="Short note (optional)"
                value={wNote}
                onChange={(e) => setWNote(e.target.value)}
                className="w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
              >
                Add bottle
              </button>
            </form>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {wardrobe.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface p-10 text-center">
                <p className="font-serif text-2xl text-forest">Your shelf is waiting</p>
                <p className="mt-1 text-[13px] text-muted">
                  Add perfumes from any product page or using the form on the left.
                </p>
              </div>
            ) : (
              wardrobe.map((entry) => {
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
                    className="rounded-xl border border-line bg-surface p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                          {entry.collectionId}
                        </p>
                        <h3 className="text-[15px] font-medium text-forest">
                          {entry.productName}
                        </h3>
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

                    <div className="flex flex-wrap gap-2">
                      <select
                        value={entry.status}
                        onChange={(e) =>
                          onUpdateWardrobe(entry.id, {
                            status: e.target.value as WardrobeRecord['status'],
                            fillLevel: entry.fillLevel,
                            note: entry.note,
                          })
                        }
                        className="rounded-lg border border-line bg-ivory px-2.5 py-1 text-[12px]"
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
                        className="rounded-lg border border-line bg-ivory px-2.5 py-1 text-[12px]"
                      >
                        <option value="full">Full</option>
                        <option value="half">Half</option>
                        <option value="low">Low</option>
                        <option value="empty">Empty</option>
                      </select>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Orders & Reorder + Reminders */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Order history
            </h2>
            {!userSignedIn ? (
              <div className="rounded-xl border border-line bg-surface p-8 text-center space-y-3">
                <p className="text-[14px] text-muted">
                  Sign in with Google to view your private order history and reorder past bottles.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-xl bg-forest px-4 py-2 text-[13px] font-medium text-white"
                >
                  Sign in
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface p-8 text-center text-[13px] text-muted">
                No orders yet. Completed checkouts appear here with one-tap reorder.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-line bg-surface p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[13px] font-medium text-forest">
                        {order.orderReference}
                      </p>
                      <p className="text-[12px] text-muted">{order.createdAtText}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-mist px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-forest">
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reorder items</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Restock reminders
            </h2>
            {reminders.length === 0 ? (
              <p className="text-[13px] text-muted">
                Enable optional reminders inside any product card to stay ahead of empty bottles.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="rounded-xl border border-line bg-surface p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-forest">
                        <Bell className="h-3.5 w-3.5" />
                        {rem.productName}
                      </p>
                      <p className="text-[12px] text-muted mt-0.5 tabular-nums">
                        Every {rem.intervalDays} days · Next: {rem.nextReminderDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleReminder(rem)}
                        className="rounded-lg border border-line px-2.5 py-1 text-[11px] text-forest"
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
    </section>
  );
}
