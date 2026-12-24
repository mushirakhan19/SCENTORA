-- SCENTORA Supabase PostgreSQL Schema & Row-Level Security Policies
-- Run this script once in your Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Admin allowlist (manage via Supabase SQL Editor / Dashboard only)
create table if not exists public.admins (
  uid uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create policy "Users can check own admin status"
  on public.admins for select
  using (auth.uid() = uid);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where uid = auth.uid()
  ) or exists (
    select 1 from auth.users
    where id = auth.uid()
      and email_confirmed_at is not null
      and lower(email) = 'mushirakhan070@gmail.com'
  );
$$;

-- 2. User profiles & fragrance preferences
create table if not exists public.user_profiles (
  uid uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'SCENTORA Guest',
  points_balance integer not null default 50 check (points_balance >= 0),
  quiz_completed boolean not null default false,
  order_emails_enabled boolean not null default true,
  restock_alerts_enabled boolean not null default true,
  ai_consent_enabled boolean not null default false,
  preferred_families text[] default '{}',
  preferred_intensity text,
  preferred_occasion text,
  preferred_climate text,
  preferred_format text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create policy "Users can read own profile or admin reads all"
  on public.user_profiles for select
  using (auth.uid() = uid or public.is_admin());

create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = uid);

create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = uid)
  with check (auth.uid() = uid);

-- 3. Product catalog (public read, admin write)
create table if not exists public.products (
  id text primary key,
  name text not null,
  collection_id text not null check (collection_id in ('bloom', 'noir', 'aura')),
  format_label text not null,
  size_ml text not null,
  price integer not null check (price >= 0),
  price_range text not null,
  stock integer not null default 0 check (stock >= 0),
  intensity text not null check (intensity in ('soft', 'moderate', 'bold')),
  families text[] not null default '{}',
  occasions text[] not null default '{}',
  mood_line text not null default '',
  description text not null default '',
  image text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "Public can read active products"
  on public.products for select
  using (true);

create policy "Admins can manage products"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Wishlist (owner isolated)
create table if not exists public.wishlist (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  product_name text not null,
  collection_id text not null check (collection_id in ('bloom', 'noir', 'aura')),
  price integer not null check (price >= 0),
  image text,
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.wishlist enable row level security;

create policy "Users can manage own wishlist"
  on public.wishlist for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Orders (owner isolated, admin full read/status update)
create table if not exists public.orders (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  order_reference text not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_address text not null,
  city text not null,
  pincode text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  reward_code text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  email_notification_queued boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "Users read own orders or admin reads all"
  on public.orders for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Users create own orders"
  on public.orders for insert
  with check (auth.uid() = user_id and status = 'pending');

create policy "Users cancel own pending orders"
  on public.orders for update
  using (auth.uid() = user_id and status = 'pending')
  with check (auth.uid() = user_id and status = 'cancelled');

create policy "Admins can update any order"
  on public.orders for update
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Saved addresses
create table if not exists public.addresses (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  full_name text not null,
  phone text not null,
  line1 text not null,
  city text not null,
  state text not null,
  pincode text not null,
  created_at timestamptz not null default now()
);

alter table public.addresses enable row level security;

create policy "Users manage own addresses"
  on public.addresses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Fragrance wardrobe
create table if not exists public.wardrobe (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text,
  product_name text not null,
  collection_id text not null check (collection_id in ('bloom', 'noir', 'aura')),
  status text not null check (status in ('owned', 'sampling', 'favourite', 'finished')),
  fill_level text not null check (fill_level in ('full', 'half', 'low', 'empty')),
  note text,
  updated_at timestamptz not null default now()
);

alter table public.wardrobe enable row level security;

create policy "Users manage own wardrobe"
  on public.wardrobe for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 8. Restock reminders
create table if not exists public.reminders (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  product_name text not null,
  interval_days integer not null check (interval_days between 14 and 180),
  enabled boolean not null default true,
  next_reminder_date text not null,
  updated_at timestamptz not null default now()
);

alter table public.reminders enable row level security;

create policy "Users manage own reminders"
  on public.reminders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 9. Reward events
create table if not exists public.reward_events (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  delta integer not null,
  type text not null check (type in ('earn', 'redeem')),
  code text,
  created_at timestamptz not null default now()
);

alter table public.reward_events enable row level security;

create policy "Users read own reward events"
  on public.reward_events for select
  using (auth.uid() = user_id);

create policy "Users insert own reward events"
  on public.reward_events for insert
  with check (auth.uid() = user_id);

-- 10. Verified reviews (public read, owner create)
create table if not exists public.reviews (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null,
  product_id text not null,
  rating integer not null check (rating between 1 and 5),
  longevity text not null check (longevity in ('light', 'moderate', 'long')),
  comment text not null,
  verified_purchase boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

create policy "Public can read reviews"
  on public.reviews for select
  using (true);

create policy "Users can create own reviews"
  on public.reviews for insert
  with check (auth.uid() = user_id);

-- 11. Quiz analytics events
create table if not exists public.quiz_events (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  top_collection text not null check (top_collection in ('bloom', 'noir', 'aura')),
  families text[] not null default '{}',
  intensity text not null check (intensity in ('soft', 'moderate', 'bold')),
  occasion text not null,
  created_at timestamptz not null default now()
);

alter table public.quiz_events enable row level security;

create policy "Users create own quiz events"
  on public.quiz_events for insert
  with check (auth.uid() = user_id);

create policy "Admins read quiz events"
  on public.quiz_events for select
  using (public.is_admin());

-- 12. SCENTORA Replenish subscriptions
create table if not exists public.subscriptions (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null,
  plan_name text not null,
  product_id text not null,
  interval_days integer not null check (interval_days between 14 and 180),
  price integer not null check (price >= 0),
  status text not null check (status in ('active', 'paused', 'cancelled')),
  next_delivery_date text not null,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Users manage own subscriptions"
  on public.subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 13. AI Studio interaction logs (admin quality review)
create table if not exists public.ai_logs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('chat', 'smart-match', 'layering', 'occasion', 'gift')),
  prompt_preview text not null,
  suggested_product_ids text[] not null default '{}',
  user_feedback text check (user_feedback in ('helpful', 'not_helpful')),
  grounded_count integer not null default 0 check (grounded_count >= 0),
  review_status text not null default 'pending' check (review_status in ('pending', 'good', 'needs_review', 'flagged')),
  created_at timestamptz not null default now()
);

alter table public.ai_logs enable row level security;

create policy "Users insert own ai logs"
  on public.ai_logs for insert
  with check (auth.uid() = user_id);

create policy "Admins read and review ai logs"
  on public.ai_logs for select
  using (public.is_admin());

create policy "Admins update ai log review status"
  on public.ai_logs for update
  using (public.is_admin())
  with check (public.is_admin());
