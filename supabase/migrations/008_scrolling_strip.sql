-- ============================================================
-- Migration 008: Scrolling Strip Management
-- Creates two tables:
--   scrolling_strip_config  — one row of global strip settings
--   scrolling_strip_messages — the individual messages shown in the strip
-- ============================================================

-- ---- Config table (single-row, upsert-only) ----
create table if not exists public.scrolling_strip_config (
  id              serial primary key,
  enabled         boolean     not null default true,
  direction       text        not null default 'left'  check (direction in ('left','right')),
  speed           text        not null default 'normal' check (speed in ('slow','normal','fast')),
  bg_color        text        not null default '#00bfbf',
  text_color      text        not null default '#0d0d0d',
  font_size       text        not null default '0.78rem',
  letter_spacing  text        not null default '0.15em',
  show_dots       boolean     not null default true,
  updated_at      timestamptz not null default now()
);

-- Seed a single config row so there is always one to upsert
insert into public.scrolling_strip_config
  (id, enabled, direction, speed, bg_color, text_color, font_size, letter_spacing, show_dots)
values
  (1, true, 'left', 'normal', '#00bfbf', '#0d0d0d', '0.78rem', '0.15em', true)
on conflict (id) do nothing;

-- ---- Messages table ----
create table if not exists public.scrolling_strip_messages (
  id          serial primary key,
  text        text        not null,
  active      boolean     not null default true,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Seed the existing messages (preserve them all)
insert into public.scrolling_strip_messages (text, active, sort_order) values
  ('Friendship Peak 5,289M',   true,  1),
  ('Kang Yatse I 6,401M',      true,  2),
  ('Kang Yatse II 6,250M',     true,  3),
  ('Himachal Pradesh',         true,  4),
  ('Ready With Frady!',        true,  5),
  ('Bara Bhangal Trek',        true,  6),
  ('Parang La Trek',           true,  7),
  ('Miyar Valley Trek',        true,  8),
  ('Ghepan Lake Trek',         true,  9),
  ('Chanderkhani Pass',        true, 10),
  ('Hampta Pass Trek',         true, 11),
  ('Beas Kund Trek',           true, 12),
  ('Bhrigu Lake Trek',         true, 13),
  ('Patalsu Peak Trek',        true, 14),
  ('Mt. Manirang 6,593m',      true, 15)
on conflict do nothing;

-- ============================================================
-- RLS POLICIES
-- ============================================================

-- Enable RLS
alter table public.scrolling_strip_config   enable row level security;
alter table public.scrolling_strip_messages enable row level security;

-- Public (anon + authenticated) can read config
create policy "scrolling_strip_config_public_read"
  on public.scrolling_strip_config
  for select
  using (true);

-- Public can read active messages
create policy "scrolling_strip_messages_public_read"
  on public.scrolling_strip_messages
  for select
  using (active = true);

-- Admins can read ALL messages (including inactive)
create policy "scrolling_strip_messages_admin_read"
  on public.scrolling_strip_messages
  for select
  using (
    exists (
      select 1 from public.admins
      where admins.user_id = auth.uid()
    )
  );

-- Admins can insert messages
create policy "scrolling_strip_messages_admin_insert"
  on public.scrolling_strip_messages
  for insert
  with check (
    exists (
      select 1 from public.admins
      where admins.user_id = auth.uid()
    )
  );

-- Admins can update messages
create policy "scrolling_strip_messages_admin_update"
  on public.scrolling_strip_messages
  for update
  using (
    exists (
      select 1 from public.admins
      where admins.user_id = auth.uid()
    )
  );

-- Admins can delete messages
create policy "scrolling_strip_messages_admin_delete"
  on public.scrolling_strip_messages
  for delete
  using (
    exists (
      select 1 from public.admins
      where admins.user_id = auth.uid()
    )
  );

-- Admins can update config
create policy "scrolling_strip_config_admin_update"
  on public.scrolling_strip_config
  for update
  using (
    exists (
      select 1 from public.admins
      where admins.user_id = auth.uid()
    )
  );

-- Grant table access to anon and authenticated roles
grant select on public.scrolling_strip_config   to anon, authenticated;
grant select on public.scrolling_strip_messages to anon, authenticated;
grant insert, update, delete on public.scrolling_strip_messages to authenticated;
grant update on public.scrolling_strip_config to authenticated;
grant usage, select on sequence public.scrolling_strip_messages_id_seq to authenticated;
