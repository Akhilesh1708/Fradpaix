-- ============================================================================
-- FRADPAIX CMS — 002 ROW LEVEL SECURITY
-- Enforce RLS on every table. Admin = user_id present in public.admins.
-- ============================================================================

-- Helper: is the caller an admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- ADMIS TABLE itself: NO policies = no access at all via anon/authenticated.
-- The service role (Edge Functions) bypasses RLS by design.
-- Management of admin rows happens in the Supabase Dashboard or via a
-- dedicated Edge Function you control.
-- ----------------------------------------------------------------------------

alter table public.admins             enable row level security;
alter table public.packages           enable row level security;
alter table public.expeditions        enable row level security;
alter table public.gallery            enable row level security;
alter table public.blogs              enable row level security;
alter table public.testimonials       enable row level security;
alter table public.enquiries          enable row level security;
alter table public.site_settings      enable row level security;

-- Revoke default privileges from anon/authenticated on all tables
revoke all on all tables in schema public from anon, authenticated;

-- ============================ PACKAGES ======================================
-- Public: read published only. Admin: full control.
create policy "public read published packages"
  on public.packages for select
  to anon, authenticated
  using (published = true);

create policy "admin full access packages"
  on public.packages
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =========================== EXPEDITIONS ====================================
create policy "public read published expeditions"
  on public.expeditions for select
  to anon, authenticated
  using (published = true);

create policy "admin full access expeditions"
  on public.expeditions
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================== GALLERY =====================================
create policy "public read published gallery"
  on public.gallery for select
  to anon, authenticated
  using (published = true);

create policy "admin full access gallery"
  on public.gallery
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =============================== BLOGS ======================================
create policy "public read published blogs"
  on public.blogs for select
  to anon, authenticated
  using (published = true);

create policy "admin full access blogs"
  on public.blogs
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================ TESTIMONIALS ==================================
create policy "public read published testimonials"
  on public.testimonials for select
  to anon, authenticated
  using (published = true);

create policy "admin full access testimonials"
  on public.testimonials
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================= ENQUIRIES ====================================
-- NO public read. NO public insert. Reads/writes are admin-only.
-- Inserts happen exclusively through the submit-enquiry Edge Function
-- which uses the service role (bypasses RLS) after Turnstile + rate limit.
create policy "admin read enquiries"
  on public.enquiries for select
  to authenticated
  using (public.is_admin());

create policy "admin update enquiries"
  on public.enquiries for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admin delete enquiries"
  on public.enquiries for delete
  to authenticated
  using (public.is_admin());

-- ============================ SITE SETTINGS =================================
create policy "public read settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

create policy "admin update settings"
  on public.site_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- Ensure the settings row exists (idempotent)
-- ----------------------------------------------------------------------------
insert into public.site_settings (id, site_name, email, phone, whatsapp, address)
values ('00000000-0000-0000-0000-000000000001', 'Fradpaix',
        'fradpaix@gmail.com', '+91-8580475396', '918580475396',
        'Manali, Himachal Pradesh, India')
on conflict (id) do nothing;
