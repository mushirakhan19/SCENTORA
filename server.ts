import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_STORE_PRODUCTS } from './src/data/catalog.ts';
import {
  filterProductsByBudget,
  sanitizeAiProductIds,
  toVerifiedCatalogSlice,
  type VerifiedCatalogItem,
} from './src/utils/intelligence.ts';

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-3.5-flash-lite';

const app = express();
app.use(express.json({ limit: '64kb' }));

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 18000,
    },
  });
}

function resolveVerifiedCatalog(clientCatalog: unknown): VerifiedCatalogItem[] {
  const fallback = toVerifiedCatalogSlice(DEFAULT_STORE_PRODUCTS);
  if (!Array.isArray(clientCatalog) || clientCatalog.length === 0) {
    return fallback;
  }

  const sanitized: VerifiedCatalogItem[] = [];
  for (const raw of clientCatalog.slice(0, 20)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.slice(0, 100) : '';
    const name = typeof item.name === 'string' ? item.name.slice(0, 80) : '';
    const price = Number(item.price);
    if (!id || !name || !Number.isFinite(price) || price < 0) continue;

    sanitized.push({
      id,
      name,
      collectionId:
        item.collectionId === 'bloom' || item.collectionId === 'noir' || item.collectionId === 'aura'
          ? item.collectionId
          : 'aura',
      formatLabel: typeof item.formatLabel === 'string' ? item.formatLabel.slice(0, 60) : 'Perfume',
      sizeMl: typeof item.sizeMl === 'string' ? item.sizeMl.slice(0, 30) : '50 ml',
      price: Math.round(price),
      intensity:
        item.intensity === 'soft' || item.intensity === 'moderate' || item.intensity === 'bold'
          ? item.intensity
          : 'moderate',
      families: Array.isArray(item.families)
        ? item.families.filter((f): f is VerifiedCatalogItem['families'][number] =>
            ['fresh', 'floral', 'woody', 'citrus', 'sweet'].includes(String(f))
          ).slice(0, 5)
        : ['fresh'],
      occasions: Array.isArray(item.occasions)
        ? item.occasions.filter((o): o is VerifiedCatalogItem['occasions'][number] =>
            ['daily', 'evening', 'casual', 'gifting'].includes(String(o))
          ).slice(0, 4)
        : ['daily'],
      moodLine: typeof item.moodLine === 'string' ? item.moodLine.slice(0, 120) : '',
      description: typeof item.description === 'string' ? item.description.slice(0, 280) : '',
    });
  }

  return sanitized.length > 0 ? sanitized : fallback;
}

const STRICT_GROUNDING_INSTRUCTION = `
You are SCENTORA AI, a calm, knowledgeable, understated fragrance companion for the AURA pre-launch collection.
CRITICAL GROUNDING RULES:
1. Recommend ONLY products present in the VERIFIED_CATALOG JSON provided in the prompt, using their exact "id" values.
2. NEVER invent product names, prices, discounts, formulas, raw chemical ingredients, allergen guarantees, skin-safety claims, or exact longevity hours (e.g., do not say "lasts 12 hours" or "hypoallergenic" or "contains ISO E Super").
3. Be transparent that 01 BLOOM, 02 NOIR, and 03 AURA are proposed pre-launch scent directions whose exact formulas and skin longevity testing are still in development.
4. Keep copy warm, concise, practical, and free of hype or emojis. Always reply in natural English (unless the user writes in Hinglish/Hindi, in which case reply comfortably in clean Hinglish).
5. Always return valid JSON matching the requested schema.
`.trim();

async function callGeminiJson<T>(prompt: string, schema: Record<string, unknown>): Promise<T> {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY_MISSING');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: prompt,
    system_instruction: STRICT_GROUNDING_INSTRUCTION,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('EMPTY_AI_RESPONSE');
  }
  return JSON.parse(rawText) as T;
}

function handleRouteError(res: express.Response, error: unknown): void {
  const code = (error as { statusCode?: number; status?: number })?.statusCode
    ?? (error as { status?: number })?.status;
  const message = error instanceof Error ? error.message : 'Unexpected server error';

  if (code === 503 || message === 'GEMINI_API_KEY_MISSING') {
    res.status(503).json({
      error: 'AI Assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  if (code === 429 || message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI Assistant is busy right now. Please wait a few seconds and try again.',
    });
    return;
  }

  if (message.includes('TimeoutError') || message.includes('timed out') || message.includes('aborted')) {
    res.status(504).json({
      error: 'SCENTORA AI took too long to respond. Please try again in a moment.',
    });
    return;
  }

  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    res.status(502).json({
      error: 'Please check the attached API key in Settings > Secrets.',
    });
    return;
  }

  res.status(502).json({
    error: 'Could not generate fragrance guidance right now. Please try again.',
  });
}

// ---------- Health Check ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(getAiClient()) });
});

// ---------- Locked Admin Auth (Strictly mushirakhan070@gmail.com + Server-Side Password) ----------
const AUTHORIZED_ADMIN_EMAIL = 'mushirakhan070@gmail.com';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;

const SESSION_SIGNING_KEY =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16
    ? process.env.ADMIN_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredAdminCredential {
  email: string;
  salt: string;
  hashHex: string;
}

let claimedAdminCredential: StoredAdminCredential | null = null;
const revokedTokenHashes = new Set<string>();
const loginAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Still perform a dummy comparison to reduce timing variance
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hashHex: derived };
}

function verifyPasswordAgainstStored(password: string, stored: StoredAdminCredential): boolean {
  const candidate = hashPassword(password, stored.salt).hashHex;
  const bufA = Buffer.from(candidate, 'hex');
  const bufB = Buffer.from(stored.hashHex, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminPassword(): string {
  const raw = (process.env.ADMIN_PASSWORD ?? '').trim();
  return raw.startsWith('MY_ADMIN_') ? '' : raw;
}

function validateStrongPassword(password: string): string | null {
  if (password.length < 10) return 'Password must be at least 10 characters long.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

function signAdminToken(email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ email, exp: expiresAt, jti: crypto.randomBytes(12).toString('hex') }),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

function tokenFingerprint(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifyAdminToken(token: string): { valid: boolean; email?: string; expiresAt?: number } {
  if (!token || revokedTokenHashes.has(tokenFingerprint(token))) {
    return { valid: false };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  if (!safeEqualText(signature, expectedSig)) return { valid: false };

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (
      !parsed.email ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now() ||
      !safeEqualText(parsed.email.toLowerCase(), AUTHORIZED_ADMIN_EMAIL)
    ) {
      return { valid: false };
    }
    return { valid: true, email: parsed.email, expiresAt: parsed.exp };
  } catch {
    return { valid: false };
  }
}

function checkRateLimit(req: express.Request): boolean {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const now = Date.now();
  const entry = loginAttemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttemptsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function resetRateLimit(req: express.Request): void {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  loginAttemptsByIp.delete(ip);
}

app.get('/api/admin/status', (_req, res) => {
  const envConfigured = getEnvAdminPassword().length > 0;
  const setupRequired = !envConfigured && !claimedAdminCredential;
  res.json({ envConfigured, setupRequired });
});

app.post('/api/admin/setup', (req, res) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    return;
  }
  if (getEnvAdminPassword().length > 0 || claimedAdminCredential) {
    res.status(409).json({ error: 'Admin password is already configured. Please sign in.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!safeEqualText(email, AUTHORIZED_ADMIN_EMAIL)) {
    res.status(403).json({ error: 'Only the authorised administrator email can claim access.' });
    return;
  }

  const strengthError = validateStrongPassword(password);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }

  const { salt, hashHex } = hashPassword(password);
  claimedAdminCredential = { email: AUTHORIZED_ADMIN_EMAIL, salt, hashHex };
  resetRateLimit(req);

  const session = signAdminToken(AUTHORIZED_ADMIN_EMAIL);
  res.json({
    ok: true,
    email: AUTHORIZED_ADMIN_EMAIL,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

app.post('/api/admin/login', (req, res) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const envPassword = getEnvAdminPassword();

  if (!email || !password) {
    res.status(400).json({ error: 'Enter both email address and password.' });
    return;
  }

  const emailOk = safeEqualText(email, AUTHORIZED_ADMIN_EMAIL);
  let passwordOk = false;

  if (envPassword.length > 0) {
    // Environment secret always overrides any in-memory claimed credential
    passwordOk = safeEqualText(password, envPassword);
  } else if (claimedAdminCredential) {
    passwordOk = verifyPasswordAgainstStored(password, claimedAdminCredential);
  } else {
    res.status(409).json({ error: 'Create your admin password first to unlock the console.' });
    return;
  }

  if (!emailOk || !passwordOk) {
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }

  resetRateLimit(req);
  const session = signAdminToken(AUTHORIZED_ADMIN_EMAIL);
  res.json({
    ok: true,
    email: AUTHORIZED_ADMIN_EMAIL,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

app.get('/api/admin/verify', (req, res) => {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const result = verifyAdminToken(token);
  if (!result.valid) {
    res.status(401).json({ valid: false });
    return;
  }
  res.json({ valid: true, email: result.email, expiresAt: result.expiresAt });
});

app.post('/api/admin/logout', (req, res) => {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (token) {
    revokedTokenHashes.add(tokenFingerprint(token));
  }
  res.json({ ok: true });
});

// ---------- 1 & 2. Conversational Assistant / Chat ----------
app.post('/api/ai/chat', async (req, res) => {
  try {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 600) {
      res.status(400).json({ error: 'Enter a message between 1 and 600 characters.' });
      return;
    }

    const catalog = resolveVerifiedCatalog(req.body?.catalog);
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-6)
          .filter(
            (h: unknown): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(h) &&
              typeof h === 'object' &&
              ((h as { role?: string }).role === 'user' ||
                (h as { role?: string }).role === 'assistant') &&
              typeof (h as { text?: unknown }).text === 'string'
          )
          .map((h: { role: 'user' | 'assistant'; text: string }) => ({
            role: h.role,
            text: h.text.slice(0, 400),
          }))
      : [];

    const profileContext =
      req.body?.profileContext && typeof req.body.profileContext === 'object'
        ? JSON.stringify(req.body.profileContext).slice(0, 600)
        : 'Guest / consent off — use only the current message.';

    const prompt = JSON.stringify({
      task: 'Answer the customer fragrance question concisely using ONLY VERIFIED_CATALOG items.',
      customerProfile: profileContext,
      recentHistory: history,
      userMessage: rawMessage,
      VERIFIED_CATALOG: catalog,
    });

    const result = await callGeminiJson<{
      reply: string;
      suggestedProductIds: string[];
      followUpQuestions: string[];
    }>(prompt, {
      type: 'object',
      properties: {
        reply: { type: 'string', description: 'Helpful, concise grounded response (max 120 words).' },
        suggestedProductIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Up to 3 exact product IDs from VERIFIED_CATALOG.',
        },
        followUpQuestions: {
          type: 'array',
          items: { type: 'string' },
          description: '2 or 3 short natural follow-up prompts for the user.',
        },
      },
      required: ['reply', 'suggestedProductIds', 'followUpQuestions'],
    });

    res.json({
      reply: String(result.reply ?? '').slice(0, 900),
      suggestedProductIds: sanitizeAiProductIds(result.suggestedProductIds, catalog).slice(0, 3),
      followUpQuestions: Array.isArray(result.followUpQuestions)
        ? result.followUpQuestions.map((q) => String(q).slice(0, 90)).slice(0, 3)
        : [],
      groundingNote:
        'Grounded in verified SCENTORA pre-launch catalog data only. Formulas and longevity testing are pending.',
    });
  } catch (error) {
    handleRouteError(res, error);
  }
});

// ---------- 3. Smart Scent Match ----------
app.post('/api/ai/smart-match', async (req, res) => {
  try {
    const moodNote = typeof req.body?.moodNote === 'string' ? req.body.moodNote.trim().slice(0, 300) : '';
    const catalog = resolveVerifiedCatalog(req.body?.catalog);
    const profileContext =
      req.body?.profileContext && typeof req.body.profileContext === 'object'
        ? JSON.stringify(req.body.profileContext).slice(0, 600)
        : 'No saved profile provided.';

    const prompt = JSON.stringify({
      task: 'Rank the 3 best matching fragrances from VERIFIED_CATALOG for this customer profile and mood note. Do not invent notes or longevity hours.',
      moodNote: moodNote || 'Balanced everyday wear',
      customerProfile: profileContext,
      VERIFIED_CATALOG: catalog,
    });

    const result = await callGeminiJson<{
      overallSummary: string;
      matches: Array<{
        productId: string;
        matchScore: number;
        noteDirection: string;
        whyItFits: string;
      }>;
    }>(prompt, {
      type: 'object',
      properties: {
        overallSummary: { type: 'string', description: '1-2 concise sentences.' },
        matches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              productId: { type: 'string' },
              matchScore: {
                type: 'integer',
                description: 'Distinct integer match percentage from 65 to 97 (e.g. 94, 88, 81).',
              },
              noteDirection: { type: 'string' },
              whyItFits: { type: 'string', description: '1 short sentence grounded in catalog.' },
            },
            required: ['productId', 'matchScore', 'noteDirection', 'whyItFits'],
          },
        },
      },
      required: ['overallSummary', 'matches'],
    });

    const allowedIds = new Set(catalog.map((c) => c.id));
    const verifiedMatches = (Array.isArray(result.matches) ? result.matches : [])
      .filter((m) => m && allowedIds.has(m.productId))
      .slice(0, 3)
      .map((m, idx) => {
        const rawScore = Number(m.matchScore);
        const scaled = Number.isFinite(rawScore)
          ? rawScore > 0 && rawScore <= 1
            ? rawScore * 100
            : rawScore
          : 90 - idx * 6;
        return {
          productId: m.productId,
          matchScore: Math.max(60, Math.min(97, Math.round(scaled))),
          noteDirection: String(m.noteDirection ?? '').slice(0, 120),
          whyItFits: String(m.whyItFits ?? '').slice(0, 260),
        };
      });

    res.json({
      overallSummary: String(result.overallSummary ?? '').slice(0, 420),
      matches: verifiedMatches,
      disclaimer:
        'Based strictly on proposed AURA collection profiles. Exact oil notes and longevity hours remain in lab testing.',
    });
  } catch (error) {
    handleRouteError(res, error);
  }
});

// ---------- 4. Fragrance Layering Studio ----------
app.post('/api/ai/layering', async (req, res) => {
  try {
    const catalog = resolveVerifiedCatalog(req.body?.catalog);
    const primaryId = typeof req.body?.primaryId === 'string' ? req.body.primaryId : '';
    const secondaryId = typeof req.body?.secondaryId === 'string' ? req.body.secondaryId : '';
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim().slice(0, 200) : '';

    const prompt = JSON.stringify({
      task: 'Suggest a practical fragrance layering pairing from VERIFIED_CATALOG. If primaryId and secondaryId are both provided and valid, explain how to layer them; otherwise choose the best 2 distinct products for the goal. Keep combinedProfile under 220 characters. Give application order and a neutral patch-test reminder.',
      primaryId,
      secondaryId,
      goal: goal || 'Balanced day-to-evening versatility',
      VERIFIED_CATALOG: catalog,
    });

    const result = await callGeminiJson<{
      primaryId: string;
      secondaryId: string;
      combinedProfile: string;
      orderSteps: string[];
      bestFor: string;
      safetyNote: string;
    }>(prompt, {
      type: 'object',
      properties: {
        primaryId: { type: 'string' },
        secondaryId: { type: 'string' },
        combinedProfile: { type: 'string', description: 'Concise 1-2 sentence summary under 220 characters.' },
        orderSteps: { type: 'array', items: { type: 'string' } },
        bestFor: { type: 'string' },
        safetyNote: { type: 'string' },
      },
      required: ['primaryId', 'secondaryId', 'combinedProfile', 'orderSteps', 'bestFor', 'safetyNote'],
    });

    const ids = sanitizeAiProductIds([result.primaryId, result.secondaryId], catalog);
    const safePrimary = ids[0] ?? catalog[0]?.id ?? '';
    const safeSecondary = ids[1] ?? catalog.find((c) => c.id !== safePrimary)?.id ?? safePrimary;

    res.json({
      primaryId: safePrimary,
      secondaryId: safeSecondary,
      combinedProfile: String(result.combinedProfile ?? '').slice(0, 420),
      orderSteps: Array.isArray(result.orderSteps)
        ? result.orderSteps.map((s) => String(s).slice(0, 180)).slice(0, 4)
        : [],
      bestFor: String(result.bestFor ?? '').slice(0, 140),
      safetyNote:
        String(result.safetyNote ?? '').slice(0, 220) ||
        'Always patch-test fragrance pairings lightly on skin once final formulas are released.',
    });
  } catch (error) {
    handleRouteError(res, error);
  }
});

// ---------- 5. Occasion-Based Fragrance Planner ----------
app.post('/api/ai/occasion-planner', async (req, res) => {
  try {
    const catalog = resolveVerifiedCatalog(req.body?.catalog);
    const occasionLabel =
      typeof req.body?.occasion === 'string' ? req.body.occasion.trim().slice(0, 80) : 'Office & Work';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';

    const prompt = JSON.stringify({
      task: 'Create a grounded occasion-based fragrance recommendation plan from VERIFIED_CATALOG for the specified occasion. Pick 2 distinct items: primary choice and portable/backup option.',
      occasion: occasionLabel,
      extraContext: note || 'General comfort',
      VERIFIED_CATALOG: catalog,
    });

    const result = await callGeminiJson<{
      occasion: string;
      primaryId: string;
      backupId: string;
      wearTip: string;
      reason: string;
    }>(prompt, {
      type: 'object',
      properties: {
        occasion: { type: 'string' },
        primaryId: { type: 'string' },
        backupId: { type: 'string' },
        wearTip: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['occasion', 'primaryId', 'backupId', 'wearTip', 'reason'],
    });

    const ids = sanitizeAiProductIds([result.primaryId, result.backupId], catalog);
    const primaryId = ids[0] ?? catalog[0]?.id ?? '';
    const backupId = ids[1] ?? catalog.find((c) => c.id !== primaryId)?.id ?? primaryId;

    res.json({
      occasion: occasionLabel,
      primaryId,
      backupId,
      wearTip: String(result.wearTip ?? '').slice(0, 200),
      reason: String(result.reason ?? '').slice(0, 240),
    });
  } catch (error) {
    handleRouteError(res, error);
  }
});

// ---------- 6. AI Gift Finder ----------
app.post('/api/ai/gift-finder', async (req, res) => {
  try {
    const catalog = resolveVerifiedCatalog(req.body?.catalog);
    const maxBudgetRaw = Number(req.body?.maxBudget);
    const maxBudget = Number.isFinite(maxBudgetRaw)
      ? Math.max(499, Math.min(10000, Math.round(maxBudgetRaw)))
      : 2500;
    const occasion =
      typeof req.body?.occasion === 'string' ? req.body.occasion.trim().slice(0, 80) : 'Birthday';
    const recipientStyle =
      typeof req.body?.recipientStyle === 'string'
        ? req.body.recipientStyle.trim().slice(0, 160)
        : 'Fresh and minimal';

    const withinBudget = filterProductsByBudget(catalog, maxBudget);
    if (withinBudget.length === 0) {
      res.status(400).json({
        error: 'No catalog items match that budget. Raise the budget to at least ₹649.',
      });
      return;
    }

    const prompt = JSON.stringify({
      task: 'Recommend up to 2 gift options ONLY from WITHIN_BUDGET_CATALOG. Provide a short tasteful gift card message suggestion.',
      maxBudgetINR: maxBudget,
      occasion,
      recipientStyle,
      WITHIN_BUDGET_CATALOG: withinBudget,
    });

    const result = await callGeminiJson<{
      recommendedIds: string[];
      rationale: string;
      cardNote: string;
    }>(prompt, {
      type: 'object',
      properties: {
        recommendedIds: { type: 'array', items: { type: 'string' } },
        rationale: { type: 'string' },
        cardNote: { type: 'string' },
      },
      required: ['recommendedIds', 'rationale', 'cardNote'],
    });

    const cleanIds = sanitizeAiProductIds(result.recommendedIds, withinBudget).slice(0, 2);
    const fallbackIds = cleanIds.length > 0 ? cleanIds : [withinBudget[0].id];

    res.json({
      recommendedIds: fallbackIds,
      rationale: String(result.rationale ?? '').slice(0, 280),
      cardNote: String(result.cardNote ?? '').slice(0, 180),
      maxBudget,
    });
  } catch (error) {
    handleRouteError(res, error);
  }
});

// ---------- Vite Dev / Static Prod Server ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve('dist/index.html'));
  const forceDev = process.env.NODE_ENV === 'development' || !process.argv.includes('--prod');

  if (process.env.NODE_ENV !== 'production' && forceDev) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd) {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SCENTORA server running on http://localhost:${PORT}`);
  });
}

void startServer();
