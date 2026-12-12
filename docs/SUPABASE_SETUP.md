# Fradpaix CMS — Complete Setup Guide

This guide covers every manual step. The website code is already wired up;
you only need to create the Supabase project, run the SQL, create the admin
user, and paste your keys.

---

## 1. Create the Supabase project

1. Go to https://supabase.com → New project.
2. Name: `fradpaix` (any name works).
3. Choose a strong database password and save it in a password manager.
4. Region: pick the closest to your visitors (e.g. Mumbai `ap-south-1`).
5. Wait for provisioning to finish.

## 2. Run the SQL migrations

Open **SQL Editor** in your Supabase project and run these files **in order**
(each in a new query):

1. `supabase/migrations/001_schema.sql` — tables
2. `supabase/migrations/002_rls_policies.sql` — security policies
3. `supabase/migrations/003_seed.sql` — your 20 current trips
4. `supabase/migrations/004_storage.sql` — storage policies (run AFTER creating the bucket, step 4 below)

All are non-destructive. Nothing is dropped.

## 3. Create your admin user (no public signup)

1. Supabase Dashboard → **Authentication → Users → Add user**.
2. Enter your email and a strong password (10+ chars, uppercase + number).
3. Check **Auto Confirm User** (you can also use the email confirmation flow).
4. Copy the new user's **UID** (click the user → copy the id).

## 4. Register the admin (link auth user → admin role)

In **SQL Editor**, run:

```sql
insert into public.admins (user_id, email, name)
values ('PASTE-USER-UID-HERE', 'your@email.com', 'Owner')
on conflict (user_id) do nothing;
```

The `admins` table has NO RLS policies, so it can only be written by you
here in the dashboard. Nobody can promote themselves from the browser.

## 5. Create the storage bucket

1. Dashboard → **Storage** → New bucket.
2. Name: `fradpaix-images`
3. **Public bucket: YES** (visitors must view images).
4. Run `supabase/migrations/004_storage.sql` (if not done in step 2).

Uploads from the admin panel enforce JPG/PNG/WebP + 5 MB max in the
browser, and the storage policies above enforce admin-only writes
server-side. Visitors can read but can never upload.

## 6. Get your keys and paste them

Dashboard → **Project Settings → API**:

- **Project URL** — e.g. `https://xxxx.supabase.co`
- **anon / publishable key** — safe to expose in the browser

Paste BOTH into TWO files:

### `supabase-config.js` (public website)

```js
window.FRADPAIX_SUPABASE = {
  url: 'https://xxxx.supabase.co',
  anonKey: 'eyJ...your anon key...',
  enquiryEndpoint: 'https://xxxx.supabase.co/functions/v1/submit-enquiry',
};
```

### `admin/admin-shared.js` (admin dashboard)

```js
var ADMIN_SUPABASE_URL = 'https://xxxx.supabase.co';
var ADMIN_SUPABASE_ANON_KEY = 'eyJ...same anon key...';
```

⚠️ **NEVER** put the `service_role` key in any of these files. It only
lives in Supabase Edge Function secrets (step 7).

## 7. Deploy the Edge Function (secure enquiry endpoint)

Install the Supabase CLI once: https://supabase.com/docs/guides/cli

```bash
supabase login
# from the project root:
supabase link --project-ref your-project-ref
supabase functions deploy submit-enquiry --no-verify-jwt
```

The `--no-verify-jwt` flag is required because visitors submitting
enquiries are anonymous. Security is enforced inside the function:
Turnstile, rate limiting, validation, then a service-role insert.

Set the secrets (server-side only):

```bash
supabase secrets set TURNSTILE_SECRET_KEY=your-turnstile-secret
supabase secrets set IP_HASH_SALT=some-long-random-string
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected
automatically by the platform.

Until you deploy it, the enquiry Endpoint value can stay as a placeholder
— the forms then fall back to WhatsApp-only (site still works).

## 8. Cloudflare Turnstile (spam protection, optional but recommended)

1. https://dash.cloudflare.com → Turnstile → Add site → use your domain.
2. Copy the **site key** → add to `contact.html` / `booking.html` near the
   form:
   ```html
   <div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY"></div>
   <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
   ```
   The token is picked up automatically by `saveEnquiryToDb`.
3. Copy the **secret key** → `supabase secrets set TURNSTILE_SECRET_KEY=...`
   (done in step 7).

The Edge Function skips Turnstile while the secret is unset, so the site
works before you configure it — but set it up before going live.

## 9. Supabase Auth hardening (Dashboard settings)

Under **Authentication → URL Configuration**:

- Site URL: `https://fradpaix1.vercel.app`
- Redirect allow-list: add `https://fradpaix1.vercel.app/admin/**`

Under **Authentication → Providers**: ensure **Email** is enabled and
**"Confirm email"** is ON; **disable signup** once your admin exists
(Authentication → Sign In / Up → allow new users to sign up: OFF). This
guarantees nobody can register themselves.

**MFA (optional, recommended):** Authentication → MFA → enable TOTP.
In the admin panel: login, then enroll a TOTP app (Authenticator/1Password)
via Supabase's enrollment flow. The login page then asks for the 6-digit
code on every sign-in.

## 10. Test checklist

After setup, verify each item (also see docs/SECURITY_TESTING.md):

- [ ] Public site loads; hero/cards render from Supabase after cache warms (hard-refresh twice)
- [ ] `/admin/login.html` → you can sign in
- [ ] A random Supabase user (create a throwaway, don't add to `admins`) is signed out with "not an administrator"
- [ ] Admin → Packages: add, edit, publish, unpublish, delete a test trek
- [ ] Gallery: upload a JPG; it appears on the public gallery page
- [ ] Contact form submission appears in Admin → Enquiries
- [ ] Anonymous user cannot read enquiries (e.g. browser console with anon key: `select * from enquiries` → permission denied)
- [ ] Logout returns you to the login page
- [ ] Mobile: admin sidebar collapses; burger works

## 11. Vercel

No build step. `vercel.json` already added security headers. Push to
GitHub; the existing Vercel deployment picks everything up. The new
`admin/` folder is deployed as static files automatically.

## 12. Backups

- Supabase → Database → Backups: free tier keeps 7 days; paid keeps more.
- Additionally, export your data periodically:
  SQL Editor → `select * from packages;` → Download CSV (repeat per table).
- Test a restore once: create a scratch project, import a dump, confirm
  the site renders from it.

## Environment variables reference

| Variable | Where | Exposure |
|---|---|---|
| Supabase Project URL | `supabase-config.js`, `admin/admin-shared.js` | Public (safe) |
| Supabase anon/publishable key | same two files | Public (safe, guarded by RLS) |
| Edge Function endpoint URL | `supabase-config.js` | Public (safe, has Turnstile + rate limit) |
| `TURNSTILE_SECRET_KEY` | Supabase secrets | Server only |
| `IP_HASH_SALT` | Supabase secrets | Server only |
| `SUPABASE_SERVICE_ROLE_KEY` | Injected by platform | Server only — NEVER in browser |

---

## 13. CRM, Gear Inventory and Courses (migration 007)

Run `supabase/migrations/007_crm_and_courses.sql` after 005/006. It adds:

- **Enquiry pipeline** — statuses: pending → contacted → qualified → resolved → closed
- **`inventory` + `inventory_checkouts`** — gear tracking with check-out/return,
  admin-only (no public access)
- **`courses`** — Skiing / Snowboarding / Ice Climbing courses, publicly
  readable when published, seeded with the three course entries

New admin pages: `/admin/courses.html`, `/admin/inventory.html`,
`/admin/analytics.html`. New public pages: `skiing-courses.html`,
`snowboarding-courses.html`, `ice-climbing-courses.html`, all linked from
the nav "Skiing" dropdown and a new homepage "Courses" card slider.

## 15. Scrolling Strip Management (migration 008)

Run `supabase/migrations/008_scrolling_strip.sql`. It adds:

- **`scrolling_strip_config`** — single row of global strip settings
  (enabled, direction, speed, colors, font-size, letter-spacing, show_dots)
- **`scrolling_strip_messages`** — the individual messages shown in the strip,
  with active/inactive state and sort_order for drag-to-reorder

New admin page: `/admin/scrolling-strip.html` — accessible from the sidebar
under "Scrolling Strip". Allows full management without code changes.

The public site (`fradpaix-dynamic.js`) fetches active messages on page load,
caches them for 5 minutes in `localStorage`, and applies them live. Changes
published in the admin are reflected on the next visitor page load.

## 14. Retire the old CRM (after verification)

Once the new admin CRM has your data, delete these legacy files (they
leak customer PII via the JSONP Google Sheets sync):

- `crm.html`, `crm-login.html`, `crm-analytics.html`, `crm-inventory.html`
- `crm-auth.js`, `crm.js`, `crm-analytics.js`, `crm-inventory.js`
- `google-apps-script.js`

Also remove the Apps Script URL from `script.js` (search for
`SHEETS_URL`) and the `ipapi.co` visitor tracking if desired.
