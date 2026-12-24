import { StoreProduct } from '../data/catalog';
import { toVerifiedCatalogSlice } from '../utils/intelligence';

export interface AiChatMessage {
  role: 'user' | 'assistant';
  text: string;
  suggestedProductIds?: string[];
  followUpQuestions?: string[];
}

export interface AiChatResponse {
  reply: string;
  suggestedProductIds: string[];
  followUpQuestions: string[];
  groundingNote: string;
}

export interface AiSmartMatchResponse {
  overallSummary: string;
  matches: Array<{
    productId: string;
    matchScore: number;
    noteDirection: string;
    whyItFits: string;
  }>;
  disclaimer: string;
}

export interface AiLayeringResponse {
  primaryId: string;
  secondaryId: string;
  combinedProfile: string;
  orderSteps: string[];
  bestFor: string;
  safetyNote: string;
}

export interface AiOccasionResponse {
  occasion: string;
  primaryId: string;
  backupId: string;
  wearTip: string;
  reason: string;
}

export interface AiGiftResponse {
  recommendedIds: string[];
  rationale: string;
  cardNote: string;
  maxBudget: number;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) {
      throw new Error(data.error || 'Could not reach SCENTORA AI right now.');
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('SCENTORA AI took too long to respond. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function requestAiChat(params: {
  message: string;
  history: AiChatMessage[];
  products: StoreProduct[];
  profileContext?: Record<string, unknown> | null;
}): Promise<AiChatResponse> {
  return postJson<AiChatResponse>('/api/ai/chat', {
    message: params.message,
    history: params.history.map((h) => ({ role: h.role, text: h.text })),
    catalog: toVerifiedCatalogSlice(params.products),
    profileContext: params.profileContext ?? undefined,
  });
}

export async function requestSmartMatch(params: {
  moodNote: string;
  products: StoreProduct[];
  profileContext?: Record<string, unknown> | null;
}): Promise<AiSmartMatchResponse> {
  return postJson<AiSmartMatchResponse>('/api/ai/smart-match', {
    moodNote: params.moodNote,
    catalog: toVerifiedCatalogSlice(params.products),
    profileContext: params.profileContext ?? undefined,
  });
}

export async function requestLayeringPlan(params: {
  primaryId?: string;
  secondaryId?: string;
  goal?: string;
  products: StoreProduct[];
}): Promise<AiLayeringResponse> {
  return postJson<AiLayeringResponse>('/api/ai/layering', {
    primaryId: params.primaryId,
    secondaryId: params.secondaryId,
    goal: params.goal,
    catalog: toVerifiedCatalogSlice(params.products),
  });
}

export async function requestOccasionPlan(params: {
  occasion: string;
  note?: string;
  products: StoreProduct[];
}): Promise<AiOccasionResponse> {
  return postJson<AiOccasionResponse>('/api/ai/occasion-planner', {
    occasion: params.occasion,
    note: params.note,
    catalog: toVerifiedCatalogSlice(params.products),
  });
}

export async function requestGiftFinder(params: {
  maxBudget: number;
  occasion: string;
  recipientStyle: string;
  products: StoreProduct[];
}): Promise<AiGiftResponse> {
  return postJson<AiGiftResponse>('/api/ai/gift-finder', {
    maxBudget: params.maxBudget,
    occasion: params.occasion,
    recipientStyle: params.recipientStyle,
    catalog: toVerifiedCatalogSlice(params.products),
  });
}
