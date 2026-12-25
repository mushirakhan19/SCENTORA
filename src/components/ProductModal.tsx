import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Heart,
  Minus,
  Plus,
  BookmarkPlus,
  Bell,
  Star,
} from 'lucide-react';
import { CollectionId, COLLECTIONS, StoreProduct } from '../data/catalog';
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

function getCircularNotes(collectionId: CollectionId) {
  const auraImg = COLLECTIONS.find((c) => c.id === 'aura')?.image ?? '';
  const bloomImg = COLLECTIONS.find((c) => c.id === 'bloom')?.image ?? '';
  const noirImg = COLLECTIONS.find((c) => c.id === 'noir')?.image ?? '';

  if (collectionId === 'bloom') {
    return [
      { role: 'Top', label: 'Airy Lift', image: auraImg },
      { role: 'Heart', label: 'Jasmine', image: bloomImg },
      { role: 'Base', label: 'Warm Linen', image: noirImg },
    ];
  }
  if (collectionId === 'noir') {
    return [
      { role: 'Top', label: 'Crisp Spice', image: auraImg },
      { role: 'Heart', label: 'Resin Cue', image: bloomImg },
      { role: 'Base', label: 'Sandalwood', image: noirImg },
    ];
  }
  return [
    { role: 'Top', label: 'Bergamot', image: auraImg },
    { role: 'Heart', label: 'Fresh Floral', image: bloomImg },
    { role: 'Base', label: 'Soft Musk', image: noirImg },
  ];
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
  const [qty, setQty] = useState(1);
  const [openSection, setOpenSection] = useState<'about' | 'shipping' | 'reviews' | null>('about');
  const [reminderDays, setReminderDays] = useState(60);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [wardrobeSaved, setWardrobeSaved] = useState(false);

  const [rating, setRating] = useState(5);
  const [longevity, setLongevity] = useState<'light' | 'moderate' | 'long'>('moderate');
  const [comment, setComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  useEffect(() => {
    setQty(1);
    setOpenSection('about');
    setReminderSaved(false);
    setWardrobeSaved(false);
    setReviewNotice(null);
    setComment('');
  }, [product?.id]);

  if (!product) return null;

  const notes = getCircularNotes(product.collectionId);
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const handleAddQty = () => {
    for (let i = 0; i < qty; i += 1) {
      onAddToBag(product);
    }
  };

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="relative h-[94vh] sm:h-auto sm:max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-ivory border border-line">
        <div className="grid md:grid-cols-12">
          {/* Full-bleed bottle gallery with floating Back + Heart */}
          <div className="relative md:col-span-5 bg-mist">
            <div className="aspect-[4/4.2] md:aspect-auto md:h-full w-full overflow-hidden">
              <ResilientImage
                src={product.image}
                alt={product.name}
                fallbackTitle={product.collectionId.toUpperCase()}
                className="h-full w-full object-cover object-center"
              />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="absolute top-3.5 left-3.5 flex h-10 w-10 items-center justify-center rounded-full bg-surface/90 text-forest border border-line/60 backdrop-blur-xs hover:bg-surface"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full bg-surface/90 text-forest border border-line/60 backdrop-blur-xs hover:bg-surface"
            >
              <Heart
                className="h-5 w-5"
                fill={isWishlisted ? '#243B30' : 'none'}
                strokeWidth={1.8}
              />
            </button>
          </div>

          {/* Right detail module */}
          <div className="md:col-span-7 p-5 sm:p-7 space-y-5">
            <div>
              <h2 className="font-serif text-[32px] sm:text-4xl font-medium text-forest leading-tight">
                {product.name}
              </h2>
              <p className="mt-0.5 text-[13px] text-muted">
                {product.formatLabel} · {product.sizeMl}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="text-[22px] font-semibold text-forest tabular-nums">
                  {formatINR(product.price)}
                </span>
                {recommendation && (
                  <span className="rounded-full bg-citrus px-2.5 py-0.5 text-[11px] font-semibold text-forest tabular-nums">
                    {recommendation.matchScore}% match
                  </span>
                )}
                <span className="text-[12px] text-sage-deep">
                  {product.stock > 0 ? 'In stock' : 'Out of stock'}
                </span>
              </div>
            </div>

            <p className="text-[14px] leading-relaxed text-charcoal/90">
              {product.description}
            </p>

            {/* Fragrance Notes — 3 Circular Botanical Swatches (Screen 3 signature!) */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-sans text-[14px] font-semibold text-forest">
                  Fragrance Notes
                </h3>
                <span className="text-[11px] text-subtle">
                  Proposed direction · Lab testing pending
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                {notes.map((note) => (
                  <div key={note.role} className="flex flex-col items-center">
                    <div className="h-[72px] w-[72px] sm:h-20 sm:w-20 overflow-hidden rounded-full border border-line bg-mist soft-card">
                      <ResilientImage
                        src={note.image}
                        alt={`${note.role} note: ${note.label}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-muted">{note.role}</p>
                    <p className="text-[13px] font-semibold text-forest leading-tight">
                      {note.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pill Stepper + Full-Width Add to Bag CTA */}
            <div className="flex items-center gap-3 pt-1">
              <div className="inline-flex h-12 items-center rounded-full border border-line bg-surface px-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-forest hover:bg-mist"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-7 text-center text-[14px] font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(10, q + 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-forest hover:bg-mist"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleAddQty}
                className="flex-1 h-12 rounded-full bg-forest px-5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-50 active:scale-[0.98]"
              >
                {product.stock > 0
                  ? `Add to Cart · ${formatINR(product.price * qty)}`
                  : 'Out of stock'}
              </button>
            </div>

            {/* Quick Wardrobe & Restock Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  onAddToWardrobe(product);
                  setWardrobeSaved(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-forest hover:bg-mist"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>{wardrobeSaved ? 'Added to Wardrobe' : 'Add to Wardrobe'}</span>
              </button>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] text-charcoal">
                <Bell className="h-3.5 w-3.5 text-forest" />
                <select
                  value={reminderDays}
                  onChange={(e) => setReminderDays(Number(e.target.value))}
                  aria-label="Reminder days"
                  className="bg-transparent text-forest font-medium focus:outline-none"
                >
                  <option value={30}>30d</option>
                  <option value={60}>60d</option>
                  <option value={90}>90d</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    onSetReminder(product, reminderDays);
                    setReminderSaved(true);
                  }}
                  className="text-forest underline underline-offset-2 font-medium"
                >
                  {reminderSaved ? 'Saved' : 'Remind'}
                </button>
              </div>
            </div>

            {/* Clean Expandable Accordions (Screen 3 bottom) */}
            <div className="divide-y divide-line border-t border-line">
              {/* Accordion 1: About This Fragrance */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection((s) => (s === 'about' ? null : 'about'))}
                  className="flex w-full items-center justify-between py-3.5 text-left text-[14px] font-medium text-forest"
                >
                  <span>About This Fragrance</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      openSection === 'about' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'about' && (
                  <div className="pb-4 space-y-2 text-[13px] text-muted leading-relaxed">
                    <p>
                      Proposed EDP development brief (~15–20% trial concentrate) crafted for
                      everyday India wear. Final allergen declarations and note labels will follow
                      manufacturer IFRA & stability testing.
                    </p>
                    <p className="capitalize">
                      Intensity: <strong className="text-charcoal">{product.intensity}</strong> ·
                      Families:{' '}
                      <strong className="text-charcoal">{product.families.join(', ')}</strong>
                    </p>
                  </div>
                )}
              </div>

              {/* Accordion 2: Shipping & Returns */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection((s) => (s === 'shipping' ? null : 'shipping'))}
                  className="flex w-full items-center justify-between py-3.5 text-left text-[14px] font-medium text-forest"
                >
                  <span>Shipping & Returns</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      openSection === 'shipping' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'shipping' && (
                  <div className="pb-4 text-[13px] text-muted leading-relaxed">
                    Free standard shipping across India on orders and SCENTORA Replenish plans.
                    Try our ₹499 Discovery Set first to wear-test before opening a full 50 ml bottle.
                  </div>
                )}
              </div>

              {/* Accordion 3: Ratings & Wear Reviews */}
              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection((s) => (s === 'reviews' ? null : 'reviews'))}
                  className="flex w-full items-center justify-between py-3.5 text-left text-[14px] font-medium text-forest"
                >
                  <span>
                    Ratings & Reviews {avgRating ? `(${avgRating} · ${reviews.length})` : `(${reviews.length})`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      openSection === 'reviews' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'reviews' && (
                  <div className="pb-4 space-y-4">
                    {reviews.length === 0 ? (
                      <p className="text-[13px] text-muted">
                        No wear reviews yet — share your impression below.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-2xl border border-line bg-surface p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-medium text-charcoal">
                                {rev.authorName}
                                {rev.verifiedPurchase && (
                                  <span className="ml-2 text-[11px] text-sage-deep">
                                    · Verified
                                  </span>
                                )}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-forest tabular-nums">
                                <Star className="h-3.5 w-3.5" fill="#243B30" />
                                {rev.rating}.0
                              </span>
                            </div>
                            <p className="mt-1.5 text-[13px] text-charcoal/90">{rev.comment}</p>
                            <p className="mt-1 text-[11px] text-subtle capitalize">
                              Longevity: {rev.longevity} · {rev.createdAtText}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleReviewSubmit} className="space-y-2.5 pt-2">
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                          className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} / 5 stars
                            </option>
                          ))}
                        </select>
                        <select
                          value={longevity}
                          onChange={(e) =>
                            setLongevity(e.target.value as 'light' | 'moderate' | 'long')
                          }
                          className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px]"
                        >
                          <option value="light">Light (2–4h)</option>
                          <option value="moderate">Medium (4–6h)</option>
                          <option value="long">Long (6h+)</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="How did it feel on skin during the day?"
                        className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] focus:border-forest focus:outline-none"
                      />
                      {reviewNotice && (
                        <p className="text-[12px] text-forest">{reviewNotice}</p>
                      )}
                      <button
                        type="submit"
                        disabled={reviewBusy}
                        className="w-full rounded-full bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-60"
                      >
                        {isSignedIn
                          ? reviewBusy
                            ? 'Saving...'
                            : 'Post review'
                          : 'Sign in to review'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
