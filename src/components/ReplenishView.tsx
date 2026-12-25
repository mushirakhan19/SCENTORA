import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  MapPin,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { CollectionId, HERO_IMAGE, StoreProduct } from '../data/catalog';
import { AddressRecord, SubscriptionRecord } from '../services/firestoreService';
import {
  REPLENISH_FREQUENCIES,
  SUBSCRIPTION_PLANS,
  SubscriptionPlanTemplate,
  computeReplenishTotal,
} from '../utils/intelligence';
import { computeNextReminderISO } from '../utils/rewards';
import { formatINR } from '../utils/economics';
import { ResilientImage } from './ResilientImage';

type ReplenishStep = 'plan' | 'configure' | 'confirm' | 'manage';

interface ReplenishViewProps {
  isSignedIn: boolean;
  products: StoreProduct[];
  addresses: AddressRecord[];
  subscriptions: SubscriptionRecord[];
  dominantCollection: string;
  onSignIn: () => void;
  onSaveSubscription: (input: {
    planId: string;
    planName: string;
    productId: string;
    intervalDays: number;
    price: number;
    nextDeliveryDate: string;
  }) => Promise<void>;
  onToggleSubscription: (sub: SubscriptionRecord) => Promise<void>;
  onSkipSubscription: (sub: SubscriptionRecord) => Promise<void>;
  onRemoveSubscription: (id: string) => Promise<void>;
  onQuickAdd: (product: StoreProduct) => void;
}

const FRAGRANCE_OPTIONS: { id: CollectionId; label: string; note: string }[] = [
  { id: 'aura', label: 'AURA 03 (Fresh)', note: 'Citrus · clean everyday' },
  { id: 'bloom', label: 'BLOOM 01 (Floral)', note: 'Soft daytime floral' },
  { id: 'noir', label: 'NOIR 02 (Woody)', note: 'Warm evening woods' },
];

const QUICK_CADENCE_CARDS = [
  { days: 30, title: 'Every 1 Month', subtitle: 'Perfect for regular use' },
  { days: 60, title: 'Every 2 Months', subtitle: 'A little less often · Recommended' },
  { days: 90, title: 'Every 3 Months', subtitle: 'For long-term savings' },
];

export function ReplenishView({
  isSignedIn,
  products,
  addresses,
  subscriptions,
  dominantCollection,
  onSignIn,
  onSaveSubscription,
  onToggleSubscription,
  onSkipSubscription,
  onRemoveSubscription,
  onQuickAdd,
}: ReplenishViewProps) {
  const [step, setStep] = useState<ReplenishStep>(
    subscriptions.length > 0 ? 'manage' : 'plan'
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>('edp-50ml');
  const [scentChoice, setScentChoice] = useState<CollectionId>(
    dominantCollection === 'bloom' || dominantCollection === 'noir' ? dominantCollection : 'aura'
  );
  const [switchEveryCycle, setSwitchEveryCycle] = useState(false);
  const [frequencyDays, setFrequencyDays] = useState<number>(60);
  const [quantity, setQuantity] = useState<number>(1);
  const [startDate, setStartDate] = useState<string>(() => computeNextReminderISO(60));
  const [selectedAddressId, setSelectedAddressId] = useState<string>(addresses[0]?.id ?? 'new');
  const [customCity, setCustomCity] = useState('');
  const [remindBeforeRenewal, setRemindBeforeRenewal] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const selectedPlan: SubscriptionPlanTemplate = useMemo(
    () => SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) ?? SUBSCRIPTION_PLANS[1],
    [selectedPlanId]
  );

  const totals = useMemo(
    () => computeReplenishTotal(selectedPlan.price, quantity),
    [selectedPlan.price, quantity]
  );

  const discoveryProduct = products.find((p) => p.id === 'discovery-kit-trio');
  const chosenAddress = addresses.find((a) => a.id === selectedAddressId);

  const handleConfirm = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaving(true);
    setSavedNotice(null);
    try {
      const sizeShort =
        selectedPlan.id === 'travel-10ml'
          ? '10ml'
          : selectedPlan.id === 'edp-100ml'
            ? '100ml'
            : '50ml';
      const scentTag = switchEveryCycle
        ? `${scentChoice.toUpperCase()} (Rotate)`
        : scentChoice.toUpperCase();
      const planName = `${scentTag} · ${sizeShort} × ${quantity} (5% off)`;
      const planId = `${selectedPlan.id}_${scentChoice}`.replace(/[^a-zA-Z0-9_-]/g, '_');

      await onSaveSubscription({
        planId,
        planName,
        productId: selectedPlan.productId,
        intervalDays: frequencyDays,
        price: totals.discountedTotal,
        nextDeliveryDate: startDate || computeNextReminderISO(frequencyDays),
      });

      setSavedNotice('SCENTORA Replenish preference saved — no payment charged today.');
      setStep('manage');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:px-8 sm:py-8 space-y-6">
      {/* Screen 8 Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-line/80 bg-cream soft-card">
        <div className="grid md:grid-cols-12 md:items-center">
          <div className="md:col-span-6 p-6 sm:p-8 lg:p-10 space-y-2.5 z-10">
            <h1 className="font-serif text-[32px] sm:text-[42px] font-medium text-forest leading-[1.08]">
              Never Run Out of Your Favourite Fragrance
            </h1>
            <p className="text-[14px] text-charcoal/80 max-w-md">
              Set up flexible recurring deliveries and save 5% with free standard shipping across India.
            </p>
            {discoveryProduct && (
              <button
                type="button"
                onClick={() => onQuickAdd(discoveryProduct)}
                className="mt-1 inline-flex rounded-full border border-line bg-surface px-4 py-2 text-[12px] font-medium text-forest hover:bg-mist"
              >
                Try Discovery Set first ({formatINR(discoveryProduct.price)})
              </button>
            )}
          </div>
          <div className="md:col-span-6 aspect-[16/8] md:aspect-[16/10] overflow-hidden bg-mist">
            <ResilientImage
              src={HERO_IMAGE}
              alt="AURA bottle beside green citrus botanicals"
              fallbackTitle="REPLENISH"
              className="h-full w-full object-cover object-center"
            />
          </div>
        </div>
      </div>

      {/* Stepper Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'plan', label: '1. Choose Plan' },
            { id: 'configure', label: '2. Scent & Details' },
            { id: 'confirm', label: '3. Confirm' },
            { id: 'manage', label: `4. Manage (${subscriptions.length})` },
          ] as { id: ReplenishStep; label: string }[]
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] whitespace-nowrap transition-colors ${
              step === s.id
                ? 'bg-forest font-medium text-white'
                : 'border border-line bg-surface text-charcoal hover:border-forest/40'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div className="rounded-2xl border border-forest/25 bg-mist px-4 py-3 text-[13px] text-forest">
          {savedNotice}
        </div>
      )}

      {/* STEP 1 — Matching Screen 8 stacked radio cards + cream benefits box + Start Subscription pill */}
      {step === 'plan' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-forest">Bottle size</p>
              <div className="grid grid-cols-3 gap-2.5">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const active = selectedPlanId === plan.id;
                  const priceInfo = computeReplenishTotal(plan.price, 1);
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlanId(plan.id);
                        setFrequencyDays(plan.defaultIntervalDays);
                        setStartDate(computeNextReminderISO(plan.defaultIntervalDays));
                      }}
                      className={`rounded-2xl border p-3 text-center transition-colors ${
                        active
                          ? 'border-forest bg-mist/80 text-forest'
                          : 'border-line bg-surface text-charcoal'
                      }`}
                    >
                      <p className="text-[13px] font-semibold">
                        {plan.id === 'travel-10ml'
                          ? '10 ml'
                          : plan.id === 'edp-100ml'
                            ? '100 ml'
                            : '50 ml'}
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-forest tabular-nums">
                        {formatINR(priceInfo.discountedTotal)}
                      </p>
                      <p className="text-[10px] text-subtle line-through tabular-nums">
                        {formatINR(plan.price)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-sans text-[16px] font-semibold text-forest">
                Choose Your Plan
              </h2>
              <div className="space-y-2.5">
                {QUICK_CADENCE_CARDS.map((card) => {
                  const selected = frequencyDays === card.days;
                  return (
                    <button
                      key={card.days}
                      type="button"
                      onClick={() => {
                        setFrequencyDays(card.days);
                        setStartDate(computeNextReminderISO(card.days));
                      }}
                      className={`w-full flex items-center gap-3.5 rounded-2xl border px-4 py-4 text-left transition-colors ${
                        selected
                          ? 'border-forest bg-surface soft-card'
                          : 'border-line bg-surface/60 hover:border-sage'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          selected ? 'border-forest' : 'border-sage'
                        }`}
                      >
                        {selected && <span className="h-2.5 w-2.5 rounded-full bg-forest" />}
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold text-charcoal">
                          {card.title}
                        </p>
                        <p className="text-[12px] text-muted">{card.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5 flex flex-col justify-end gap-4">
            <div className="rounded-2xl bg-cream border border-line/80 p-5 space-y-2.5">
              <ul className="space-y-2.5 text-[13px] text-charcoal">
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-forest" />
                  <span>5% Off on Subscriptions ({formatINR(totals.discountedTotal)})</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-forest" />
                  <span>Free Standard Shipping across India</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-forest" />
                  <span>Pause, Skip, Switch Scent or Cancel Anytime</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-forest" />
                  <span>No pre-launch recurring payment charged</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setStep('configure')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
            >
              <span>Start Subscription</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}

      {/* STEP 2 — Fragrance & Custom Frequency */}
      {step === 'configure' && (
        <div className="rounded-3xl border border-line bg-surface p-5 sm:p-7 space-y-6 soft-card">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-[13px] font-semibold text-forest">1. Select fragrance</p>
              <div className="space-y-2">
                {FRAGRANCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScentChoice(opt.id)}
                    className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-colors ${
                      scentChoice === opt.id
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <div>
                      <p className="text-[14px] font-semibold">{opt.label}</p>
                      <p className="text-[12px] text-muted">{opt.note}</p>
                    </div>
                    {scentChoice === opt.id && <Check className="h-4 w-4" />}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2.5 text-[13px] text-charcoal cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={switchEveryCycle}
                  onChange={(e) => setSwitchEveryCycle(e.target.checked)}
                  className="h-4 w-4 accent-[#243B30]"
                />
                <span>Allow switching fragrance before each cycle</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[13px] font-semibold text-forest mb-2">
                  2. Fine-tune frequency
                </p>
                <div className="flex flex-wrap gap-2">
                  {REPLENISH_FREQUENCIES.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setFrequencyDays(days);
                        setStartDate(computeNextReminderISO(days));
                      }}
                      className={`rounded-full px-3.5 py-2 text-[12px] tabular-nums transition-colors ${
                        frequencyDays === days
                          ? 'bg-forest text-white font-medium'
                          : 'border border-line bg-ivory text-charcoal'
                      }`}
                    >
                      {days} days
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[12px] text-muted block">
                  Quantity
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] tabular-nums"
                  >
                    <option value={1}>1 bottle</option>
                    <option value={2}>2 bottles</option>
                    <option value={3}>3 bottles</option>
                  </select>
                </label>

                <label className="text-[12px] text-muted block">
                  Next delivery
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                  />
                </label>
              </div>

              <label className="text-[12px] text-muted block">
                Delivery destination
                {addresses.length > 0 ? (
                  <select
                    value={selectedAddressId}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px]"
                  >
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.city} ({a.pincode})
                      </option>
                    ))}
                    <option value="new">Confirm at launch</option>
                  </select>
                ) : (
                  <input
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="e.g. New Delhi / Mumbai"
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                  />
                )}
              </label>

              <label className="flex items-center gap-2.5 text-[12px] text-charcoal cursor-pointer">
                <input
                  type="checkbox"
                  checked={remindBeforeRenewal}
                  onChange={(e) => setRemindBeforeRenewal(e.target.checked)}
                  className="h-4 w-4 accent-[#243B30]"
                />
                <span>Remind me before every scheduled renewal</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setStep('plan')}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line px-5 py-2.5 text-[13px] text-charcoal hover:bg-mist"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setStep('confirm')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-forest px-6 py-3 text-[13px] font-medium text-white hover:bg-forest-hover"
            >
              <span>Review & Confirm ({formatINR(totals.discountedTotal)})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 — Confirm & Mandate Readiness */}
      {step === 'confirm' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-3xl border border-line bg-surface p-5 sm:p-6 soft-card">
            <h2 className="font-serif text-3xl font-medium text-forest mb-4">
              Confirm schedule
            </h2>
            <dl className="divide-y divide-line text-[13px]">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Plan & size</dt>
                <dd className="font-medium text-charcoal">
                  {selectedPlan.name} × {quantity}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Fragrance</dt>
                <dd className="font-medium text-charcoal uppercase">
                  {scentChoice}{switchEveryCycle ? ' (Switchable)' : ''}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Frequency</dt>
                <dd className="font-medium text-charcoal tabular-nums">
                  Every {frequencyDays} days
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-forest" /> Next date
                </dt>
                <dd className="font-medium text-forest tabular-nums">{startDate}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-forest" /> Destination
                </dt>
                <dd className="font-medium text-charcoal">
                  {chosenAddress
                    ? `${chosenAddress.city} — ${chosenAddress.pincode}`
                    : customCity || 'Confirmed at launch'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">5% Replenish discount</dt>
                <dd className="font-medium text-forest tabular-nums">
                  -{formatINR(totals.discountAmount)}
                </dd>
              </div>
              <div className="pt-3 flex justify-between gap-4 text-[16px]">
                <dt className="font-semibold text-forest">Estimated renewal total</dt>
                <dd className="font-semibold text-forest tabular-nums">
                  {formatINR(totals.discountedTotal)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-line bg-mist/75 p-5 sm:p-6 space-y-4 self-start">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-5 w-5 text-forest shrink-0 mt-0.5" />
              <div>
                <h3 className="text-[15px] font-semibold text-forest">
                  Mandate readiness
                </h3>
                <p className="mt-1 text-[12px] text-charcoal/85 leading-relaxed">
                  No card or UPI AutoPay mandate is charged during pre-launch. Your preferences are saved privately so you can pause, skip, or cancel anytime.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              className="w-full rounded-full bg-forest px-5 py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
            >
              {!isSignedIn
                ? 'Sign in to save preference'
                : saving
                  ? 'Saving schedule...'
                  : 'Save Replenish Preference'}
            </button>

            <button
              type="button"
              onClick={() => setStep('configure')}
              className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-[12px] text-charcoal"
            >
              Edit schedule
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 — Manage */}
      {step === 'manage' && (
        <div className="space-y-4">
          {!isSignedIn ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center space-y-3 soft-card">
              <p className="font-serif text-2xl text-forest">Sign in to manage schedules</p>
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-full bg-forest px-6 py-2.5 text-[13px] font-medium text-white"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center space-y-3 soft-card">
              <Repeat className="h-6 w-6 mx-auto text-sage-deep" />
              <p className="font-serif text-2xl text-forest">No active Replenish schedules</p>
              <button
                type="button"
                onClick={() => setStep('plan')}
                className="rounded-full bg-forest px-6 py-2.5 text-[13px] font-medium text-white"
              >
                Choose Your Plan
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-line bg-surface p-5 space-y-4 soft-card"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px] text-forest">
                        {sub.planName}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          sub.status === 'active'
                            ? 'bg-citrus text-forest'
                            : 'bg-mist text-muted'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-muted tabular-nums">
                      Every {sub.intervalDays}d · Est. {formatINR(sub.price)} (Free shipping)
                    </p>
                    <p className="mt-0.5 text-[12px] text-forest tabular-nums">
                      Next delivery: <strong>{sub.nextDeliveryDate}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                    <button
                      type="button"
                      onClick={() => void onToggleSubscription(sub)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory px-3.5 py-1.5 text-[12px] font-medium text-forest"
                    >
                      {sub.status === 'active' ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onSkipSubscription(sub)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory px-3.5 py-1.5 text-[12px] font-medium text-forest"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip next</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveSubscription(sub.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory px-3.5 py-1.5 text-[12px] text-muted hover:text-red-700 ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
