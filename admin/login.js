/* ============================================================
   FRADPAIX ADMIN — login.js
   Owner-only sign-in via Supabase Auth (email + password).

   Flow:
   1. supabase.auth.signInWithPassword()
   2. supabase.auth.getUser() → authenticated user
   3. Query public.admins where user_id = user.id
      (RLS: a user can read only their own admins row)
   4. Row exists → redirect to dashboard.html
   5. No row → sign out + "You are not authorized…"

   No public admin registration exists anywhere on this site.
   MFA: once TOTP is enrolled (Supabase Dashboard → Auth → MFA),
   the 6-digit challenge runs after the password step.
   ============================================================ */

(function () {
  'use strict';

  var form = document.getElementById('login-form');
  var btn = document.getElementById('login-btn');
  var errGeneral = document.getElementById('err-general');

  // Redirected here from a guarded page (not an admin)
  if (new URLSearchParams(window.location.search).get('denied')) {
    document.getElementById('denied-msg').hidden = false;
  }

  function fail(msg) {
    errGeneral.textContent = msg;
    errGeneral.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'Sign In';
  }

  // Returns the admins row for this user, or null.
  // RLS restricts the result to user_id = auth.uid().
  async function getOwnAdminRow(client, userId) {
    var res = await client
      .from('admins')
      .select('id, email, name')
      .eq('user_id', userId)
      .limit(1);
    if (res.error) throw res.error;
    return (res.data && res.data.length) ? res.data[0] : null;
  }

  async function handleMFA(client) {
    var aal = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data && aal.data.nextLevel === 'aal2') {
      var list = await client.auth.mfa.listFactors();
      var totp = (list.data && list.data.totp || [])[0];
      if (totp) {
        var code = window.prompt('Enter your 6-digit authenticator code');
        if (!code) { await client.auth.signOut(); return; }
        var ch = await client.auth.mfa.challenge({ factorId: totp.id });
        if (ch.error) { fail('MFA challenge failed. Try again.'); return; }
        var v = await client.auth.mfa.verify({
          factorId: totp.id,
          challengeId: ch.data.id,
          code: code
        });
        if (v.error) {
          await client.auth.signOut();
          fail('Invalid authenticator code.');
          return;
        }
      }
    }
    window.location.replace('dashboard.html');
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errGeneral.style.display = 'none';

    var email = document.getElementById('email').value.trim();
    var password = document.getElementById('password').value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById('err-email').style.display = 'block';
      return;
    }
    document.getElementById('err-email').style.display = 'none';
    if (!password) {
      document.getElementById('err-password').style.display = 'block';
      return;
    }
    document.getElementById('err-password').style.display = 'none';

    btn.disabled = true;
    btn.textContent = 'Signing in…';

    var client;
    try {
      client = await sb();
    } catch (cfgErr) {
      fail(cfgErr.message);
      return;
    }

    // 1. Email + password
    var res;
    try {
      res = await client.auth.signInWithPassword({ email: email, password: password });
    } catch (netErr) {
      fail('Network error. Please try again.');
      return;
    }
    if (res.error) {
      var msg = res.error.message;
      if (/invalid login credentials/i.test(msg)) msg = 'Incorrect email or password.';
      fail(msg);
      return;
    }

    // 2. Get the authenticated user
    var userRes = await client.auth.getUser();
    var user = userRes.error ? null : (userRes.data && userRes.data.user);
    if (!user) {
      fail('Could not confirm your session. Please try again.');
      return;
    }

    // 3. Check public.admins for this user_id
    var adminRow;
    try {
      adminRow = await getOwnAdminRow(client, user.id);
    } catch (e) {
      console.error('[login] admins check failed:', e);
      await client.auth.signOut().catch(function () {});
      fail('Could not verify administrator status. Ensure the database migrations have been run, then try again.');
      return;
    }

    // 4. Not an admin → sign out with the specified message
    if (!adminRow) {
      await client.auth.signOut().catch(function () {});
      fail('You are not authorized to access the admin dashboard.');
      return;
    }

    // 5. Authorized (MFA if enrolled) → dashboard
    await handleMFA(client);
  });

  // Forgot password → Supabase recovery email
  document.getElementById('forgot-link').addEventListener('click', async function (e) {
    e.preventDefault();
    var email = document.getElementById('email').value.trim();
    if (!email) {
      fail('Enter your email above, then click the reset link.');
      return;
    }
    try {
      var client = await sb();
      var r = await client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname.replace('login.html', 'settings.html')
      });
      if (r.error) { fail(r.error.message); return; }
      Toast.ok('Password reset email sent. Check your inbox.');
    } catch (err) {
      fail('Could not send reset email: ' + err.message);
    }
  });
})();
