-- ============================================================================
-- FRADPAIX — 007 CRM EXTENSIONS + COURSES
-- 1. enquiries: richer pipeline (qualified/closed, trip, group size, dates)
-- 2. inventory + inventory_checkouts (gear tracking)
-- 3. courses (skiing / snowboarding / ice climbing)
-- All additive; nothing destructive.
-- ============================================================================

-- ------------------------------------------------------------------
-- 1. ENQUIRIES — extended pipeline
-- ------------------------------------------------------------------
-- Widen the status check to a full sales pipeline
alter table public.enquiries
  drop constraint if exists enquiries_status_check;
alter table public.enquiries
  add constraint enquiries_status_check
  check (status in ('pending','contacted','qualified','resolved','closed'));

alter table public.enquiries
  add column if not exists trip    text,
  add column if not exists people  integer,
  add column if not exists dates   text;

-- ------------------------------------------------------------------
-- 2. INVENTORY (gear) + CHECKOUTS
-- ------------------------------------------------------------------
create table if not exists public.inventory (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  category   text not null default 'General',
  sku        text,
  total      integer not null default 0,
  available  integer not null default 0,
  low_at     integer not null default 2,
  condition  text not null default 'Good'
             check (condition in ('Good','Fair','Needs Repair','Retired')),
  location   text,
  price      text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_checkouts (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.inventory(id) on delete cascade,
  item_name    text not null,
  qty          integer not null check (qty > 0),
  person       text not null,
  trek         text,
  out_date     date,
  return_date  date,
  returned     boolean not null default false,
  returned_at  timestamptz,
  return_notes text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- RLS: inventory & checkouts are admin-only (no public reads)
alter table public.inventory enable row level security;
alter table public.inventory_checkouts enable row level security;

create policy "admin all inventory"
  on public.inventory for all
  to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "admin all checkouts"
  on public.inventory_checkouts for all
  to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.inventory to authenticated;
grant select, insert, update, delete on public.inventory_checkouts to authenticated;

create index if not exists idx_inventory_category on public.inventory (category);
create index if not exists idx_checkouts_open     on public.inventory_checkouts (returned, created_at desc);

-- ------------------------------------------------------------------
-- 3. COURSES (skiing, snowboarding, ice climbing)
--    Same column shape as packages so the admin CRUD module and the
--    public course pages can reuse the existing tooling.
-- ------------------------------------------------------------------
create table if not exists public.courses (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  slug           text not null unique,
  page_url       text,
  category       text not null default 'Skiing'
                 check (category in ('Skiing','Snowboarding','Ice Climbing')),
  region         text,
  eyebrow        text,
  duration       text,
  altitude       text,
  difficulty     text check (difficulty in ('Easy','Moderate','Hard','Advance')),
  badge          text,
  price          text,
  hero_price     text,
  hero_desc      text,
  card_desc      text,
  main_image     text,
  featured_home  boolean not null default true,
  home_order     integer not null default 999,
  published      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.courses enable row level security;

create policy "public read published courses"
  on public.courses for select
  to anon, authenticated
  using (published = true);

create policy "admin all courses"
  on public.courses for all
  to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;

create index if not exists idx_courses_published on public.courses (published, home_order);

-- Seed the three courses
insert into public.courses
  (title, slug, page_url, category, region, eyebrow, duration, difficulty, badge,
   price, hero_price, hero_desc, card_desc, main_image, featured_home, home_order, published)
values
  ('Skiing Courses','skiing-courses','skiing-courses.html','Skiing',
   'Manali · Solang Valley','Winter · Snow Courses','Multi-day','Moderate','COURSES',
   'Price on Request','On Request',
   'Learn to ski in the snowfields of Solang Valley — certified instructors, modern equipment, and progression-based training from first turns to off-piste technique.',
   'Certified skiing instruction for all levels in Solang Valley.',
   'image7.jpg', true, 1, true),

  ('Snowboarding Courses','snowboarding-courses','snowboarding-courses.html','Snowboarding',
   'Manali · Solang Valley','Winter · Snow Courses','Multi-day','Moderate','COURSES',
   'Price on Request','On Request',
   'Ride the Himalayan snow — snowboarding courses covering stance, carving, freestyle basics and backcountry awareness with expert coaching.',
   'Snowboarding lessons from first ride to freestyle in Solang Valley.',
   'image7.jpg', true, 2, true),

  ('Ice Climbing Courses','ice-climbing-courses','ice-climbing-courses.html','Ice Climbing',
   'Manali · Frozen Waterfalls','Winter · Ice Courses','Multi-day','Advance','COURSES',
   'Price on Request','On Request',
   'Technical ice climbing training on frozen waterfalls — ice tool technique, screw placement, anchor systems and multi-pitch progression for serious alpinists.',
   'Technical ice climbing instruction on Himalayan frozen falls.',
   'image7.jpg', true, 3, true)
on conflict (slug) do nothing;
