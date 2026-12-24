import { useEffect, useState } from 'react';
import { X, Heart, BookmarkPlus, Bell, Star, ShoppingBag } from 'lucide-react';
import { StoreProduct } from '../data/catalog';
import { formatINR } from '../utils/economics';
import { ProductRecommendation } from '../utils/recommendations';
import { ReviewRecord } from '../services/firestoreService';
import { ResilientImage } from './ResilientImage';

interface ProductModalProps {
  product: StoreProduct | null;
  recommendation?: ProductRecommendation;
  isWishlisted: boolean;
  isSignedIn: boolean;
  hasPurchased: boolean;
  reviews: ReviewRecord[];
  onClose: () => void;
  onAddToBag: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
  onAddToWardrobe: (product: StoreProduct) => void;
  onSetReminder: (product: StoreProduct, intervalDays: number) => void;
  onSubmitReview: (input: {
    productId: string;
    rating: number;
    longevity: 'light' | 'moderate' | 'long';
    comment: string;
    verifiedPurchase: boolean;
  }) => Promise<void>;
  onRequireSignIn: () => void;
}

export function ProductModal({
  product,
  recommendation,
  isWishlisted,
  isSignedIn,
  hasPurchased,
  reviews,
  onClose,
  onAddToBag,
  onToggleWishlist,
  onAddToWardrobe,
  onSetReminder,
  onSubmitReview,
  onRequireSignIn,
}: ProductModalProps) {
  const [reminderDays, setReminderDays] = useState(45);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [wardrobeSaved, setWardrobeSaved] = useState(false);

  const [rating, setRating] = useState(5);
  const [longevity, setLongevity] = useState<'light' | 'moderate' | 'long'>('moderate');
  const [comment, setComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  useEffect(() => {
    setReminderSaved(false);
    setWardrobeSaved(false);
    setReviewNotice(null);
    setComment('');
  }, [product?.id]);

  if (!product) return null;

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (comment.trim().length < 6) {
      setReviewNotice('Please share a short note (at least 6 characters).');
      return;
    }
    setReviewBusy(true);
    setReviewNotice(null);
    try {
      await onSubmitReview({
        productId: product.id,
        rating,
        longevity,
        comment: comment.trim(),
        verifiedPurchase: hasPurchased,
      });
      setComment('');
      setReviewNotice('Review published. Thank you for sharing your wear test.');
    } catch {
      setReviewNotice('Could not post review right now. Please try again.');
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-line bg-ivory">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="sticky top-3 float-right mr-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-forest hover:bg-mist"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="grid gap-6 p-5 sm:p-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-xl border border-line bg-mist">
              <ResilientImage
                src={product.image}
                alt={product.name}
                fallbackTitle={product.collectionId.toUpperCase()}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-2.5 text-[11px] text-subtle">
              Temporary concept photography. Formula and bottle labels remain pre-launch.
            </p>
          </div>

          <div className="md:col-span-7 flex flex-col gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
                  {product.collectionId} · {product.formatLabel} · {product.sizeMl}
                </span>
                {recommendation && (
                  <span className="rounded-lg bg-citrus px-2 py-0.5 text-[11px] font-medium text-forest tabular-nums">
                    {recommendation.matchScore}% match
                  </span>
                )}
              </div>

              <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium text-forest">
                {product.name}
              </h2>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="text-xl font-semibold text-forest tabular-nums">
                  {formatINR(product.price)}
                </span>
                <span className="text-[12px] text-muted tabular-nums">
                  Range {product.priceRange}
                </span>
                <span className="text-[12px] text-sage-deep">
                  {product.stock > 0 ? `${product.stock} in stock` : 'Temporarily out of stock'}
                </span>
              </div>
            </div>

            <p className="text-[14px] leading-relaxed text-charcoal/90">
              {product.description}
            </p>

            {/* Why it fits */}
            {recommendation && recommendation.reasons.length > 0 && (
              <div className="rounded-xl border border-line bg-mist/70 p-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
                  Why it fits your profile
                </p>
                <ul className="mt-2 space-y-1 text-[13px] text-charcoal">
                  {recommendation.reasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
                  Proposed scent direction
                </p>
                <span className="text-[10px] text-subtle">Lab testing pending</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {product.collectionId === 'aura' ? (
                  <>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Top</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Citrus / bergamot</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Heart</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Fresh floral / green</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Base</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Soft musk / woods</p>
                    </div>
                  </>
                ) : product.collectionId === 'bloom' ? (
                  <>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Top</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Soft airy lift</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Heart</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">White floral direction</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Base</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Warm linen / musk</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Top</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Crisp spice lift</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Heart</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Smoked resin cue</p>
                    </div>
                    <div className="rounded-lg bg-mist/60 px-2 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-sage-deep">Base</p>
                      <p className="text-[12px] font-medium text-forest mt-0.5">Dry woods direction</p>
                    </div>
                  </>
                )}
              </div>
              <p className="text-[10px] text-subtle">
                Proposed EDP development brief (~15–20% trial concentrate). Final allergen & note labels follow manufacturer testing.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[12px] text-muted">
              <span className="rounded-lg border border-line bg-surface px-2.5 py-1 capitalize">
                Intensity: {product.intensity}
              </span>
              {product.families.map((fam) => (
                <span
                  key={fam}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 capitalize"
                >
                  {fam}
                </span>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => onAddToBag(product)}
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{product.stock > 0 ? 'Add to bag' : 'Out of stock'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-[13px] font-medium transition-colors ${
                  isWishlisted
                    ? 'border-forest bg-mist text-forest'
                    : 'border-line bg-surface text-charcoal hover:border-forest/40'
                }`}
              >
                <Heart className="h-4 w-4" fill={isWishlisted ? '#263C32' : 'none'} />
                <span>{isWishlisted ? 'Saved' : 'Wishlist'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddToWardrobe(product);
                  setWardrobeSaved(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] font-medium text-charcoal hover:border-forest/40 transition-colors"
              >
                <BookmarkPlus className="h-4 w-4 text-forest" />
                <span>{wardrobeSaved ? 'Added' : 'Wardrobe'}</span>
              </button>
            </div>

            {/* Restock Reminder */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5">
              <div className="flex items-center gap-2 text-[13px] text-charcoal">
                <Bell className="h-4 w-4 text-forest" />
                <span>Restock reminder every</span>
                <select
                  value={reminderDays}
                  onChange={(e) => setReminderDays(Number(e.target.value))}
                  className="rounded-lg border border-line bg-ivory px-2 py-1 text-[12px] text-forest"
                >
                  <option value={30}>30 days</option>
                  <option value={45}>45 days</option>
                  <option value={60}>60 days</option>
                  <option value={90}>90 days</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSetReminder(product, reminderDays);
                  setReminderSaved(true);
                }}
                className="text-[12px] font-medium text-forest underline underline-offset-4"
              >
                {reminderSaved ? 'Reminder saved' : 'Enable reminder'}
              </button>
            </div>
          </div>
        </div>

        {/* Ratings & Reviews Section */}
        <div className="border-t border-line bg-surface/60 px-5 py-6 sm:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h3 className="font-serif text-2xl font-medium text-forest">
                Ratings & wear reviews
              </h3>
              <p className="text-[13px] text-muted">
                {avgRating
                  ? `${avgRating} average from ${reviews.length} review${reviews.length === 1 ? '' : 's'}`
                  : 'No reviews yet — be the first to note longevity and dry-down.'}
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-7 space-y-3">
              {reviews.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-5 text-[13px] text-muted">
                  Wear notes from real customers will appear here once submitted.
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-line bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-charcoal">
                          {rev.authorName}
                        </span>
                        {rev.verifiedPurchase && (
                          <span className="rounded-md bg-mist px-2 py-0.5 text-[11px] font-medium text-forest">
                            Verified purchase
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-forest tabular-nums">
                        <Star className="h-3.5 w-3.5" fill="#263C32" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-charcoal/90">
                      {rev.comment}
                    </p>
                    <p className="mt-2 text-[11px] text-subtle capitalize">
                      Longevity: {rev.longevity} · {rev.createdAtText}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="md:col-span-5 rounded-xl border border-line bg-surface p-4 space-y-3 self-start"
            >
              <p className="text-[13px] font-medium text-forest">Write a review</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[12px] text-muted">
                  Rating
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] text-charcoal"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[12px] text-muted">
                  Longevity
                  <select
                    value={longevity}
                    onChange={(e) => setLongevity(e.target.value as 'light' | 'moderate' | 'long')}
                    className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] text-charcoal"
                  >
                    <option value="light">Light (2–4h)</option>
                    <option value="moderate">Medium (4–6h)</option>
                    <option value="long">Long (6h+)</option>
                  </select>
                </label>
              </div>
              <label className="block text-[12px] text-muted">
                Your impression
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How did it feel on skin during the day?"
                  className="mt-1 w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] text-charcoal placeholder:text-subtle focus:border-forest focus:outline-none"
                />
              </label>
              {reviewNotice && (
                <p className="text-[12px] text-forest">{reviewNotice}</p>
              )}
              <button
                type="submit"
                disabled={reviewBusy}
                className="w-full rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-60"
              >
                {isSignedIn ? (reviewBusy ? 'Saving...' : 'Post review') : 'Sign in to review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
