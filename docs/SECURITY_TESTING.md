# Fradpaix — Security Testing Report & Checklist

Status legend: ⬜ not yet tested (requires live Supabase + deployment),
✅ verified in code, ⚠️ action required by owner.

## Authentication & Authorization

| # | Test | Status | How to verify |
|---|------|--------|---------------|
| 1 | Owner can log in at /admin/login.html | ⬜ | Step 10 of SUPABASE_SETUP.md |
| 2 | No public admin registration exists | ✅ | Signup disabled in Supabase Auth; no signup UI shipped |
| 3 | Non-admin authenticated user is rejected | ⬜ | Create throwaway user, try login → "not an administrator" + signed out |
| 4 | Anonymous user cannot read enquiries | ⬜ | Browser console: anon-key client `from('enquiries').select()` → error (RLS) |
| 5 | Anonymous cannot insert into any content table | ⬜ | anon client `insert` into packages → error |
| 6 | Admin records cannot be modified by browser | ✅ | `admins` table has zero RLS policies — unreadable/unwritable from API |
| 7 | Logout works, session cleared | ⬜ | Click Logout → redirected to login; back-button does not expose data |
| 8 | MFA supported | ⚠️ | Enable TOTP in Supabase (setup doc §9); login.js handles the challenge |

## Content security (RLS)

| # | Test | Status |
|---|------|--------|
| 9 | Only `published = true` rows are readable by public | ✅ policy `public read published *` |
| 10 | All writes require `is_admin()` | ✅ policies `admin full access *` |
| 11 | Unpublishing a trek hides it from the site | ⬜ unpublish in admin, hard-refresh public page |
| 12 | site_settings readable, updatable only by admin | ✅ |

## Enquiry pipeline

| # | Test | Status |
|---|------|--------|
| 13 | Contact form saves enquiry to DB | ⬜ submit form, check admin → enquiries |
| 14 | Server-side validation rejects bad input | ✅ Edge Function: name/email/phone/message checks |
| 15 | Rate limiting: 6th submission within an hour blocked (HTTP 429) | ⬜ script curl POST x6 |
| 16 | Honeypot field blocks bots | ✅ `company` field check |
| 17 | Turnstile enforced when secret set | ⚠️ set `TURNSTILE_SECRET_KEY` before relying on it |
| 18 | Visitors cannot read other enquiries | ✅ no anon select policy on enquiries at all |

## Storage

| # | Test | Status |
|---|------|--------|
| 19 | Uploads restricted to admins | ✅ policy `admin upload site images` (is_admin + extension allow-list) |
| 20 | File type/size validated client + server | ✅ browser: MIME + 5 MB; server: extension allow-list |
| 21 | Filenames unique (no overwrite/swap attacks) | ✅ random UID + timestamp prefix |
| 22 | Anonymous cannot upload | ⬜ try anon client storage upload → policy error |

## Keys & deployment

| # | Test | Status |
|---|------|--------|
| 23 | Service-role key never in frontend code | ✅ only anon keys in supabase-config.js / admin-shared.js |
| 24 | Secrets gitignored | ✅ .gitignore covers .env and service-role |
| 25 | Security headers on Vercel | ✅ vercel.json (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy) |
| 26 | Admin pages noindexed | ✅ meta robots + X-Robots-Tag header |
| 27 | HTTPS enforced | ✅ Vercel default + HSTS |

## XSS / frontend hygiene

| # | Test | Status |
|---|------|--------|
| 28 | Untrusted content rendered via textContent | ✅ admin tables, enquiries detail, toasts |
| 29 | Escaping on innerHTML render paths | ✅ esc() used for gallery/captions/settings |
| 30 | Old vulnerable CRM retired | ⚠️ crm*.html/js still on disk — remove after cutover (see below) |

## Known risks / residual items

1. **Legacy CRM files** (`crm.html`, `crm-login.html`, `crm-auth.js`,
   `crm.js`, `crm-analytics.*`, `crm-inventory.*`, `google-apps-script.js`)
   are still deployed and reachable. The old CRM reads all leads from
   localStorage and syncs PII from Google Sheets with no real auth.
   **Delete these files (or block them in vercel.json) before going live.**
   Awaiting your approval — I have not removed them.
2. **Apps Script endpoint** accepts unauthenticated POSTs. Remove its URL
   from `script.js` (the `FradpaixSheets.push` calls) once enquiries are in
   Supabase, or delete the Web App.
3. **ipapi.co** analytics: consider removing the IP/geo collection once
   you're comfortable with Supabase-side rate limiting (it's a privacy
   liability under DPDP/GDPR).
4. **HSTS**: safe now (site is HTTPS on Vercel). Keep.
5. **Backups**: verify Supabase backup window on your plan (see setup doc §12).

## Retest after any policy change

Run tests 4, 5, 11, 13, 15 after modifying any RLS policy or the Edge
Function.
