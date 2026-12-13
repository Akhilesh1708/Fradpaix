/* ============================================================
   FRADPAIX ADMIN — admin-shared.js
   Shared: Supabase client, auth guard (admins-table based),
   helpers. Every admin page includes this once, before its JS.
   ============================================================ */

// ---- Configuration (same publishable key as public site) ----
var ADMIN_SUPABASE_URL = 'https://okadpjoeyhkpohbbomoq.supabase.co';
var ADMIN_SUPABASE_ANON_KEY = 'sb_publishable_13r8BK1MMBgMWRY3p5Lp4Q_GswAGpvh';

function adminSupabaseReady() {
  return ADMIN_SUPABASE_URL && !/^PASTE_/.test(ADMIN_SUPABASE_URL) &&
         ADMIN_SUPABASE_ANON_KEY && !/^PASTE_/.test(ADMIN_SUPABASE_ANON_KEY);
}

// Module loader — returns a Promise<SupabaseClient>
var __sbPromise = null;
function sb() {
  if (__sbPromise) return __sbPromise;
  if (!adminSupabaseReady()) {
    __sbPromise = Promise.reject(new Error(
      'Supabase is not configured. Edit admin/admin-shared.js and paste your Project URL and anon (publishable) key.'));
    return __sbPromise;
  }
  __sbPromise = import('https://esm.sh/@supabase/supabase-js@2').then(function (m) {
    return m.createClient(ADMIN_SUPABASE_URL, ADMIN_SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  });
  return __sbPromise;
}

// Call this after a successful sign-in to drop the cached client so the
// next sb() call gets a fresh instance with the new session baked in.
function sbReset() { __sbPromise = null; }

/* ============================================================
   AUTH GUARD — with sessionStorage cache for speed

   On first visit:  Supabase getUser() + admins table lookup (~600ms)
   On return visit: sessionStorage cache hit — instant, then
                    re-verify in background every 5 minutes.

   Flow:
   1. Check sessionStorage for a valid cached admin session.
      If present: render immediately, re-verify silently.
   2. If no cache: do full Supabase auth check, cache result.
   3. If not signed in → redirect to login.html
   4. If signed in but not in admins table → redirect login.html?denied=1
   ============================================================ */
var AdminGuard = (function () {

  var CACHE_KEY = 'fradpaix-admin-session-v1';
  var CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.admin || !obj.user) return null;
      if (Date.now() - obj.t > CACHE_TTL) return null;
      return obj;
    } catch (e) { return null; }
  }

  function writeCache(user, adminRow) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({
        t: Date.now(),
        user: { id: user.id, email: user.email },
        admin: adminRow
      }));
    } catch (e) { /* storage full — ignore */ }
  }

  function clearCache() {
    try { sessionStorage.removeItem(CACHE_KEY); } catch (e) {}
  }

  async function fullCheck() {
    var client;
    try { client = await sb(); } catch (cfgErr) { showFatal(cfgErr.message); return null; }

    // 1. Authenticated?
    var res = await client.auth.getUser();
    var user = res.error ? null : (res.data && res.data.user);
    if (!user) { clearCache(); window.location.replace('login.html'); return null; }

    // 2. In admins table?
    var ar = await client.from('admins').select('id, email, name')
      .eq('user_id', user.id).limit(1);
    if (ar.error) {
      showFatal('Could not verify administrator status. Run the SQL migrations (docs/SUPABASE_SETUP.md) and refresh.');
      return null;
    }
    var adminRow = ar.data && ar.data.length ? ar.data[0] : null;
    if (!adminRow) {
      clearCache(); await client.auth.signOut(); window.location.replace('login.html?denied=1'); return null;
    }
    writeCache(user, adminRow);
    return { client: client, user: user, admin: adminRow };
  }

  async function requireAdmin() {
    // Try cache first — build client in parallel
    var cached  = readCache();
    var clientP = sb().catch(function () { return null; });

    if (cached) {
      // Return immediately with cached identity; re-verify silently
      var client = await clientP;
      if (!client) { showFatal('Supabase not configured.'); return null; }
      var ctx = { client: client, user: cached.user, admin: cached.admin };
      // Background re-verify (don't block render)
      fullCheck().then(function (fresh) {
        if (!fresh) return; // redirect already happened if auth failed
        // Extend cache on successful re-verify
      }).catch(function () {});
      return ctx;
    }

    // No cache — full check (shows blank page until done, unavoidable on first load)
    return fullCheck();
  }

  function showFatal(msg) {
    document.body.innerHTML =
      '<div style="font-family:sans-serif;padding:60px 20px;text-align:center;color:#c8d6ea;background:#040a12;min-height:100vh">' +
      '<h2 style="margin-bottom:8px;color:#fff">Configuration required</h2>' +
      '<p style="color:#7f8ba0;max-width:520px;margin:0 auto 20px">' +
      escapeHtml(msg) + '</p></div>';
  }

  return { requireAdmin: requireAdmin, clearCache: clearCache };
})();

// escapeHtml — REQUIRED for all untrusted content rendered in admin
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

// ---- Toasts ----
var Toast = (function () {
  var root = null;
  function ensure() {
    if (!root) {
      root = document.createElement('div');
      root.id = 'toast-root';
      document.body.appendChild(root);
    }
    return root;
  }
  function show(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'ok');
    el.textContent = msg;               // textContent — XSS safe
    ensure().appendChild(el);
    setTimeout(function () { el.remove(); }, 3800);
  }
  return {
    ok:  function (m) { show(m, 'ok'); },
    err: function (m) { show(m, 'err'); }
  };
})();

// ---- Confirm modal (replaces window.confirm, styled) ----
function confirmDialog(message, confirmLabel) {
  return new Promise(function (resolve) {
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    var modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.maxWidth = '440px';
    modal.innerHTML =
      '<div class="modal__head"><h3>Please confirm</h3></div>' +
      '<div class="modal__body"><p id="confirm-msg"></p></div>' +
      '<div class="modal__foot">' +
      '<button class="btn btn--ghost" id="c-no">Cancel</button>' +
      '<button class="btn btn--danger" id="c-yes"></button></div>';
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    modal.querySelector('#confirm-msg').textContent = message;
    var yes = modal.querySelector('#c-yes');
    yes.textContent = confirmLabel || 'Delete';
    yes.addEventListener('click', function () { backdrop.remove(); resolve(true); });
    modal.querySelector('#c-no').addEventListener('click', function () { backdrop.remove(); resolve(false); });
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) { backdrop.remove(); resolve(false); } });
  });
}

// ---- Modal helper (form dialogs) ----
function openModal(title, bodyHTML) {
  var backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop open';
  var modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML =
    '<div class="modal__head"><h3></h3><button class="modal__close" type="button">&times;</button></div>' +
    '<div class="modal__body"></div>';
  modal.querySelector('h3').textContent = title;
  var body = modal.querySelector('.modal__body');
  body.innerHTML = bodyHTML;   // trusted template only — dynamic values set via .value
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);
  function close() { backdrop.remove(); }
  modal.querySelector('.modal__close').addEventListener('click', close);
  backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
  return { root: modal, close: close };
}

// ---- Field helpers ----
function fval(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
function fset(id, v) { var el = document.getElementById(id); if (el) el.value = v == null ? '' : v; }

// ---- Image upload to Supabase Storage (authenticated admins only) ----
var ImageUpload = (function () {
  var BUCKET = 'fradpaix-images';
  var MAX_BYTES = 5 * 1024 * 1024; // 5 MB
  var ALLOWED = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  // Resolve an authenticated client for storage operations.
  // Always calls getSession() first so the JWT is definitely present.
  // Falls back to the shared sb() singleton if no active session is found.
  async function authClient() {
    var client = await sb();
    // Ensure the session is fresh (auto-refreshes if near expiry)
    var sess = await client.auth.getSession();
    if (sess.data && sess.data.session && sess.data.session.access_token) {
      return client;
    }
    // Session missing — the page may have been open before sign-in; try refresh
    var refreshed = await client.auth.refreshSession();
    if (refreshed.error || !refreshed.data || !refreshed.data.session) {
      throw new Error('You must be signed in to upload images. Please reload the page and log in again.');
    }
    return client;
  }

  async function upload(file, folder) {
    if (!file) throw new Error('No file selected.');
    var ext = ALLOWED[file.type];
    if (!ext) throw new Error('Only JPG, JPEG, PNG and WebP images are allowed.');
    if (file.size > MAX_BYTES) throw new Error('Image exceeds the 5 MB limit.');

    var client = await authClient();
    var uid = (Math.random().toString(36).slice(2) + Date.now().toString(36)).toUpperCase();
    var path = (folder ? folder + '/' : '') + uid + '.' + ext;

    var up = await client.storage.from(BUCKET).upload(path, file, {
      contentType: file.type, upsert: false, cacheControl: '3600'
    });
    if (up.error) {
      // Translate common Supabase storage error codes into plain messages
      var msg = up.error.message || String(up.error);
      if (/bucket not found/i.test(msg)) {
        throw new Error('Storage bucket "' + BUCKET + '" not found. Create it in Supabase Dashboard → Storage and ensure the bucket name is exactly "' + BUCKET + '".');
      }
      if (/not authorized|unauthorized|403/i.test(msg) || up.error.statusCode === 403 || up.error.statusCode === '403') {
        throw new Error('Upload permission denied. Ensure you are logged in as an admin and the storage RLS policy "admin upload site images" exists for bucket "' + BUCKET + '".');
      }
      throw up.error;
    }

    var pub = client.storage.from(BUCKET).getPublicUrl(path);
    if (!pub.data || !pub.data.publicUrl) {
      throw new Error('File uploaded but could not generate a public URL. Confirm the bucket is set to Public in Supabase Dashboard → Storage.');
    }
    return { path: path, url: pub.data.publicUrl };
  }

  async function remove(path) {
    if (!path) return;
    try {
      var client = await authClient();
      await client.storage.from(BUCKET).remove([path]);
    } catch (e) { /* non-fatal — image deletion failure should not block UI */ }
  }

  function extractPath(url) {
    if (!url) return null;
    var clean = String(url).split('?')[0];
    var m = /\/object\/public\/fradpaix-images\/(.+)$/.exec(clean);
    return m ? decodeURIComponent(m[1]) : null;
  }

  return { upload: upload, remove: remove, extractPath: extractPath, BUCKET: BUCKET };
})();

function bustPublicCaches(slug) {
  try {
    if (slug) localStorage.removeItem('fradpaix-hero-' + slug + '-v1');
    localStorage.removeItem('fradpaix-trips-cache-v1');
    localStorage.removeItem('fradpaix-courses-cache-v1');
    localStorage.removeItem('fradpaix-settings-v1');
  } catch (e) {}
}

// ---- Table search helper ----
function filterRows(rows, q, fields) {
  if (!q) return rows;
  q = q.toLowerCase();
  return rows.filter(function (r) {
    return fields.some(function (f) {
      return String(r[f] || '').toLowerCase().indexOf(q) !== -1;
    });
  });
}

// ---- Slugify ----
function slugify(s) {
  return String(s || '').toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
