import { useState } from 'react';
import { X, Minus, Plus, Trash2, CheckCircle2, Tag } from 'lucide-react';
import { BagItem, computeBagTotals } from '../utils/bag';
import { formatINR } from '../utils/economics';
import { validateCheckoutDetails } from '../utils/recommendations';
import { RewardCoupon, resolveCouponDiscount } from '../utils/rewards';
import { AddressRecord, OrderRecord } from '../services/firestoreService';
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
  onSignIn,
  onPlaceOrder,
}: BagDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>('bag');
  const [customerName, setCustomerName] = useState(userName ?? '');
  const [customerEmail, setCustomerEmail] = useState(userEmail ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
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

  if (!open) return null;

  const { itemCount, subtotal } = computeBagTotals(items);
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const finalTotal = Math.max(0, subtotal - discount);

  const applySavedAddress = (addr: AddressRecord) => {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setShippingAddress(addr.line1);
    setCity(addr.city);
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

  const handleContinueToReview = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName = customerName || userName || '';
    const resolvedEmail = customerEmail || userEmail || '';
    const fieldErrors = validateCheckoutDetails({
      customerName: resolvedName,
      customerEmail: resolvedEmail,
      customerPhone,
      shippingAddress,
      city,
      pincode,
    });
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) {
      setCustomerName(resolvedName);
      setCustomerEmail(resolvedEmail);
      setStep('review');
    }
  };

  const handleSubmitOrder = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await onPlaceOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        subtotal,
        discount,
        rewardCode: appliedCoupon?.code,
      });
      setConfirmedOrder(order);
      setStep('done');
    } catch {
      setSubmitError('Could not save your order. Please verify your details and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (step === 'done') {
      setStep('bag');
      setConfirmedOrder(null);
      setAppliedCoupon(null);
      setCouponInput('');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-charcoal/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-ivory border-l border-line">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-forest">
              {step === 'bag' && `Your bag (${itemCount})`}
              {step === 'details' && 'Delivery details'}
              {step === 'review' && 'Review order'}
              {step === 'done' && 'Order confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-forest"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <p className="font-serif text-2xl text-forest">Your bag is empty</p>
                  <p className="text-[13px] text-muted">
                    Add a Discovery Kit, 30 ml Signature, or 50 ml Premium bottle to begin.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div
                        key={item.key}
                        className="flex gap-3 rounded-xl border border-line bg-surface p-3"
                      >
                        <ResilientImage
                          src={item.image}
                          alt={item.formatName}
                          className="h-20 w-16 shrink-0 rounded-lg object-cover bg-mist"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-medium text-charcoal">
                                {item.formatName}
                              </p>
                              <p className="text-[11px] uppercase tracking-[0.1em] text-sage-deep">
                                {item.collectionName} · {item.sizeLabel}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.formatName}`}
                              onClick={() => onRemove(item.key)}
                              className="text-subtle hover:text-forest"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-lg border border-line bg-ivory">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => onUpdateQty(item.key, -1)}
                                className="px-2 py-1 text-forest"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="px-2 text-[12px] font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => onUpdateQty(item.key, 1)}
                                className="px-2 py-1 text-forest"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="text-[14px] font-semibold text-forest tabular-nums">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Reward code */}
                  <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-forest">
                      <Tag className="h-3.5 w-3.5" />
                      <span>SCENTORA reward code</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        placeholder="e.g. SCENT100-XXXX"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        className="flex-1 rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] uppercase"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="rounded-xl border border-line bg-mist px-3.5 py-2 text-[12px] font-medium text-forest"
                      >
                        Apply
                      </button>
                    </div>
                    {couponNote && (
                      <p className="text-[11px] text-sage-deep">{couponNote}</p>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {step === 'details' && (
            <form id="checkout-details-form" onSubmit={handleContinueToReview} className="space-y-3">
              {savedAddresses.length > 0 && (
                <div className="space-y-1.5 pb-2 border-b border-line">
                  <p className="text-[12px] font-medium text-forest">Use saved address</p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] text-forest hover:bg-mist"
                      >
                        {addr.label} — {addr.city}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-[12px] text-muted">Full name</label>
                <input
                  value={customerName || userName || ''}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                />
                {errors.customerName && <p className="mt-1 text-[11px] text-red-700">{errors.customerName}</p>}
              </div>

              <div>
                <label className="text-[12px] text-muted">Email for confirmation</label>
                <input
                  type="email"
                  value={customerEmail || userEmail || ''}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                />
                {errors.customerEmail && <p className="mt-1 text-[11px] text-red-700">{errors.customerEmail}</p>}
              </div>

              <div>
                <label className="text-[12px] text-muted">Mobile number</label>
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                />
                {errors.customerPhone && <p className="mt-1 text-[11px] text-red-700">{errors.customerPhone}</p>}
              </div>

              <div>
                <label className="text-[12px] text-muted">Delivery address</label>
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="House/flat, street, landmark"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                />
                {errors.shippingAddress && <p className="mt-1 text-[11px] text-red-700">{errors.shippingAddress}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] text-muted">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                  />
                  {errors.city && <p className="mt-1 text-[11px] text-red-700">{errors.city}</p>}
                </div>
                <div>
                  <label className="text-[12px] text-muted">PIN code</label>
                  <input
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="400001"
                    className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] tabular-nums"
                  />
                  {errors.pincode && <p className="mt-1 text-[11px] text-red-700">{errors.pincode}</p>}
                </div>
              </div>
            </form>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-surface p-4 space-y-1 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">Ship to</p>
                <p className="font-medium text-charcoal">{customerName}</p>
                <p className="text-muted">{shippingAddress}</p>
                <p className="text-muted">{city} — {pincode}</p>
                <p className="text-subtle">{customerEmail} · {customerPhone}</p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-4 space-y-2 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">Items</p>
                {items.map((item) => (
                  <div key={item.key} className="flex justify-between gap-2">
                    <span>
                      {item.formatName} ({item.sizeLabel}) × {item.quantity}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {!isSignedIn && (
                <div className="rounded-xl border border-forest/30 bg-mist p-4 text-[12px] text-forest">
                  Please sign in with Google to save your order securely to your account and earn SCENTORA Rewards points.
                </div>
              )}

              {submitError && <p className="text-[12px] text-red-700">{submitError}</p>}
            </div>
          )}

          {step === 'done' && confirmedOrder && (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="h-10 w-10 mx-auto text-forest" />
              <div>
                <p className="font-serif text-3xl text-forest">Thank you, {confirmedOrder.customerName.split(' ')[0]}</p>
                <p className="mt-1 text-[13px] text-muted">
                  Your order request is saved privately in your SCENTORA account.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 text-left space-y-1.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-muted">Reference</span>
                  <span className="font-mono font-semibold text-forest">{confirmedOrder.orderReference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Total</span>
                  <span className="font-semibold text-forest tabular-nums">{formatINR(confirmedOrder.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Confirmation email</span>
                  <span className="text-sage-deep">
                    {confirmedOrder.emailNotificationQueued ? 'Preference logged' : 'Muted in profile'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white"
              >
                Continue discovering
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'done' && items.length > 0 && (
          <div className="border-t border-line bg-surface px-5 py-4 space-y-3">
            <div className="space-y-1 text-[13px]">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sage-deep">
                  <span>Reward credit</span>
                  <span className="tabular-nums">-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 border-t border-line text-[15px] font-semibold text-forest">
                <span>Total (incl. tax est.)</span>
                <span className="tabular-nums">{formatINR(finalTotal)}</span>
              </div>
            </div>

            {step === 'bag' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full rounded-xl bg-forest py-3 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
              >
                Proceed to checkout
              </button>
            )}

            {step === 'details' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-charcoal"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-details-form"
                  className="flex-1 rounded-xl bg-forest py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover"
                >
                  Review order
                </button>
              </div>
            )}

            {step === 'review' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('details')}
                  className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-charcoal"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitOrder}
                  className="flex-1 rounded-xl bg-forest py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
                >
                  {!isSignedIn
                    ? 'Sign in & place order'
                    : submitting
                    ? 'Saving order...'
                    : 'Submit order'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
