-- ============================================================================
-- FRADPAIX CMS — 004 STORAGE
-- Creates the public image bucket + storage policies.
-- Bucket: "fradpaix-images" (public read; writes restricted to admins).
--
-- NOTE: Buckets are created via the Dashboard UI or Storage API, not SQL.
-- Create the bucket in Supabase Dashboard → Storage:
--   Name: fradpaix-images
--   Public bucket: YES (images must be visible to site visitors)
-- Then run this file to add the security policies.
--
-- SAFE TO RE-RUN: existing policies are dropped before being recreated,
-- so this will not throw error 42710 ("policy already exists").
-- ============================================================================

-- Drop old policies that may exist under the previous bucket name
-- (safe no-ops if they don't exist)
drop policy if exists "public read site images"   on storage.objects;
drop policy if exists "admin upload site images"  on storage.objects;
drop policy if exists "admin update site images"  on storage.objects;
drop policy if exists "admin delete site images"  on storage.objects;

-- Also drop any duplicate variants that may have been created with the
-- old bucket name during initial setup
drop policy if exists "Public read fradpaix-images"  on storage.objects;
drop policy if exists "Admin upload fradpaix-images" on storage.objects;
drop policy if exists "Admin update fradpaix-images" on storage.objects;
drop policy if exists "Admin delete fradpaix-images" on storage.objects;

-- ---- Recreate all four policies against the correct bucket ----

-- 1. Public read: any visitor may download images (required for public site)
create policy "public read site images"
  on storage.objects for select
  to public
  using (bucket_id = 'fradpaix-images');

-- 2. Authenticated admins may upload.
--    is_admin() is a security-definer function defined in 002_rls_policies.sql;
--    it checks public.admins where user_id = auth.uid().
create policy "admin upload site images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'fradpaix-images'
    and public.is_admin()
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

-- 3. Authenticated admins may replace (upsert)
create policy "admin update site images"
  on storage.objects for update
  to authenticated
  using  (bucket_id = 'fradpaix-images' and public.is_admin())
  with check (bucket_id = 'fradpaix-images' and public.is_admin());

-- 4. Authenticated admins may delete
create policy "admin delete site images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'fradpaix-images' and public.is_admin());
