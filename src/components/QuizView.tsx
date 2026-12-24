import { useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Check } from 'lucide-react';
import { IntensityLevel, OccasionType, ScentFamily, StoreProduct } from '../data/catalog';
import {
  CLIMATE_LABELS,
  ClimateMood,
  FAMILY_LABELS,
  FragranceProfileDraft,
  INTENSITY_LABELS,
  OCCASION_LABELS,
  ProductRecommendation,
  inferTopCollection,
} from '../utils/recommendations';
import { ProductCard } from './ProductCard';

interface QuizViewProps {
  initialProfile: FragranceProfileDraft;
  quizCompleted: boolean;
  recommendations: ProductRecommendation[];
  wishlistIds: Set<string>;
  onCompleteQuiz: (draft: FragranceProfileDraft) => Promise<void>;
  onSelectProduct: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct) => void;
}

const TOTAL_STEPS = 5;

export function QuizView({
  initialProfile,
  quizCompleted,
  recommendations,
  wishlistIds,
  onCompleteQuiz,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
}: QuizViewProps) {
  const [showResults, setShowResults] = useState(quizCompleted);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<FragranceProfileDraft>(initialProfile);
  const [saving, setSaving] = useState(false);

  const toggleFamily = (fam: ScentFamily) => {
    setDraft((prev) => {
      const exists = prev.preferredFamilies.includes(fam);
      if (exists && prev.preferredFamilies.length === 1) return prev;
      return {
        ...prev,
        preferredFamilies: exists
          ? prev.preferredFamilies.filter((f) => f !== fam)
          : [...prev.preferredFamilies, fam].slice(0, 3),
      };
    });
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onCompleteQuiz(draft);
      setShowResults(true);
    } finally {
      setSaving(false);
    }
  };

  if (showResults) {
    const topCol = inferTopCollection(draft);
    const ranked = recommendations.slice(0, 6);

    return (
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12 space-y-8">
        <div className="rounded-2xl border border-line bg-mist/75 p-6 sm:p-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-block rounded-lg bg-citrus px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
              Personalised matches
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-forest">
              Your closest direction is {topCol.toUpperCase()}
            </h1>
            <p className="text-[14px] text-muted leading-relaxed">
              Based on{' '}
              <span className="font-medium text-charcoal">
                {draft.preferredFamilies.map((f) => FAMILY_LABELS[f]).join(', ')}
              </span>{' '}
              notes,{' '}
              <span className="font-medium text-charcoal">
                {INTENSITY_LABELS[draft.preferredIntensity].toLowerCase()}
              </span>{' '}
              intensity, and{' '}
              <span className="font-medium text-charcoal">
                {OCCASION_LABELS[draft.preferredOccasion].toLowerCase()}
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setShowResults(false);
            }}
            className="inline-flex items-center gap-2 self-start md:self-auto rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] font-medium text-forest hover:border-forest/40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retake quiz</span>
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((rec) => (
            <div key={rec.product.id} className="flex flex-col gap-2">
              <ProductCard
                product={rec.product}
                isWishlisted={wishlistIds.has(rec.product.id)}
                matchScore={rec.matchScore}
                matchReason={rec.reasons[0]}
                onSelect={onSelectProduct}
                onToggleWishlist={onToggleWishlist}
                onQuickAdd={onQuickAdd}
              />
              <div className="px-1 text-[12px] text-muted space-y-0.5">
                {rec.reasons.slice(1).map((r) => (
                  <p key={r}>· {r}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-14">
      <div className="mb-6 flex items-center justify-between text-[12px] text-muted">
        <span className="uppercase tracking-[0.14em] text-sage-deep font-medium">
          Scent Finder Quiz
        </span>
        <span className="tabular-nums">
          Step {step} of {TOTAL_STEPS}
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-mist overflow-hidden mb-8">
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
        />
      </div>

      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-forest">
              Which scent families pull you in?
            </h1>
            <p className="text-[14px] text-muted">Choose up to three families you enjoy wearing.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {(Object.keys(FAMILY_LABELS) as ScentFamily[]).map((fam) => {
                const selected = draft.preferredFamilies.includes(fam);
                return (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => toggleFamily(fam)}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left text-[14px] font-medium transition-colors ${
                      selected
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <span>{FAMILY_LABELS[fam]}</span>
                    {selected && <Check className="h-4 w-4 text-forest" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-forest">
              How strong should your scent feel?
            </h1>
            <p className="text-[14px] text-muted">Pick the presence you prefer on skin.</p>
            <div className="grid gap-3 pt-2">
              {(Object.keys(INTENSITY_LABELS) as IntensityLevel[]).map((level) => {
                const selected = draft.preferredIntensity === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, preferredIntensity: level }))}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <div>
                      <p className="text-[15px] font-medium">{INTENSITY_LABELS[level]}</p>
                      <p className="text-[12px] text-muted mt-0.5">
                        {level === 'soft' && 'Gentle trail noticed up close.'}
                        {level === 'moderate' && 'Clear, balanced presence through the day.'}
                        {level === 'bold' && 'Rich projection built for evening wear.'}
                      </p>
                    </div>
                    {selected && <Check className="h-4.5 w-4.5 text-forest" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-forest">
              When will you reach for it most?
            </h1>
            <p className="text-[14px] text-muted">Choose the main moment in your week.</p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              {(Object.keys(OCCASION_LABELS) as OccasionType[]).map((occ) => {
                const selected = draft.preferredOccasion === occ;
                return (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, preferredOccasion: occ }))}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left text-[14px] font-medium transition-colors ${
                      selected
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <span>{OCCASION_LABELS[occ]}</span>
                    {selected && <Check className="h-4 w-4 text-forest" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-forest">
              Which atmosphere feels most like you?
            </h1>
            <p className="text-[14px] text-muted">Fragrance shifts gently with weather and light.</p>
            <div className="grid gap-3 pt-2">
              {(Object.keys(CLIMATE_LABELS) as ClimateMood[]).map((clim) => {
                const selected = draft.preferredClimate === clim;
                return (
                  <button
                    key={clim}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, preferredClimate: clim }))}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left text-[14px] font-medium transition-colors ${
                      selected
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <span>{CLIMATE_LABELS[clim]}</span>
                    {selected && <Check className="h-4 w-4 text-forest" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-forest">
              Which format suits you right now?
            </h1>
            <p className="text-[14px] text-muted">We will rank matches without hiding alternatives.</p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              {[
                { id: 'Any', note: 'Show best overall matches' },
                { id: 'Discovery Kit', note: '4 × 2 ml vials · ₹499' },
                { id: 'Travel Perfume', note: '10 ml travel spray · ₹399–499' },
                { id: 'Signature Perfume', note: '2 ml sample or 10 ml · from ₹179' },
                { id: 'Premium Perfume', note: '50 ml EDP launch · ₹1,699 (100 ml ₹2,699)' },
                { id: 'Luxury Gift Box', note: 'Gift set duo · ₹2,999–3,499' },
              ].map((fmt) => {
                const selected = draft.preferredFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, preferredFormat: fmt.id }))}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-forest bg-mist text-forest'
                        : 'border-line bg-ivory text-charcoal hover:border-sage'
                    }`}
                  >
                    <p className="text-[14px] font-medium">{fmt.id}</p>
                    <p className="text-[12px] text-muted mt-0.5">{fmt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line pt-5">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-[13px] font-medium text-charcoal hover:border-forest/40 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
            >
              <span>{saving ? 'Matching...' : 'See my recommendations'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
