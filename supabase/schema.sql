-- VAANI AI — Supabase PostgreSQL Schema & Row Level Security (Idempotent)
-- Run in Supabase SQL Editor. Uses IF NOT EXISTS / OR REPLACE so it does not drop existing data.

create extension if not exists "pgcrypto";

-- 1. User Profiles & Credit Ledger Balance
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  plan_id text not null default 'starter' check (plan_id in ('starter', 'create', 'pro', 'enterprise')),
  plan_expires_at timestamptz not null default (now() + interval '7 days'),
  credits_balance integer not null default 15000 check (credits_balance >= 0),
  default_voice_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Credit Transactions Audit Log
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  type text not null check (type in ('starter_grant', 'generation_debit', 'generation_refund', 'subscription_credit', 'ad_reward', 'admin_adjustment')),
  description text not null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

-- 3. Speech Generations (Voice Studio & My Audio)
create table if not exists public.voice_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text_content text not null,
  language text not null check (language in ('Hindi', 'English', 'Hinglish')),
  voice_id text not null,
  voice_name text not null,
  emotion text not null,
  model_used text not null,
  credits_used integer not null check (credits_used >= 0),
  idempotency_key text not null unique,
  audio_base64 text not null,
  mime_type text not null default 'audio/wav',
  created_at timestamptz not null default now()
);

-- 4. Personal Voice Library (Consent-Verified)
create table if not exists public.personal_voices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  language text not null check (language in ('Hindi', 'English', 'Hinglish')),
  base_voice text not null check (base_voice in ('Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr')),
  style_prompt text not null default '',
  sample_audio_base64 text not null,
  sample_mime_type text not null,
  sample_duration_sec numeric(6,2) not null default 0,
  consent_verified boolean not null default false,
  consent_at timestamptz not null default now(),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Razorpay Subscriptions & Payment History
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id text not null check (plan_id in ('starter', 'create', 'pro', 'enterprise')),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  amount_inr integer not null check (amount_inr >= 0),
  credits_granted integer not null default 0,
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'expired')),
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Rewarded Advertisements Ledger
create table if not exists public.ad_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ad_network text not null default 'vaani_rewarded',
  reward_credits integer not null check (reward_credits > 0),
  reward_date date not null default current_date,
  verification_token text not null unique,
  created_at timestamptz not null default now()
);

-- 7. Admin Managed Voices & Language Governance
create table if not exists public.managed_voices (
  id text primary key,
  display_name text not null,
  gemini_voice text not null,
  primary_language text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.voice_generations enable row level security;
alter table public.personal_voices enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ad_rewards enable row level security;
alter table public.managed_voices enable row level security;

-- Helper function to check admin role safely
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = uid and role = 'admin'
  );
$$;

-- RLS Policies
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'Users read own profile') then
    create policy "Users read own profile" on public.profiles for select using (auth.uid() = id or public.is_admin(auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'Users update own safe fields') then
    create policy "Users update own safe fields" on public.profiles for update using (auth.uid() = id);
  end if;

  if not exists (select 1 from pg_policies where tablename = 'credit_transactions' and policyname = 'Users read own transactions') then
    create policy "Users read own transactions" on public.credit_transactions for select using (auth.uid() = user_id or public.is_admin(auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where tablename = 'voice_generations' and policyname = 'Users manage own generations') then
    create policy "Users manage own generations" on public.voice_generations for all using (auth.uid() = user_id or public.is_admin(auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where tablename = 'personal_voices' and policyname = 'Users manage own personal voices') then
    create policy "Users manage own personal voices" on public.personal_voices for all using (auth.uid() = user_id or public.is_admin(auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where tablename = 'subscriptions' and policyname = 'Users read own subscriptions') then
    create policy "Users read own subscriptions" on public.subscriptions for select using (auth.uid() = user_id or public.is_admin(auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where tablename = 'ad_rewards' and policyname = 'Users read own ad rewards') then
    create policy "Users read own ad rewards" on public.ad_rewards for select using (auth.uid() = user_id or public.is_admin(auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where tablename = 'managed_voices' and policyname = 'Public read enabled voices') then
    create policy "Public read enabled voices" on public.managed_voices for select using (true);
  end if;
end $$;

-- Auto-create Starter profile on Supabase Auth Sign-up (15,000 credits / 7 days, no daily reset)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, plan_id, plan_expires_at, credits_balance)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'user',
    'starter',
    now() + interval '7 days',
    15000
  )
  on conflict (id) do nothing;

  insert into public.credit_transactions (user_id, amount, type, description, idempotency_key)
  values (
    new.id,
    15000,
    'starter_grant',
    'Starter Plan 7-day welcome allowance (15,000 credits)',
    'starter:' || new.id::text
  )
  on conflict (idempotency_key) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic Server-Side Credit Deduction RPC (Prevents double-spend & race conditions)
create or replace function public.deduct_credits_atomic(
  p_user_id uuid,
  p_amount integer,
  p_description text,
  p_idempotency_key text
)
returns table(success boolean, new_balance integer, error_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_existing integer;
begin
  if p_amount <= 0 then
    return query select false, 0, 'Invalid credit amount'::text;
    return;
  end if;

  if exists (select 1 from public.credit_transactions where idempotency_key = p_idempotency_key) then
    select credits_balance into v_existing from public.profiles where id = p_user_id;
    return query select true, coalesce(v_existing, 0), null::text;
    return;
  end if;

  update public.profiles
    set credits_balance = credits_balance - p_amount,
        updated_at = now()
    where id = p_user_id and credits_balance >= p_amount
    returning credits_balance into v_balance;

  if not found then
    select credits_balance into v_existing from public.profiles where id = p_user_id;
    return query select false, coalesce(v_existing, 0), 'Insufficient credit balance'::text;
    return;
  end if;

  insert into public.credit_transactions (user_id, amount, type, description, idempotency_key)
  values (p_user_id, -p_amount, 'generation_debit', p_description, p_idempotency_key);

  return query select true, v_balance, null::text;
end;
$$;

-- Atomic Credit Grant RPC (Subscriptions, Refunds, Ad Rewards, Admin Adjustments)
create or replace function public.grant_credits_idempotent(
  p_user_id uuid,
  p_amount integer,
  p_type text,
  p_description text,
  p_idempotency_key text
)
returns table(applied boolean, new_balance integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  if exists (select 1 from public.credit_transactions where idempotency_key = p_idempotency_key) then
    select credits_balance into v_balance from public.profiles where id = p_user_id;
    return query select false, coalesce(v_balance, 0);
    return;
  end if;

  update public.profiles
    set credits_balance = greatest(0, credits_balance + p_amount),
        updated_at = now()
    where id = p_user_id
    returning credits_balance into v_balance;

  insert into public.credit_transactions (user_id, amount, type, description, idempotency_key)
  values (p_user_id, p_amount, p_type, p_description, p_idempotency_key);

  return query select true, coalesce(v_balance, 0);
end;
$$;
