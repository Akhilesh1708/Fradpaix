/* ============================================================
   FRADPAIX — Supabase browser configuration
   ------------------------------------------------------------
   PASTE YOUR VALUES BELOW (Project Settings → API in Supabase):
     SUPABASE_URL        → Project URL           (safe to expose)
     SUPABASE_ANON_KEY  → Publishable/anon key  (safe to expose)

   NEVER put the service-role key here. It lives only in
   Supabase Edge Function secrets (server-side).
   ============================================================ */

window.FRADPAIX_SUPABASE = {
  // Project root URL — no /rest/v1 suffix (the SDK adds API paths itself)
  url: 'https://okadpjoeyhkpohbbomoq.supabase.co',
  anonKey: 'sb_publishable_13r8BK1MMBgMWRY3p5Lp4Q_GswAGpvh',
  // Your deployed Edge Function URL (shown in Supabase Dashboard →
  // Edge Functions → submit-enquiry after you deploy it)
  enquiryEndpoint: 'https://okadpjoeyhkpohbbomoq.supabase.co/functions/v1/submit-enquiry',
};

// Edge Function URL helper (public website uses this to submit enquiries)
window.getEnquiryEndpoint = function () {
  return window.FRADPAIX_SUPABASE.enquiryEndpoint ||
    (window.FRADPAIX_SUPABASE.url
      ? window.FRADPAIX_SUPABASE.url.replace(/\/$/, '') + '/functions/v1/submit-enquiry'
      : '');
};

// True when the owner has pasted real credentials
window.isSupabaseConfigured = function () {
  const cfg = window.FRADPAIX_SUPABASE || {};
  return cfg.url && !/^PASTE_/.test(cfg.url) && !!cfg.anonKey && !/^PASTE_/.test(cfg.anonKey);
};
