import { Home, ShoppingBag, Sparkles, User } from 'lucide-react';
import { AppView } from './Header';

interface MobileNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

export function MobileNav({
  activeView,
  onNavigate,
}: MobileNavProps) {
  const items: {
    id: AppView;
    label: string;
    icon: typeof Home;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'shop', label: 'Shop', icon: ShoppingBag },
    { id: 'ai', label: 'AI Studio', icon: Sparkles },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-line/80 bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-[60px]">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] transition-colors ${
                isActive ? 'text-forest font-semibold' : 'text-muted'
              }`}
            >
              <Icon
                className="h-[20px] w-[20px]"
                strokeWidth={isActive ? 2.2 : 1.6}
                fill={isActive && item.id === 'home' ? 'currentColor' : 'none'}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
