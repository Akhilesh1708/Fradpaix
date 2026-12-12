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
-- ============================================================================

-- Public read of images (site visitors)
create policy "public read site images"
  on storage.objects for select
  to public
  using (bucket_id = 'fradpaix-images');

-- Only authenticated admins may upload. The is_admin() check lives in
-- public schema; storage policies can call it cross-schema.
create policy "admin upload site images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'fradpaix-images'
    and public.is_admin()
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

-- Only admins may replace (upsert)
create policy "admin update site images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'fradpaix-images' and public.is_admin())
  with check (bucket_id = 'fradpaix-images' and public.is_admin());

-- Only admins may delete
create policy "admin delete site images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'fradpaix-images' and public.is_admin());
