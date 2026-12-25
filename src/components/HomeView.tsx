import { ArrowRight, Repeat, Sparkles, Gift } from 'lucide-react';
import {
  COLLECTIONS,
  HERO_IMAGE,
  EDITORIAL_BANNER_IMAGE,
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
  const topPicks = recommendations.slice(0, 4);

  return (
    <div className="space-y-8 sm:space-y-14 pb-10">
      {/* Screen 1 Editorial Hero — Full-bleed botanical card on mobile, wide cinematic split on desktop */}
      <section className="mx-auto max-w-6xl sm:px-6 lg:px-8 sm:pt-6">
        <div className="relative overflow-hidden sm:rounded-3xl border-b sm:border border-line/70 bg-cream">
          <div className="relative aspect-[4/3.4] sm:aspect-[16/9] lg:aspect-[16/7.5] w-full overflow-hidden bg-mist">
            <ResilientImage
              src={HERO_IMAGE}
              alt="Clear glass perfume bottle beside fresh green bergamot peel in crisp morning sunlight"
              fallbackTitle="SCENTORA"
              className="h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#f6f4ec] via-transparent to-transparent sm:bg-gradient-to-r sm:from-[#f6f4ec]/95 sm:via-[#f6f4ec]/75 sm:to-transparent"
              aria-hidden="true"
            />
          </div>

          <div className="relative -mt-10 bg-gradient-to-b from-[#f6f4ec]/90 to-[#f6f4ec] px-5 pt-2 pb-7 sm:mt-0 sm:bg-none sm:absolute sm:inset-y-0 sm:left-0 sm:flex sm:w-[56%] sm:flex-col sm:justify-center sm:p-10 lg:p-14">
            <p className="text-[12px] font-medium text-sage-deep mb-1.5">
              India-First · Accessible Premium
            </p>

            <h1 className="font-serif text-[38px] sm:text-[48px] lg:text-[58px] font-medium leading-[1.03] tracking-[-0.01em] text-forest">
              Discover Your Everyday Signature.
            </h1>

            <p className="mt-2.5 text-[14px] sm:text-[15px] text-charcoal/85 max-w-md">
              Fresh fragrances inspired by nature — Discovery Set at ₹499 and 50 ml AURA EDP at ₹1,699.
            </p>

            <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-forest px-7 py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors active:scale-[0.98]"
              >
                <span>Explore AURA</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface/90 px-6 py-3 text-[14px] font-medium text-forest hover:bg-surface transition-colors"
              >
                <Sparkles className="h-4 w-4" />
                <span>Ask AI Studio</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* The AURA Collection — 2-col on mobile matching reference, 3-col on desktop */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-5 sm:mb-8">
          <h2 className="font-serif text-[28px] sm:text-4xl font-medium text-forest">
            The AURA Collection
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Fresh · Clean · Energetic — three proposed identities
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
          {COLLECTIONS.map((col, idx) => (
            <button
              key={col.id}
              type="button"
              onClick={() => onSelectCollection(col.id)}
              className={`group flex flex-col min-w-0 overflow-hidden rounded-2xl border border-line/80 bg-surface text-left soft-card transition-transform duration-200 hover:-translate-y-0.5 ${
                idx === 2 ? 'col-span-2 md:col-span-1' : ''
              }`}
            >
              <div
                className={`w-full overflow-hidden bg-mist ${
                  idx === 2 ? 'aspect-[16/9] md:aspect-[4/4.3]' : 'aspect-[4/4.3]'
                }`}
              >
                <ResilientImage
                  src={col.image}
                  alt={col.imageAlt}
                  fallbackTitle={col.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 flex-col p-3.5 sm:p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-[20px] sm:text-2xl font-medium text-forest">
                    {col.index}. {col.name}
                  </span>
                  <ArrowRight className="h-4 w-4 text-sage-deep shrink-0 transition-transform group-hover:translate-x-1" />
                </div>
                <p className="mt-0.5 text-[12px] text-sage-deep">{col.mood}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Curated Starting Edit — 2-col mobile product grid */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-4 sm:mb-6">
          <div>
            <p className="text-[12px] text-sage-deep">
              {quizCompleted ? 'Tailored for you' : 'Curated starting edit'}
            </p>
            <h2 className="mt-0.5 font-serif text-[28px] sm:text-4xl font-medium text-forest">
              {quizCompleted ? 'Picked for your profile' : 'Popular formats'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="text-[13px] font-medium text-forest underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            See all
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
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

      {/* Replenish Highlight Banner */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-mist/70 soft-card">
          <div className="grid md:grid-cols-12 md:items-center">
            <div className="md:col-span-5 aspect-[16/8] md:aspect-auto md:h-full overflow-hidden">
              <ResilientImage
                src={EDITORIAL_BANNER_IMAGE}
                alt="SCENTORA botanical recurring refill concept"
                fallbackTitle="REPLENISH"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 space-y-3">
              <p className="text-[12px] font-medium text-sage-deep">
                SCENTORA Replenish · Save 5%
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-forest leading-tight">
                Never run out of your favourite fragrance.
              </h2>
              <p className="text-[14px] text-muted max-w-lg">
                Set flexible deliveries every 30, 60, or 90 days with free standard shipping. Pause, skip, or cancel anytime.
              </p>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('replenish')}
                  className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-[13px] font-medium text-white hover:bg-forest-hover transition-colors"
                >
                  <Repeat className="h-4 w-4" />
                  <span>Explore Replenish</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('rewards')}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-[13px] font-medium text-forest hover:bg-ivory transition-colors"
                >
                  <Gift className="h-4 w-4" />
                  <span>View Rewards</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Viewed Horizontal Strip */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="font-serif text-2xl font-medium text-forest">
              Recently viewed
            </h2>
            <span className="text-[12px] text-muted">On this device</span>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {recentlyViewed.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item)}
                className="flex w-48 shrink-0 items-center gap-3 rounded-2xl border border-line/80 bg-surface p-2.5 text-left soft-card"
              >
                <ResilientImage
                  src={item.image}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover bg-mist"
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
