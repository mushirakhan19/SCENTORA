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
    <article className="group flex flex-col min-w-0 rounded-xl border border-line bg-surface overflow-hidden transition-colors hover:border-sage">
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
              isTravel ? 'object-[84%_56%] scale-[1.45] origin-[80%_56%]' : 'object-center'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product);
          }}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-forest border border-line/80 backdrop-blur-xs hover:bg-surface transition-colors"
        >
          <Heart
            className="h-4 w-4"
            fill={isWishlisted ? '#263C32' : 'none'}
            strokeWidth={1.7}
          />
        </button>

        {typeof matchScore === 'number' && (
          <span className="absolute top-3 left-3 rounded-lg bg-citrus px-2 py-0.5 text-[11px] font-medium text-forest tabular-nums">
            {matchScore}% match
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-sage-deep">
            {product.collectionId} · {product.sizeMl}
          </span>
          {outOfStock && (
            <span className="text-[11px] font-medium text-muted">Restocking</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 text-left"
        >
          <h3 className="font-sans text-[15px] font-medium text-charcoal leading-snug group-hover:text-forest">
            {product.name}
          </h3>
        </button>

        <p className="mt-1 text-[12px] text-muted line-clamp-1">
          {matchReason ?? product.moodLine}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
          <div>
            <span className="text-[15px] font-semibold text-forest tabular-nums">
              {formatINR(product.price)}
            </span>
          </div>
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest hover:bg-forest hover:text-white hover:border-forest transition-colors disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}
