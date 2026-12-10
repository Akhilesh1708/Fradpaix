-- ============================================================================
-- FRADPAIX CMS — 001 SCHEMA
-- Run in: Supabase Dashboard → SQL Editor (or supabase db push)
-- Safe: creates objects only. No destructive operations.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- ADMINS (link table between Supabase Auth users and admin privileges)
-- Rows are inserted manually by you (documented in docs/SUPABASE_SETUP.md).
-- No anonymous or self-service insert: RLS denies all writes except via
-- service role (used only server-side in the Edge Function, never browser).
-- ----------------------------------------------------------------------------
create table if not exists public.admins (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique,
  email      text not null unique,
  name       text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- PACKAGES (treks)
-- ----------------------------------------------------------------------------
create table if not exists public.packages (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  slug           text not null unique,
  page_url       text,                          -- static detail page (e.g. hampta-pass.html)
  region         text,
  eyebrow        text,
  duration       text,
  altitude       text,
  difficulty     text check (difficulty in ('Easy','Moderate','Hard','Advance')),
  badge          text,
  price          text,                          -- display price, e.g. '₹18,500' or 'Price on Request'
  hero_price     text,
  hero_title_html text,
  hero_desc      text,
  card_desc      text,
  main_image     text,                          -- URL (local file or Supabase Storage public URL)
  featured_home  boolean not null default true,
  home_order     integer not null default 999,
  featured_hero  boolean not null default false,
  hero_order     integer not null default 999,
  marquee_label  text,
  gallery        jsonb not null default '[]'::jsonb,  -- [{src, caption}]
  published      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- EXPEDITIONS
-- ----------------------------------------------------------------------------
create table if not exists public.expeditions (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  slug           text not null unique,
  page_url       text,
  region         text,
  eyebrow        text,
  duration       text,
  altitude       text,
  difficulty     text check (difficulty in ('Easy','Moderate','Hard','Advance')),
  badge          text,
  price          text,
  hero_price     text,
  hero_title_html text,
  hero_desc      text,
  card_desc      text,
  main_image     text,
  featured_home  boolean not null default true,
  home_order     integer not null default 999,
  featured_hero  boolean not null default false,
  hero_order     integer not null default 999,
  marquee_label  text,
  gallery        jsonb not null default '[]'::jsonb,
  published      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- GALLERY
-- ----------------------------------------------------------------------------
create table if not exists public.gallery (
  id         uuid primary key default gen_random_uuid(),
  image_url  text not null,
  caption    text,
  category   text not null default 'General',
  sort_order integer not null default 0,
  published  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- BLOGS
-- ----------------------------------------------------------------------------
create table if not exists public.blogs (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  slug         text not null unique,
  description  text,
  category     text,
  cover_image  text,
  content      text,                          -- markdown or plain text
  published    boolean not null default false,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- TESTIMONIALS
-- ----------------------------------------------------------------------------
create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  customer_name text not null,
  rating      integer not null default 5 check (rating between 1 and 5),
  description text not null,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- ENQUIRIES
-- Written ONLY via the submit-enquiry Edge Function (service role).
-- NO anonymous RLS policy exists on this table: anonymous/authenticated
-- clients can neither read nor write. All management is admin-only.
-- ----------------------------------------------------------------------------
create table if not exists public.enquiries (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  email        text not null,
  phone        text,
  location     text,
  subject      text,
  message      text not null,
  status       text not null default 'pending'
               check (status in ('pending','contacted','resolved')),
  source       text,                          -- page / form identifier
  ip_hash      text,                          -- sha256 of IP (rate limiting, no raw IP stored)
  submitted_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- SITE SETTINGS (single enforced row)
-- ----------------------------------------------------------------------------
create table if not exists public.site_settings (
  id              uuid primary key default '00000000-0000-0000-0000-000000000001',
  site_name       text not null default 'Fradpaix',
  logo_url        text,
  phone           text,
  whatsapp        text,
  email           text,
  address         text,
  instagram_url   text,
  facebook_url    text,
  footer_text     text,
  home_heading    text,
  home_subheading text,
  updated_at      timestamptz not null default now(),
  constraint site_settings_single_row check (id = '00000000-0000-0000-0000-000000000001')
);

-- ----------------------------------------------------------------------------
-- INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_packages_published   on public.packages (published, home_order);
create index if not exists idx_packages_featured     on public.packages (featured_home) where featured_home;
create index if not exists idx_expeditions_published on public.expeditions (published, home_order);
create index if not exists idx_expeditions_featured  on public.expeditions (featured_home) where featured_home;
create index if not exists idx_gallery_category      on public.gallery (category, sort_order);
create index if not exists idx_blogs_published        on public.blogs (published, published_at desc);
create index if not exists idx_testimonials_published on public.testimonials (published);
create index if not exists idx_enquiries_status      on public.enquiries (status, submitted_at desc);
create index if not exists idx_enquiries_iphash      on public.enquiries (ip_hash, submitted_at desc);
