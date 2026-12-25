# SCENTORA — AURA Personalised Fragrance Experience

A mobile-first, India-first everyday fragrance discovery and commerce platform inspired by nature. Built around the **AURA** pre-launch collection direction (`01 BLOOM`, `02 NOIR`, `03 AURA`) with transparent ₹ pricing, personalisation tools, optional recurring replenishment, an AI-powered fragrance studio, and a password-locked standalone admin console.

> **Pre-launch note:** Product imagery, fragrance notes, and ₹ prices shown in this app are temporary concept directions while final formulas, packaging, and unit economics are finalised.

---

## Features

### Storefront & Commerce (V1)
- **Editorial Home & Shop**: Responsive mobile-first (`390 × 844`) and desktop storefront with collection filters and product detail modals.
- **Shopping Bag & Checkout**: Smooth cart management, shipping details form, address saving, gift box add-on, and order confirmation flow.
- **Account & Profiles**: Order history, saved addresses, wishlist, fragrance wardrobe, and guest/local profile support (plus optional Supabase Auth).

### Personalisation & Retention (V2)
- **Scent Finder Quiz**: Interactive preference discovery covering scent families, intensity, and occasions.
- **Fragrance Profile & Wardrobe**: Track preferred scent directions, saved favourites, and owned bottles.
- **Rewards & Replenishment**: Loyalty points history, restock reminders, and flexible recurring subscription plans (every 1, 2, or 3 months).

### AI Fragrance Intelligence Studio (V3)
Server-side endpoints (`/api/ai/*`) grounded strictly in the verified product catalog:
- **AI Fragrance Chat & Assistant**
- **Smart Scent Match** with percentage scores and fit rationale
- **Fragrance Layering Studio**
- **Occasion-Based Fragrance Planner**
- **Budget-Aware AI Gift Finder**

### Locked Admin Dashboard (`/admin`)
- Completely separated and hidden from the public storefront (`Header`, `Footer`, and `My Account`).
- Protected by server-side `scrypt` password hashing, HMAC-signed Bearer tokens, rate limiting, and in-memory session storage.
- Includes overview KPIs, searchable orders with CSV export, inline-editable catalog & stock, customer directory, ₹ pricing/COGS formulas, AI quality notes, and launch checklist.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons
- **Backend:** Express 4 (`server.ts`)
- **AI (Optional):** `@google/genai` (server-side proxy only)
- **Database & Auth (Optional):** Supabase (`@supabase/supabase-js`, schema at `supabase/schema.sql`) with graceful `localStorage` fallback when unconfigured

---

## Project Structure

```text
├── public/                 # Static assets & concept imagery
├── src/
│   ├── components/         # Storefront, Quiz, AI Studio, Account & Admin UI
│   ├── context/            # AuthContext (Supabase + local profile fallback)
│   ├── data/               # Default pre-launch catalog & pricing data
│   └── utils/              # Intelligence helpers & catalog sanitisation
├── supabase/schema.sql     # Optional Supabase SQL schema
├── server.ts               # Express server (AI proxy, Admin auth, SPA serving)
├── .env.example            # Environment variable template
└── package.json
```

---

## Local Development

**Requirements:** Node.js `>= 22.12.0` (or `^20.19.0`)

```bash
npm install --include=dev
npm run dev
```

App runs at `http://localhost:3000`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start dev server (`tsx server.ts`) with Vite middleware |
| `npm run build` | Build production frontend into `dist/` |
| `npm run lint` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run preview` | Preview built frontend locally |

---

## Environment Variables

Copy `.env.example` to `.env` locally (or configure in your hosting dashboard). Never commit real secrets or API keys.

| Variable | Required | Description |
| :--- | :---: | :--- |
| `NODE_ENV` | Prod | Set to `production` when deploying built app |
| `ADMIN_PASSWORD` | Recommended | Server-side password to unlock `/admin` (min 10 chars, upper, lower, number) |
| `ADMIN_SESSION_SECRET` | Recommended | Random 20+ character secret for signing admin tokens across restarts |
| `GEMINI_API_KEY` | Optional | Enables server-side AI Studio chat & recommendations |
| `VITE_SUPABASE_URL` | Optional | Supabase project URL for cloud auth & database persistence |
| `VITE_SUPABASE_ANON_KEY` | Optional | Supabase public anon key (protected by RLS) |

> **Note:** After adding or updating any `VITE_*` variables, trigger a fresh rebuild so Vite bundles the updated values.

---

## Deploy on Render (Free Web Service)

1. Push this repository to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) connected to your repo.
3. Configure:
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npx tsx server.ts`
4. Add environment variables (`NODE_ENV=production`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and any optional keys above).
5. Click **Deploy Web Service**.

Once live:
- Share the root URL with customers for the clean storefront experience.
- Access `/admin` with the authorised administrator email and your `ADMIN_PASSWORD`.

---

## Security Practices

- No API keys, admin passwords, or private credentials are hardcoded or bundled into client code.
- AI requests are proxied server-side via Express (`/api/ai/*`) and validated strictly against the verified catalog.
- Admin tokens stay in browser memory only and can be revoked anytime via **Lock & Sign Out**.
