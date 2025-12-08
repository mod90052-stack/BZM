-- Supabase tables for BZM
create extension if not exists "pgcrypto";

create table if not exists settings (
  id int primary key,
  price_diamond int default 200,
  price_gold int default 100,
  price_silver int default 50,
  bonus_diamond int default 600,
  bonus_gold int default 300,
  bonus_silver int default 150,
  paypal_client text,
  paypal_url_silver text,
  paypal_url_gold text,
  paypal_url_diamond text
);

insert into settings (id) values (1) on conflict (id) do nothing;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text unique,
  password text,
  card_type text,
  referrals int default 0,
  ref_code text,
  paypal_email text,
  bonus_requested boolean default false,
  created_at timestamp default now()
);

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  code text,
  card_type text,
  name text,
  price int8,
  description text,
  created_at timestamp default now()
);
