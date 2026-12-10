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
})();
