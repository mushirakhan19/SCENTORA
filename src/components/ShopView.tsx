import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import {
  CollectionId,
  EDITORIAL_BANNER_IMAGE,
  IntensityLevel,
  StoreProduct,
} from '../data/catalog';
import { ProductRecommendation } from '../utils/recommendations';
import { ProductCard } from './ProductCard';
import { ResilientImage } from './ResilientImage';

interface ShopViewProps {
  products: StoreProduct[];
  recommendations: ProductRecommendation[];
  quizCompleted: boolean;
  initialCollection: CollectionId | 'all';
  onCollectionChange: (col: CollectionId | 'all') => void;
  wishlistIds: Set<string>;
  onSelectProduct: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct) => void;
}

export function ShopView({
  products,
  recommendations,
  quizCompleted,
  initialCollection,
  onCollectionChange,
  wishlistIds,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
}: ShopViewProps) {
  const [queryText, setQueryText] = useState('');
  const [intensity, setIntensity] = useState<IntensityLevel | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);

  const recMap = useMemo(() => {
    const map = new Map<string, ProductRecommendation>();
    for (const r of recommendations) {
      map.set(r.product.id, r);
    }
    return map;
  }, [recommendations]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return products
      .filter((p) => p.isActive)
      .filter((p) => (initialCollection === 'all' ? true : p.collectionId === initialCollection))
      .filter((p) => (intensity === 'all' ? true : p.intensity === intensity))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.formatLabel.toLowerCase().includes(q) ||
          p.moodLine.toLowerCase().includes(q) ||
          p.families.some((f) => f.includes(q))
        );
      });
  }, [products, initialCollection, intensity, queryText]);

  const collectionTabs: { id: CollectionId | 'all'; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'aura', label: 'Citrus' },
    { id: 'bloom', label: 'Floral' },
    { id: 'noir', label: 'Woody' },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 sm:py-8 space-y-5">
      {/* Screen 2 Botanical Banner */}
      <div className="relative aspect-[16/6.5] sm:aspect-[16/4.2] w-full overflow-hidden rounded-3xl bg-forest soft-card">
        <ResilientImage
          src={EDITORIAL_BANNER_IMAGE}
          alt="Fresh green botanical collection banner"
          fallbackTitle="AURA"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/35 to-black/20"
          aria-hidden="true"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <h1 className="font-serif text-[28px] sm:text-[42px] font-medium text-white tracking-wide">
            Fresh. Clean. Energetic.
          </h1>
          <p className="mt-1 text-[12px] sm:text-[13px] text-white/90 max-w-lg">
            2 ml Sample (₹179) · Discovery Set (₹499) · 10 ml Travel (₹449) · 50 ml EDP (₹1,699)
          </p>
        </div>
      </div>

      {/* Filter Pills Row + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {collectionTabs.map((tab) => {
            const active = initialCollection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCollectionChange(tab.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-[13px] whitespace-nowrap transition-colors min-h-[38px] ${
                  active
                    ? 'bg-forest font-medium text-white'
                    : 'border border-line bg-surface text-charcoal hover:border-forest/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-label="Filter by intensity"
            className={`shrink-0 flex h-[38px] w-[38px] items-center justify-center rounded-full border transition-colors ${
              showFilters || intensity !== 'all'
                ? 'border-forest bg-mist text-forest'
                : 'border-line bg-surface text-forest'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        <label className="relative w-full sm:w-64 shrink-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search fresh, woody, 50 ml..."
            className="w-full rounded-full border border-line bg-surface pl-10 pr-4 py-2 text-[13px] text-charcoal placeholder:text-subtle focus:border-forest focus:outline-none"
          />
        </label>
      </div>

      {/* Expandable Intensity Filter */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
          <span className="text-[12px] text-muted mr-1">Intensity:</span>
          {(['all', 'soft', 'moderate', 'bold'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setIntensity(level)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] capitalize transition-colors ${
                intensity === level
                  ? 'bg-forest text-white font-medium'
                  : 'border border-line bg-ivory text-charcoal'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      )}

      {/* 2-col mobile / 3-col desktop Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <p className="font-serif text-2xl text-forest">No matching fragrances found</p>
          <p className="mt-2 text-[13px] text-muted">
            Clear your search or switch to another collection tab.
          </p>
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              setIntensity('all');
              onCollectionChange('all');
            }}
            className="mt-5 rounded-full border border-line bg-ivory px-5 py-2.5 text-[13px] font-medium text-forest hover:border-forest/40"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {filtered.map((product) => {
            const rec = recMap.get(product.id);
            return (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistIds.has(product.id)}
                matchScore={quizCompleted ? rec?.matchScore : undefined}
                matchReason={quizCompleted ? rec?.reasons[0] : undefined}
                onSelect={onSelectProduct}
                onToggleWishlist={onToggleWishlist}
                onQuickAdd={onQuickAdd}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
