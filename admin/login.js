/* ============================================================
   FRADPAIX ADMIN — login.js
   Owner-only sign-in via Supabase Auth (email + password).
   No public registration exists anywhere on this site.
   MFA: enable TOTP in Supabase Dashboard → Authentication → MFA;
   once enrolled, the Supabase SDK challenge runs automatically
   after password sign-in (see handleMFA below).
   ============================================================ */

(function () {
  'use strict';

  var form = document.getElementById('login-form');
  var btn = document.getElementById('login-btn');
  var errGeneral = document.getElementById('err-general');

  // "denied" flag — redirected from a guarded page
  if (new URLSearchParams(window.location.search).get('denied')) {
    document.getElementById('denied-msg').hidden = false;
  }

  function fail(msg) {
    errGeneral.textContent = msg;
    errGeneral.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'Sign In';
  }

  async function handleMFA(client, session) {
    // If MFA (TOTP) is enrolled, this returns a factor to verify.
    var factors = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (factors.data && factors.data.nextLevel === 'aal2') {
      var list = await client.auth.mfa.listFactors();
      var totp = (list.data && list.data.totp || [])[0];
      if (totp) {
        var code = window.prompt('Enter your 6-digit authenticator code');
        if (!code) { await client.auth.signOut(); return; }
        var challenge = await client.auth.mfa.challenge({ factorId: totp.id });
        if (challenge.error) { fail('MFA challenge failed. Try again.'); return; }
        var verify = await client.auth.mfa.verify({
          factorId: totp.id,
          challengeId: challenge.data.id,
          code: code
        });
        if (verify.error) {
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

    try {
      var client = await sb();
    } catch (cfgErr) {
      fail(cfgErr.message);
      return;
    }

    var res;
    try {
      res = await client.auth.signInWithPassword({ email: email, password: password });
    } catch (netErr) {
      fail('Network error. Please try again.');
      return;
    }

    if (res.error) {
      var msg = res.error.message;
      if (/invalid login credentials/i.test(msg)) {
        msg = 'Incorrect email or password.';
      }
      fail(msg);
      return;
    }

    // Verify admin rights — probe an admin-only table (RLS denies non-admins)
    try {
      var probe = await client.from('enquiries').select('id').limit(1);
      if (probe.error) {
        await client.auth.signOut();
        window.location.replace('login.html?denied=1');
        return;
      }
    } catch (e) {
      await client.auth.signOut();
      window.location.replace('login.html?denied=1');
      return;
    }

    await handleMFA(client, res.data.session);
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
