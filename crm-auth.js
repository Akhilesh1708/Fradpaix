/* =========================================
   FRADPAIX CRM — Auth (Hardened)
   - Salted SHA-256 password verification (no plaintext passwords in source)
   - Session stored in sessionStorage with 8h max lifetime & 30m idle timeout
   - Brute-force lockout (5 attempts -> 60s cooldown)
   - CRM API key helper (only accessible when authenticated)
   ========================================= */

const CRM_AUTH = (function () {
  const KEYS = {
    session:  'fradpaix-crm-session-v2',
    accounts: 'fradpaix-crm-accounts-v2',
    attempts: 'fradpaix-crm-attempts',
    apiKey:   'fradpaix-crm-api-key'
  };

  const SALT = 'fradpaix-crm-v2:';
  const MAX_SESSION_MS = 8 * 60 * 60 * 1000;   // 8 hours
  const IDLE_TIMEOUT_MS = 30 * 60 * 1000;      // 30 minutes
  const MAX_ATTEMPTS = 5;
  const LOCKOUT_MS = 60 * 1000;                // 60 seconds

  /* ---- Standard SHA-256 (FIPS 180-4, works in HTTP/HTTPS/file://) ---- */
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const asciiBitLength = ascii.length * 8;
    let hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let primeCounter = k.length;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    let h = hash.slice(0, 8);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = h.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = h[0], e = h[4];
        const temp1 = h[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & h[5]) ^ ((~e) & h[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h = [(temp1 + temp2) | 0].concat(h);
        h[4] = (h[4] + temp1) | 0;
        h.pop();
      }
      for (let i = 0; i < 8; i++) h[i] = (h[i] + oldHash[i]) | 0;
    }
    let result = '';
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (h[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(role, password) {
    // Encode UTF-8 safely before SHA-256
    const utf8 = unescape(encodeURIComponent(SALT + role + ':' + password));
    return sha256(utf8);
  }

  function safeEqual(a, b) {
    a = String(a || '');
    b = String(b || '');
    if (!a || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  /* ---- Salted SHA-256 default hashes (change inside CRM -> Admin Settings) ---- */
  const DEFAULTS = {
    admin:   '65333fcf5df8b9987010b6712d79a5f80f6d446aa29149c683db6ab380d0b7d9',
    manager: '63f8729bda92e3aaf196aed040b0918d0755d7d38f9e68ddd0f3cd325d8a581a'
  };

  function getAccounts() {
    try {
      const stored = JSON.parse(localStorage.getItem(KEYS.accounts));
      return stored && stored.admin && stored.manager ? stored : { ...DEFAULTS };
    } catch { return { ...DEFAULTS }; }
  }

  function saveAccounts(obj) {
    localStorage.setItem(KEYS.accounts, JSON.stringify(obj));
  }

  /* ---- Brute-force attempt tracking ---- */
  function getAttempts() {
    try { return JSON.parse(localStorage.getItem(KEYS.attempts)) || { count: 0, lockUntil: 0 }; }
    catch { return { count: 0, lockUntil: 0 }; }
  }

  function setAttempts(obj) {
    try { localStorage.setItem(KEYS.attempts, JSON.stringify(obj)); } catch {}
  }

  function getLockRemainingSec() {
    const a = getAttempts();
    if (a.lockUntil && Date.now() < a.lockUntil) {
      return Math.ceil((a.lockUntil - Date.now()) / 1000);
    }
    return 0;
  }

  /* ---- Session helpers (sessionStorage: cleared when browser/tab closes) ---- */
  function randomToken() {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint8Array(16);
      window.crypto.getRandomValues(buf);
      return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
    }
    return Date.now().toString(16) + Math.random().toString(16).slice(2);
  }

  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(KEYS.session)); } catch { return null; }
  }

  function setSession(role, username) {
    const now = Date.now();
    sessionStorage.setItem(KEYS.session, JSON.stringify({
      role,
      username,
      token: randomToken(),
      loginAt: now,
      lastActivity: now
    }));
  }

  function clearSession() {
    sessionStorage.removeItem(KEYS.session);
  }

  function isLoggedIn() {
    const s = getSession();
    if (!s || !s.role || !s.token || !s.loginAt) return false;
    if (!['admin', 'manager'].includes(s.role)) return false;
    const now = Date.now();
    if ((now - s.loginAt) >= MAX_SESSION_MS) { clearSession(); return false; }
    if (s.lastActivity && (now - s.lastActivity) >= IDLE_TIMEOUT_MS) { clearSession(); return false; }
    return true;
  }

  function touchActivity() {
    const s = getSession();
    if (!s) return;
    s.lastActivity = Date.now();
    try { sessionStorage.setItem(KEYS.session, JSON.stringify(s)); } catch {}
  }

  function getRole() {
    return isLoggedIn() ? (getSession()?.role || null) : null;
  }

  function getUsername() {
    return isLoggedIn() ? (getSession()?.username || '') : '';
  }

  /* ---- Login ---- */
  function login(role, password) {
    if (!['admin', 'manager'].includes(role)) return { ok: false, error: 'Invalid role.' };
    const lockSec = getLockRemainingSec();
    if (lockSec > 0) {
      return { ok: false, error: `Too many failed attempts. Try again in ${lockSec}s.` };
    }

    const accounts = getAccounts();
    const hash = hashPassword(role, password);
    if (safeEqual(accounts[role], hash)) {
      setAttempts({ count: 0, lockUntil: 0 });
      setSession(role, role === 'admin' ? 'Admin' : 'Manager');
      return { ok: true };
    }

    const att = getAttempts();
    const nextCount = (att.count || 0) + 1;
    if (nextCount >= MAX_ATTEMPTS) {
      setAttempts({ count: 0, lockUntil: Date.now() + LOCKOUT_MS });
      return { ok: false, error: 'Too many failed attempts. Login locked for 60 seconds.' };
    }
    setAttempts({ count: nextCount, lockUntil: 0 });
    return { ok: false, error: `Incorrect password (${MAX_ATTEMPTS - nextCount} attempts remaining).` };
  }

  /* ---- Verify & change password (admin only) ---- */
  function verifyPassword(role, password) {
    if (!['admin', 'manager'].includes(role)) return false;
    const accounts = getAccounts();
    return safeEqual(accounts[role], hashPassword(role, password));
  }

  function changePassword(role, newPassword, currentAdminPassword) {
    if (getRole() !== 'admin') return { ok: false, error: 'Admin access required.' };
    if (!['admin', 'manager'].includes(role)) return { ok: false, error: 'Invalid role.' };
    if (typeof currentAdminPassword === 'string' && !verifyPassword('admin', currentAdminPassword)) {
      return { ok: false, error: 'Current Admin password is incorrect.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters.' };
    }
    const accounts = getAccounts();
    accounts[role] = hashPassword(role, newPassword);
    saveAccounts(accounts);
    return { ok: true };
  }

  /* ---- CRM API key for Apps Script (never exposed on public pages) ---- */
  function getApiKey() {
    if (!isLoggedIn()) return '';
    try { return localStorage.getItem(KEYS.apiKey) || ''; } catch { return ''; }
  }

  function setApiKey(key) {
    if (getRole() !== 'admin') return false;
    try {
      const clean = String(key || '').trim();
      if (clean) localStorage.setItem(KEYS.apiKey, clean);
      else localStorage.removeItem(KEYS.apiKey);
      return true;
    } catch { return false; }
  }

  /* ---- Route guards & idle activity monitor ---- */
  let activityBound = false;
  function bindActivityMonitor() {
    if (activityBound) return;
    activityBound = true;
    let lastTouch = 0;
    const onAct = () => {
      const now = Date.now();
      if (now - lastTouch > 30000) {
        lastTouch = now;
        if (!isLoggedIn()) {
          window.location.replace('crm-login.html');
          return;
        }
        touchActivity();
      }
    };
    ['click', 'keydown', 'scroll'].forEach(evt =>
      window.addEventListener(evt, onAct, { passive: true })
    );
  }

  function requireLogin() {
    if (!isLoggedIn()) {
      document.documentElement.style.display = 'none';
      window.location.replace('crm-login.html');
      return false;
    }
    touchActivity();
    bindActivityMonitor();
    return true;
  }

  function requireAdmin() {
    if (!requireLogin()) return false;
    if (getRole() !== 'admin') {
      window.location.replace('crm.html');
      return false;
    }
    return true;
  }

  /* ---- Logout ---- */
  function logout() {
    clearSession();
    window.location.assign('crm-login.html');
  }

  function initLogoutButtons() {
    document.querySelectorAll('[data-crm-logout]').forEach(btn => {
      btn.addEventListener('click', logout);
    });
  }

  function injectRoleBadge() {
    const nav = document.querySelector('.crm-nav');
    if (!nav) return;
    const role = getRole();
    const username = getUsername();
    if (!role) return;
    const badge = document.createElement('span');
    badge.className = 'crm-role-badge crm-role-badge--' + role;
    badge.textContent = username;
    nav.prepend(badge);
  }

  return {
    requireLogin, requireAdmin,
    logout, initLogoutButtons, injectRoleBadge,
    getRole, getUsername, isLoggedIn, login,
    verifyPassword, changePassword,
    getApiKey, setApiKey,
    _initLoginPage: function () {
      const form       = document.getElementById('crm-login-form');
      const errEl      = document.getElementById('crm-login-error');
      const roleSelect = document.getElementById('crm-role');
      const pwInput    = document.getElementById('crm-password');
      if (!form) return;

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const role     = roleSelect ? roleSelect.value : 'admin';
        const password = pwInput ? pwInput.value : '';
        if (!password) return;

        const res = login(role, password);
        if (res.ok) {
          window.location.assign('crm.html');
        } else {
          if (errEl) {
            errEl.textContent = res.error || 'Incorrect password. Please try again.';
            errEl.style.display = 'block';
          }
          if (pwInput) {
            pwInput.value = '';
            pwInput.focus();
          }
        }
      });
    }
  };
})();

/* ---- backwards-compat stubs used in existing HTML ---- */
function requireCrmLogin()  { CRM_AUTH.requireLogin(); }
function initCrmLogin()     { CRM_AUTH._initLoginPage(); }
function initCrmLogout()    { CRM_AUTH.initLogoutButtons(); CRM_AUTH.injectRoleBadge(); }
