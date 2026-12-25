import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { BagItem, computeBagTotals } from '../utils/bag';
import { formatINR } from '../utils/economics';
import { validateCheckoutDetails } from '../utils/recommendations';
import { RewardCoupon, resolveCouponDiscount } from '../utils/rewards';
import { AddressRecord, OrderRecord } from '../services/firestoreService';
import { GIFT_FEATURE_IMAGE } from '../data/catalog';
import { ResilientImage } from './ResilientImage';

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  isSignedIn: boolean;
  userEmail?: string | null;
  userName?: string | null;
  savedAddresses: AddressRecord[];
  ownedCoupons: RewardCoupon[];
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClearBag?: () => void;
  onAddGiftBox?: () => void;
  onSaveAddress?: (addr: Omit<AddressRecord, 'id' | 'userId'>) => Promise<void>;
  onSignIn: () => void;
  onPlaceOrder: (input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    city: string;
    pincode: string;
    subtotal: number;
    discount: number;
    rewardCode?: string;
  }) => Promise<OrderRecord>;
}

type CheckoutStep = 'bag' | 'details' | 'review' | 'done';

const INDIAN_STATES = [
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Telangana',
  'Gujarat',
  'Uttar Pradesh',
  'West Bengal',
  'Rajasthan',
  'Haryana',
  'Punjab',
  'Kerala',
  'Madhya Pradesh',
  'Other',
];

export function BagDrawer({
  open,
  items,
  isSignedIn,
  userEmail,
  userName,
  savedAddresses,
  ownedCoupons,
  onClose,
  onUpdateQty,
  onRemove,
  onClearBag,
  onAddGiftBox,
  onSaveAddress,
  onSignIn,
  onPlaceOrder,
}: BagDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>('bag');
  const [customerName, setCustomerName] = useState(userName ?? '');
  const [customerEmail, setCustomerEmail] = useState(userEmail ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Delhi');
  const [pincode, setPincode] = useState('');
  const [saveAddressNextTime, setSaveAddressNextTime] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount: number;
    label: string;
  } | null>(null);
  const [couponNote, setCouponNote] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    if (userName) {
      setCustomerName((prev) => (prev.trim().length > 0 ? prev : userName));
    }
    if (userEmail) {
      setCustomerEmail((prev) => (prev.trim().length > 0 ? prev : userEmail));
    }
  }, [open, userName, userEmail]);

  useEffect(() => {
    if (!open || savedAddresses.length === 0) return;
    const first = savedAddresses[0];
    setCustomerPhone((prev) => (prev.trim().length > 0 ? prev : first.phone));
    setShippingAddress((prev) => (prev.trim().length > 0 ? prev : first.line1));
    setCity((prev) => (prev.trim().length > 0 ? prev : first.city));
    setStateName((prev) => prev || first.state || 'Delhi');
    setPincode((prev) => (prev.trim().length > 0 ? prev : first.pincode));
  }, [open, savedAddresses]);

  if (!open) return null;

  const { itemCount, subtotal } = computeBagTotals(items);
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const finalTotal = Math.max(0, subtotal - discount);

  const applySavedAddress = (addr: AddressRecord) => {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setShippingAddress(addr.line1);
    setCity(addr.city);
    setStateName(addr.state || 'Delhi');
    setPincode(addr.pincode);
    setErrors({});
  };

  const handleApplyCoupon = () => {
    const res = resolveCouponDiscount(couponInput, subtotal, ownedCoupons);
    if (!res.valid) {
      setAppliedCoupon(null);
      setCouponNote(res.label);
      return;
    }
    setAppliedCoupon({
      code: couponInput.trim().toUpperCase(),
      discount: res.discount,
      label: res.label,
    });
    setCouponNote(`Applied: ${res.label} (-${formatINR(res.discount)})`);
  };

  const handleSubmitOrder = async (override?: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
  }) => {
    const payload = override ?? {
      name: customerName.trim(),
      email: customerEmail.trim(),
      phone: customerPhone.trim(),
      address: shippingAddress.trim(),
      city: (city || stateName).trim(),
      state: stateName,
      pincode: pincode.trim(),
    };
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (saveAddressNextTime && onSaveAddress) {
        try {
          await onSaveAddress({
            label: 'Home',
            fullName: payload.name,
            phone: payload.phone,
            line1: payload.address,
            city: payload.city,
            state: payload.state,
            pincode: payload.pincode,
          });
        } catch {
          // Non-blocking address save
        }
      }
      const order = await onPlaceOrder({
        customerName: payload.name,
        customerEmail: payload.email,
        customerPhone: payload.phone,
        shippingAddress: payload.address,
        city: payload.city,
        pincode: payload.pincode,
        subtotal,
        discount,
        rewardCode: appliedCoupon?.code,
      });
      setConfirmedOrder(order);
      setStep('done');
    } catch (err) {
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your order. Please verify your details and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinueOrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const resolvedName = customerName.trim();
    const resolvedEmail = customerEmail.trim();
    const resolvedCity = (city || stateName).trim();
    const fieldErrors = validateCheckoutDetails({
      customerName: resolvedName,
      customerEmail: resolvedEmail,
      customerPhone,
      shippingAddress,
      city: resolvedCity,
      pincode,
    });
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) {
      if (!city.trim()) setCity(resolvedCity);
      await handleSubmitOrder({
        name: resolvedName,
        email: resolvedEmail,
        phone: customerPhone.trim(),
        address: shippingAddress.trim(),
        city: resolvedCity,
        state: stateName,
        pincode: pincode.trim(),
      });
    }
  };

  const handleClose = () => {
    if (step === 'done') {
      setStep('bag');
      setConfirmedOrder(null);
      setAppliedCoupon(null);
      setCouponInput('');
      setCouponNote(null);
    }
    onClose();
  };

  const handleHeaderBack = () => {
    if (step === 'details') {
      setStep('bag');
    } else if (step === 'review') {
      setStep('details');
    } else {
      handleClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-charcoal/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-ivory border-l border-line">
        {/* Top App Bar matching Screens 4, 5, 6 */}
        {step !== 'done' ? (
          <div className="flex items-center justify-between border-b border-line/80 bg-ivory px-4 py-3.5">
            <button
              type="button"
              onClick={handleHeaderBack}
              aria-label="Back"
              className="flex h-10 w-10 items-center justify-center rounded-full text-forest hover:bg-mist"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="font-serif text-[24px] font-medium text-forest">
              {step === 'bag' && `Your Bag`}
              {step === 'details' && 'Checkout'}
              {step === 'review' && 'Review Order'}
            </h2>
            {step === 'bag' && items.length > 0 && onClearBag ? (
              <button
                type="button"
                onClick={onClearBag}
                aria-label="Clear bag"
                className="flex h-10 w-10 items-center justify-center rounded-full text-forest hover:bg-mist"
              >
                <Trash2 className="h-4.5 w-4.5" />
              </button>
            ) : (
              <span className="h-10 w-10" aria-hidden="true" />
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center border-b border-line/50 bg-ivory px-4 py-4">
            <span className="font-serif text-[22px] font-medium tracking-[0.16em] text-forest">
              SCENTORA
            </span>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* SCREEN 4: Your Bag */}
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <p className="font-serif text-3xl text-forest">Your bag is empty</p>
                  <p className="text-[13px] text-muted max-w-xs mx-auto">
                    Add a ₹499 Discovery Set, 10 ml Travel Spray, or 50 ml AURA EDP to begin.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-2 rounded-full bg-forest px-6 py-3 text-[13px] font-medium text-white"
                  >
                    Explore fragrances
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div
                        key={item.key}
                        className="flex gap-3.5 rounded-2xl border border-line/80 bg-surface p-3 soft-card"
                      >
                        <ResilientImage
                          src={item.image}
                          alt={item.formatName}
                          className="h-24 w-20 shrink-0 rounded-xl object-cover bg-mist"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-charcoal">
                                {item.formatName}
                              </p>
                              <p className="text-[12px] text-muted">{item.sizeLabel}</p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.formatName}`}
                              onClick={() => onRemove(item.key)}
                              className="p-1 text-subtle hover:text-forest"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2">
                            <span className="text-[15px] font-semibold text-forest tabular-nums">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>

                            <div className="inline-flex items-center rounded-full border border-line bg-ivory px-1">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => onUpdateQty(item.key, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-forest hover:bg-mist"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-6 text-center text-[12px] font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => onUpdateQty(item.key, 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-forest hover:bg-mist"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Reward code input */}
                  <div className="rounded-2xl border border-line/80 bg-surface p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-forest">
                      <Tag className="h-3.5 w-3.5" />
                      <span>SCENTORA reward code</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        placeholder="e.g. SCENT100-XXXX"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        className="flex-1 rounded-full border border-line bg-ivory px-4 py-2 text-[12px] uppercase focus:border-forest focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="rounded-full bg-mist px-4 py-2 text-[12px] font-medium text-forest hover:bg-sage/40"
                      >
                        Apply
                      </button>
                    </div>
                    {couponNote && (
                      <p className="text-[11px] text-sage-deep">{couponNote}</p>
                    )}
                  </div>

                  {/* Soft Sage Gift Box Banner (Screen 4 bottom!) */}
                  {onAddGiftBox && (
                    <button
                      type="button"
                      onClick={onAddGiftBox}
                      className="w-full overflow-hidden rounded-2xl border border-line bg-mist/85 p-3 text-left flex items-center gap-3 hover:border-forest/30 transition-colors"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-forest">
                        <Gift className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-forest">
                          Add a Gift Box
                        </p>
                        <p className="text-[11px] text-muted">
                          Make it extra special! Tap to add duo set.
                        </p>
                      </div>
                      <ResilientImage
                        src={GIFT_FEATURE_IMAGE}
                        alt="Luxury Gift Box"
                        className="h-14 w-16 shrink-0 rounded-xl object-cover bg-cream"
                      />
                    </button>
                  )}
                </>
              )}
            </>
          )}

          {/* SCREEN 5: Checkout Details */}
          {step === 'details' && (
            <form
              id="checkout-details-form"
              onSubmit={(e) => void handleContinueOrSubmit(e)}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-sans text-[15px] font-semibold text-forest">
                  Shipping Details
                </h3>
                <span className="text-[11px] text-muted">{itemCount} item(s)</span>
              </div>

              {!isSignedIn && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-forest/15 bg-mist/75 px-3.5 py-2.5 text-[12px] text-forest">
                  <span>Checking out as guest — or sign in to sync orders.</span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="shrink-0 rounded-full bg-surface border border-forest/20 px-3 py-1 text-[11px] font-semibold text-forest hover:bg-forest hover:text-white transition-colors"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800">
                  {submitError}
                </div>
              )}

              {savedAddresses.length > 0 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] text-forest hover:bg-mist"
                    >
                      {addr.label} — {addr.city}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <label className="relative block">
                  <span className="sr-only">Full Name</span>
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                  {errors.customerName && (
                    <p className="mt-1 text-[11px] text-red-700">{errors.customerName}</p>
                  )}
                </label>

                <label className="relative block">
                  <span className="sr-only">Email Address</span>
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                  {errors.customerEmail && (
                    <p className="mt-1 text-[11px] text-red-700">{errors.customerEmail}</p>
                  )}
                </label>

                <label className="relative block">
                  <span className="sr-only">Mobile Number</span>
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Mobile Number (10 digits)"
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                  {errors.customerPhone && (
                    <p className="mt-1 text-[11px] text-red-700">{errors.customerPhone}</p>
                  )}
                </label>

                <label className="relative block">
                  <span className="sr-only">Delivery Address</span>
                  <MapPin className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-sage-deep" />
                  <input
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Delivery Address (Flat, Street, Landmark)"
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                  {errors.shippingAddress && (
                    <p className="mt-1 text-[11px] text-red-700">{errors.shippingAddress}</p>
                  )}
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-muted block mb-1">State</label>
                    <select
                      value={stateName}
                      onChange={(e) => {
                        setStateName(e.target.value);
                        if (!city) setCity(e.target.value);
                      }}
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] focus:border-forest focus:outline-none"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-muted block mb-1">PIN Code</label>
                    <input
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="110016"
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] tabular-nums focus:border-forest focus:outline-none"
                    />
                    {errors.pincode && (
                      <p className="mt-1 text-[11px] text-red-700">{errors.pincode}</p>
                    )}
                  </div>
                </div>

                <label className="block">
                  <span className="text-[11px] text-muted block mb-1">City</span>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. New Delhi"
                    className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] focus:border-forest focus:outline-none"
                  />
                  {errors.city && (
                    <p className="mt-1 text-[11px] text-red-700">{errors.city}</p>
                  )}
                </label>

                <label className="flex items-center gap-2.5 text-[13px] text-charcoal cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={saveAddressNextTime}
                    onChange={(e) => setSaveAddressNextTime(e.target.checked)}
                    className="h-4 w-4 accent-[#243B30]"
                  />
                  <span>Save this address for next time</span>
                </label>
              </div>

              {/* Compact Order Summary Preview */}
              <div className="rounded-2xl border border-line/80 bg-surface p-4 space-y-2.5">
                <p className="text-[13px] font-semibold text-forest">Order Summary</p>
                {items.map((item) => (
                  <div key={item.key} className="flex items-center gap-3 text-[13px]">
                    <ResilientImage
                      src={item.image}
                      alt={item.formatName}
                      className="h-10 w-10 rounded-lg object-cover bg-mist shrink-0"
                    />
                    <span className="flex-1 truncate text-charcoal">
                      {item.formatName} ({item.sizeLabel}) × {item.quantity}
                    </span>
                    <span className="font-medium text-forest tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </form>
          )}

          {/* Review step */}
          {step === 'review' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-4 space-y-1 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">Ship to</p>
                <p className="font-semibold text-charcoal">{customerName}</p>
                <p className="text-muted">{shippingAddress}</p>
                <p className="text-muted">
                  {city || stateName}, {stateName} — {pincode}
                </p>
                <p className="text-subtle">
                  {customerEmail} · {customerPhone}
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-4 space-y-2.5 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">Items</p>
                {items.map((item) => (
                  <div key={item.key} className="flex items-center gap-3">
                    <ResilientImage
                      src={item.image}
                      alt={item.formatName}
                      className="h-12 w-10 rounded-lg object-cover bg-mist shrink-0"
                    />
                    <span className="flex-1 truncate">
                      {item.formatName} ({item.sizeLabel}) × {item.quantity}
                    </span>
                    <span className="font-semibold text-forest tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {!isSignedIn && (
                <div className="rounded-2xl border border-forest/25 bg-mist p-4 text-[12px] text-forest">
                  Please sign in with Google to save your order securely and earn SCENTORA Rewards points.
                </div>
              )}

              {submitError && <p className="text-[12px] text-red-700">{submitError}</p>}
            </div>
          )}

          {/* SCREEN 6: Order Placed Successfully! */}
          {step === 'done' && confirmedOrder && (
            <div className="py-8 text-center space-y-6">
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-sage/60 text-white">
                <Check className="h-12 w-12" strokeWidth={2.4} />
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif text-[32px] font-medium text-forest leading-tight">
                  Order Placed Successfully!
                </h2>
                <p className="text-[14px] text-muted">
                  Thank you for choosing SCENTORA.
                </p>
              </div>

              <div className="rounded-2xl bg-cream border border-line/70 px-5 py-4">
                <p className="text-[12px] text-muted">Order Reference</p>
                <p className="mt-1 font-mono text-[20px] font-semibold tracking-wider text-forest tabular-nums">
                  #{confirmedOrder.orderReference}
                </p>
                {(confirmedOrder.userId === 'guest' ||
                  confirmedOrder.userId.startsWith('local_')) && (
                  <p className="mt-1.5 text-[11px] text-sage-deep">
                    Saved to My Orders on this device.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-line bg-surface p-4 text-left space-y-3">
                <p className="text-[13px] font-semibold text-forest">Order Summary</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex items-center gap-3 text-[13px]">
                    <ResilientImage
                      src={item.image ?? ''}
                      alt={item.name}
                      className="h-12 w-10 rounded-lg object-cover bg-mist shrink-0"
                    />
                    <span className="flex-1 truncate text-charcoal">
                      {item.name} ({item.sizeLabel})
                    </span>
                    <span className="font-semibold text-forest tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-line pt-2.5 text-[14px] font-semibold text-forest">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(confirmedOrder.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
              >
                Continue Shopping
              </button>

              <p className="font-serif italic text-[17px] text-forest/80 pt-1">
                Your Signature. Your Scent.
              </p>
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        {step !== 'done' && items.length > 0 && (
          <div className="border-t border-line bg-surface px-5 py-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="space-y-1.5 text-[13px]">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-charcoal">
                  {formatINR(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Shipping</span>
                <span className="font-medium text-forest">Free</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sage-deep">
                  <span>Reward credit</span>
                  <span className="tabular-nums">-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-line text-[16px] font-semibold text-forest">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(finalTotal)}</span>
              </div>
            </div>

            {step === 'bag' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {step === 'details' && (
              <button
                type="submit"
                form="checkout-details-form"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-60"
              >
                <span>{submitting ? 'Placing order...' : 'Place Order'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {step === 'review' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitOrder()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-60"
              >
                <span>{submitting ? 'Saving order...' : 'Place Order'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
