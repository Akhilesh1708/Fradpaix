/* ============================================================
   FRADPAIX — fradpaix-dynamic.js
   Renders DB-managed gallery, testimonials and site settings on
   the public pages. Safe to include on every page: each section
   only activates when the page has the matching containers.
   Falls back silently when Supabase is empty/unconfigured, so the
   existing static content remains untouched.
   ============================================================ */

(function () {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  var SETTINGS_CACHE_KEY = 'fradpaix-settings-v1';
  var SETTINGS_TTL = 10 * 60 * 1000;

  function run() {
    if (!window.FradpaixDB) return;
    dynamicGallery();
    dynamicTestimonials();
    dynamicSettings();
    dynamicCourses();
    dynamicTrekListing();
    dynamicExpeditionListing();
  }

  // ---------- Trekking listing page (trekking.html) ----------
  function dynamicTrekListing() {
    var grid = document.getElementById('trek-listing-grid');
    if (!grid) return;
    // Static HTML is the immediate fallback; DB data always replaces it once loaded

    function diffColor(d) {
      if (!d) return '';
      var dl = d.toLowerCase();
      if (dl === 'easy')     return '#7da87b';
      if (dl === 'moderate') return '#c9a96e';
      if (dl === 'hard')     return '#e07070';
      if (dl === 'advance')  return '#e07070';
      return '';
    }
    function diffBg(d) {
      if (!d) return '';
      var dl = d.toLowerCase();
      if (dl === 'easy')     return '';
      if (dl === 'moderate') return 'background:#c9a96e;color:#0d0d0d';
      if (dl === 'hard')     return 'background:var(--clr-accent);color:#0d0d0d';
      if (dl === 'advance')  return 'background:var(--clr-accent);color:#0d0d0d';
      return '';
    }

    function buildCard(t) {
      var badgeStyle = diffBg(t.difficulty) ? ' style="' + diffBg(t.difficulty) + '"' : '';
      var badge = t.badge || t.difficulty || 'Trek';
      var diffStyle = diffColor(t.difficulty) ? ' style="color:' + diffColor(t.difficulty) + '"' : '';
      return '<div class="trip-detail-card">' +
        '<a href="' + esc(t.url) + '" style="text-decoration:none">' +
        '<div class="trip-detail-card__img" style="background-image:url(\'' + esc(t.image) + '\')">' +
        '<span class="trip-detail-card__badge"' + badgeStyle + '>' + esc(badge) + '</span>' +
        '</div></a>' +
        '<div class="trip-detail-card__body">' +
        '<span class="trip-detail-card__tag">' + esc(t.region || t.eyebrow) + '</span>' +
        '<a href="' + esc(t.url) + '" style="text-decoration:none">' +
        '<h3 class="trip-detail-card__title">' + esc(t.title) + '</h3></a>' +
        '<p class="trip-detail-card__desc">' + esc(t.cardDesc || '') + '</p>' +
        '<div class="trip-detail-card__stats">' +
        '<div class="trip-stat"><span class="trip-stat__label">Altitude</span><span class="trip-stat__val">' + esc(t.altitude) + '</span></div>' +
        '<div class="trip-stat"><span class="trip-stat__label">Duration</span><span class="trip-stat__val">' + esc(t.duration) + '</span></div>' +
        '<div class="trip-stat"><span class="trip-stat__label">Difficulty</span><span class="trip-stat__val"' + diffStyle + '>' + esc(t.difficulty) + '</span></div>' +
        '</div>' +
        '<div class="trip-detail-card__footer">' +
        '<div class="trip-detail-card__price">' +
        '<span class="trip-detail-card__price-label">Starting from</span>' +
        '<span class="trip-detail-card__price-val">' + esc(t.price) + '</span>' +
        '</div>' +
        '<a href="' + esc(t.url) + '" class="btn btn--primary">View Trek</a>' +
        '</div></div></div>';
    }

    window.FradpaixDB.getClient().then(function (client) {
      if (!client) return;
      return import('https://esm.sh/@supabase/supabase-js@2').then(function () {
        return client.from('packages').select('*').eq('published', true).order('home_order');
      }).then(function (r) {
        if (r.error || !r.data || !r.data.length) return;
        var html = r.data.map(function (row) {
          return buildCard({
            type:       'trek',
            title:      row.title,
            url:        (row.page_url || row.slug).replace(/\.html$/, ''),
            image:      row.main_image || 'image1.jpg',
            region:     row.region || row.eyebrow || '',
            eyebrow:    row.eyebrow || '',
            altitude:   row.altitude || '',
            duration:   row.duration || '',
            difficulty: row.difficulty || '',
            badge:      row.badge || '',
            price:      row.price || 'Price on Request',
            cardDesc:   row.card_desc || row.hero_desc || ''
          });
        }).join('');
        grid.innerHTML = html;
      });
    }).catch(function () {});
  }

  // ---------- Expedition listing page (expedition.html) ----------
  function dynamicExpeditionListing() {
    var grid = document.getElementById('expedition-listing-grid');
    if (!grid) return;
    // Static HTML is the immediate fallback; DB data always replaces it once loaded

    function buildCard(e) {
      return '<article class="trip-detail-card">' +
        '<a href="' + esc(e.url) + '" style="text-decoration:none">' +
        '<div class="trip-detail-card__img" style="background-image:url(\'' + esc(e.image) + '\')">' +
        '<span class="trip-detail-card__badge">' + esc(e.badge || 'EXPEDITION') + '</span>' +
        '</div></a>' +
        '<div class="trip-detail-card__body">' +
        '<span class="trip-detail-card__tag">' + esc(e.region || e.eyebrow) + '</span>' +
        '<a href="' + esc(e.url) + '" style="text-decoration:none">' +
        '<h3 class="trip-detail-card__title">' + esc(e.title) + '</h3></a>' +
        '<p class="trip-detail-card__desc">' + esc(e.cardDesc || '') + '</p>' +
        '<div class="trip-detail-card__stats">' +
        '<div class="trip-stat"><span class="trip-stat__label">Altitude</span><span class="trip-stat__val">' + esc(e.altitude) + '</span></div>' +
        '<div class="trip-stat"><span class="trip-stat__label">Duration</span><span class="trip-stat__val">' + esc(e.duration) + '</span></div>' +
        '<div class="trip-stat"><span class="trip-stat__label">Level</span><span class="trip-stat__val" style="color:#e07070">' + esc(e.difficulty) + '</span></div>' +
        '</div>' +
        '<div class="trip-detail-card__footer">' +
        '<div class="trip-detail-card__price">' +
        '<span class="trip-detail-card__price-label">Starting from</span>' +
        '<span class="trip-detail-card__price-val">' + esc(e.price) + '</span>' +
        '</div>' +
        '<a href="' + esc(e.url) + '" class="btn btn--primary">View Expedition →</a>' +
        '</div></div></article>';
    }

    window.FradpaixDB.getClient().then(function (client) {
      if (!client) return;
      return import('https://esm.sh/@supabase/supabase-js@2').then(function () {
        return client.from('expeditions').select('*').eq('published', true).order('home_order');
      }).then(function (r) {
        if (r.error || !r.data || !r.data.length) return;
        var html = r.data.map(function (row) {
          return buildCard({
            title:      row.title,
            url:        (row.page_url || row.slug).replace(/\.html$/, ''),
            image:      row.main_image || 'image7.jpg',
            region:     row.region || row.eyebrow || '',
            eyebrow:    row.eyebrow || '',
            altitude:   row.altitude || '',
            duration:   row.duration || '',
            difficulty: row.difficulty || '',
            badge:      row.badge || 'EXPEDITION',
            price:      row.price || 'Price on Request',
            cardDesc:   row.card_desc || row.hero_desc || ''
          });
        }).join('');
        grid.innerHTML = html;
      });
    }).catch(function () {});
  }

  // ---------- Homepage course cards ----------
  function dynamicCourses() {
    var track = document.querySelector('.cs__track[data-dynamic="home-courses"]');
    if (!track) return;

    function render(items) {
      if (!Array.isArray(items) || !items.length) { track.parentElement.parentElement.style.display = 'none'; return; }
      var frag = items.map(function (c) {
        return '<article class="cs__card trip-detail-card">' +
          '<div class="trip-detail-card__img" style="background-image:url(\'' + esc(c.image) + '\')">' +
          '<span class="trip-detail-card__badge">' + esc(c.badge || 'COURSES') + '</span></div>' +
          '<div class="trip-detail-card__body">' +
          '<span class="trip-detail-card__tag">' + esc(c.category) + (c.region ? ' · ' + esc(c.region) : '') + '</span>' +
          '<h3 class="trip-detail-card__title">' + esc(c.title) + '</h3>' +
          '<p class="trip-detail-card__desc">' + esc(c.cardDesc || '') + '</p>' +
          '<div class="trip-detail-card__stats">' +
          '<div class="trip-stat"><span class="trip-stat__label">Duration</span><span class="trip-stat__val">' + esc(c.duration) + '</span></div>' +
          '<div class="trip-stat"><span class="trip-stat__label">Level</span><span class="trip-stat__val">' + esc(c.difficulty) + '</span></div>' +
          '<div class="trip-stat"><span class="trip-stat__label">Category</span><span class="trip-stat__val">' + esc(c.category) + '</span></div>' +
          '</div>' +
          '<div class="trip-detail-card__footer">' +
          '<div class="trip-detail-card__price">' +
          '<span class="trip-detail-card__price-label">Starting from</span>' +
          '<span class="trip-detail-card__price-val">' + esc(c.price) + '</span>' +
          '</div>' +
          '<a href="' + esc(c.url) + '" class="btn btn--primary">View Course →</a>' +
          '</div></div></article>';
      }).join('');
      track.innerHTML = frag;
    }

    // Render from cache synchronously, then refresh
    if (window.FRADPAIX_COURSES && window.FRADPAIX_COURSES.length) {
      render(window.FRADPAIX_COURSES);
    }
    window.FradpaixDB.getCourses().then(render);
  }

  // ---------- Gallery page ----------
  function dynamicGallery() {
    var grid = document.querySelector('.gallery-full__grid');
    if (!grid || grid.dataset.dynamic === 'false') return;
    // Only replace the hardcoded grid when we actually get items
    window.FradpaixDB.getGallery().then(function (items) {
      if (!Array.isArray(items) || !items.length) return;

      var frag = '';
      items.forEach(function (it, i) {
        var size = i % 7 === 0 ? ' gallery-full__item--tall'
                  : (i % 5 === 3 ? ' gallery-full__item--wide' : '');
        frag += '<div class="gallery-full__item' + size + '">' +
          '<div class="gallery-full__img" style="background-image:url(\'' + esc(it.image_url) + '\')"></div>' +
          '<div class="gallery-full__overlay"><span>' + esc(it.caption || '') + '</span></div>' +
          '</div>';
      });
      grid.innerHTML = frag;
      // Rebind lightbox to the new items
      if (window.__rebindGalleryLightbox) window.__rebindGalleryLightbox();
    });
  }

  // ---------- Testimonials (any page with [data-dynamic-testimonials]) ------
  function dynamicTestimonials() {
    var host = document.querySelector('[data-dynamic-testimonials]');
    if (!host) return;
    window.FradpaixDB.getTestimonials().then(function (items) {
      if (!Array.isArray(items) || !items.length) { host.hidden = true; return; }
      var frag = '';
      items.slice(0, 6).forEach(function (t) {
        frag += '<figure class="tst-card">' +
          '<div class="tst-stars">' + '★'.repeat(t.rating) + '☆'.repeat(5 - t.rating) + '</div>' +
          '<blockquote class="tst-text">' + esc(t.description) + '</blockquote>' +
          '<figcaption class="tst-name">' + esc(t.customer_name) + '</figcaption>' +
          '</figure>';
      });
      host.innerHTML = frag;
    });
  }

  // ---------- Site settings ----------
  function dynamicSettings() {
    var cached = null;
    try {
      var raw = localStorage.getItem(SETTINGS_CACHE_KEY);
      if (raw) {
        var obj = JSON.parse(raw);
        if (Date.now() - obj.t < SETTINGS_TTL) cached = obj.s;
      }
    } catch (e) { /* ignore */ }

    if (cached) { applySettings(cached); refreshSettings(); }
    else { refreshSettings(true); }
  }

  function applySettings(s) {
    if (!s) return;
    // Contact strips: phone / email / WhatsApp numbers
    document.querySelectorAll('[data-setting="phone"]').forEach(function (el) {
      if (s.phone) el.textContent = s.phone;
    });
    document.querySelectorAll('[data-setting="email"]').forEach(function (el) {
      if (s.email) el.textContent = s.email;
    });
    document.querySelectorAll('[data-setting="address"]').forEach(function (el) {
      if (s.address) el.textContent = s.address;
    });
    document.querySelectorAll('[data-setting="whatsapp-link"]').forEach(function (el) {
      if (s.whatsapp) el.href = 'https://wa.me/' + String(s.whatsapp).replace(/\D/g, '');
    });
    // Page title suffix
    if (s.site_name && !document.title.includes(s.site_name)) {
      document.title = document.title.replace(/Fradpaix/g, s.site_name);
    }
  }

  function refreshSettings(applyNow) {
    window.FradpaixDB.getSettings().then(function (s) {
      if (!s) return;
      try { localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify({ t: Date.now(), s: s })); } catch (e) {}
      if (applyNow) applySettings(s);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else { run(); }

  // Also render course cards synchronously before script.js's slider
  // init when a cache exists (render is idempotent).
  if (window.FRADPAIX_COURSES && window.FRADPAIX_COURSES.length) {
    var __t = document.querySelector('.cs__track[data-dynamic="home-courses"]');
    if (__t && !__t.children.length) dynamicCourses();
  }
})();
