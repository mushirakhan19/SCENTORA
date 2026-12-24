import { Compass, LayoutGrid, Sparkles, Repeat } from 'lucide-react';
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
    icon: typeof Compass;
  }[] = [
    { id: 'home', label: 'Home', icon: Compass },
    { id: 'shop', label: 'Shop', icon: LayoutGrid },
    { id: 'ai', label: 'AI Studio', icon: Sparkles },
    { id: 'replenish', label: 'Replenish', icon: Repeat },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-line bg-ivory/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-15">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'text-forest font-medium' : 'text-muted'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2 : 1.6} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
