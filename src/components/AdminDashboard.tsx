import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ClipboardList,
  Database,
  Download,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  AURA_FORMULATION_BRIEF,
  CollectionId,
  DEFAULT_STORE_PRODUCTS,
  IMAGE_SPEC_TABLE,
  IntensityLevel,
  MANUFACTURER_CHECKLIST,
  PHOTOGRAPHY_SHOT_LIST,
  StoreProduct,
} from '../data/catalog';
import {
  AiLogRecord,
  AiReviewStatus,
  OrderRecord,
  OrderStatus,
  QuizEventRecord,
} from '../services/firestoreService';
import { evaluateCatalogGrounding } from '../utils/intelligence';
import {
  AURA_50ML_EXAMPLE,
  BASELINE_ECONOMICS,
  ECONOMICS_DISCLAIMER,
  calculateAuraPricingFormulas,
  calculateOrderEconomics,
  formatINR,
} from '../utils/economics';
import { isSupabaseConfigured } from '../lib/supabase';

export type AdminSection =
  | 'overview'
  | 'orders'
  | 'products'
  | 'customers'
  | 'pricing'
  | 'ai-quality'
  | 'launch-kit';

interface AdminDashboardProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail?: string | null;
  products: StoreProduct[];
  orders: OrderRecord[];
  quizEvents: QuizEventRecord[];
  aiLogs: AiLogRecord[];
  onSignIn: () => void;
  onExitAdmin: () => void;
  onSeedCatalog: () => Promise<number>;
  onSaveProduct: (product: StoreProduct) => Promise<void>;
  onUpdateProductField: (
    id: string,
    patch: Partial<Pick<StoreProduct, 'stock' | 'isActive' | 'price'>>
  ) => Promise<void>;
  onDeleteProduct?: (id: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateAiLogReview: (logId: string, status: AiReviewStatus) => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'pricing', label: 'Pricing & Economics', icon: TrendingUp },
  { id: 'ai-quality', label: 'AI Quality', icon: Sparkles },
  { id: 'launch-kit', label: 'Launch Kit', icon: Camera },
];

const STATUS_TEXT_CLASS: Record<OrderStatus, string> = {
  pending: 'text-amber-800',
  confirmed: 'text-forest',
  packed: 'text-forest',
  shipped: 'text-sage-deep',
  delivered: 'text-emerald-800',
  cancelled: 'text-red-700',
};

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadOrdersCsv(orders: OrderRecord[]): void {
  const headers = [
    'Order Reference',
    'Date',
    'Customer Name',
    'Email',
    'Phone',
    'Address',
    'City',
    'PIN Code',
    'Items',
    'Subtotal (INR)',
    'Discount (INR)',
    'Total (INR)',
    'Status',
  ];
  const rows = orders.map((o) => [
    o.orderReference,
    o.createdAtText,
    o.customerName,
    o.customerEmail,
    o.customerPhone,
    o.shippingAddress,
    o.city,
    o.pincode,
    o.items.map((i) => `${i.name} (${i.sizeLabel}) x${i.quantity}`).join('; '),
    o.subtotal,
    o.discount,
    o.total,
    o.status,
  ]);
  const csv = [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `scentora-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminDashboard({
  isSignedIn,
  isAdmin,
  userEmail,
  products,
  orders,
  quizEvents,
  aiLogs,
  onSignIn,
  onExitAdmin,
  onSeedCatalog,
  onSaveProduct,
  onUpdateProductField,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateAiLogReview,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'all'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [productSearch, setProductSearch] = useState('');
  const [productColFilter, setProductColFilter] = useState<CollectionId | 'all'>('all');
  const [showAddProduct, setShowAddProduct] = useState(false);

  const [customerSearch, setCustomerSearch] = useState('');

  // Pricing calculators
  const [econInput, setEconInput] = useState(BASELINE_ECONOMICS);
  const [auraInput, setAuraInput] = useState(AURA_50ML_EXAMPLE);

  // New Product form
  const [pName, setPName] = useState('');
  const [pCol, setPCol] = useState<CollectionId>('aura');
  const [pFormat, setPFormat] = useState('Premium Perfume');
  const [pSize, setPSize] = useState('50 ml');
  const [pPrice, setPPrice] = useState(1699);
  const [pStock, setPStock] = useState(25);
  const [pIntensity, setPIntensity] = useState<IntensityLevel>('moderate');

  const econ = useMemo(() => calculateOrderEconomics(econInput), [econInput]);
  const auraFormula = useMemo(() => calculateAuraPricingFormulas(auraInput), [auraInput]);

  // Strict server-side admin lock (token kept strictly in React memory, never in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [unlockedEmail, setUnlockedEmail] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) throw new Error('status_failed');
        const data = (await res.json()) as {
          envConfigured?: boolean;
          setupRequired?: boolean;
        };
        if (active) {
          setEnvConfigured(Boolean(data.envConfigured));
          setSetupRequired(Boolean(data.setupRequired));
        }
      } catch {
        if (active) {
          setAuthFormError('Unable to reach authentication server. Please retry.');
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormError(null);
    const trimmedEmail = loginEmail.trim().toLowerCase();

    if (!trimmedEmail || !loginPassword) {
      setAuthFormError('Enter both admin email address and password.');
      return;
    }

    if (setupRequired && loginPassword !== confirmPassword) {
      setAuthFormError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const endpoint = setupRequired ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password: loginPassword }),
      });
      const data = (await res.json()) as {
        token?: string;
        email?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthFormError(data.error || 'Invalid admin email or password.');
        return;
      }
      setAdminToken(data.token);
      setUnlockedEmail(data.email || trimmedEmail);
      setSetupRequired(false);
      setLoginPassword('');
      setConfirmPassword('');
    } catch {
      setAuthFormError('Could not verify credentials right now. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLockAdmin = async () => {
    const current = adminToken;
    setAdminToken(null);
    setUnlockedEmail(null);
    setLoginPassword('');
    setConfirmPassword('');
    setAuthFormError(null);
    if (current) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${current}` },
        });
      } catch {
        // Already cleared from client memory
      }
    }
  };

  // Both server password gate AND (when Supabase is connected) Supabase admin role check
  const hasAccess = Boolean(adminToken) && (!isSupabaseConfigured || (isSignedIn && isAdmin));

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Derived metrics
  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
  const avgOrderValue =
    activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        email: string;
        phone: string;
        city: string;
        orderCount: number;
        totalSpent: number;
        lastOrderDate: string;
      }
    >();
    for (const o of orders) {
      const key = (o.customerEmail || o.userId || o.customerName).toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
        if (o.status !== 'cancelled') existing.totalSpent += o.total;
      } else {
        map.set(key, {
          key,
          name: o.customerName || 'Guest',
          email: o.customerEmail || '—',
          phone: o.customerPhone || '—',
          city: o.city || '—',
          orderCount: 1,
          totalSpent: o.status !== 'cancelled' ? o.total : 0,
          lastOrderDate: o.createdAtText,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  const repeatBuyersCount = customers.filter((c) => c.orderCount > 1).length;
  const repeatRate =
    customers.length > 0 ? Math.round((repeatBuyersCount / customers.length) * 100) : 0;

  const collectionUnits = useMemo(() => {
    const counts: Record<CollectionId, number> = { bloom: 0, noir: 0, aura: 0 };
    for (const o of activeOrders) {
      for (const item of o.items) {
        if (item.collectionId in counts) counts[item.collectionId] += item.quantity;
      }
    }
    return counts;
  }, [activeOrders]);
  const maxColUnits = Math.max(1, ...Object.values(collectionUnits));

  const statusBreakdown = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.isActive && p.stock <= 10),
    [products]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.orderReference.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productColFilter !== 'all' && p.collectionId !== productColFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.formatLabel.toLowerCase().includes(q) ||
        p.sizeMl.toLowerCase().includes(q)
      );
    });
  }, [products, productSearch, productColFilter]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const quizCounts = useMemo(() => {
    const counts: Record<CollectionId, number> = { bloom: 0, noir: 0, aura: 0 };
    for (const q of quizEvents) {
      if (q.topCollection in counts) counts[q.topCollection] += 1;
    }
    return counts;
  }, [quizEvents]);
  const maxQuizCount = Math.max(1, ...Object.values(quizCounts));

  const grounding = useMemo(() => evaluateCatalogGrounding(products), [products]);

  const handleSeed = async () => {
    const count = await onSeedCatalog();
    flashNotice(
      isSupabaseConfigured
        ? `Synced ${count} default catalog items to Supabase.`
        : `Reset ${count} default catalog items in this workspace.`
    );
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pName.trim().length < 2) return;
    const slug = `${pCol}-${Date.now().toString(36)}`;
    const fallbackImg =
      DEFAULT_STORE_PRODUCTS.find((p) => p.collectionId === pCol)?.image ??
      DEFAULT_STORE_PRODUCTS[0].image;
    await onSaveProduct({
      id: slug,
      name: pName.trim(),
      collectionId: pCol,
      formatLabel: pFormat.trim() || 'Premium Perfume',
      sizeMl: pSize.trim() || '50 ml',
      price: Math.max(0, Number(pPrice)),
      priceRange: formatINR(pPrice),
      stock: Math.max(0, Number(pStock)),
      intensity: pIntensity,
      families:
        pCol === 'bloom'
          ? ['floral']
          : pCol === 'noir'
            ? ['woody']
            : ['fresh', 'citrus'],
      occasions: pCol === 'noir' ? ['evening'] : ['daily', 'casual'],
      moodLine: `${pCol.toUpperCase()} · ${pSize}`,
      description: `Added via SCENTORA Admin for the ${pCol.toUpperCase()} collection direction.`,
      image: fallbackImg,
      isActive: true,
    });
    setPName('');
    setShowAddProduct(false);
    flashNotice('Product added and live in the storefront.');
  };

  if (!hasAccess) {
    const needsSupabaseAdmin = Boolean(adminToken) && isSupabaseConfigured && (!isSignedIn || !isAdmin);

    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-5 sm:p-6">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-7 sm:p-8 space-y-6 shadow-sm">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest text-white">
              {setupRequired ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep pt-1">
              SCENTORA · Private Access
            </p>
            <h1 className="font-serif text-[32px] font-medium text-forest leading-tight">
              {needsSupabaseAdmin
                ? 'Verify Cloud Admin Account'
                : setupRequired
                  ? 'Set Admin Password'
                  : 'Admin Console Locked'}
            </h1>
            <p className="text-[13px] text-muted leading-relaxed">
              {needsSupabaseAdmin
                ? 'Sign in with your authorised Supabase admin account to load live cloud records.'
                : setupRequired
                  ? 'First-time setup: claim access using your authorised email and create a strong password (10+ characters, uppercase, lowercase & number).'
                  : 'Enter your authorised email address and password to unlock orders, inventory, and pricing tools.'}
            </p>
          </div>

          {needsSupabaseAdmin ? (
            <div className="space-y-3">
              {!isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full rounded-full bg-forest px-5 py-3 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors"
                >
                  Sign In to Cloud Account
                </button>
              ) : (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[12px] text-red-800 text-center">
                  Signed-in account ({userEmail ?? 'unknown'}) is not authorised for admin access.
                </p>
              )}
              <button
                type="button"
                onClick={() => void handleLockAdmin()}
                className="w-full rounded-full border border-line bg-ivory px-5 py-2.5 text-[13px] font-medium text-forest hover:bg-mist"
              >
                Lock Console
              </button>
            </div>
          ) : statusLoading ? (
            <p className="py-6 text-center text-[13px] text-muted">Checking security status...</p>
          ) : (
            <form onSubmit={(e) => void handleAdminAuthSubmit(e)} className="space-y-3.5">
              {authFormError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800">
                  {authFormError}
                </div>
              )}

              <label className="relative block">
                <span className="text-[11px] font-medium text-muted block mb-1">
                  Authorised Email
                </span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                  <input
                    type="email"
                    autoComplete="username"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Enter admin email"
                    className="w-full rounded-xl border border-line bg-ivory pl-10 pr-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                </div>
              </label>

              <label className="relative block">
                <span className="text-[11px] font-medium text-muted block mb-1">
                  {setupRequired ? 'Create Strong Password' : 'Password'}
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sage-deep" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={setupRequired ? 'Min 10 chars (A-Z, a-z, 0-9)' : 'Enter password'}
                    className="w-full rounded-xl border border-line bg-ivory pl-10 pr-10 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-forest"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {setupRequired && (
                <label className="relative block">
                  <span className="text-[11px] font-medium text-muted block mb-1">
                    Confirm Password
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-line bg-ivory px-3.5 py-3 text-[13px] focus:border-forest focus:outline-none"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full rounded-full bg-forest px-5 py-3.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Verifying...'
                  : setupRequired
                    ? 'Set Password & Unlock'
                    : 'Unlock Admin Console'}
              </button>

              {!envConfigured && setupRequired && (
                <p className="text-[11px] text-subtle text-center leading-relaxed pt-1">
                  Tip: You can also save <span className="font-mono">ADMIN_PASSWORD</span> in
                  Settings → Secrets so it persists across server restarts.
                </p>
              )}
            </form>
          )}

          <div className="pt-2 border-t border-line/70 flex justify-center">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-forest"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5 border-b border-line/80">
        <div>
          <p className="font-serif text-[22px] font-medium tracking-[0.12em] text-forest leading-none">
            SCENTORA
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            Admin Console · {isSupabaseConfigured ? 'Supabase Live' : 'Local Workspace'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-line text-forest hover:bg-mist"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Admin sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          const count =
            item.id === 'orders'
              ? orders.length
              : item.id === 'products'
                ? products.length
                : item.id === 'customers'
                  ? customers.length
                  : undefined;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] transition-colors ${
                active
                  ? 'bg-forest text-white font-medium'
                  : 'text-charcoal hover:bg-mist/80'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== undefined && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-white/80' : 'text-muted'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-line/80 p-4 space-y-2.5">
        {(unlockedEmail || userEmail) && (
          <p className="truncate text-[11px] text-muted px-1" title={unlockedEmail || userEmail || ''}>
            {unlockedEmail || userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleLockAdmin()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-red-800 hover:bg-red-50 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Lock & Sign Out</span>
        </button>
        <button
          type="button"
          onClick={onExitAdmin}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px] font-medium text-forest hover:bg-mist transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>View Storefront</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory text-charcoal flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-line bg-surface sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-charcoal/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <aside className="w-72 max-w-[82vw] h-full bg-surface border-r border-line shadow-xl">
            {renderSidebarContent()}
          </aside>
          <button
            type="button"
            className="flex-1"
            aria-label="Close menu backdrop"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 border-b border-line bg-surface/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-ivory text-forest"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-[26px] sm:text-[30px] font-medium text-forest leading-none truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {section === 'orders' && orders.length > 0 && (
              <button
                type="button"
                onClick={() => downloadOrdersCsv(filteredOrders)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3 py-2 text-[12px] font-medium text-forest hover:bg-mist"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            )}
            {section === 'products' && (
              <button
                type="button"
                onClick={() => setShowAddProduct((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-[12px] font-medium text-white hover:bg-forest-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Product</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSeed()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-line bg-ivory px-3 py-2 text-[12px] font-medium text-forest hover:bg-mist"
              title="Sync default SCENTORA catalog"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Sync catalog</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-line bg-mist/70 px-4 py-3 text-[12px] text-forest">
              Running in <strong>Local Workspace</strong> mode — orders placed in the storefront,
              stock updates, and new products are saved on this device and update your Shop
              immediately. Connect Supabase keys in Secrets for multi-device cloud sync.
            </div>
          )}

          {notice && (
            <div className="rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white">
              {notice}
            </div>
          )}

          {/* SECTION 1: OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: 'Revenue',
                    value: formatINR(totalRevenue),
                    sub: `${activeOrders.length} active order${activeOrders.length === 1 ? '' : 's'}`,
                  },
                  {
                    label: 'Avg. order value',
                    value: formatINR(avgOrderValue),
                    sub: `${orders.length} total recorded`,
                  },
                  {
                    label: 'Customers',
                    value: String(customers.length),
                    sub: `${repeatRate}% repeat buyers`,
                  },
                  {
                    label: 'Active catalog',
                    value: `${products.filter((p) => p.isActive).length} / ${products.length}`,
                    sub: `${lowStockProducts.length} low stock (≤10)`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-line bg-surface p-5"
                  >
                    <p className="text-[12px] text-muted">{kpi.label}</p>
                    <p className="mt-2 font-serif text-3xl sm:text-[34px] font-medium text-forest tabular-nums leading-none">
                      {kpi.value}
                    </p>
                    <p className="mt-2 text-[11px] text-subtle">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-2xl font-medium text-forest">
                      Recent Orders
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('orders')}
                      className="text-[12px] font-medium text-forest underline underline-offset-4"
                    >
                      View all
                    </button>
                  </div>

                  {orders.length === 0 ? (
                    <p className="py-8 text-center text-[13px] text-muted">
                      No orders yet. Place a test order in the storefront to see live revenue and
                      fulfilment metrics here.
                    </p>
                  ) : (
                    <div className="divide-y divide-line">
                      {orders.slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-[12px] font-semibold text-forest">
                              #{order.orderReference}
                            </p>
                            <p className="text-[12px] text-muted truncate">
                              {order.customerName} · {order.city} · {order.createdAtText}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className={`text-[12px] capitalize font-medium ${STATUS_TEXT_CLASS[order.status]}`}>
                              {order.status}
                            </span>
                            <span className="font-semibold text-forest tabular-nums">
                              {formatINR(order.total)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-line bg-surface p-5 space-y-5">
                  <div className="space-y-3">
                    <h2 className="font-serif text-2xl font-medium text-forest">
                      Collection Demand
                    </h2>
                    {(['aura', 'bloom', 'noir'] as CollectionId[]).map((col) => (
                      <div key={col} className="space-y-1">
                        <div className="flex justify-between text-[12px]">
                          <span className="uppercase font-medium text-charcoal">{col}</span>
                          <span className="tabular-nums text-muted">
                            {collectionUnits[col]} units · {quizCounts[col]} quiz matches
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-mist overflow-hidden">
                          <div
                            className="h-full rounded-full bg-forest"
                            style={{ width: `${(collectionUnits[col] / maxColUnits) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-line pt-4 space-y-2">
                    <h3 className="text-[13px] font-semibold text-forest">
                      Order Status Summary
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-[12px]">
                      {ORDER_STATUSES.map((st) => (
                        <div key={st} className="py-1">
                          <p className="capitalize text-muted">{st}</p>
                          <p className="font-semibold text-forest tabular-nums">
                            {statusBreakdown[st]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {lowStockProducts.length > 0 && (
                <div className="rounded-2xl border border-line bg-mist/60 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl font-medium text-forest">
                      Low Stock Watchlist
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('products')}
                      className="text-[12px] font-medium text-forest underline underline-offset-4"
                    >
                      Restock inventory
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {lowStockProducts.slice(0, 6).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl bg-surface border border-line px-3.5 py-2.5 text-[13px]"
                      >
                        <span className="truncate pr-2 text-charcoal">{p.name}</span>
                        <span className="shrink-0 font-semibold text-red-700 tabular-nums">
                          {p.stock} left
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: ORDERS */}
          {section === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <label className="relative flex-1 max-w-sm">
                  <span className="sr-only">Search orders</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search reference, name, email, city..."
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-2.5 text-[13px] focus:border-forest focus:outline-none"
                  />
                </label>

                <div className="flex gap-1 p-1 rounded-xl bg-mist/70 overflow-x-auto no-scrollbar">
                  {(['all', ...ORDER_STATUSES] as (OrderStatus | 'all')[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-[12px] capitalize transition-colors ${
                        orderFilter === st
                          ? 'bg-surface font-medium text-forest shadow-sm'
                          : 'text-muted hover:text-forest'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-10 text-center text-[13px] text-muted">
                  No matching orders found.
                </div>
              ) : (
                <div className="rounded-2xl border border-line bg-surface divide-y divide-line overflow-hidden">
                  {filteredOrders.map((order) => {
                    const isOpen = expandedOrderId === order.id;
                    return (
                      <div key={order.id} className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(isOpen ? null : order.id)}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-mono text-[13px] font-semibold text-forest">
                                #{order.orderReference}
                              </span>
                              <span className="text-[12px] text-muted">
                                · {order.createdAtText}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[13px] text-charcoal truncate">
                              {order.customerName} · {order.city} — {order.pincode}
                            </p>
                          </button>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[15px] font-semibold text-forest tabular-nums">
                              {formatINR(order.total)}
                            </span>
                            <select
                              value={order.status}
                              onChange={(e) => {
                                void onUpdateOrderStatus(
                                  order.id,
                                  e.target.value as OrderStatus
                                );
                                flashNotice(
                                  `Order #${order.orderReference} marked ${e.target.value}.`
                                );
                              }}
                              aria-label={`Order status for ${order.orderReference}`}
                              className="rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest capitalize"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="text-[12px] text-muted">
                          {order.items
                            .map((i) => `${i.name} (${i.sizeLabel}) × ${i.quantity}`)
                            .join(' · ')}
                        </div>

                        {isOpen && (
                          <div className="pt-3 border-t border-line/70 grid gap-3 sm:grid-cols-2 text-[12px]">
                            <div className="space-y-1">
                              <p className="font-semibold text-forest">Customer Contact</p>
                              <p className="text-charcoal">{order.customerEmail}</p>
                              <p className="text-charcoal">{order.customerPhone}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-semibold text-forest">Shipping Address</p>
                              <p className="text-charcoal">{order.shippingAddress}</p>
                              <p className="text-charcoal">
                                {order.city} — {order.pincode}
                              </p>
                              {order.rewardCode && (
                                <p className="text-sage-deep">
                                  Coupon applied: {order.rewardCode} (-{formatINR(order.discount)})
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: PRODUCTS */}
          {section === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <label className="relative flex-1 max-w-sm">
                  <span className="sr-only">Search products</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                  <input
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search fragrance name, format, size..."
                    className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-2.5 text-[13px] focus:border-forest focus:outline-none"
                  />
                </label>

                <div className="flex gap-1 p-1 rounded-xl bg-mist/70">
                  {(['all', 'aura', 'bloom', 'noir'] as (CollectionId | 'all')[]).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setProductColFilter(col)}
                      className={`rounded-lg px-3 py-1.5 text-[12px] uppercase transition-colors ${
                        productColFilter === col
                          ? 'bg-surface font-medium text-forest shadow-sm'
                          : 'text-muted hover:text-forest'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>

              {showAddProduct && (
                <form
                  onSubmit={(e) => void handleCreateProduct(e)}
                  className="rounded-2xl border border-line bg-surface p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl font-medium text-forest">
                      Add New Product
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowAddProduct(false)}
                      className="text-[12px] text-muted hover:text-forest"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <input
                      placeholder="Product name"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      required
                      className="rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                    />
                    <select
                      value={pCol}
                      onChange={(e) => setPCol(e.target.value as CollectionId)}
                      className="rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                    >
                      <option value="aura">AURA</option>
                      <option value="bloom">BLOOM</option>
                      <option value="noir">NOIR</option>
                    </select>
                    <select
                      value={pIntensity}
                      onChange={(e) => setPIntensity(e.target.value as IntensityLevel)}
                      className="rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                    >
                      <option value="soft">Soft</option>
                      <option value="moderate">Moderate</option>
                      <option value="bold">Bold</option>
                    </select>
                    <input
                      placeholder="Format (e.g. Premium Perfume)"
                      value={pFormat}
                      onChange={(e) => setPFormat(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                    />
                    <input
                      placeholder="Size (e.g. 50 ml)"
                      value={pSize}
                      onChange={(e) => setPSize(e.target.value)}
                      className="rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-[13px]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        min={0}
                        placeholder="Price ₹"
                        value={pPrice}
                        onChange={(e) => setPPrice(Number(e.target.value))}
                        className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Stock"
                        value={pStock}
                        onChange={(e) => setPStock(Number(e.target.value))}
                        className="rounded-xl border border-line bg-ivory px-3 py-2.5 text-[13px] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Save Product</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl border border-line bg-surface divide-y divide-line overflow-hidden">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="h-12 w-12 rounded-xl object-cover bg-mist shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-[0.1em] text-sage-deep">
                          {product.collectionId} · {product.sizeMl} · {product.formatLabel}
                        </p>
                        <p className="text-[14px] font-medium text-forest truncate">
                          {product.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-[12px] text-muted">
                        ₹
                        <input
                          key={`price-${product.id}-${product.price}`}
                          type="number"
                          min={0}
                          defaultValue={product.price}
                          onBlur={(e) => {
                            const val = Math.max(0, Math.round(Number(e.target.value)));
                            if (val !== product.price) {
                              void onUpdateProductField(product.id, { price: val });
                              flashNotice(`Updated ${product.name} price to ${formatINR(val)}.`);
                            }
                          }}
                          aria-label={`Price for ${product.name}`}
                          className="w-20 rounded-lg border border-line bg-ivory px-2.5 py-1.5 text-[12px] font-semibold tabular-nums text-forest"
                        />
                      </label>

                      <label className="flex items-center gap-1.5 text-[12px] text-muted">
                        Stock
                        <input
                          key={`stock-${product.id}-${product.stock}`}
                          type="number"
                          min={0}
                          defaultValue={product.stock}
                          onBlur={(e) => {
                            const val = Math.max(0, Math.round(Number(e.target.value)));
                            if (val !== product.stock) {
                              void onUpdateProductField(product.id, { stock: val });
                              flashNotice(`Updated ${product.name} stock to ${val}.`);
                            }
                          }}
                          aria-label={`Stock for ${product.name}`}
                          className="w-16 rounded-lg border border-line bg-ivory px-2 py-1.5 text-[12px] tabular-nums text-charcoal"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          void onUpdateProductField(product.id, {
                            isActive: !product.isActive,
                          });
                          flashNotice(
                            `${product.name} ${product.isActive ? 'hidden from' : 'visible in'} shop.`
                          );
                        }}
                        className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          product.isActive
                            ? 'bg-mist text-forest hover:bg-sage/40'
                            : 'border border-line text-muted hover:text-forest'
                        }`}
                      >
                        {product.isActive ? 'Active' : 'Hidden'}
                      </button>

                      {onDeleteProduct && !isSupabaseConfigured && (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteProduct(product.id);
                            flashNotice(`Removed ${product.name}.`);
                          }}
                          aria-label={`Delete ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-subtle hover:text-red-700 hover:border-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: CUSTOMERS */}
          {section === 'customers' && (
            <div className="space-y-4">
              <label className="relative block max-w-sm">
                <span className="sr-only">Search customers</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search name, email, city..."
                  className="w-full rounded-xl border border-line bg-surface pl-10 pr-3.5 py-2.5 text-[13px] focus:border-forest focus:outline-none"
                />
              </label>

              {filteredCustomers.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-10 text-center text-[13px] text-muted">
                  Customers appear here automatically once orders are placed.
                </div>
              ) : (
                <div className="rounded-2xl border border-line bg-surface overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-line bg-mist/40 text-[11px] uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-5 py-3 font-medium">Customer</th>
                        <th className="px-5 py-3 font-medium">City</th>
                        <th className="px-5 py-3 font-medium text-right">Orders</th>
                        <th className="px-5 py-3 font-medium text-right">Total Spent</th>
                        <th className="px-5 py-3 font-medium">Last Order</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredCustomers.map((c) => (
                        <tr key={c.key}>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-forest">{c.name}</p>
                            <p className="text-[12px] text-muted">
                              {c.email} · {c.phone}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-charcoal">{c.city}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-charcoal">
                            {c.orderCount}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-forest">
                            {formatINR(c.totalSpent)}
                          </td>
                          <td className="px-5 py-3.5 text-muted">{c.lastOrderDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SECTION 5: PRICING & ECONOMICS */}
          {section === 'pricing' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                      Formulas A–E · Pre-Launch Model
                    </p>
                    <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-forest">
                      50 ml AURA Unit Economics ({formatINR(auraFormula.customerPrice)})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuraInput(AURA_50ML_EXAMPLE)}
                    className="text-[12px] font-medium text-forest underline underline-offset-4"
                  >
                    Reset ₹1,699 example
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { key: 'customerPrice' as const, label: 'Customer Price (incl. tax)', min: 499, max: 3999, step: 50 },
                    { key: 'taxRatePercent' as const, label: 'Assumed GST (%)', min: 0, max: 28, step: 1 },
                    { key: 'cogs' as const, label: 'Formula A: COGS (total)', min: 150, max: 1200, step: 10 },
                    { key: 'shippingAndFulfilment' as const, label: 'Shipping & Fulfilment', min: 40, max: 300, step: 5 },
                    { key: 'paymentFeePercent' as const, label: 'Payment Fee (%)', min: 0, max: 5, step: 0.5 },
                    { key: 'discount' as const, label: 'Discounts', min: 0, max: 500, step: 10 },
                    { key: 'marketingCac' as const, label: 'Acquisition Cost (CAC)', min: 0, max: 1000, step: 10 },
                    { key: 'monthlyFixedCosts' as const, label: 'Monthly Fixed Costs', min: 25000, max: 500000, step: 5000 },
                  ].map((field) => (
                    <label
                      key={field.key}
                      className="rounded-xl border border-line bg-ivory p-3 space-y-1.5 text-[12px]"
                    >
                      <span className="text-muted block">{field.label}</span>
                      <input
                        type="number"
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        value={auraInput[field.key]}
                        onChange={(e) =>
                          setAuraInput((prev) => ({
                            ...prev,
                            [field.key]: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-forest tabular-nums"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-line bg-mist/60 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-sage-deep">
                      Formula B · Net Sales
                    </p>
                    <p className="mt-1 font-serif text-3xl text-forest tabular-nums">
                      {formatINR(auraFormula.netSales)}
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      Fee: {formatINR(auraFormula.paymentFee)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-mist/60 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-sage-deep">
                      Formula C · Gross Margin
                    </p>
                    <p className="mt-1 font-serif text-3xl text-forest tabular-nums">
                      {auraFormula.grossMarginPercent}%
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      COGS: {formatINR(auraFormula.cogs)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-forest text-white p-4">
                    <p className="text-[11px] uppercase tracking-wider text-citrus">
                      Formula D · Contribution
                    </p>
                    <p className="mt-1 font-serif text-3xl tabular-nums">
                      {formatINR(auraFormula.contributionPerOrder)}
                    </p>
                    <p className="text-[11px] text-white/80 tabular-nums">
                      {auraFormula.contributionMarginPercent}% of net sales
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-mist/60 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-sage-deep">
                      Formula E · Break-even
                    </p>
                    <p className="mt-1 font-serif text-3xl text-forest tabular-nums">
                      {auraFormula.breakEvenUnits !== null
                        ? `${auraFormula.breakEvenUnits} units`
                        : 'N/A'}
                    </p>
                    <p className="text-[11px] text-muted">per month</p>
                  </div>
                </div>
                <p className="text-[11px] text-subtle">
                  Illustrative only — assumed GST (18%) and costs must be confirmed by your CA and
                  manufacturer quotes before publishing final prices.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-mist/50 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-2xl font-medium text-forest">
                    Illustrative ₹2,499 Order Economics
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEconInput(BASELINE_ECONOMICS)}
                    className="text-[12px] font-medium text-forest underline underline-offset-4"
                  >
                    Reset baseline
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {econ.lines.map((line) => (
                    <div
                      key={line.key}
                      className="rounded-xl border border-line bg-surface p-3.5 space-y-2"
                    >
                      <div className="flex justify-between text-[12px]">
                        <span className="text-charcoal font-medium">{line.label}</span>
                        <span className="tabular-nums font-semibold text-forest">
                          {formatINR(line.amount)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={line.maxSlider}
                        step={line.step}
                        value={line.amount}
                        onChange={(e) =>
                          setEconInput((prev) => ({
                            ...prev,
                            [line.key]: Number(e.target.value),
                          }))
                        }
                        className="sheet-slider"
                      />
                    </div>
                  ))}
                  <div className="rounded-xl bg-forest text-white p-4 flex flex-col justify-between">
                    <div className="text-[12px] text-white/75">
                      Listed costs:{' '}
                      <span className="tabular-nums font-medium">
                        {formatINR(econ.totalListedCosts)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <p className="text-[11px] uppercase tracking-wider text-citrus">
                        Remaining contribution
                      </p>
                      <p className="font-serif text-3xl text-white tabular-nums">
                        {formatINR(econ.remainingContribution)}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-muted">{ECONOMICS_DISCLAIMER}</p>
              </div>
            </div>
          )}

          {/* SECTION 6: AI QUALITY */}
          {section === 'ai-quality' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-[12px] text-muted">Active catalog items</p>
                  <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                    {grounding.totalActive}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-[12px] text-muted">Grounding-ready records</p>
                  <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                    {grounding.fullyGroundedCount} / {grounding.totalActive}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-[12px] text-muted">Quiz completions</p>
                  <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                    {quizEvents.length}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                <h2 className="font-serif text-2xl font-medium text-forest">
                  Quiz Demand Distribution
                </h2>
                {(['bloom', 'noir', 'aura'] as CollectionId[]).map((col) => (
                  <div key={col} className="space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span className="uppercase font-medium text-charcoal">{col}</span>
                      <span className="tabular-nums text-muted">{quizCounts[col]} matches</span>
                    </div>
                    <div className="h-2 rounded-full bg-mist overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sage-deep"
                        style={{ width: `${(quizCounts[col] / maxQuizCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {grounding.gaps.length > 0 && (
                <div className="rounded-2xl border border-line bg-mist/60 p-4 space-y-1.5">
                  <p className="text-[12px] font-medium text-forest">
                    Catalog records missing AI grounding metadata:
                  </p>
                  {grounding.gaps.map((gap) => (
                    <p key={gap.id} className="text-[12px] text-charcoal">
                      • {gap.name}: missing {gap.missing.join(', ')}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <h2 className="font-serif text-2xl font-medium text-forest">
                  AI Recommendation Review Queue
                </h2>
                {aiLogs.length === 0 ? (
                  <div className="rounded-2xl border border-line bg-surface p-8 text-center text-[13px] text-muted">
                    No consented AI sessions logged yet.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-line bg-surface divide-y divide-line">
                    {aiLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[11px] uppercase tracking-[0.08em] text-sage-deep">
                            {log.mode} · {log.groundedCount} verified items
                            {log.userFeedback
                              ? ` · ${log.userFeedback === 'helpful' ? 'Helpful' : 'Flagged'}`
                              : ''}
                          </p>
                          <p className="text-[13px] text-charcoal truncate">{log.promptPreview}</p>
                          <p className="text-[11px] text-subtle">
                            IDs: {log.suggestedProductIds.join(', ') || 'none'} · {log.createdAtText}
                          </p>
                        </div>
                        <select
                          value={log.reviewStatus}
                          onChange={(e) =>
                            void onUpdateAiLogReview(log.id, e.target.value as AiReviewStatus)
                          }
                          aria-label={`Review status for ${log.id}`}
                          className="rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest"
                        >
                          <option value="pending">pending</option>
                          <option value="good">good</option>
                          <option value="needs_review">needs_review</option>
                          <option value="flagged">flagged</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 7: LAUNCH KIT */}
          {section === 'launch-kit' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-line bg-mist/60 p-5 text-[13px] text-forest">
                <strong>Photography reminder:</strong> Concept / AI-created perfume visuals are
                mockups for layout testing only. Before retail launch, photograph your actual
                manufactured bottle from front, back, side, and close-up.
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-medium text-forest">
                    Real Product Photography Shot List
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PHOTOGRAPHY_SHOT_LIST.map((shot) => (
                      <div
                        key={shot.index}
                        className="rounded-xl border border-line bg-ivory p-4 space-y-1"
                      >
                        <span className="font-mono text-[11px] text-sage-deep">{shot.index}</span>
                        <p className="text-[14px] font-medium text-forest">{shot.title}</p>
                        <p className="text-[12px] text-muted">{shot.spec}</p>
                        <p className="text-[11px] font-medium text-charcoal pt-1">{shot.ratio}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-medium text-forest">
                    App Image Specifications
                  </h2>
                  <dl className="divide-y divide-line text-[13px]">
                    {IMAGE_SPEC_TABLE.map((row) => (
                      <div key={row.placement} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-charcoal">{row.placement}</dt>
                        <dd className="font-mono text-[12px] text-forest">{row.format}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6 rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-medium text-forest">
                    AURA Formulation Brief
                  </h2>
                  <dl className="divide-y divide-line text-[13px]">
                    {AURA_FORMULATION_BRIEF.map((row) => (
                      <div
                        key={row.label}
                        className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4"
                      >
                        <dt className="text-muted">{row.label}</dt>
                        <dd className="font-medium text-charcoal sm:text-right">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="lg:col-span-6 rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-medium text-forest">
                    Manufacturer Compliance Checklist
                  </h2>
                  <ul className="space-y-2.5 text-[13px] text-charcoal">
                    {MANUFACTURER_CHECKLIST.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-forest" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
