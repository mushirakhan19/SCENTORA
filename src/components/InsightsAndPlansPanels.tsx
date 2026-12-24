import { useState } from 'react';
import { BarChart3, Repeat, Pause, Play, Trash2 } from 'lucide-react';
import { StoreProduct } from '../data/catalog';
import { formatINR } from '../utils/economics';
import {
  CustomerInsightsSummary,
  SUBSCRIPTION_PLANS,
  SubscriptionPlanTemplate,
} from '../utils/intelligence';
import { SubscriptionRecord } from '../services/firestoreService';

// ---------- 7. Smart Fragrance Insights ----------
export function SmartInsightsPanel({ insights }: { insights: CustomerInsightsSummary }) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-mist/75 p-5 sm:p-6 flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-sage-deep">
            Live from your profile, wardrobe & orders
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
            Smart Fragrance Insights
          </h2>
          <p className="text-[13px] text-charcoal max-w-2xl leading-relaxed">
            {insights.preferenceSummary}
          </p>
        </div>
        <BarChart3 className="h-5 w-5 shrink-0 text-forest" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Active orders', value: String(insights.totalOrders) },
          { label: 'Total spend', value: formatINR(insights.totalSpend) },
          { label: 'Wardrobe bottles', value: String(insights.wardrobeCount) },
          { label: 'Nearing refill', value: String(insights.lowBottlesCount) },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-line bg-surface p-5">
            <p className="text-[12px] text-muted">{card.label}</p>
            <p className="mt-1.5 font-serif text-3xl font-medium text-forest tabular-nums">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5 space-y-3.5">
          <h3 className="font-serif text-2xl font-medium text-forest">
            Scent family affinity
          </h3>
          {insights.familyShares.map((item) => (
            <div key={item.family} className="space-y-1">
              <div className="flex justify-between text-[12px]">
                <span className="capitalize font-medium text-charcoal">{item.family}</span>
                <span className="tabular-nums text-muted">{item.percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-mist overflow-hidden">
                <div
                  className="h-full rounded-full bg-forest transition-all"
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 space-y-3.5">
          <h3 className="font-serif text-2xl font-medium text-forest">
            Collection direction balance
          </h3>
          {insights.collectionShares.map((item) => (
            <div key={item.collectionId} className="space-y-1">
              <div className="flex justify-between text-[12px]">
                <span className="uppercase font-medium text-charcoal">
                  {item.collectionId}
                </span>
                <span className="tabular-nums text-muted">{item.percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-mist overflow-hidden">
                <div
                  className="h-full rounded-full bg-sage-deep transition-all"
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </div>
          ))}
          <p className="text-[11px] text-subtle pt-1">
            Calculated deterministically from your own quiz answers, wishlist saves, wardrobe entries, and order history.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- 8. Smart Discovery & Subscription ----------
export function DiscoverySubscriptionPanel({
  isSignedIn,
  dominantCollection,
  subscriptions,
  products,
  onSignIn,
  onStartSubscription,
  onToggleSubscription,
  onRemoveSubscription,
  onQuickAdd,
}: {
  isSignedIn: boolean;
  dominantCollection: string;
  subscriptions: SubscriptionRecord[];
  products: StoreProduct[];
  onSignIn: () => void;
  onStartSubscription: (plan: SubscriptionPlanTemplate, intervalDays: number) => Promise<void>;
  onToggleSubscription: (sub: SubscriptionRecord) => Promise<void>;
  onRemoveSubscription: (id: string) => Promise<void>;
  onQuickAdd: (p: StoreProduct) => void;
}) {
  const [intervalByPlan, setIntervalByPlan] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const discoveryProduct = products.find((p) => p.id === 'discovery-kit-trio');

  const handleSubscribe = async (plan: SubscriptionPlanTemplate) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setBusyId(plan.id);
    try {
      await onStartSubscription(plan, intervalByPlan[plan.id] ?? plan.defaultIntervalDays);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <span className="inline-block rounded-lg bg-citrus px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
            Discovery & replenishment
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
            Smart Discovery & Recurring Plans
          </h2>
          <p className="text-[13px] text-muted">
            {dominantCollection !== 'none'
              ? `Tailored around your ${dominantCollection.toUpperCase()} leaning — save optional recurring delivery schedules without any payment charge today.`
              : 'Preview upcoming recurring delivery cadences. No card or automatic payment is collected during pre-launch.'}
          </p>
        </div>
        {discoveryProduct && (
          <button
            type="button"
            onClick={() => onQuickAdd(discoveryProduct)}
            className="shrink-0 rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
          >
            Add Discovery Kit ({formatINR(discoveryProduct.price)})
          </button>
        )}
      </div>

      {/* Active Plans */}
      {subscriptions.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-serif text-2xl font-medium text-forest">
            Your saved schedules
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-forest/25 bg-mist/60 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Repeat className="h-3.5 w-3.5 text-forest" />
                    <p className="text-[14px] font-medium text-forest">{sub.planName}</p>
                    <span className="rounded-md bg-surface px-2 py-0.5 text-[10px] uppercase font-medium text-forest">
                      {sub.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-muted mt-1 tabular-nums">
                    Every {sub.intervalDays} days · Est. {formatINR(sub.price)} · Next: {sub.nextDeliveryDate}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onToggleSubscription(sub)}
                    aria-label={sub.status === 'active' ? 'Pause plan' : 'Resume plan'}
                    className="rounded-lg border border-line bg-surface p-2 text-forest hover:bg-ivory"
                  >
                    {sub.status === 'active' ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemoveSubscription(sub.id)}
                    aria-label="Remove plan"
                    className="rounded-lg border border-line bg-surface p-2 text-muted hover:text-forest"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Plan Templates */}
      <div className="grid gap-4 sm:grid-cols-2">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const exists = subscriptions.some((s) => s.planId === plan.id);
          return (
            <div
              key={plan.id}
              className="flex flex-col rounded-xl border border-line bg-surface p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-sans text-[16px] font-medium text-forest">{plan.name}</h3>
                <span className="text-[15px] font-semibold text-forest tabular-nums">
                  {formatINR(plan.price)}
                </span>
              </div>
              <p className="text-[13px] text-muted flex-1">{plan.description}</p>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
                <select
                  value={intervalByPlan[plan.id] ?? plan.defaultIntervalDays}
                  onChange={(e) =>
                    setIntervalByPlan((prev) => ({
                      ...prev,
                      [plan.id]: Number(e.target.value),
                    }))
                  }
                  aria-label={`Cadence for ${plan.name}`}
                  className="rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] text-charcoal"
                >
                  <option value={30}>Every 30 days</option>
                  <option value={45}>Every 45 days</option>
                  <option value={60}>Every 60 days</option>
                  <option value={90}>Every 90 days</option>
                </select>

                <button
                  type="button"
                  disabled={busyId === plan.id}
                  onClick={() => void handleSubscribe(plan)}
                  className="rounded-xl bg-forest px-4 py-2 text-[12px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
                >
                  {!isSignedIn
                    ? 'Sign in to save'
                    : busyId === plan.id
                    ? 'Saving...'
                    : exists
                    ? 'Update schedule'
                    : 'Save preference'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-subtle">
        Pre-launch note: Recurring plans store your delivery preference only — no live payment subscription is charged until final launch checkout integration is enabled.
      </p>
    </div>
  );
}
