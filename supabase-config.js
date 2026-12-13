/* ============================================================
   FRADPAIX — Supabase browser configuration
   ============================================================ */

// ---- Cache version: bump this string to force-clear all stale caches ----
(function () {
  var CACHE_VERSION = 'v5'; // bump when deploying image system changes
  var VER_KEY = 'fradpaix-cache-ver';
  try {
    if (localStorage.getItem(VER_KEY) !== CACHE_VERSION) {
      // Wipe all Fradpaix-managed caches so stale images never reappear
      var keysToRemove = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('fradpaix-') === 0 && k !== VER_KEY) keysToRemove.push(k);
      }
      keysToRemove.forEach(function (k) { localStorage.removeItem(k); });
      localStorage.setItem(VER_KEY, CACHE_VERSION);
    }
  } catch (e) { /* storage unavailable — ignore */ }
})();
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
