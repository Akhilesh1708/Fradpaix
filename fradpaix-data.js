/* ============================================================
   FRADPAIX — fradpaix-data.js  (classic script, runs in order)
   ------------------------------------------------------------
   Dynamic content bridge: Supabase → window.FRADPAIX_TRIPS.

   Strategy (cache-first, no render race):
   1. SYNCHRONOUSLY apply a valid localStorage cache (if any)
      BEFORE script.js renders — so DB content wins the render pass.
   2. Fetch fresh data from Supabase in the background and update
      the cache. The NEXT page view renders the fresh data. TTL 10 min.
   3. If no cache and fetch is needed, the page falls back to
      treks-data.js (identical to the seeded DB), so visitors never
      see an empty or broken page.

   Load order in every page:
     supabase-config.js → treks-data.js → fradpaix-data.js → script.js
   ============================================================ */

(function () {
  'use strict';

  var CACHE_KEY = 'fradpaix-trips-cache-v1';
  var CACHE_TTL = 2 * 60 * 1000; // 2 minutes — short TTL ensures admin changes propagate quickly

  function bustUrl(url, updatedAt) {
    if (!url) return '';
    if (!updatedAt || url.indexOf('fradpaix-images') === -1) return url;
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    var ts = Date.parse(updatedAt);
    return isNaN(ts) ? url : (url + sep + 'v=' + ts);
  }

  function rowToTrip(row, type) {
    return {
      id: row.slug,
      type: type,
      title: row.title,
      heroTitleHtml: row.hero_title_html || row.title,
      eyebrow: row.eyebrow || '',
      region: row.region || '',
      url: (row.page_url || row.slug).replace(/\.html$/, ''),
      image: bustUrl(row.main_image || '', row.updated_at),
      duration: row.duration || '',
      altitude: row.altitude || '',
      heroAltitude: String(row.altitude || '').replace(/\s+/g, ''),
      difficulty: row.difficulty || 'Moderate',
      badge: row.badge || (row.difficulty || '').toUpperCase(),
      price: row.price || 'Price on Request',
      heroPrice: row.hero_price || row.price || 'On Request',
      heroDesc: row.hero_desc || row.card_desc || '',
      cardDesc: row.card_desc || row.hero_desc || '',
      featuredHero: !!row.featured_hero,
      heroOrder: row.hero_order != null ? row.hero_order : 999,
      featuredHome: !!row.featured_home,
      homeOrder: row.home_order != null ? row.home_order : 999,
      marqueeLabel: row.marquee_label || row.title,
      gallery: Array.isArray(row.gallery) ? row.gallery : []
    };
  }

  function rowToCourse(row) {
    return {
      id: row.slug,
      type: 'course',
      category: row.category || 'Skiing',
      title: row.title,
      eyebrow: row.eyebrow || 'Winter · Courses',
      region: row.region || '',
      url: (row.page_url || row.slug).replace(/\.html$/, ''),
      image: bustUrl(row.main_image || '', row.updated_at),
      duration: row.duration || 'Multi-day',
      difficulty: row.difficulty || 'Moderate',
      badge: row.badge || 'COURSES',
      price: row.price || 'Price on Request',
      cardDesc: row.card_desc || row.hero_desc || '',
      featuredHome: !!row.featured_home,
      homeOrder: row.home_order != null ? row.home_order : 999
    };
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (Date.now() - obj.t > CACHE_TTL) return null;
      return obj.trips || null;
    } catch (e) { return null; }
  }

  function writeCache(trips) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), trips: trips }));
    } catch (e) { /* storage full — ignore */ }
  }

  var COURSE_CACHE_KEY = 'fradpaix-courses-cache-v1';

  function readCourseCache() {
    try {
      var raw = localStorage.getItem(COURSE_CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (Date.now() - obj.t > CACHE_TTL) return null;
      return obj.courses || [];
    } catch (e) { return null; }
  }

  function writeCourseCache(courses) {
    try {
      localStorage.setItem(COURSE_CACHE_KEY, JSON.stringify({ t: Date.now(), courses: courses }));
    } catch (e) { /* ignore */ }
  }

  // Synchronous: apply course cache so page renderers can use it immediately
  window.FRADPAIX_COURSES = readCourseCache() || [];

  function applyIfValid(trips) {
    if (Array.isArray(trips) && trips.length) {
      window.FRADPAIX_TRIPS = trips;
      return true;
    }
    return false;
  }

  // ---- 1. Synchronous: apply cache before script.js renders ----
  applyIfValid(readCache());

  // ---- Hero cache buster ----
  // After every background refresh, clear the per-slug hero cache so that
  // any image replacement made in the admin is immediately reflected on the
  // next public page load (the hero will re-fetch the new URL from DB).
  function bustHeroCacheForSlug(slug) {
    if (!slug) return;
    try { localStorage.removeItem('fradpaix-hero-' + slug + '-v1'); } catch (e) {}
  }

  // ---- 2. Background refresh (also warms cache on first visit) ----
  function refresh() {
    var cfg = window.FRADPAIX_SUPABASE;
    if (!window.isSupabaseConfigured || !window.isSupabaseConfigured()) return;

    import('https://esm.sh/@supabase/supabase-js@2').then(function (m) {
      var client = m.createClient(cfg.url, cfg.anonKey);
      return Promise.all([
        client.from('packages').select('*').eq('published', true),
        client.from('expeditions').select('*').eq('published', true),
        client.from('courses').select('*').eq('published', true)
      ]);
    }).then(function (results) {
      var pk = results[0], ex = results[1], cs = results[2];
      if (pk.error || ex.error) throw pk.error || ex.error;
      var trips = (pk.data || []).map(function (r) { return rowToTrip(r, 'trek'); })
        .concat((ex.data || []).map(function (r) { return rowToTrip(r, 'expedition'); }));
      if (trips.length) {
        window.FRADPAIX_TRIPS = trips;
        writeCache(trips);
      } else {
        try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      }
      // Bust stale hero caches so detail pages always load the latest image
      (pk.data || []).concat(ex.data || []).forEach(function (row) {
        if (row.slug) bustHeroCacheForSlug(row.slug);
      });
      var courses = (cs.data || []).map(rowToCourse);
      window.FRADPAIX_COURSES = courses;
      if (courses.length) {
        writeCourseCache(courses);
      } else {
        try { localStorage.removeItem(COURSE_CACHE_KEY); } catch (e) {}
      }
      // Bust stale hero caches for courses
      (cs.data || []).forEach(function (row) {
        if (row.slug) bustHeroCacheForSlug(row.slug);
      });
      // Notify page renderers (script.js) so fresh DB data updates the DOM immediately
      try {
        window.dispatchEvent(new CustomEvent('fradpaix:data-updated', {
          detail: { trips: trips, courses: courses }
        }));
      } catch (e) {}
    }).catch(function (err) {
      console.warn('[fradpaix-data] background refresh failed (static data in use)', err);
    });
  }
  refresh();

  // ---- 3. Public helpers for other pages ----
  function getClient() {
    var cfg = window.FRADPAIX_SUPABASE;
    if (!window.isSupabaseConfigured || !window.isSupabaseConfigured()) {
      return Promise.resolve(null);
    }
    return import('https://esm.sh/@supabase/supabase-js@2').then(function (m) {
      return m.createClient(cfg.url, cfg.anonKey);
    });
  }

  window.FradpaixDB = {
    getClient: getClient,
    bustUrl: bustUrl,

    getSettings: function () {
      return getClient().then(function (client) {
        if (!client) return null;
        return client.from('site_settings').select('*').limit(1)
          .then(function (r) { return r.error ? null : (r.data && r.data[0]) || null; })
          .catch(function () { return null; });
      });
    },

    getGallery: function () {
      return getClient().then(function (client) {
        if (!client) return [];
        return client.from('gallery').select('*').eq('published', true).order('sort_order')
          .then(function (r) { return r.error ? [] : r.data || []; })
          .catch(function () { return []; });
      });
    },

    getTestimonials: function () {
      return getClient().then(function (client) {
        if (!client) return [];
        return client.from('testimonials').select('*').eq('published', true)
          .order('created_at', { ascending: false })
          .then(function (r) { return r.error ? [] : r.data || []; })
          .catch(function () { return []; });
      });
    },

    getBlogs: function () {
      return getClient().then(function (client) {
        if (!client) return [];
        return client.from('blogs').select('*').eq('published', true)
          .order('published_at', { ascending: false })
          .then(function (r) { return r.error ? [] : r.data || []; })
          .catch(function () { return []; });
      });
    },

    getCourses: function () {
      return getClient().then(function (client) {
        if (!client) return [];
        return client.from('courses').select('*').eq('published', true).order('home_order')
          .then(function (r) {
            if (r.error) return [];
            var courses = (r.data || []).map(rowToCourse);
            if (courses.length) {
              writeCourseCache(courses);
              window.FRADPAIX_COURSES = courses;
            }
            return courses;
          })
          .catch(function () { return []; });
      });
    },

    // Secure submission via Edge Function (Turnstile + rate limit + RLS bypass)
    submitEnquiry: function (payload) {
      var endpoint = window.getEnquiryEndpoint ? window.getEnquiryEndpoint() : '';
      if (!endpoint || /^PASTE_/.test(endpoint)) {
        return Promise.resolve({ ok: false, notConfigured: true });
      }
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) { return res.json(); })
        .catch(function () {
          return { ok: false, error: 'Network error. Please WhatsApp us directly.' };
        });
    }
  };
})();
