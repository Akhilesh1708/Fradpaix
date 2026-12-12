-- ============================================================================
-- FRADPAIX CMS — 006 ADMIN AUTH POLICY
-- Allows an authenticated user to read ONLY their own row in public.admins.
-- This powers the client-side admin check: after email/password login,
-- the browser queries admins by user_id. A user can see a row only if
-- user_id = auth.uid(), so ordinary authenticated users get zero rows.
-- No insert/update/delete policies exist: admin rows are still managed
-- exclusively by you in the Dashboard (service role).
-- ============================================================================

-- Table-level grant (RLS still filters rows)
grant select on public.admins to authenticated;

-- Row-level policy: a user may read only the admin record about themselves
create policy "authenticated user reads own admin row"
  on public.admins for select
  to authenticated
  using (user_id = auth.uid());

-- NOTE: is_admin() (created in 002) is security definer and already
-- bypasses this policy for the server-side checks used by all other
-- tables' admin policies. This policy exists purely so the browser
-- can answer: "am I in the admins table?"
