/* ============================================================
   FRADPAIX ADMIN — settings.js
   Website settings (single row in site_settings): contact info,
   social links, footer text, homepage headings. The public site
   reads these via FradpaixDB.getSettings().
   Also: change-password for the signed-in owner.
   ============================================================ */

(function () {
  'use strict';

  var FIELDS = [
    { key: 'site_name',       label: 'Website Name' },
    { key: 'phone',           label: 'Contact Number' },
    { key: 'whatsapp',        label: 'WhatsApp Number',  hint: 'Digits only, e.g. 918580475396' },
    { key: 'email',           label: 'Email Address' },
    { key: 'address',         label: 'Business Address' },
    { key: 'instagram_url',   label: 'Instagram URL' },
    { key: 'facebook_url',    label: 'Facebook URL' },
    { key: 'footer_text',     label: 'Footer Information' },
    { key: 'home_heading',    label: 'Homepage Heading' },
    { key: 'home_subheading', label: 'Homepage Description' }
  ];

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    var client = ctx.client;
    var layout = AdminLayout.init('settings');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    // ---- Settings form ----
    var panel = document.createElement('div');
    panel.className = 'panel';
    var formHtml =
      '<form id="settings-form" class="form-grid">' +
      '<div class="full"><label>Logo</label>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
      '<img id="logo-preview" style="height:48px" alt="logo preview" />' +
      '<input type="file" id="logo-file" accept="image/jpeg,image/png,image/webp" style="width:auto;min-height:0" /></div></div>' +
      FIELDS.map(function (f) {
        return '<div><label>' + f.label + '</label><input type="text" id="set-' + f.key + '" />' +
          (f.hint ? '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:3px">' + f.hint + '</div>' : '') +
          '</div>';
      }).join('') +
      '<div class="full" style="display:flex;justify-content:flex-end;margin-top:16px">' +
      '<button type="submit" class="btn btn--primary">Save Settings</button></div>' +
      '</form>';
    panel.innerHTML =
      '<div class="panel__head"><h2>Website Settings</h2></div>' +
      '<div class="panel__body">' + formHtml + '</div>';
    c.appendChild(panel);

    // Load current values
    var r = await client.from('site_settings').select('*').limit(1);
    var current = (r.data && r.data[0]) || {};
    FIELDS.forEach(function (f) { fset('set-' + f.key, current[f.key]); });
    var logoPrev = document.getElementById('logo-preview');
    if (current.logo_url) logoPrev.src = current.logo_url;

    var newLogo = null;
    document.getElementById('logo-file').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var up = await ImageUpload.upload(file, 'branding');
        newLogo = up.url;
        logoPrev.src = up.url;
        Toast.ok('Logo uploaded. Remember to save.');
      } catch (err) { Toast.err(err.message || 'Upload failed.'); }
    });

    document.getElementById('settings-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var payload = { updated_at: new Date().toISOString() };
      FIELDS.forEach(function (f) { payload[f.key] = fval('set-' + f.key) || null; });
      if (payload.site_name == null) payload.site_name = 'Fradpaix';
      if (newLogo) payload.logo_url = newLogo;

      var res = await client.from('site_settings').update(payload).eq('id', current.id);
      if (res.error) { Toast.err('Save failed: ' + res.error.message); return; }
      if (newLogo && current.logo_url) {
        var oldLogoPath = ImageUpload.extractPath(current.logo_url);
        if (oldLogoPath) ImageUpload.remove(oldLogoPath);
      }
      bustPublicCaches();
      Toast.ok('Settings saved. The website will show updated values.');
    });

    // ---- Change password ----
    var pw = document.createElement('div');
    pw.className = 'panel';
    pw.innerHTML =
      '<div class="panel__head"><h2>Change Admin Password</h2></div>' +
      '<div class="panel__body"><form id="pw-form" class="form-grid">' +
      '<div><label>New Password</label><input type="password" id="pw-new" autocomplete="new-password" />' +
      '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:3px">Min 10 characters. Use a mix of letters, numbers and symbols.</div></div>' +
      '<div><label>Confirm New Password</label><input type="password" id="pw-confirm" autocomplete="new-password" /></div>' +
      '<div class="field-error" id="pw-err" style="grid-column:1/-1"></div>' +
      '<div class="full" style="display:flex;justify-content:flex-end;margin-top:14px">' +
      '<button type="submit" class="btn btn--primary">Update Password</button></div>' +
      '</form></div>';
    c.appendChild(pw);

    document.getElementById('pw-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = document.getElementById('pw-err');
      err.style.display = 'none';
      var p1 = document.getElementById('pw-new').value;
      var p2 = document.getElementById('pw-confirm').value;

      if (p1.length < 10) { err.textContent = 'Password must be at least 10 characters.'; err.style.display = 'block'; return; }
      if (!/[A-Z]/.test(p1) || !/[0-9]/.test(p1)) { err.textContent = 'Include at least one uppercase letter and one number.'; err.style.display = 'block'; return; }
      if (p1 !== p2) { err.textContent = 'Passwords do not match.'; err.style.display = 'block'; return; }

      var res = await client.auth.updateUser({ password: p1 });
      if (res.error) { err.textContent = res.error.message; err.style.display = 'block'; return; }
      Toast.ok('Password updated.');
      document.getElementById('pw-form').reset();
    });
  }

  main();
})();
