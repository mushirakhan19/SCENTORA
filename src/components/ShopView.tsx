import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  CollectionId,
  IntensityLevel,
  StoreProduct,
} from '../data/catalog';
import { ProductRecommendation } from '../utils/recommendations';
import { ProductCard } from './ProductCard';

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
    { id: 'bloom', label: '01 BLOOM' },
    { id: 'noir', label: '02 NOIR' },
    { id: 'aura', label: '03 AURA' },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12 space-y-7">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
            Collection catalog
          </p>
          <h1 className="mt-1 font-serif text-4xl font-medium text-forest">
            Shop fragrances & formats
          </h1>
          <p className="mt-1.5 text-[14px] text-muted">
            2 ml Sample (₹149–199), Discovery Set (₹499), 10 ml Travel (₹399–499),
            50 ml EDP (₹1,699 launch), 100 ml (₹2,699 later), and Gift Set (₹2,999–3,499).
          </p>
        </div>

        <label className="relative w-full md:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search fresh, woody, 50 ml..."
            className="w-full rounded-xl border border-line bg-surface pl-10 pr-4 py-2.5 text-[14px] text-charcoal placeholder:text-subtle focus:border-forest focus:outline-none"
          />
        </label>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {collectionTabs.map((tab) => {
            const active = initialCollection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCollectionChange(tab.id)}
                className={`rounded-xl px-3.5 py-1.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-forest font-medium text-white'
                    : 'border border-line bg-surface text-charcoal hover:border-forest/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[12px] text-muted">Intensity:</span>
          <select
            value={intensity}
            onChange={(e) => setIntensity(e.target.value as IntensityLevel | 'all')}
            aria-label="Filter by intensity"
            className="rounded-xl border border-line bg-surface px-3 py-1.5 text-[13px] text-charcoal focus:border-forest focus:outline-none"
          >
            <option value="all">All</option>
            <option value="soft">Soft</option>
            <option value="moderate">Moderate</option>
            <option value="bold">Bold</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center">
          <p className="font-serif text-2xl text-forest">No matching fragrances found</p>
          <p className="mt-2 text-[14px] text-muted">
            Clear your search or switch to another collection tab.
          </p>
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              setIntensity('all');
              onCollectionChange('all');
            }}
            className="mt-5 rounded-xl border border-line bg-ivory px-4 py-2 text-[13px] font-medium text-forest hover:border-forest/40"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
