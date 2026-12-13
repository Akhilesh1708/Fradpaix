/* ============================================================
   FRADPAIX ADMIN — gallery.js
   Upload multiple images, captions, categories, delete, replace.
   Uploads: Supabase Storage bucket "fradpaix-images" (public bucket,
   but writes restricted to authenticated admins by storage policy).
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, rows: [] };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('gallery');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    // ---- Upload panel ----
    var up = document.createElement('div');
    up.className = 'panel';
    up.innerHTML =
      '<div class="panel__head"><h2>Upload Images</h2></div>' +
      '<div class="panel__body">' +
      '<div class="form-grid">' +
      '<div><label>Category</label><input type="text" id="up-cat" placeholder="e.g. Trekking, Expeditions, Camps" /></div>' +
      '<div><label>Caption (applies to all in this batch)</label><input type="text" id="up-cap" placeholder="Optional shared caption" /></div>' +
      '</div>' +
      '<label>Choose images (JPG/PNG/WebP, max 5 MB each)</label>' +
      '<input type="file" id="up-files" accept="image/jpeg,image/png,image/webp" multiple style="width:auto;min-height:0" />' +
      '<div style="margin-top:14px"><button class="btn btn--primary" id="up-btn">Upload Selected</button></div>' +
      '<div id="up-progress" style="margin-top:10px;font-size:0.82rem;color:var(--a-muted)"></div>' +
      '</div>';
    c.appendChild(up);

    document.getElementById('up-btn').addEventListener('click', uploadBatch);

    // ---- Grid panel ----
    var grid = document.createElement('div');
    grid.className = 'panel';
    grid.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="Search captions / categories…" /></div>' +
      '<span id="gal-count" style="font-size:0.8rem;color:var(--a-muted)"></span></div>' +
      '<div class="panel__body"><div class="gal-grid" id="gal-grid"></div></div>';
    c.appendChild(grid);
    document.getElementById('q').addEventListener('input', renderGrid);

    await load();
  }

  async function load() {
    var r = await state.client.from('gallery').select('*').order('sort_order');
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.rows = r.data || [];
    renderGrid();
  }

  async function uploadBatch() {
    var files = Array.from(document.getElementById('up-files').files || []);
    if (!files.length) { Toast.err('Choose at least one image first.'); return; }
    var category = fval('up-cat') || 'General';
    var caption = fval('up-cap');
    var prog = document.getElementById('up-progress');
    var btn = document.getElementById('up-btn');
    btn.disabled = true;

    var okCount = 0;
    for (var i = 0; i < files.length; i++) {
      prog.textContent = 'Uploading ' + (i + 1) + ' of ' + files.length + '…';
      try {
        var up = await ImageUpload.upload(files[i], 'gallery');
        var ins = await state.client.from('gallery').insert({
          image_url: up.url,
          caption: caption || '',
          category: category,
          sort_order: 100 + i,
          published: true
        });
        if (ins.error) throw ins.error;
        okCount++;
      } catch (e) {
        Toast.err('Failed: ' + (e.message || files[i].name));
      }
    }
    prog.textContent = okCount + ' image' + (okCount === 1 ? '' : 's') + ' uploaded to “' + category + '”.';
    btn.disabled = false;
    document.getElementById('up-files').value = '';
    if (okCount) { Toast.ok('Upload complete.'); await load(); }
  }

  function renderGrid() {
    var host = document.getElementById('gal-grid');
    var q = document.getElementById('q').value;
    var rows = filterRows(state.rows, q, ['caption', 'category']);

    document.getElementById('gal-count').textContent =
      rows.length + ' of ' + state.rows.length + ' images';

    host.innerHTML = '';
    if (!rows.length) {
      host.innerHTML = '<p class="empty" style="grid-column:1/-1">No images. Upload your first photos above.</p>';
      return;
    }

    rows.forEach(function (row) {
      var card = document.createElement('div');
      card.className = 'gal-item';

      var ph = document.createElement('div');
      ph.className = 'ph';
      ph.style.backgroundImage = 'url("' + row.image_url + '")';

      var meta = document.createElement('div');
      meta.className = 'meta';

      var capInput = document.createElement('input');
      capInput.value = row.caption || '';
      capInput.placeholder = 'Caption';

      var catInput = document.createElement('input');
      catInput.value = row.category || 'General';
      catInput.placeholder = 'Category';
      catInput.style.cssText = 'min-height:34px;font-size:0.8rem;margin-top:6px';

      var rowEl = document.createElement('div');
      rowEl.className = 'row';

      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (row.published ? 'ok' : 'off');
      pill.textContent = row.published ? 'Visible' : 'Hidden';
      pill.style.cursor = 'pointer';
      pill.title = 'Click to toggle visibility';
      pill.addEventListener('click', async function () {
        var res = await state.client.from('gallery')
          .update({ published: !row.published }).eq('id', row.id);
        if (res.error) { Toast.err(res.error.message); return; }
        await load();
      });

      var bSave = document.createElement('button');
      bSave.className = 'btn btn--ghost btn--sm';
      bSave.textContent = 'Save';
      bSave.addEventListener('click', async function () {
        var res = await state.client.from('gallery').update({
          caption: capInput.value.trim(),
          category: catInput.value.trim() || 'General',
          updated_at: new Date().toISOString()
        }).eq('id', row.id);
        if (res.error) { Toast.err(res.error.message); return; }
        Toast.ok('Caption saved.');
        await load();
      });

      var bDel = document.createElement('button');
      bDel.className = 'btn btn--danger btn--sm';
      bDel.textContent = 'Delete';
      bDel.addEventListener('click', async function () {
        var ok = await confirmDialog('Delete this image from the gallery permanently?', 'Delete Image');
        if (!ok) return;
        var res = await state.client.from('gallery').delete().eq('id', row.id);
        if (res.error) { Toast.err(res.error.message); return; }
        // Also try removing the storage file
        // Extract the storage path from the URL and delete the file from Storage
        var m = /\/object\/public\/fradpaix-images\/(.+)$/.exec(row.image_url || '');
        if (m) ImageUpload.remove(decodeURIComponent(m[1]));
        Toast.ok('Image deleted.');
        await load();
      });

      rowEl.append(pill, bSave, bDel);
      meta.append(capInput, catInput, rowEl);
      card.append(ph, meta);
      host.appendChild(card);
    });
  }

  main();
})();
