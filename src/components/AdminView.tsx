import { useMemo, useState } from 'react';
import { Lock, Plus, Database, Package, TrendingUp, ClipboardList, Sparkles, Camera } from 'lucide-react';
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

type AdminTab = 'analytics' | 'products' | 'orders' | 'ai-quality' | 'launch-kit';

interface AdminViewProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail?: string | null;
  products: StoreProduct[];
  orders: OrderRecord[];
  quizEvents: QuizEventRecord[];
  aiLogs: AiLogRecord[];
  onSignIn: () => void;
  onSeedCatalog: () => Promise<number>;
  onSaveProduct: (product: StoreProduct) => Promise<void>;
  onUpdateProductField: (
    id: string,
    patch: Partial<Pick<StoreProduct, 'stock' | 'isActive' | 'price'>>
  ) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateAiLogReview: (logId: string, status: AiReviewStatus) => Promise<void>;
}

export function AdminView({
  isSignedIn,
  isAdmin,
  userEmail,
  products,
  orders,
  quizEvents,
  aiLogs,
  onSignIn,
  onSeedCatalog,
  onSaveProduct,
  onUpdateProductField,
  onUpdateOrderStatus,
  onUpdateAiLogReview,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [seedNote, setSeedNote] = useState<string | null>(null);
  const [econInput, setEconInput] = useState(BASELINE_ECONOMICS);
  const [auraInput, setAuraInput] = useState(AURA_50ML_EXAMPLE);

  // Add/Edit Product form
  const [pName, setPName] = useState('');
  const [pCol, setPCol] = useState<CollectionId>('aura');
  const [pFormat, setPFormat] = useState('Premium Perfume');
  const [pSize, setPSize] = useState('50 ml');
  const [pPrice, setPPrice] = useState(1699);
  const [pStock, setPStock] = useState(25);
  const [pIntensity, setPIntensity] = useState<IntensityLevel>('moderate');
  const [productNote, setProductNote] = useState<string | null>(null);

  const econ = useMemo(() => calculateOrderEconomics(econInput), [econInput]);
  const auraFormula = useMemo(() => calculateAuraPricingFormulas(auraInput), [auraInput]);

  if (!isSignedIn || !isAdmin) {
    return (
      <section className="mx-auto max-w-lg px-4 py-16 sm:px-6 text-center">
        <div className="rounded-2xl border border-line bg-surface p-8 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-mist text-forest">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-3xl font-medium text-forest">
            Protected Admin Console
          </h1>
          <p className="text-[14px] text-muted leading-relaxed">
            {!isSignedIn
              ? 'Sign in with an authorised SCENTORA admin Google account to manage products, inventory, customer orders, and analytics.'
              : `Your signed-in account (${userEmail ?? 'guest'}) does not have administrator permissions. Customer accounts cannot view other customers' orders or edit pricing/stock.`}
          </p>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-xl bg-forest px-5 py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </section>
    );
  }

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const validOrdersCount = orders.filter((o) => o.status !== 'cancelled').length;
  const avgOrderValue = validOrdersCount > 0 ? Math.round(totalRevenue / validOrdersCount) : 0;

  const uniqueBuyers = new Set(orders.map((o) => o.userId)).size;
  const repeatBuyers = (() => {
    const counts = new Map<string, number>();
    for (const o of orders) counts.set(o.userId, (counts.get(o.userId) ?? 0) + 1);
    return [...counts.values()].filter((c) => c > 1).length;
  })();
  const repeatRate = uniqueBuyers > 0 ? Math.round((repeatBuyers / uniqueBuyers) * 100) : 0;

  const collectionCounts: Record<CollectionId, number> = { bloom: 0, noir: 0, aura: 0 };
  for (const o of orders) {
    for (const item of o.items) {
      if (item.collectionId in collectionCounts) {
        collectionCounts[item.collectionId] += item.quantity;
      }
    }
  }
  const maxColCount = Math.max(1, ...Object.values(collectionCounts));

  const quizCounts: Record<CollectionId, number> = { bloom: 0, noir: 0, aura: 0 };
  for (const q of quizEvents) {
    if (q.topCollection in quizCounts) quizCounts[q.topCollection] += 1;
  }
  const maxQuizCount = Math.max(1, ...Object.values(quizCounts));

  const handleSeed = async () => {
    const count = await onSeedCatalog();
    setSeedNote(`Synced ${count} default catalog products to Firestore.`);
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
      formatLabel: pFormat.trim(),
      sizeMl: pSize.trim(),
      price: Math.max(0, Number(pPrice)),
      priceRange: formatINR(pPrice),
      stock: Math.max(0, Number(pStock)),
      intensity: pIntensity,
      families: pCol === 'bloom' ? ['floral'] : pCol === 'noir' ? ['woody'] : ['fresh', 'citrus'],
      occasions: pCol === 'noir' ? ['evening'] : ['daily', 'casual'],
      moodLine: `${pCol.toUpperCase()} · ${pSize}`,
      description: `Added via SCENTORA Admin for the ${pCol.toUpperCase()} collection direction.`,
      image: fallbackImg,
      isActive: true,
    });
    setPName('');
    setProductNote('Product saved to database.');
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-deep">
            Authorised admin · {userEmail}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-medium text-forest">
            SCENTORA Console
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSeed}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-forest hover:bg-mist"
        >
          <Database className="h-3.5 w-3.5" />
          <span>Sync default catalog</span>
        </button>
      </div>

      {seedNote && (
        <p className="rounded-xl bg-mist px-4 py-2.5 text-[13px] text-forest">{seedNote}</p>
      )}

      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {(
          [
            { id: 'analytics', label: 'Analytics & Pricing', icon: TrendingUp },
            { id: 'products', label: `Products (${products.length})`, icon: Package },
            { id: 'orders', label: `Orders (${orders.length})`, icon: ClipboardList },
            { id: 'ai-quality', label: `AI Quality (${aiLogs.length})`, icon: Sparkles },
            { id: 'launch-kit', label: 'Launch Kit', icon: Camera },
          ] as { id: AdminTab; label: string; icon: typeof TrendingUp }[]
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] transition-colors ${
                tab === item.id
                  ? 'bg-forest font-medium text-white'
                  : 'border border-line bg-surface text-charcoal hover:border-forest/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Active orders', value: String(validOrdersCount) },
              { label: 'Total revenue', value: formatINR(totalRevenue) },
              { label: 'Avg. order value', value: formatINR(avgOrderValue) },
              { label: 'Repeat buyer rate', value: `${repeatRate}%` },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-line bg-surface p-5"
              >
                <p className="text-[12px] text-muted">{kpi.label}</p>
                <p className="mt-2 font-serif text-3xl font-medium text-forest tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Units ordered by collection
              </h2>
              <div className="space-y-3">
                {(['bloom', 'noir', 'aura'] as CollectionId[]).map((col) => (
                  <div key={col} className="space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span className="uppercase font-medium text-charcoal">{col}</span>
                      <span className="tabular-nums text-muted">{collectionCounts[col]} units</span>
                    </div>
                    <div className="h-2 rounded-full bg-mist overflow-hidden">
                      <div
                        className="h-full rounded-full bg-forest"
                        style={{ width: `${(collectionCounts[col] / maxColCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Quiz demand ({quizEvents.length} completed)
              </h2>
              <div className="space-y-3">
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
            </div>
          </div>

          {/* Formulas A–E: ₹1,699 50ml AURA Launch Pricing Calculator */}
          <div className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="inline-block rounded-lg bg-citrus px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-forest">
                  Formulas A–E · Pre-Launch Model
                </span>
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
                { key: 'customerPrice' as const, label: 'Customer Price (incl. tax)', min: 499, max: 3999, step: 50, suffix: '' },
                { key: 'taxRatePercent' as const, label: 'Assumed GST (%)', min: 0, max: 28, step: 1, suffix: '%' },
                { key: 'cogs' as const, label: 'Formula A: COGS (total)', min: 150, max: 1200, step: 10, suffix: '' },
                { key: 'shippingAndFulfilment' as const, label: 'Shipping & Fulfilment', min: 40, max: 300, step: 5, suffix: '' },
                { key: 'paymentFeePercent' as const, label: 'Payment Fee (%)', min: 0, max: 5, step: 0.5, suffix: '%' },
                { key: 'discount' as const, label: 'Discounts', min: 0, max: 500, step: 10, suffix: '' },
                { key: 'marketingCac' as const, label: 'Acquisition Cost (CAC)', min: 0, max: 1000, step: 10, suffix: '' },
                { key: 'monthlyFixedCosts' as const, label: 'Monthly Fixed Costs', min: 25000, max: 500000, step: 5000, suffix: '' },
              ].map((field) => (
                <label key={field.key} className="rounded-xl border border-line bg-ivory p-3 space-y-1.5 text-[12px]">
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
              <div className="rounded-xl border border-line bg-mist/70 p-4">
                <p className="text-[11px] uppercase tracking-wider text-sage-deep">Formula B · Net Sales</p>
                <p className="mt-1 font-serif text-3xl text-forest tabular-nums">{formatINR(auraFormula.netSales)}</p>
                <p className="text-[11px] text-muted tabular-nums">Fee: {formatINR(auraFormula.paymentFee)}</p>
              </div>
              <div className="rounded-xl border border-line bg-mist/70 p-4">
                <p className="text-[11px] uppercase tracking-wider text-sage-deep">Formula C · Gross Margin</p>
                <p className="mt-1 font-serif text-3xl text-forest tabular-nums">{auraFormula.grossMarginPercent}%</p>
                <p className="text-[11px] text-muted tabular-nums">COGS: {formatINR(auraFormula.cogs)}</p>
              </div>
              <div className="rounded-xl bg-forest text-white p-4">
                <p className="text-[11px] uppercase tracking-wider text-citrus">Formula D · Contribution</p>
                <p className="mt-1 font-serif text-3xl tabular-nums">{formatINR(auraFormula.contributionPerOrder)}</p>
                <p className="text-[11px] text-white/80 tabular-nums">{auraFormula.contributionMarginPercent}% of net sales</p>
              </div>
              <div className="rounded-xl border border-line bg-mist/70 p-4">
                <p className="text-[11px] uppercase tracking-wider text-sage-deep">Formula E · Break-even</p>
                <p className="mt-1 font-serif text-3xl text-forest tabular-nums">
                  {auraFormula.breakEvenUnits !== null ? `${auraFormula.breakEvenUnits} units` : 'N/A'}
                </p>
                <p className="text-[11px] text-muted">per month to cover fixed costs</p>
              </div>
            </div>
            <p className="text-[11px] text-subtle">
              Illustrative only — assumed GST (18%) and costs must be confirmed by your CA and actual manufacturer quotes before publishing final prices.
            </p>
          </div>

          {/* Illustrative ₹2,499 Order Economics Sheet */}
          <div className="rounded-xl border border-line bg-mist/60 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Illustrative ₹2,499 Order Economics (Legacy Baseline)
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
                <div key={line.key} className="rounded-xl border border-line bg-surface p-3.5 space-y-2">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-charcoal font-medium">{line.label}</span>
                    <span className="tabular-nums font-semibold text-forest">{formatINR(line.amount)}</span>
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
                  Listed costs: <span className="tabular-nums font-medium">{formatINR(econ.totalListedCosts)}</span>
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

      {tab === 'products' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateProduct}
            className="lg:col-span-4 rounded-xl border border-line bg-surface p-5 space-y-3 self-start"
          >
            <h2 className="font-serif text-2xl font-medium text-forest">Add product</h2>
            <input
              placeholder="Product name"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              required
              className="w-full rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={pCol}
                onChange={(e) => setPCol(e.target.value as CollectionId)}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              >
                <option value="aura">AURA</option>
                <option value="bloom">BLOOM</option>
                <option value="noir">NOIR</option>
              </select>
              <select
                value={pIntensity}
                onChange={(e) => setPIntensity(e.target.value as IntensityLevel)}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              >
                <option value="soft">Soft</option>
                <option value="moderate">Moderate</option>
                <option value="bold">Bold</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Format (Premium Perfume)"
                value={pFormat}
                onChange={(e) => setPFormat(e.target.value)}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              />
              <input
                placeholder="Size (50 ml)"
                value={pSize}
                onChange={(e) => setPSize(e.target.value)}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                placeholder="Price ₹"
                value={pPrice}
                onChange={(e) => setPPrice(Number(e.target.value))}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] tabular-nums"
              />
              <input
                type="number"
                placeholder="Stock"
                value={pStock}
                onChange={(e) => setPStock(Number(e.target.value))}
                className="rounded-xl border border-line bg-ivory px-3 py-2 text-[13px] tabular-nums"
              />
            </div>
            {productNote && <p className="text-[12px] text-forest">{productNote}</p>}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Save product</span>
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2.5">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-sage-deep">
                    {product.collectionId} · {product.sizeMl}
                  </p>
                  <p className="text-[14px] font-medium text-forest">{product.name}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[13px] font-semibold text-forest tabular-nums">
                    {formatINR(product.price)}
                  </span>
                  <label className="flex items-center gap-1 text-[12px] text-muted">
                    Stock
                    <input
                      type="number"
                      min={0}
                      defaultValue={product.stock}
                      onBlur={(e) => {
                        const val = Math.max(0, Number(e.target.value));
                        if (val !== product.stock) {
                          void onUpdateProductField(product.id, { stock: val });
                        }
                      }}
                      className="w-16 rounded-lg border border-line bg-ivory px-2 py-1 text-[12px] tabular-nums text-charcoal"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProductField(product.id, { isActive: !product.isActive })
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      product.isActive
                        ? 'bg-mist text-forest'
                        : 'border border-line text-muted'
                    }`}
                  >
                    {product.isActive ? 'Active' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-10 text-center text-[13px] text-muted">
              No customer orders submitted yet.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-line bg-surface p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[13px] font-semibold text-forest">
                      {order.orderReference}
                    </p>
                    <p className="text-[12px] text-muted">
                      {order.customerName} · {order.customerEmail} · {order.customerPhone}
                    </p>
                    <p className="text-[12px] text-subtle">
                      {order.shippingAddress}, {order.city} — {order.pincode}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[15px] font-semibold text-forest tabular-nums">
                      {formatINR(order.total)}
                    </span>
                    <select
                      value={order.status}
                      onChange={(e) =>
                        onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                      }
                      aria-label={`Order status for ${order.orderReference}`}
                      className="rounded-xl border border-line bg-ivory px-3 py-1.5 text-[12px] font-medium text-forest"
                    >
                      <option value="pending">pending</option>
                      <option value="confirmed">confirmed</option>
                      <option value="packed">packed</option>
                      <option value="shipped">shipped</option>
                      <option value="delivered">delivered</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </div>
                </div>
                <div className="border-t border-line pt-2 text-[12px] text-charcoal">
                  {order.items.map((item, idx) => (
                    <span key={`${item.productId}-${idx}`} className="mr-4 inline-block">
                      {item.name} ({item.sizeLabel}) × {item.quantity}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'ai-quality' && (() => {
        const grounding = evaluateCatalogGrounding(products);
        return (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-[12px] text-muted">Active catalog items</p>
                <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                  {grounding.totalActive}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-[12px] text-muted">Grounding-ready records</p>
                <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                  {grounding.fullyGroundedCount} / {grounding.totalActive}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-[12px] text-muted">Logged AI interactions</p>
                <p className="mt-1.5 font-serif text-3xl text-forest tabular-nums">
                  {aiLogs.length}
                </p>
              </div>
            </div>

            {grounding.gaps.length > 0 && (
              <div className="rounded-xl border border-forest/30 bg-mist/60 p-4 space-y-1.5">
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
                AI recommendation review queue
              </h2>
              {aiLogs.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-8 text-center text-[13px] text-muted">
                  No consented AI sessions logged yet.
                </div>
              ) : (
                aiLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.1em]">
                        <span className="rounded-md bg-mist px-2 py-0.5 font-medium text-forest">
                          {log.mode}
                        </span>
                        <span className="text-muted tabular-nums">
                          {log.groundedCount} verified items
                        </span>
                        {log.userFeedback && (
                          <span className="rounded-md bg-citrus px-2 py-0.5 font-medium text-forest">
                            {log.userFeedback === 'helpful' ? 'Helpful' : 'Flagged by user'}
                          </span>
                        )}
                      </div>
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
                ))
              )}
            </div>
          </div>
        );
      })()}

      {tab === 'launch-kit' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-forest/20 bg-mist/60 p-5 text-[13px] text-forest">
            <strong>Photography reminder:</strong> Concept / AI-created perfume visuals are mockups
            for layout testing only. Before retail launch, photograph your actual manufactured bottle
            from front, back, side, and close-up so buyers see the exact bottle and label they will receive.
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Real Product Photography Shot List
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {PHOTOGRAPHY_SHOT_LIST.map((shot) => (
                  <div key={shot.index} className="rounded-xl border border-line bg-ivory p-4 space-y-1">
                    <span className="font-mono text-[11px] text-sage-deep">{shot.index}</span>
                    <p className="text-[14px] font-medium text-forest">{shot.title}</p>
                    <p className="text-[12px] text-muted">{shot.spec}</p>
                    <p className="text-[11px] font-medium text-charcoal pt-1">{shot.ratio}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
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
            <div className="lg:col-span-6 rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                AURA Formulation Brief
              </h2>
              <dl className="divide-y divide-line text-[13px]">
                {AURA_FORMULATION_BRIEF.map((row) => (
                  <div key={row.label} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4">
                    <dt className="text-muted">{row.label}</dt>
                    <dd className="font-medium text-charcoal sm:text-right">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-6 rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-forest">
                Manufacturer Compliance Checklist
              </h2>
              <ul className="space-y-2.5 text-[13px] text-charcoal">
                {MANUFACTURER_CHECKLIST.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-forest" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-subtle pt-1">
                Do not invent fragrance notes or longevity claims in the app until finished batches pass lab testing.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
