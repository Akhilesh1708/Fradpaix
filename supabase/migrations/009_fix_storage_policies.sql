-- ============================================================================
-- FRADPAIX CMS — 009 FIX STORAGE POLICIES
-- Run this in Supabase Dashboard → SQL Editor.
--
-- Fixes the error:
--   ERROR 42710: policy "public read site images" already exists
--
-- This happens when the project already has storage policies from a
-- previous partial run of 004_storage.sql (possibly against the old
-- bucket name "site-images"), or when the migration was run twice.
--
-- This file drops all existing storage.objects policies for both the
-- old bucket name ("site-images") and the correct one ("fradpaix-images"),
-- then recreates the full correct set cleanly.
--
-- SAFE TO RE-RUN: all drops use IF EXISTS.
-- ============================================================================

-- ---- Drop ALL existing variants (old name, new name, any duplicates) ----
drop policy if exists "public read site images"   on storage.objects;
drop policy if exists "admin upload site images"  on storage.objects;
drop policy if exists "admin update site images"  on storage.objects;
drop policy if exists "admin delete site images"  on storage.objects;

drop policy if exists "Public read fradpaix-images"  on storage.objects;
drop policy if exists "Admin upload fradpaix-images" on storage.objects;
drop policy if exists "Admin update fradpaix-images" on storage.objects;
drop policy if exists "Admin delete fradpaix-images" on storage.objects;

-- ---- Recreate the correct set for bucket "fradpaix-images" ----

-- 1. Public read — any visitor can load images displayed on the site
create policy "public read site images"
  on storage.objects for select
  to public
  using (bucket_id = 'fradpaix-images');

-- 2. Admin upload — authenticated admin can PUT new files
create policy "admin upload site images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'fradpaix-images'
    and public.is_admin()
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

-- 3. Admin update — authenticated admin can replace existing files
create policy "admin update site images"
  on storage.objects for update
  to authenticated
  using  (bucket_id = 'fradpaix-images' and public.is_admin())
  with check (bucket_id = 'fradpaix-images' and public.is_admin());

-- 4. Admin delete — authenticated admin can remove files
create policy "admin delete site images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'fradpaix-images' and public.is_admin());

-- ============================================================================
-- VERIFICATION (run after the above — expected results in comments)
-- ============================================================================
-- select policyname, cmd, roles::text
-- from pg_policies
-- where schemaname = 'storage' and tablename = 'objects'
-- order by policyname;
--
-- Expected rows:
--   "public read site images"  | SELECT | {public}
--   "admin upload site images" | INSERT | {authenticated}
--   "admin update site images" | UPDATE | {authenticated}
--   "admin delete site images" | DELETE | {authenticated}
-- ============================================================================
