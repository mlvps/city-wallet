-- City Wallet schema v1
-- Run in Supabase SQL editor.

create extension if not exists "pgcrypto";

-- Merchants -----------------------------------------------------------------
create table if not exists merchants (
  id            uuid primary key default gen_random_uuid(),
  city_id       text not null,
  name          text not null,
  url           text,
  logo_url      text,
  brand_colors  jsonb not null default '[]'::jsonb,    -- e.g. ["#A0522D","#F5E6D3","#2B1810"]
  tone          text not null default 'warm',          -- warm | playful | formal | minimalist | cozy
  products      jsonb not null default '[]'::jsonb,    -- [{name, price_cents, category}]
  lat           double precision,
  lng           double precision,
  rules         jsonb not null default '{}'::jsonb,    -- {goal, max_discount_pct, push_items}
  created_at    timestamptz not null default now()
);
create index if not exists merchants_city_idx on merchants (city_id);
create index if not exists merchants_geo_idx on merchants (lat, lng);

-- Offers --------------------------------------------------------------------
create type offer_status as enum ('live', 'accepted', 'redeemed', 'expired');

create table if not exists offers (
  id                 uuid primary key default gen_random_uuid(),
  merchant_id        uuid not null references merchants(id) on delete cascade,
  context_snapshot   jsonb not null,
  generated_payload  jsonb not null,
  image_url          text,
  status             offer_status not null default 'live',
  cashback_cents     int not null default 0,
  expires_at         timestamptz not null,
  accepted_at        timestamptz,
  redeemed_at        timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists offers_merchant_idx on offers (merchant_id, created_at desc);
create index if not exists offers_status_idx on offers (status);

-- Redemptions ---------------------------------------------------------------
create table if not exists redemptions (
  id              uuid primary key default gen_random_uuid(),
  offer_id        uuid not null references offers(id) on delete cascade,
  merchant_id     uuid not null references merchants(id) on delete cascade,
  token_nonce     text not null unique,
  cashback_cents  int not null default 0,
  redeemed_at     timestamptz not null default now()
);
create index if not exists redemptions_merchant_idx on redemptions (merchant_id, redeemed_at desc);

-- Realtime publication (Supabase: also enable in Replication UI) ------------
alter publication supabase_realtime add table offers;
alter publication supabase_realtime add table redemptions;

-- Public read access for demo (locked-down later) ---------------------------
alter table merchants enable row level security;
alter table offers enable row level security;
alter table redemptions enable row level security;

create policy "public read merchants"   on merchants   for select using (true);
create policy "public read offers"      on offers      for select using (true);
create policy "public read redemptions" on redemptions for select using (true);
-- Writes go through service_role key from server.
