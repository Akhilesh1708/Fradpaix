/* ============================================================
   FRADPAIX — fradpaix-hero.js
   Dynamic hero background synchronization for detail pages.

   Reads the slug from the page's data attribute, fetches the
   corresponding main_image from Supabase (packages, expeditions,
   or courses), and updates the .page-hero__bg background.

   The static background-image in the HTML acts as an instant
   fallback — it is already painted before this script runs.
   This script then replaces it with the DB value once fetched,
   so the page never shows a blank hero.

   Cache strategy:
   - Per-page: localStorage key "fradpaix-hero-{slug}-v1", TTL 10 min.
   - Apply cache immediately (zero flash), then refresh in background.
   - On admin image replacement the cache is busted automatically
     because the new URL is different and TTL resets.

   Include order on every detail page:
     supabase-config.js → treks-data.js → fradpaix-data.js
     → fradpaix-hero.js → fradpaix-dynamic.js → script.js
   ============================================================ */

(function () {
  'use strict';

  var TTL = 2 * 60 * 1000; // 2 minutes — short TTL ensures replaced images propagate quickly

  /* ---- Find the hero background element ---- */
  var heroBg = document.querySelector('.page-hero__bg');
  if (!heroBg) return; // not a detail page

  /* ---- Resolve slug and table from data attributes ---- */
  // Trek/expedition pages:  data-trip-gallery="chanderkhani"  → packages/expeditions table
  // Course detail pages:    data-course-slug="skiing-courses"  → courses table (checked first)
  // Course pages (alt):     data-trip-slug="snowboarding-courses" → courses table
  var tripSlug = null;
  var table = null;

  var heroSection = heroBg.closest('.page-hero');
  var galleryEl = document.querySelector('[data-trip-gallery]');
  var courseSlug = heroBg.getAttribute('data-course-slug') || (heroSection && heroSection.getAttribute('data-course-slug'));
  var tripSlugAttr = heroBg.getAttribute('data-trip-slug') || (heroSection && heroSection.getAttribute('data-trip-slug'));

  if (courseSlug) {
    tripSlug = courseSlug;
    table = 'courses';
  } else if (tripSlugAttr) {
    tripSlug = tripSlugAttr;
    table = 'courses';
  } else if (galleryEl) {
    tripSlug = galleryEl.getAttribute('data-trip-gallery');
    // Determine table at fetch time: try packages first, then expeditions
    table = 'auto';
  }

  if (!tripSlug) return; // no slug found — leave static image in place

  var CACHE_KEY = 'fradpaix-hero-' + tripSlug + '-v1';

  /* ---- Apply an image URL to the hero (or clear to neutral placeholder) ---- */
  function applyImage(url) {
    if (!url) {
      heroBg.style.backgroundImage = '';
      return;
    }
    heroBg.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
  }

  function bustUrl(url, updatedAt) {
    if (!url) return null;
    if (window.FradpaixDB && window.FradpaixDB.bustUrl) {
      return window.FradpaixDB.bustUrl(url, updatedAt) || null;
    }
    if (!updatedAt || url.indexOf('fradpaix-images') === -1) return url;
    var ts = Date.parse(updatedAt);
    if (isNaN(ts)) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + ts;
  }

  /* ---- Read / write cache ---- */
  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (Date.now() - obj.t > TTL) return null;
      return obj.url || null;
    } catch (e) { return null; }
  }

  function writeCache(url) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), url: url }));
    } catch (e) { /* storage full — ignore */ }
  }

  /* ---- Fetch main_image from Supabase ---- */
  function fetchImage() {
    var cfg = window.FRADPAIX_SUPABASE;
    if (!window.isSupabaseConfigured || !window.isSupabaseConfigured()) return;

    import('https://esm.sh/@supabase/supabase-js@2').then(function (m) {
      var client = m.createClient(cfg.url, cfg.anonKey);

      if (table === 'courses') {
        return client.from('courses')
          .select('main_image, updated_at')
          .eq('slug', tripSlug)
          .eq('published', true)
          .limit(1)
          .then(function (r) {
            var row = r.data && r.data[0];
            return row && row.main_image ? bustUrl(row.main_image, row.updated_at) : null;
          });
      }

      // 'auto' — try packages first, then expeditions
      return client.from('packages')
        .select('main_image, updated_at')
        .eq('slug', tripSlug)
        .eq('published', true)
        .limit(1)
        .then(function (r) {
          var row = r.data && r.data[0];
          if (row && row.main_image) {
            return bustUrl(row.main_image, row.updated_at);
          }
          // Not in packages — try expeditions
          return client.from('expeditions')
            .select('main_image, updated_at')
            .eq('slug', tripSlug)
            .eq('published', true)
            .limit(1)
            .then(function (r2) {
              var row2 = r2.data && r2.data[0];
              return row2 && row2.main_image ? bustUrl(row2.main_image, row2.updated_at) : null;
            });
        });

    }).then(function (url) {
      if (!url) {
        try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
        applyImage(null);
        bustListCache(tripSlug);
        return;
      }
      writeCache(url);
      applyImage(url);
      // Also invalidate the trips list cache so the listing card
      // reflects the new image on the user's next visit to the listing page.
      bustListCache(tripSlug);
    }).catch(function (err) {
      console.warn('[fradpaix-hero] fetch failed for slug "' + tripSlug + '":', err);
    });
  }

  /* ---- Bust the trips list cache for this slug so listing pages ----
     ---- show the updated image on next load (not stale cache).    ---- */
  function bustListCache(slug) {
    // The trips list cache keys are set by fradpaix-data.js.
    // We clear the entire trips cache so the next listing page load
    // re-fetches all cards, including the one with the new image.
    // This is a targeted invalidation — settings/gallery caches are untouched.
    try { localStorage.removeItem('fradpaix-trips-cache-v1'); } catch (e) {}
    try { localStorage.removeItem('fradpaix-courses-cache-v1'); } catch (e) {}
  }

  /* ---- Main: apply cache instantly, always fetch fresh to stay in sync ---- */
  var cached = readCache();
  if (cached) {
    applyImage(cached); // instant render — no flicker on page load
  }
  // Always fetch fresh from Supabase; when the result arrives, apply it
  // and update the cache. This ensures a replaced image is visible on the
  // very next page load without waiting for the TTL to expire.
  fetchImage();

})();
