/* ============================================================
   FRADPAIX ADMIN — admin-shared.js
   Shared: Supabase client, auth guard, admin check, helpers.
   Every admin page includes this once, before its page JS.
   ============================================================ */

// ---- Configuration (same publishable key as public site) ----
var ADMIN_SUPABASE_URL = 'PASTE_YOUR_SUPABASE_PROJECT_URL_HERE';
var ADMIN_SUPABASE_ANON_KEY = 'PASTE_YOUR_SUPABASE_ANON_PUBLISHABLE_KEY_HERE';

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

/* ============================================================
   AUTH GUARD — every admin page (except login) calls:
     AdminGuard.requireAdmin()
   Redirects to login.html when not signed in, and to
   login.html?denied=1 when signed in but not an admin.
   ============================================================ */
var AdminGuard = (function () {
  async function requireAdmin() {
    var client;
    try { client = await sb(); } catch (e) { showFatal(e.message); return null; }

    var sess = await client.auth.getSession();
    if (!sess || !sess.data || !sess.data.session) {
      window.location.replace('login.html');
      return null;
    }

    // Confirm the user is an admin via the admins table.
    // RLS on admins has NO policies, so only the service role can read
    // it — instead we verify with a harmless admin-only query.
    var user = sess.data.session.user;
    var isAdm = false;
    try {
      // Any admin-only table works as a probe: anonymous reads are
      // denied, admin reads succeed.
      var res = await client.from('enquiries').select('id').limit(1);
      isAdm = !res.error;
    } catch (e) { isAdm = false; }

    if (!isAdm) {
      await client.auth.signOut();
      window.location.replace('login.html?denied=1');
      return null;
    }
    return { client: client, user: user };
  }
  function showFatal(msg) {
    document.body.innerHTML =
      '<div style="font-family:sans-serif;padding:60px 20px;text-align:center;color:#334">' +
      '<h2 style="margin-bottom:8px">Configuration required</h2>' +
      '<p style="color:#667;max-width:520px;margin:0 auto 20px">' +
      escapeHtml(msg) + '</p></div>';
  }
  return { requireAdmin: requireAdmin };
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
  var BUCKET = 'site-images';
  var MAX_BYTES = 5 * 1024 * 1024; // 5 MB
  var ALLOWED = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  async function upload(file, folder) {
    if (!file) throw new Error('No file selected.');
    var ext = ALLOWED[file.type];
    if (!ext) throw new Error('Only JPG, JPEG, PNG and WebP images are allowed.');
    if (file.size > MAX_BYTES) throw new Error('Image exceeds the 5 MB limit.');

    var client = await sb();
    var uid = (Math.random().toString(36).slice(2) + Date.now().toString(36)).toUpperCase();
    var path = (folder ? folder + '/' : '') + uid + '.' + ext;

    var up = await client.storage.from(BUCKET).upload(path, file, {
      contentType: file.type, upsert: false, cacheControl: '3600'
    });
    if (up.error) throw up.error;

    var pub = client.storage.from(BUCKET).getPublicUrl(path);
    return { path: path, url: pub.data.publicUrl };
  }

  async function remove(path) {
    if (!path) return;
    try {
      var client = await sb();
      await client.storage.from(BUCKET).remove([path]);
    } catch (e) { /* non-fatal */ }
  }

  return { upload: upload, remove: remove, BUCKET: BUCKET };
})();

// ---- Table sorting/filter helper ----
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
