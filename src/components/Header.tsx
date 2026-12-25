import { Heart, ShoppingBag, User as UserIcon } from 'lucide-react';
import type { AuthUser } from '../context/AuthContext';

export type AppView = 'home' | 'shop' | 'quiz' | 'ai' | 'replenish' | 'profile' | 'rewards' | 'admin';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenWishlist: () => void;
  bagCount: number;
  wishlistCount: number;
  onOpenBag: () => void;
  user: AuthUser | null;
  isAdmin: boolean;
}

export function Header({
  activeView,
  onNavigate,
  onOpenWishlist,
  bagCount,
  wishlistCount,
  onOpenBag,
  user,
  isAdmin,
}: HeaderProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'home', label: 'Discover' },
    { id: 'shop', label: 'Shop' },
    { id: 'quiz', label: 'Scent Quiz' },
    { id: 'ai', label: 'AI Studio' },
    { id: 'replenish', label: 'Replenish' },
    { id: 'rewards', label: 'Rewards' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex shrink-0 items-baseline gap-2 text-left min-h-[40px] items-center"
        >
          <span className="font-serif text-[23px] sm:text-[26px] font-medium tracking-[0.12em] text-forest leading-none">
            SCENTORA
          </span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 lg:gap-2"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`rounded-full px-3 py-1.5 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-forest font-medium text-white'
                    : 'text-muted hover:text-forest hover:bg-mist/80'
                }`}
              >
                {item.label}
                {item.id === 'admin' && isAdmin && (
                  <span className="sr-only"> (admin enabled)</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label={user ? 'Open account profile' : 'Sign in or open profile'}
            title={user ? user.displayName || 'Account' : 'Profile & Sign in'}
            className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
              activeView === 'profile'
                ? 'border-forest bg-mist text-forest'
                : 'border-line bg-surface text-forest hover:border-forest/40'
            }`}
          >
            <UserIcon className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label={`Open wishlist (${wishlistCount} saved)`}
            title="Wishlist"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-forest hover:border-forest/40 transition-colors"
          >
            <Heart className="h-[18px] w-[18px]" strokeWidth={1.7} />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-citrus px-1 text-[10px] font-semibold text-forest tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open bag (${bagCount} items)`}
            title="Your Bag"
            className="relative flex h-10 w-10 items-center justify-center rounded-full bg-forest text-white hover:bg-forest-hover transition-colors"
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.7} />
            {bagCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-citrus px-1 text-[10px] font-semibold text-forest tabular-nums">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
