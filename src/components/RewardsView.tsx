import { useState } from 'react';
import { Gift, Copy, Check } from 'lucide-react';
import {
  REWARD_CATALOG,
  RewardCoupon,
  RewardOption,
  getLoyaltyTier,
} from '../utils/rewards';
import { RewardEventRecord } from '../services/firestoreService';

interface RewardsViewProps {
  isSignedIn: boolean;
  pointsBalance: number;
  rewardEvents: RewardEventRecord[];
  ownedCoupons: RewardCoupon[];
  onSignIn: () => void;
  onRedeem: (option: RewardOption) => Promise<void>;
}

export function RewardsView({
  isSignedIn,
  pointsBalance,
  rewardEvents,
  ownedCoupons,
  onSignIn,
  onRedeem,
}: RewardsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const tier = getLoyaltyTier(pointsBalance);
  const progressPct = tier.nextTierPoints
    ? Math.min(100, Math.round((pointsBalance / tier.nextTierPoints) * 100))
    : 100;

  const handleCopy = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleRedeem = async (option: RewardOption) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setBusyId(option.id);
    try {
      await onRedeem(option);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12 space-y-8">
      {/* Balance Banner */}
      <div className="rounded-2xl bg-forest text-white p-6 sm:p-9 grid gap-6 md:grid-cols-12 md:items-center">
        <div className="md:col-span-7 space-y-3">
          <span className="inline-block rounded-lg bg-citrus px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
            SCENTORA Rewards · {tier.name} tier
          </span>
          <div className="flex items-baseline gap-3">
            <h1 className="font-serif text-5xl sm:text-6xl font-medium text-white tabular-nums leading-none">
              {pointsBalance}
            </h1>
            <span className="text-[15px] text-white/80">points available</span>
          </div>
          <p className="text-[13px] text-white/80 max-w-md">{tier.perk}</p>
        </div>

        <div className="md:col-span-5 space-y-2.5 rounded-xl bg-white/10 p-5 border border-white/15">
          <div className="flex items-center justify-between text-[12px] text-white/85">
            <span>{tier.name} progress</span>
            <span className="tabular-nums">
              {tier.nextTierPoints ? `${pointsBalance} / ${tier.nextTierPoints} pts` : 'Top tier'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-citrus transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[12px] text-white/75 pt-1">
            Earn 1 pt for every ₹10 ordered, +50 welcome points on sign-in, and +25 when completing the quiz.
          </p>
        </div>
      </div>

      {/* Active Codes */}
      {ownedCoupons.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-serif text-2xl font-medium text-forest">
            Your active checkout codes
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ownedCoupons.map((c) => (
              <div
                key={c.code}
                className="flex items-center justify-between rounded-xl border border-forest/30 bg-mist/70 p-4"
              >
                <div>
                  <p className="font-mono text-[14px] font-semibold text-forest">{c.code}</p>
                  <p className="text-[12px] text-muted">{c.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(c.code)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-forest"
                >
                  {copiedCode === c.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode === c.code ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Redeem Cards */}
      <div className="space-y-4">
        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
          Redeem your points
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {REWARD_CATALOG.map((option) => {
            const affordable = isSignedIn && pointsBalance >= option.pointsCost;
            return (
              <div
                key={option.id}
                className="flex flex-col rounded-xl border border-line bg-surface p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-mist text-forest">
                    <Gift className="h-4 w-4" />
                  </div>
                  <span className="text-[12px] font-semibold text-forest tabular-nums">
                    {option.pointsCost} pts
                  </span>
                </div>
                <h3 className="font-sans text-[16px] font-medium text-forest">
                  {option.title}
                </h3>
                <p className="text-[13px] text-muted flex-1">{option.description}</p>
                <button
                  type="button"
                  disabled={isSignedIn && (!affordable || busyId === option.id)}
                  onClick={() => handleRedeem(option)}
                  className="w-full rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-45"
                >
                  {!isSignedIn
                    ? 'Sign in to redeem'
                    : busyId === option.id
                    ? 'Generating code...'
                    : affordable
                    ? 'Redeem code'
                    : `Need ${option.pointsCost - pointsBalance} more pts`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* History */}
      <div className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-forest">
          Points history
        </h2>
        {rewardEvents.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-6 text-[13px] text-muted">
            {isSignedIn
              ? 'Your points ledger will update automatically as you shop and complete quizzes.'
              : 'Sign in with Google to activate your SCENTORA Rewards ledger.'}
          </div>
        ) : (
          <div className="divide-y divide-line rounded-xl border border-line bg-surface">
            {rewardEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 text-[13px]"
              >
                <div>
                  <p className="font-medium text-charcoal">{ev.title}</p>
                  <p className="text-[11px] text-subtle">
                    {ev.createdAtText}
                    {ev.code ? ` · Code ${ev.code}` : ''}
                  </p>
                </div>
                <span
                  className={`font-semibold tabular-nums ${
                    ev.delta >= 0 ? 'text-forest' : 'text-muted'
                  }`}
                >
                  {ev.delta >= 0 ? `+${ev.delta}` : ev.delta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
