import { useState } from 'react';
import {
  Send,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { StoreProduct } from '../data/catalog';
import { formatINR } from '../utils/economics';
import {
  CustomerInsightsSummary,
  SubscriptionPlanTemplate,
} from '../utils/intelligence';
import {
  AiChatMessage,
  requestAiChat,
} from '../services/aiClient';
import {
  AiLogMode,
  SubscriptionRecord,
} from '../services/firestoreService';
import {
  GiftFinderPanel,
  LayeringStudioPanel,
  OccasionPlannerPanel,
  SmartMatchPanel,
} from './IntelligenceStudioTabs';
import {
  DiscoverySubscriptionPanel,
  SmartInsightsPanel,
} from './InsightsAndPlansPanels';
import { ResilientImage } from './ResilientImage';

type StudioTab =
  | 'chat'
  | 'smart-match'
  | 'layering'
  | 'occasion'
  | 'gift'
  | 'insights'
  | 'subscription';

interface IntelligenceViewProps {
  isSignedIn: boolean;
  aiConsentEnabled: boolean;
  products: StoreProduct[];
  profileContext: Record<string, unknown> | null;
  insights: CustomerInsightsSummary;
  subscriptions: SubscriptionRecord[];
  onSignIn: () => void;
  onToggleAiConsent: (next: boolean) => Promise<void>;
  onSelectProduct: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct) => void;
  onLogAi: (
    mode: AiLogMode,
    promptPreview: string,
    suggestedIds: string[],
    feedback?: 'helpful' | 'not_helpful'
  ) => void;
  onStartSubscription: (plan: SubscriptionPlanTemplate, intervalDays: number) => Promise<void>;
  onToggleSubscription: (sub: SubscriptionRecord) => Promise<void>;
  onRemoveSubscription: (id: string) => Promise<void>;
}

const STARTER_PROMPTS = [
  'Suggest a fresh perfume for office',
  'Warm woody scent for evening dinner',
  'Best gift under ₹2,500',
  'How should I start with SCENTORA?',
];

export function IntelligenceView({
  isSignedIn,
  aiConsentEnabled,
  products,
  profileContext,
  insights,
  subscriptions,
  onSignIn,
  onToggleAiConsent,
  onSelectProduct,
  onQuickAdd,
  onLogAi,
  onStartSubscription,
  onToggleSubscription,
  onRemoveSubscription,
}: IntelligenceViewProps) {
  const [tab, setTab] = useState<StudioTab>('chat');
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<Record<number, 'helpful' | 'not_helpful'>>({});

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: AiChatMessage = { role: 'user', text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft('');
    setLoading(true);
    setError(null);

    try {
      const res = await requestAiChat({
        message: clean,
        history: messages,
        products,
        profileContext: aiConsentEnabled ? profileContext : null,
      });

      const assistantMsg: AiChatMessage = {
        role: 'assistant',
        text: res.reply,
        suggestedProductIds: res.suggestedProductIds,
        followUpQuestions: res.followUpQuestions,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      onLogAi('chat', clean, res.suggestedProductIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Assistant unavailable right now.');
    } finally {
      setLoading(false);
    }
  };

  const tabItems: { id: StudioTab; label: string }[] = [
    { id: 'chat', label: 'AI Assistant & Chat' },
    { id: 'smart-match', label: 'Smart Match' },
    { id: 'layering', label: 'Layering Studio' },
    { id: 'occasion', label: 'Occasion Planner' },
    { id: 'gift', label: 'Gift Finder' },
    { id: 'insights', label: 'Insights' },
    { id: 'subscription', label: 'Discovery & Plans' },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 sm:py-10 space-y-6">
      {/* Header + Consent */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-block rounded-lg bg-citrus px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-forest">
            SCENTORA V3 · Fragrance Intelligence
          </span>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-forest">
            AI Fragrance Studio
          </h1>
          <p className="mt-1.5 text-[14px] text-muted max-w-2xl">
            Ask in natural language, pair two scents, plan occasions, or find gifts — strictly
            grounded in our verified pre-launch catalog without unsupported ingredient or longevity claims.
          </p>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12px] text-charcoal cursor-pointer shrink-0">
          <ShieldCheck className="h-4 w-4 text-forest shrink-0" />
          <span>Use my profile for AI</span>
          <input
            type="checkbox"
            checked={aiConsentEnabled}
            onChange={(e) => void onToggleAiConsent(e.target.checked)}
            className="h-4 w-4 accent-[#263C32]"
          />
        </label>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-line pb-3">
        {tabItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-[13px] transition-colors ${
                active
                  ? 'bg-forest font-medium text-white'
                  : 'border border-line bg-surface text-charcoal hover:border-forest/40'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1 & 2. SCENTORA AI Assistant + Interactive Fragrance Chat */}
      {tab === 'chat' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 flex flex-col rounded-2xl border border-line bg-surface overflow-hidden min-h-[460px]">
            <div className="flex-1 p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[540px]">
              {messages.length === 0 ? (
                <div className="py-6 space-y-5">
                  <div className="max-w-lg">
                    <h2 className="font-serif text-3xl font-medium text-forest">
                      What are you looking to wear today?
                    </h2>
                    <p className="mt-2 text-[13px] text-muted leading-relaxed">
                      Tell me your setting, weather, mood, or budget in English or Hinglish. I will
                      suggest options only from verified SCENTORA bottles.
                    </p>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {STARTER_PROMPTS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void sendMessage(p)}
                        className="rounded-xl border border-line bg-ivory px-4 py-3 text-left text-[13px] text-charcoal hover:border-forest/40 hover:bg-mist/60 transition-colors"
                      >
                        &ldquo;{p}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col gap-2 ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-forest text-white'
                          : 'border border-line bg-ivory text-charcoal'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {msg.role === 'assistant' &&
                      msg.suggestedProductIds &&
                      msg.suggestedProductIds.length > 0 && (
                        <div className="grid gap-2.5 sm:grid-cols-2 w-full max-w-[92%]">
                          {msg.suggestedProductIds.map((id) => {
                            const prod = products.find((p) => p.id === id);
                            if (!prod) return null;
                            return (
                              <div
                                key={id}
                                className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5"
                              >
                                <ResilientImage
                                  src={prod.image}
                                  alt={prod.name}
                                  className="h-14 w-12 shrink-0 rounded-lg object-cover bg-mist"
                                />
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => onSelectProduct(prod)}
                                    className="truncate block text-[13px] font-medium text-forest hover:underline text-left"
                                  >
                                    {prod.name}
                                  </button>
                                  <p className="text-[12px] font-semibold text-charcoal tabular-nums">
                                    {formatINR(prod.price)}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onQuickAdd(prod)}
                                  aria-label={`Add ${prod.name}`}
                                  className="rounded-lg border border-line bg-ivory p-1.5 text-forest hover:bg-forest hover:text-white"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {msg.followUpQuestions?.slice(0, 2).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void sendMessage(q)}
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-forest hover:bg-mist"
                          >
                            {q}
                          </button>
                        ))}
                        {isSignedIn && (
                          <div className="flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              disabled={Boolean(feedbackSent[idx])}
                              onClick={() => {
                                setFeedbackSent((prev) => ({ ...prev, [idx]: 'helpful' }));
                                onLogAi(
                                  'chat',
                                  messages[idx - 1]?.text ?? 'Chat reply',
                                  msg.suggestedProductIds ?? [],
                                  'helpful'
                                );
                              }}
                              aria-label="Helpful reply"
                              className={`p-1 rounded ${
                                feedbackSent[idx] === 'helpful'
                                  ? 'text-forest bg-mist'
                                  : 'text-subtle hover:text-forest'
                              }`}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(feedbackSent[idx])}
                              onClick={() => {
                                setFeedbackSent((prev) => ({ ...prev, [idx]: 'not_helpful' }));
                                onLogAi(
                                  'chat',
                                  messages[idx - 1]?.text ?? 'Chat reply',
                                  msg.suggestedProductIds ?? [],
                                  'not_helpful'
                                );
                              }}
                              aria-label="Not helpful reply"
                              className={`p-1 rounded ${
                                feedbackSent[idx] === 'not_helpful'
                                  ? 'text-red-700 bg-red-50'
                                  : 'text-subtle hover:text-forest'
                              }`}
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}

              {loading && (
                <div className="rounded-2xl border border-line bg-mist/60 px-4 py-3 text-[13px] text-forest w-fit">
                  Thinking with verified SCENTORA catalog...
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className="border-t border-line bg-ivory p-3 flex gap-2"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask e.g. Suggest a fresh perfume for office..."
                maxLength={600}
                className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[14px] text-charcoal placeholder:text-subtle focus:border-forest focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !draft.trim()}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-[13px] font-medium text-white hover:bg-forest-hover disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-line bg-mist/70 p-5 space-y-3">
              <h3 className="font-serif text-2xl font-medium text-forest">
                Grounded guidance
              </h3>
              <ul className="space-y-2 text-[13px] text-charcoal/90 leading-relaxed">
                <li>• Uses only active products in SCENTORA&apos;s verified catalog.</li>
                <li>• Never invents chemical ingredients, allergen safety, or exact longevity hours.</li>
                <li>• {aiConsentEnabled ? 'Personalisation consent is ON.' : 'Personalisation consent is OFF — only your current message is sent.'}</li>
              </ul>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-sage-deep">
                Explore V3 modules
              </p>
              {(
                [
                  { id: 'smart-match', label: 'Smart Scent Match' },
                  { id: 'layering', label: 'Fragrance Layering Studio' },
                  { id: 'occasion', label: 'Occasion-Based Planner' },
                  { id: 'gift', label: 'AI Gift Finder' },
                  { id: 'insights', label: 'Smart Fragrance Insights' },
                  { id: 'subscription', label: 'Discovery & Subscriptions' },
                ] as { id: StudioTab; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTab(m.id)}
                  className="block w-full rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-left text-[13px] font-medium text-forest hover:bg-mist transition-colors"
                >
                  {m.label}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {tab === 'smart-match' && (
        <SmartMatchPanel
          products={products}
          profileContext={aiConsentEnabled ? profileContext : null}
          onSelectProduct={onSelectProduct}
          onQuickAdd={onQuickAdd}
          onLogAi={onLogAi}
        />
      )}

      {tab === 'layering' && (
        <LayeringStudioPanel
          products={products}
          profileContext={aiConsentEnabled ? profileContext : null}
          onSelectProduct={onSelectProduct}
          onQuickAdd={onQuickAdd}
          onLogAi={onLogAi}
        />
      )}

      {tab === 'occasion' && (
        <OccasionPlannerPanel
          products={products}
          profileContext={aiConsentEnabled ? profileContext : null}
          onSelectProduct={onSelectProduct}
          onQuickAdd={onQuickAdd}
          onLogAi={onLogAi}
        />
      )}

      {tab === 'gift' && (
        <GiftFinderPanel
          products={products}
          profileContext={aiConsentEnabled ? profileContext : null}
          onSelectProduct={onSelectProduct}
          onQuickAdd={onQuickAdd}
          onLogAi={onLogAi}
        />
      )}

      {tab === 'insights' && <SmartInsightsPanel insights={insights} />}

      {tab === 'subscription' && (
        <DiscoverySubscriptionPanel
          isSignedIn={isSignedIn}
          dominantCollection={insights.dominantCollection}
          subscriptions={subscriptions}
          products={products}
          onSignIn={onSignIn}
          onStartSubscription={onStartSubscription}
          onToggleSubscription={onToggleSubscription}
          onRemoveSubscription={onRemoveSubscription}
          onQuickAdd={onQuickAdd}
        />
      )}
    </section>
  );
}
