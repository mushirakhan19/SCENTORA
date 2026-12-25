import { Heart, Plus } from 'lucide-react';
import { StoreProduct } from '../data/catalog';
import { formatINR } from '../utils/economics';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: StoreProduct;
  isWishlisted: boolean;
  matchScore?: number;
  matchReason?: string;
  onSelect: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  matchScore,
  matchReason,
  onSelect,
  onToggleWishlist,
  onQuickAdd,
}: ProductCardProps) {
  const isTravel = product.formatLabel.toLowerCase().includes('travel');
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col min-w-0 rounded-2xl border border-line/80 bg-surface overflow-hidden soft-card transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-mist">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="block h-full w-full text-left"
          aria-label={`View ${product.name}`}
        >
          <ResilientImage
            src={product.image}
            alt={product.name}
            fallbackTitle={product.collectionId.toUpperCase()}
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
              isTravel ? 'object-[84%_56%] scale-[1.35] origin-[80%_56%]' : 'object-center'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className="absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-forest border border-line/60 backdrop-blur-xs hover:bg-surface transition-colors"
        >
          <Heart
            className="h-4 w-4"
            fill={isWishlisted ? '#243B30' : 'none'}
            strokeWidth={1.8}
          />
        </button>

        {typeof matchScore === 'number' && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-citrus px-2.5 py-0.5 text-[11px] font-medium text-forest tabular-nums">
            {matchScore}% match
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left"
        >
          <h3 className="font-sans text-[14px] sm:text-[15px] font-semibold text-charcoal leading-snug line-clamp-1 group-hover:text-forest">
            {product.name}
          </h3>
        </button>

        <p className="mt-0.5 text-[11px] sm:text-[12px] text-muted line-clamp-1">
          {matchReason ?? `${product.formatLabel} · ${product.sizeMl}`}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5 sm:pt-3">
          <span className="text-[14px] sm:text-[16px] font-semibold text-forest tabular-nums">
            {formatINR(product.price)}
          </span>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            aria-label={`Add ${product.name} to bag`}
            className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-full bg-forest px-2.5 sm:px-3.5 text-[12px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}
