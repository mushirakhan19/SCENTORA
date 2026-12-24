import { useMemo, useState } from 'react';
import {
  Check,
  Repeat,
  Calendar,
  MapPin,
  ShieldCheck,
  Pause,
  Play,
  SkipForward,
  Trash2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { CollectionId, StoreProduct } from '../data/catalog';
import { AddressRecord, SubscriptionRecord } from '../services/firestoreService';
import {
  REPLENISH_BENEFITS,
  REPLENISH_FREQUENCIES,
  SUBSCRIPTION_PLANS,
  SubscriptionPlanTemplate,
  computeReplenishTotal,
} from '../utils/intelligence';
import { computeNextReminderISO } from '../utils/rewards';
import { formatINR } from '../utils/economics';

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

  const handleConfirm = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaving(true);
    setSavedNotice(null);
    try {
      const sizeShort = selectedPlan.id === 'travel-10ml'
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

  const steps: { id: ReplenishStep; num: string; label: string }[] = [
    { id: 'plan', num: '01', label: 'Choose Plan' },
    { id: 'configure', num: '02', label: 'Fragrance & Frequency' },
    { id: 'confirm', num: '03', label: 'Confirm & Mandate' },
    { id: 'manage', num: '04', label: `Manage (${subscriptions.length})` },
  ];

  const chosenAddress = addresses.find((a) => a.id === selectedAddressId);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-10 space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-block rounded-lg bg-citrus px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
            SCENTORA Replenish · Optional Recurring Delivery
          </span>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-forest">
            Never run out of your everyday scent.
          </h1>
          <p className="mt-1.5 text-[14px] text-muted max-w-2xl">
            Save 5% with free standard delivery and total flexibility — pause, skip, switch
            fragrance, or cancel before any scheduled renewal. No live recurring mandate is charged during pre-launch.
          </p>
        </div>

        {discoveryProduct && (
          <button
            type="button"
            onClick={() => onQuickAdd(discoveryProduct)}
            className="shrink-0 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] font-medium text-forest hover:bg-mist transition-colors"
          >
            Try Discovery Set ({formatINR(discoveryProduct.price)})
          </button>
        )}
      </div>

      {/* Stepper */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-line pb-3">
        {steps.map((s) => {
          const active = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] transition-colors ${
                active
                  ? 'bg-forest font-medium text-white'
                  : 'border border-line bg-surface text-charcoal hover:border-forest/40'
              }`}
            >
              <span className={`font-mono text-[11px] ${active ? 'text-citrus' : 'text-sage-deep'}`}>
                {s.num}
              </span>
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-forest/25 bg-mist px-4 py-3 text-[13px] text-forest">
          {savedNotice}
        </div>
      )}

      {/* Step 1: Choose Your Replenish Plan */}
      {step === 'plan' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 grid gap-4 sm:grid-cols-3">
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
                  className={`flex flex-col rounded-xl border p-5 text-left transition-colors ${
                    active
                      ? 'border-forest bg-mist/65'
                      : 'border-line bg-surface hover:border-sage'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-serif text-2xl font-medium text-forest">
                      {plan.name}
                    </span>
                    {plan.id === 'edp-50ml' && (
                      <span className="rounded-md bg-citrus px-2 py-0.5 text-[10px] font-medium uppercase text-forest shrink-0">
                        Launch
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[12px] text-sage-deep">{plan.cadenceLabel}</p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-forest tabular-nums">
                      {formatINR(priceInfo.discountedTotal)}
                    </span>
                    <span className="text-[12px] text-subtle line-through tabular-nums">
                      {formatINR(plan.price)}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] text-muted leading-relaxed flex-1">
                    {plan.description}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-forest">
                    {active ? <Check className="h-3.5 w-3.5" /> : null}
                    {active ? 'Selected' : 'Choose size'}
                  </span>
                </button>
              );
            })}
          </div>

          <aside className="lg:col-span-4 rounded-xl border border-line bg-surface p-5 space-y-4">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Replenish benefits
            </h2>
            <ul className="space-y-2.5 text-[13px] text-charcoal">
              {REPLENISH_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-forest mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setStep('configure')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-[13px] font-medium text-white hover:bg-forest-hover"
            >
              <span>Select Fragrance & Frequency</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="text-[11px] text-subtle">
              Suggested 60 or 90-day cycle for 50 ml bottles; no lock-in or surprise charges.
            </p>
          </aside>
        </div>
      )}

      {/* Step 2: Select Fragrance & Frequency */}
      {step === 'configure' && (
        <div className="rounded-xl border border-line bg-surface p-5 sm:p-7 space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-forest">
                1. Fragrance choice
              </p>
              <div className="space-y-2">
                {FRAGRANCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScentChoice(opt.id)}
                    className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                      scentChoice === opt.id
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <div>
                      <p className="text-[14px] font-medium">{opt.label}</p>
                      <p className="text-[12px] text-muted">{opt.note}</p>
                    </div>
                    {scentChoice === opt.id && <Check className="h-4 w-4" />}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[13px] text-charcoal cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={switchEveryCycle}
                  onChange={(e) => setSwitchEveryCycle(e.target.checked)}
                  className="h-4 w-4 accent-[#263C32]"
                />
                <span>Allow switching fragrance before each upcoming delivery</span>
              </label>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-forest">
                  2. Delivery frequency
                </p>
                <div className="flex flex-wrap gap-2">
                  {REPLENISH_FREQUENCIES.map((days) => {
                    const active = frequencyDays === days;
                    const recommended = selectedPlan.id === 'edp-50ml' && (days === 60 || days === 90);
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          setFrequencyDays(days);
                          setStartDate(computeNextReminderISO(days));
                        }}
                        className={`rounded-xl border px-3.5 py-2 text-[13px] tabular-nums transition-colors ${
                          active
                            ? 'border-forest bg-forest font-medium text-white'
                            : 'border-line bg-ivory text-charcoal hover:border-forest/40'
                        }`}
                      >
                        {days} days{recommended ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-subtle">
                  ★ 60 and 90 days are default suggestions for a 50 ml bottle.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="text-[12px] text-muted block">
                  Quantity
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] text-charcoal tabular-nums"
                  >
                    <option value={1}>1 bottle</option>
                    <option value={2}>2 bottles</option>
                    <option value={3}>3 bottles</option>
                  </select>
                </label>

                <label className="text-[12px] text-muted block">
                  Next delivery date
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] text-charcoal"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <label className="text-[12px] text-muted block">
                  Delivery address
                  {addresses.length > 0 ? (
                    <select
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] text-charcoal"
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} — {a.city} ({a.pincode})
                        </option>
                      ))}
                      <option value="new">Choose another city / add at launch</option>
                    </select>
                  ) : (
                    <input
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      placeholder="e.g. Mumbai / New Delhi / Bengaluru"
                      className="mt-1 w-full rounded-xl border border-line bg-ivory px-3.5 py-2 text-[13px] text-charcoal"
                    />
                  )}
                </label>
                <label className="flex items-center gap-2 text-[12px] text-charcoal cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remindBeforeRenewal}
                    onChange={(e) => setRemindBeforeRenewal(e.target.checked)}
                    className="h-4 w-4 accent-[#263C32]"
                  />
                  <span>Send reminder before every scheduled renewal</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setStep('plan')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-[13px] text-charcoal hover:bg-mist"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setStep('confirm')}
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
            >
              <span>Review & Confirm ({formatINR(totals.discountedTotal)})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Confirm Subscription & Payment */}
      {step === 'confirm' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-3xl font-medium text-forest">
              Confirm your Replenish schedule
            </h2>
            <dl className="divide-y divide-line text-[13px]">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Plan & size</dt>
                <dd className="font-medium text-charcoal">
                  {selectedPlan.name} × {quantity}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Selected fragrance</dt>
                <dd className="font-medium text-charcoal uppercase">
                  {scentChoice}{switchEveryCycle ? ' (Switchable)' : ''}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Renewal frequency</dt>
                <dd className="font-medium text-charcoal tabular-nums">
                  Every {frequencyDays} days
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-forest" /> Next delivery date
                </dt>
                <dd className="font-medium text-forest tabular-nums">{startDate}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-forest" /> Delivery destination
                </dt>
                <dd className="font-medium text-charcoal">
                  {chosenAddress
                    ? `${chosenAddress.city} — ${chosenAddress.pincode}`
                    : customCity || 'Confirmed at launch'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Standard delivery</dt>
                <dd className="font-medium text-forest">Free</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-muted">Recurring discount (5%)</dt>
                <dd className="font-medium text-forest tabular-nums">
                  -{formatINR(totals.discountAmount)}
                </dd>
              </div>
              <div className="pt-3 flex justify-between gap-4 text-[16px]">
                <dt className="font-medium text-forest">Estimated renewal total</dt>
                <dd className="font-semibold text-forest tabular-nums">
                  {formatINR(totals.discountedTotal)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-line bg-mist/70 p-5 sm:p-6 space-y-4 self-start">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-5 w-5 text-forest shrink-0 mt-0.5" />
              <div>
                <h3 className="font-sans text-[15px] font-medium text-forest">
                  Payment mandate readiness
                </h3>
                <p className="mt-1 text-[12px] text-charcoal/85 leading-relaxed">
                  No card or UPI AutoPay mandate is charged during pre-launch. Before live release,
                  compliant India recurring-payment mandates (with pre-debit reminders and instant
                  cancel controls) will be enabled via an approved gateway.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirm()}
                className="w-full rounded-xl bg-forest px-5 py-3 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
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
                className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-[12px] text-charcoal hover:bg-ivory"
              >
                Edit frequency or scent
              </button>
            </div>
            <p className="text-[11px] text-subtle">
              Cancel, skip, or pause anytime inside &ldquo;Manage My Subscription&rdquo;.
            </p>
          </div>
        </div>
      )}

      {/* Step 4: Manage My Subscription */}
      {step === 'manage' && (
        <div className="space-y-4">
          {!isSignedIn ? (
            <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-3">
              <p className="font-serif text-2xl text-forest">Sign in to manage schedules</p>
              <p className="text-[13px] text-muted">
                Save your Replenish preferences privately to pause, skip, or cancel anytime.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white"
              >
                Sign in with Google
              </button>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-3">
              <Repeat className="h-6 w-6 mx-auto text-sage-deep" />
              <p className="font-serif text-2xl text-forest">No active Replenish schedules</p>
              <p className="text-[13px] text-muted">
                Start with a 50 ml AURA bottle on a 60 or 90-day flexible cycle.
              </p>
              <button
                type="button"
                onClick={() => setStep('plan')}
                className="rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white"
              >
                Choose Your Plan
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-line bg-surface p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[15px] text-forest">
                          {sub.planName}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-medium uppercase ${
                            sub.status === 'active'
                              ? 'bg-citrus text-forest'
                              : 'bg-mist text-muted'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-muted tabular-nums">
                        Every {sub.intervalDays} days · Est. {formatINR(sub.price)} (5% off · Free delivery)
                      </p>
                      <p className="mt-0.5 text-[12px] text-forest tabular-nums">
                        Next delivery: <strong>{sub.nextDeliveryDate}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                    <button
                      type="button"
                      onClick={() => void onToggleSubscription(sub)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest hover:bg-mist"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest hover:bg-mist"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip next</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveSubscription(sub.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] text-muted hover:text-red-700 hover:border-red-200 ml-auto"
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
