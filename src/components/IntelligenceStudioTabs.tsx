import { useState } from 'react';
import { Sparkles, Layers, Calendar, Gift, Plus, AlertCircle } from 'lucide-react';
import { StoreProduct } from '../data/catalog';
import { formatINR } from '../utils/economics';
import { OCCASION_PRESETS } from '../utils/intelligence';
import {
  AiGiftResponse,
  AiLayeringResponse,
  AiOccasionResponse,
  AiSmartMatchResponse,
  requestGiftFinder,
  requestLayeringPlan,
  requestOccasionPlan,
  requestSmartMatch,
} from '../services/aiClient';
import { AiLogMode } from '../services/firestoreService';
import { ResilientImage } from './ResilientImage';

interface CommonToolProps {
  products: StoreProduct[];
  profileContext: Record<string, unknown> | null;
  onSelectProduct: (p: StoreProduct) => void;
  onQuickAdd: (p: StoreProduct) => void;
  onLogAi: (mode: AiLogMode, promptPreview: string, ids: string[]) => void;
}

function InlineMiniCard({
  product,
  badge,
  note,
  onSelect,
  onAdd,
}: {
  product: StoreProduct;
  badge?: string;
  note?: string;
  onSelect: (p: StoreProduct) => void;
  onAdd: (p: StoreProduct) => void;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface p-3.5">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-mist"
      >
        <ResilientImage
          src={product.image}
          alt={product.name}
          className="h-full w-full object-cover"
        />
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
            {product.collectionId} · {product.sizeMl}
          </span>
          {badge && (
            <span className="rounded-md bg-citrus px-2 py-0.5 text-[11px] font-medium text-forest tabular-nums">
              {badge}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left block truncate text-[14px] font-medium text-charcoal hover:text-forest"
        >
          {product.name}
        </button>
        {note && <p className="text-[12px] text-muted leading-snug">{note}</p>}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[13px] font-semibold text-forest tabular-nums">
            {formatINR(product.price)}
          </span>
          <button
            type="button"
            onClick={() => onAdd(product)}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-ivory px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest hover:text-white hover:border-forest transition-colors"
          >
            <Plus className="h-3 w-3" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 3. Smart Scent Match ----------
export function SmartMatchPanel({
  products,
  profileContext,
  onSelectProduct,
  onQuickAdd,
  onLogAi,
}: CommonToolProps) {
  const [moodNote, setMoodNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiSmartMatchResponse | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await requestSmartMatch({ moodNote, products, profileContext });
      setResult(res);
      onLogAi(
        'smart-match',
        moodNote || 'Profile smart scent match',
        res.matches.map((m) => m.productId)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run Smart Scent Match.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleRun}
        className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
              Smart Scent Match
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Combines your scent profile with today&apos;s mood and ranks only verified SCENTORA catalog items.
            </p>
          </div>
          <Sparkles className="h-5 w-5 shrink-0 text-sage-deep" />
        </div>

        <label className="block text-[12px] text-muted">
          Optional mood, weather, or vibe note
          <input
            value={moodNote}
            onChange={(e) => setMoodNote(e.target.value)}
            placeholder="e.g. Humid monsoon commute, subtle calm scent for a studio day"
            className="mt-1.5 w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[14px] text-charcoal placeholder:text-subtle focus:border-forest focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
        >
          <span>{loading ? 'Analysing verified catalog...' : 'Generate smart match'}</span>
        </button>

        {error && (
          <p className="flex items-center gap-2 text-[12px] text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}
      </form>

      {result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-mist/70 p-4 text-[13px] text-forest">
            {result.overallSummary}
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {result.matches.map((m) => {
              const p = products.find((item) => item.id === m.productId);
              if (!p) return null;
              return (
                <div
                  key={m.productId}
                  className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-citrus px-2 py-0.5 text-[11px] font-medium text-forest tabular-nums">
                      {m.matchScore}% AI match
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                      {p.collectionId}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ResilientImage
                      src={p.image}
                      alt={p.name}
                      className="h-16 w-14 shrink-0 rounded-lg object-cover bg-mist"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(p)}
                        className="text-left text-[15px] font-medium text-forest hover:underline"
                      >
                        {p.name}
                      </button>
                      <p className="text-[12px] text-sage-deep">{m.noteDirection}</p>
                    </div>
                  </div>
                  <p className="text-[12px] text-muted leading-relaxed flex-1">{m.whyItFits}</p>
                  <div className="flex items-center justify-between border-t border-line pt-2.5">
                    <span className="text-[14px] font-semibold text-forest tabular-nums">
                      {formatINR(p.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-[11px] font-medium text-white"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-subtle">{result.disclaimer}</p>
        </div>
      )}
    </div>
  );
}

// ---------- 4. Fragrance Layering Studio ----------
export function LayeringStudioPanel({
  products,
  onSelectProduct,
  onQuickAdd,
  onLogAi,
}: CommonToolProps) {
  const active = products.filter((p) => p.isActive);
  const [primaryId, setPrimaryId] = useState(active[0]?.id ?? '');
  const [secondaryId, setSecondaryId] = useState(active[2]?.id ?? active[1]?.id ?? '');
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiLayeringResponse | null>(null);

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await requestLayeringPlan({
        primaryId,
        secondaryId,
        goal,
        products: active,
      });
      setResult(res);
      onLogAi('layering', goal || `${primaryId} + ${secondaryId}`, [
        res.primaryId,
        res.secondaryId,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build layering guide.');
    } finally {
      setLoading(false);
    }
  };

  const p1 = result ? active.find((p) => p.id === result.primaryId) : null;
  const p2 = result ? active.find((p) => p.id === result.secondaryId) : null;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handlePlan}
        className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
              Fragrance Layering Studio
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Pair two verified SCENTORA directions to see base-to-top layering order and wear setting.
            </p>
          </div>
          <Layers className="h-5 w-5 shrink-0 text-sage-deep" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[12px] text-muted">
            Base layer (first spray)
            <select
              value={primaryId}
              onChange={(e) => setPrimaryId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] text-charcoal"
            >
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.collectionId.toUpperCase()} · {p.sizeMl})
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] text-muted">
            Top layer (second spray)
            <select
              value={secondaryId}
              onChange={(e) => setSecondaryId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] text-charcoal"
            >
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.collectionId.toUpperCase()} · {p.sizeMl})
                </option>
              ))}
            </select>
          </label>
        </div>

        <input
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="Optional layering goal (e.g. Fresh office start transitioning into dinner)"
          className="w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px] text-charcoal placeholder:text-subtle"
        />

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
        >
          {loading ? 'Composing pairing...' : 'Get layering guide'}
        </button>

        {error && <p className="text-[12px] text-red-700">{error}</p>}
      </form>

      {result && (
        <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-sage-deep">
              Combined scent profile
            </span>
            <p className="mt-1 text-[14px] text-charcoal leading-relaxed">
              {result.combinedProfile}
            </p>
            <p className="mt-1.5 text-[12px] text-forest">
              Best for: <span className="font-medium">{result.bestFor}</span>
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {p1 && (
              <InlineMiniCard
                product={p1}
                badge="Step 1 · Base"
                onSelect={onSelectProduct}
                onAdd={onQuickAdd}
              />
            )}
            {p2 && (
              <InlineMiniCard
                product={p2}
                badge="Step 2 · Top"
                onSelect={onSelectProduct}
                onAdd={onQuickAdd}
              />
            )}
          </div>

          <div className="rounded-xl bg-mist/70 border border-line p-4 space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
              Application order
            </p>
            {result.orderSteps.map((step, i) => (
              <p key={i} className="text-[13px] text-charcoal">
                {i + 1}. {step}
              </p>
            ))}
          </div>

          <p className="text-[11px] text-subtle">{result.safetyNote}</p>
        </div>
      )}
    </div>
  );
}

// ---------- 5. Occasion-Based Fragrance Planner ----------
export function OccasionPlannerPanel({
  products,
  onSelectProduct,
  onQuickAdd,
  onLogAi,
}: CommonToolProps) {
  const [selected, setSelected] = useState(OCCASION_PRESETS[0].id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiOccasionResponse | null>(null);

  const preset = OCCASION_PRESETS.find((o) => o.id === selected) ?? OCCASION_PRESETS[0];

  const handlePlan = async (targetLabel: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestOccasionPlan({ occasion: targetLabel, products });
      setResult(res);
      onLogAi('occasion', targetLabel, [res.primaryId, res.backupId]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load occasion plan.');
    } finally {
      setLoading(false);
    }
  };

  const primary = result ? products.find((p) => p.id === result.primaryId) : null;
  const backup = result ? products.find((p) => p.id === result.backupId) : null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
              Occasion-Based Planner
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Choose a setting and generate a primary bottle plus a portable carry-along suggestion.
            </p>
          </div>
          <Calendar className="h-5 w-5 shrink-0 text-sage-deep" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OCCASION_PRESETS.map((occ) => {
            const active = selected === occ.id;
            return (
              <button
                key={occ.id}
                type="button"
                onClick={() => {
                  setSelected(occ.id);
                  void handlePlan(occ.label);
                }}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-forest bg-mist text-forest'
                    : 'border-line bg-ivory text-charcoal hover:border-sage'
                }`}
              >
                <p className="text-[14px] font-medium">{occ.label}</p>
                <p className="mt-1 text-[12px] text-muted">{occ.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[12px] text-muted">
            Selected: <strong className="text-forest">{preset.label}</strong>
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handlePlan(preset.label)}
            className="rounded-xl bg-forest px-4 py-2 text-[12px] font-medium text-white disabled:opacity-60"
          >
            {loading ? 'Planning...' : 'Ask AI planner'}
          </button>
        </div>

        {error && <p className="text-[12px] text-red-700">{error}</p>}
      </div>

      {result && (
        <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <h3 className="font-serif text-2xl text-forest">{result.occasion}</h3>
          <p className="text-[13px] text-charcoal leading-relaxed">{result.reason}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {primary && (
              <InlineMiniCard
                product={primary}
                badge="Primary"
                onSelect={onSelectProduct}
                onAdd={onQuickAdd}
              />
            )}
            {backup && (
              <InlineMiniCard
                product={backup}
                badge="Carry / Backup"
                onSelect={onSelectProduct}
                onAdd={onQuickAdd}
              />
            )}
          </div>
          <p className="rounded-xl bg-mist/60 px-4 py-3 text-[12px] text-forest">
            Wear tip: {result.wearTip}
          </p>
        </div>
      )}
    </div>
  );
}

// ---------- 6. AI Gift Finder ----------
export function GiftFinderPanel({
  products,
  onSelectProduct,
  onQuickAdd,
  onLogAi,
}: CommonToolProps) {
  const [maxBudget, setMaxBudget] = useState(2500);
  const [occasion, setOccasion] = useState('Birthday');
  const [recipientStyle, setRecipientStyle] = useState('Calm, minimal, likes fresh linen scents');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiGiftResponse | null>(null);

  const handleFind = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await requestGiftFinder({
        maxBudget,
        occasion,
        recipientStyle,
        products,
      });
      setResult(res);
      onLogAi('gift', `${occasion} under ₹${maxBudget}`, res.recommendedIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch gift recommendations.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFind}
        className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-forest">
              AI Gift Finder
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Server filters the catalog strictly inside your ₹ budget before asking AI to curate the pairing.
            </p>
          </div>
          <Gift className="h-5 w-5 shrink-0 text-sage-deep" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-[12px] text-muted space-y-2 block">
            <div className="flex justify-between">
              <span>Maximum budget</span>
              <span className="font-semibold text-forest tabular-nums">{formatINR(maxBudget)}</span>
            </div>
            <input
              type="range"
              min={649}
              max={4000}
              step={50}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="sheet-slider"
            />
          </label>
          <label className="text-[12px] text-muted block">
            Occasion
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] text-charcoal"
            >
              <option>Birthday</option>
              <option>Anniversary</option>
              <option>Wedding / Festive</option>
              <option>Thank You Gift</option>
              <option>Graduation / New Job</option>
            </select>
          </label>
        </div>

        <label className="block text-[12px] text-muted">
          Recipient personality or taste
          <input
            value={recipientStyle}
            onChange={(e) => setRecipientStyle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px] text-charcoal"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
        >
          {loading ? 'Curating within budget...' : 'Find gift ideas'}
        </button>

        {error && <p className="text-[12px] text-red-700">{error}</p>}
      </form>

      {result && (
        <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <p className="text-[13px] text-charcoal leading-relaxed">{result.rationale}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {result.recommendedIds.map((id) => {
              const p = products.find((item) => item.id === id);
              if (!p) return null;
              return (
                <InlineMiniCard
                  key={id}
                  product={p}
                  badge={`Under ${formatINR(result.maxBudget)}`}
                  onSelect={onSelectProduct}
                  onAdd={onQuickAdd}
                />
              );
            })}
          </div>
          <div className="rounded-xl border border-line bg-mist/70 p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
              Suggested handwritten card note
            </p>
            <p className="mt-1 font-serif text-xl italic text-forest">&ldquo;{result.cardNote}&rdquo;</p>
          </div>
        </div>
      )}
    </div>
  );
}
