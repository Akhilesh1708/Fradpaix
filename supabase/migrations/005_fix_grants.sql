-- ============================================================================
-- FRADPAIX CMS — 005 FIX GRANTS
-- The 002 migration revoked base table privileges, which blocks even the
-- RLS-allowed public reads (Postgres checks grants BEFORE policies).
-- Re-grant the minimum: table-level access, with row filtering still
-- enforced by the RLS policies created in 002.
--
-- anon:            SELECT only, and only on public-content tables.
-- authenticated:   SELECT/INSERT/UPDATE/DELETE — every write is gated by
--                  is_admin() policies, so ordinary users get zero rows.
-- admins:          NO grant at all (service-role only).
-- ============================================================================

-- Public content (anon may read; RLS filters to published rows)
grant select on public.packages     to anon, authenticated;
grant select on public.expeditions  to anon, authenticated;
grant select on public.gallery      to anon, authenticated;
grant select on public.blogs        to anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant select on public.site_settings to anon, authenticated;

-- Admin-only tables: no anon grant.
grant select on public.enquiries to authenticated;  -- reads gated by is_admin()
grant insert, update, delete on public.enquiries to authenticated;

-- Writes for admin-managed content (all gated by is_admin() policies)
grant insert, update, delete on public.packages     to authenticated;
grant insert, update, delete on public.expeditions  to authenticated;
grant insert, update, delete on public.gallery      to authenticated;
grant insert, update, delete on public.blogs        to authenticated;
grant insert, update, delete on public.testimonials to authenticated;
grant update on public.site_settings to authenticated;

-- admins table: NO grants to anon/authenticated. Service role only.
-- (Nothing to do — revocation already stands.)

-- Sanity check output (runs in SQL Editor too)
-- These should return rows/counts only for published content as anon.
