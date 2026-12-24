import { ArrowRight, RotateCcw, Bookmark, Gift } from 'lucide-react';
import {
  COLLECTIONS,
  HERO_IMAGE,
  StoreProduct,
  CollectionId,
} from '../data/catalog';
import { ProductRecommendation } from '../utils/recommendations';
import { AppView } from './Header';
import { ProductCard } from './ProductCard';
import { ResilientImage } from './ResilientImage';
import { formatINR } from '../utils/economics';

interface HomeViewProps {
  quizCompleted: boolean;
  recommendations: ProductRecommendation[];
  recentlyViewed: StoreProduct[];
  wishlistIds: Set<string>;
  onNavigate: (view: AppView) => void;
  onSelectCollection: (id: CollectionId) => void;
  onSelectProduct: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct) => void;
}

export function HomeView({
  quizCompleted,
  recommendations,
  recentlyViewed,
  wishlistIds,
  onNavigate,
  onSelectCollection,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
}: HomeViewProps) {
  const topPicks = recommendations.slice(0, 3);

  return (
    <div className="space-y-12 pb-8 sm:space-y-16">
      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 sm:pt-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6 space-y-5 min-w-0">
            <span className="inline-block rounded-lg bg-citrus px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
              India-First · Accessible Premium
            </span>

            <h1 className="font-serif text-[40px] sm:text-[52px] lg:text-[58px] font-medium leading-[1.03] tracking-[-0.01em] text-forest">
              Discover your everyday signature.
            </h1>

            <p className="max-w-lg text-[15px] leading-relaxed text-muted">
              Nature-inspired, transparent pricing — test our{' '}
              <span className="text-charcoal font-medium">₹499 Discovery Set</span>, launch{' '}
              <span className="text-charcoal font-medium">50 ml AURA EDP (₹1,699)</span>, and
              optional <span className="text-charcoal font-medium">SCENTORA Replenish</span>{' '}
              recurring deliveries (5% off).
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-3 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
              >
                <span>Ask SCENTORA AI</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('replenish')}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-[14px] font-medium text-forest hover:border-forest/40 transition-colors"
              >
                <span>Explore Replenish</span>
              </button>
            </div>

            <p className="text-[12px] text-subtle pt-1">
              Pre-launch concept edit: AI mood photography shown for layout testing only — replace
              with real bottle photography and final lab-tested notes before launch.
            </p>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line bg-mist">
              <ResilientImage
                src={HERO_IMAGE}
                alt="Clear glass perfume bottle beside fresh green bergamot peel in crisp morning sunlight"
                fallbackTitle="AURA"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <p className="mt-2 text-right text-[11px] text-subtle">
              Hero layout spec · 16:9 landscape (concept reference)
            </p>
          </div>
        </div>
      </section>

      {/* Personalised Recommendations Strip */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
              {quizCompleted ? 'Tailored for you' : 'Curated starting edit'}
            </p>
            <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-forest">
              {quizCompleted ? 'Picked for your scent profile' : 'Popular starting points'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(quizCompleted ? 'quiz' : 'shop')}
            className="text-[13px] font-medium text-forest underline underline-offset-4 hover:text-sage-deep"
          >
            {quizCompleted ? 'Retake quiz' : 'See all formats'}
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {topPicks.map((rec) => (
            <ProductCard
              key={rec.product.id}
              product={rec.product}
              isWishlisted={wishlistIds.has(rec.product.id)}
              matchScore={quizCompleted ? rec.matchScore : undefined}
              matchReason={quizCompleted ? rec.reasons[0] : undefined}
              onSelect={onSelectProduct}
              onToggleWishlist={onToggleWishlist}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* 3 Proposed Collections */}
      <section className="bg-mist/70 border-y border-line py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
              Three directions
            </p>
            <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-forest">
              Proposed AURA collection identities
            </h2>
            <p className="mt-2 text-[14px] text-muted">
              Select a direction to browse its formats. Individual formulas and notes
              will be tested and finalised before retail release.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {COLLECTIONS.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => onSelectCollection(col.id)}
                className="group flex flex-col min-w-0 overflow-hidden rounded-xl border border-line bg-surface text-left transition-colors hover:border-forest/40"
              >
                <div className="aspect-[3/3.6] w-full overflow-hidden bg-mist">
                  <ResilientImage
                    src={col.image}
                    alt={col.imageAlt}
                    fallbackTitle={col.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-serif text-2xl font-medium text-forest">
                      {col.index}. {col.name}
                    </span>
                    <ArrowRight className="h-4 w-4 text-sage-deep transition-transform group-hover:translate-x-1" />
                  </div>
                  <p className="mt-1 text-[12px] font-medium text-sage-deep">
                    {col.mood}
                  </p>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">
                    {col.summary}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Retention Quick Shortcuts */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-5 text-left hover:border-forest/40 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest">
              <Bookmark className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-sans text-[15px] font-medium text-forest">
                Fragrance Wardrobe
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Track bottles you own, are sampling, or plan to finish next.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-5 text-left hover:border-forest/40 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest">
              <RotateCcw className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-sans text-[15px] font-medium text-forest">
                Reorder & Restocks
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Repeat past orders in one tap and schedule gentle refill reminders.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-5 text-left hover:border-forest/40 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-citrus text-forest">
              <Gift className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-sans text-[15px] font-medium text-forest">
                SCENTORA Rewards
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Earn points on every ₹ spent and unlock instant checkout credits.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Recently Viewed Strip */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Recently viewed
            </h2>
            <span className="text-[12px] text-muted">Saved on this device</span>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {recentlyViewed.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item)}
                className="flex w-52 shrink-0 items-center gap-3 rounded-xl border border-line bg-surface p-2.5 text-left hover:border-forest/40 transition-colors"
              >
                <ResilientImage
                  src={item.image}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-lg object-cover bg-mist"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-charcoal">
                    {item.name}
                  </p>
                  <p className="text-[12px] font-semibold text-forest tabular-nums mt-0.5">
                    {formatINR(item.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
