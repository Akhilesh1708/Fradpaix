/* ============================================================
   FRADPAIX ADMIN — treks.js
   Full CRUD for treks (DB table: packages). The Expeditions
   page reuses this module against the expeditions table
   (via window.PKG_CONFIG in expeditions.html).
   ============================================================ */

(function () {
  'use strict';

  var CFG = Object.assign({
    table: 'packages',
    navId: 'treks',
    label: 'Trek',
    labelPlural: 'Treks',
    searchHint: 'Search treks…',
    addLabel: '+ Add Trek',
    deleteNoun: 'Trek',
    imgFolder: 'packages'
  }, window.PKG_CONFIG || {});
  var TABLE = CFG.table;

  // Fields rendered in the edit/create modal.
  // key: DB column, label: form label, type: input type, full: full row
  var FIELDS = CFG.fields === 'courses' ? [
    { key: 'title',        label: 'Course Title *',          type: 'text',  full: false },
    { key: 'slug',         label: 'Slug (URL identifier) *', type: 'text',  full: false, hint: 'Auto-generated from title if blank' },
    { key: 'page_url',     label: 'Detail Page File',        type: 'text',  full: false, hint: 'e.g. skiing-courses.html' },
    { key: 'category',     label: 'Category',               type: 'select', full: false,
      options: ['Skiing', 'Snowboarding', 'Ice Climbing'] },
    { key: 'region',       label: 'Location / Region',       type: 'text',  full: false },
    { key: 'eyebrow',      label: 'Hero Eyebrow',            type: 'text',  full: false },
    { key: 'duration',     label: 'Duration',                type: 'text',  full: false, hint: 'e.g. 5D/4N' },
    { key: 'altitude',     label: 'Altitude',                type: 'text',  full: false, hint: 'e.g. 4,270 m' },
    { key: 'difficulty',   label: 'Difficulty',              type: 'select', full: false,
      options: ['Easy', 'Moderate', 'Hard', 'Advance'] },
    { key: 'badge',        label: 'Card Badge',              type: 'text',  full: false, hint: 'e.g. COURSES' },
    { key: 'price',        label: 'Display Price',           type: 'text',  full: false, hint: 'e.g. ₹18,500 or Price on Request' },
    { key: 'hero_price',   label: 'Hero Price',               type: 'text',  full: false },
    { key: 'hero_desc',    label: 'Hero Description',         type: 'textarea', full: true },
    { key: 'card_desc',    label: 'Card Description',         type: 'textarea', full: true },
    { key: 'featured_home', label: 'Show on Homepage Cards',  type: 'checkbox' },
    { key: 'home_order',   label: 'Homepage Order',           type: 'number', full: false },
    { key: 'published',    label: 'Published (visible to visitors)', type: 'checkbox' }
  ] : [
    { key: 'title',        label: 'Trek Title *',            type: 'text',  full: false },
    { key: 'slug',         label: 'Slug (URL identifier) *', type: 'text',  full: false, hint: 'Auto-generated from title if blank' },
    { key: 'page_url',     label: 'Detail Page File',        type: 'text',  full: false, hint: 'e.g. hampta-pass.html (leave blank for none)' },
    { key: 'region',       label: 'Location / Region',       type: 'text',  full: false },
    { key: 'eyebrow',      label: 'Hero Eyebrow',           type: 'text',  full: false },
    { key: 'duration',     label: 'Duration',                type: 'text',  full: false, hint: 'e.g. 5D/4N' },
    { key: 'altitude',     label: 'Altitude',                type: 'text',  full: false, hint: 'e.g. 4,270 m' },
    { key: 'difficulty',   label: 'Difficulty',              type: 'select', full: false,
      options: ['Easy', 'Moderate', 'Hard', 'Advance'] },
    { key: 'badge',        label: 'Card Badge',              type: 'text',  full: false, hint: 'e.g. EASY / MODERATE / HARD' },
    { key: 'price',        label: 'Display Price',           type: 'text',  full: false, hint: 'e.g. ₹18,500 or Price on Request' },
    { key: 'hero_price',   label: 'Hero Price',              type: 'text',  full: false },
    { key: 'hero_desc',    label: 'Hero Description',        type: 'textarea', full: true },
    { key: 'card_desc',    label: 'Card Description',        type: 'textarea', full: true },
    { key: 'featured_home', label: 'Show on Homepage Cards', type: 'checkbox' },
    { key: 'home_order',   label: 'Homepage Order',          type: 'number', full: false },
    { key: 'featured_hero', label: 'Show in Hero Slideshow', type: 'checkbox' },
    { key: 'hero_order',   label: 'Hero Order',              type: 'number', full: false },
    { key: 'published',    label: 'Published (visible to visitors)', type: 'checkbox' }
  ];

  var state = { rows: [], client: null };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init(CFG.navId);
    AdminLayout.setUser(ctx);
    buildUI(layout.content);
    await load();
  }

  function buildUI(c) {
    // Toolbar panel
    var head = document.createElement('div');
    head.className = 'panel';
    head.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="' + CFG.searchHint + '" />' +
      '<select id="f-status"><option value="">All statuses</option>' +
      '<option value="pub">Published</option><option value="unpub">Unpublished</option></select>' +
      '</div><button class="btn btn--primary" id="btn-new">' + CFG.addLabel + '</button></div>' +
      '<div class="panel__body" id="list" style="padding:0"></div>';
    c.appendChild(head);

    document.getElementById('q').addEventListener('input', render);
    document.getElementById('f-status').addEventListener('change', render);
    document.getElementById('btn-new').addEventListener('click', function () { openForm(null); });
  }

  async function load() {
    var r = await state.client.from(TABLE)
      .select('*').order('home_order', { ascending: true });
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.rows = r.data || [];
    render();
  }

  function render() {
    var host = document.getElementById('list');
    var q = document.getElementById('q').value;
    var st = document.getElementById('f-status').value;

    var rows = filterRows(state.rows, q, ['title', 'slug', 'region', 'difficulty']);
    if (st === 'pub') rows = rows.filter(function (r) { return r.published; });
    if (st === 'unpub') rows = rows.filter(function (r) { return !r.published; });

    if (!rows.length) {
      host.innerHTML = '<p class="empty">No ' + CFG.labelPlural.toLowerCase() + ' found. Click the add button to create your first entry.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<tr><th></th><th>Title</th><th>Region</th><th>Duration</th><th>Altitude</th>' +
      '<th>Difficulty</th><th>Price</th><th>Status</th><th>Home</th><th>Actions</th></tr>';
    var tbody = document.createElement('tbody');

    rows.forEach(function (row) {
      var tr = document.createElement('tr');

      var tdImg = document.createElement('td');
      if (row.main_image) {
        var img = document.createElement('img');
        img.src = row.main_image;
        img.alt = row.title;
        tdImg.appendChild(img);
      }

      var tdTitle = document.createElement('td');
      var strong = document.createElement('strong');
      strong.textContent = row.title;
      tdTitle.appendChild(strong);
      var br = document.createElement('br');
      var code = document.createElement('code');
      code.style.cssText = 'font-size:0.74rem;color:var(--a-muted)';
      code.textContent = row.slug;
      tdTitle.append(br, code);

      var mk = function (v) { var td = document.createElement('td'); td.textContent = v || '—'; return td; };

      var tdPub = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (row.published ? 'ok' : 'off');
      pill.textContent = row.published ? 'Published' : 'Hidden';
      tdPub.appendChild(pill);

      var tdHome = document.createElement('td');
      tdHome.textContent = row.featured_home ? '★ order ' + row.home_order : '—';

      var tdAct = document.createElement('td');
      tdAct.style.whiteSpace = 'nowrap';
      var bEdit = document.createElement('button');
      bEdit.className = 'btn btn--ghost btn--sm';
      bEdit.textContent = 'Edit';
      bEdit.addEventListener('click', function () { openForm(row); });

      var bPub = document.createElement('button');
      bPub.className = 'btn btn--ghost btn--sm';
      bPub.textContent = row.published ? 'Unpublish' : 'Publish';
      bPub.addEventListener('click', function () { togglePublish(row); });

      var bDel = document.createElement('button');
      bDel.className = 'btn btn--danger btn--sm';
      bDel.textContent = 'Delete';
      bDel.addEventListener('click', function () { removeRow(row); });

      tdAct.append(bEdit, document.createTextNode(' '), bPub, document.createTextNode(' '), bDel);

      tr.append(tdImg, tdTitle, mk(row.region), mk(row.duration), mk(row.altitude),
                 mk(row.difficulty), mk(row.price), tdPub, tdHome, tdAct);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    host.innerHTML = '';
    host.appendChild(wrap);
  }

  // ---------- Form modal ----------
  function openForm(row) {
    var isEdit = !!row;
    var html =
      '<form id="pkg-form" class="form-grid">' +
      FIELDS.map(function (f) {
        if (f.type === 'checkbox') {
          return '<div class="' + (f.full ? 'full' : '') + '" style="margin-top:14px">' +
            '<label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:0.85rem">' +
            '<input type="checkbox" id="fld-' + f.key + '" style="width:auto;min-height:0" /> ' + f.label + '</label></div>';
        }
        var control;
        if (f.type === 'select') {
          control = '<select id="fld-' + f.key + '">' +
            f.options.map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>';
        } else if (f.type === 'textarea') {
          control = '<textarea id="fld-' + f.key + '"></textarea>';
        } else {
          control = '<input type="' + f.type + '" id="fld-' + f.key + '" />';
        }
        var hint = f.hint ? '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:3px">' + f.hint + '</div>' : '';
        return '<div class="' + (f.full ? 'full' : '') + '"><label>' + f.label + '</label>' + control + hint + '</div>';
      }).join('') +
      // Main image upload
      '<div class="full"><label>Main Image</label>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
      '<img id="img-preview" style="width:120px;height:80px;object-fit:cover;border-radius:8px;border:1px solid var(--a-border)" alt="main image preview" />' +
      '<input type="file" id="img-file" accept="image/jpeg,image/png,image/webp" style="width:auto;min-height:0" />' +
      '<button type="button" class="btn btn--danger btn--sm" id="img-remove-btn" style="display:none">Remove Image</button>' +
      '</div><div style="font-size:0.72rem;color:var(--a-muted);margin-top:4px">JPG/PNG/WebP up to 5 MB. Uploads go to Supabase Storage.</div></div>' +
      // Gallery images section
      '<div class="full"><label style="margin-bottom:8px;display:block">Gallery Images</label>' +
      '<div id="gal-items" style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px"></div>' +
      '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:6px">' +
      '<div><label style="font-size:0.78rem;text-transform:none;margin-bottom:4px;display:block">Add images (multi-select)</label>' +
      '<input type="file" id="gal-files" accept="image/jpeg,image/png,image/webp" multiple style="width:auto;min-height:0" /></div>' +
      '<div><label style="font-size:0.78rem;text-transform:none;margin-bottom:4px;display:block">Shared caption (optional)</label>' +
      '<input type="text" id="gal-cap" placeholder="e.g. Base camp view" style="width:200px" /></div>' +
      '<button type="button" class="btn btn--ghost btn--sm" id="gal-upload-btn" style="margin-bottom:0">Upload &amp; Add</button>' +
      '</div>' +
      '<div id="gal-progress" style="font-size:0.78rem;color:var(--a-muted);margin-top:6px"></div>' +
      '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:4px">These images appear in the Gallery tab on the trek/expedition detail page.</div>' +
      '</div>' +
      '<div class="field-error" id="form-err" style="grid-column:1/-1"></div>' +
      '</form>';

    var modal = openModal(isEdit ? 'Edit ' + CFG.label : 'Add ' + CFG.label, html);

    // Fill current values
    FIELDS.forEach(function (f) {
      var el = document.getElementById('fld-' + f.key);
      if (!el) return;
      if (f.type === 'checkbox') el.checked = isEdit ? !!row[f.key] : (f.key === 'published' ? true : false);
      else el.value = isEdit ? (row[f.key] != null ? row[f.key] : '') : '';
    });

    var preview = modal.root.querySelector('#img-preview');
    var removeMainBtn = modal.root.querySelector('#img-remove-btn');
    var uploadedPath = null;
    var mainImageRemoved = false;
    if (isEdit && row.main_image) {
      preview.src = row.main_image;
      removeMainBtn.style.display = 'inline-flex';
    } else {
      preview.style.display = 'none';
    }

    removeMainBtn.addEventListener('click', async function () {
      var ok = await confirmDialog('Remove the main image from this ' + CFG.label.toLowerCase() + '? The file will be deleted from storage when you save.', 'Remove Image');
      if (!ok) return;
      mainImageRemoved = true;
      delete preview.dataset.newUrl;
      preview.removeAttribute('src');
      preview.style.display = 'none';
      removeMainBtn.style.display = 'none';
      modal.root.querySelector('#img-file').value = '';
    });

    modal.root.querySelector('#img-file').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var up = await ImageUpload.upload(file, CFG.imgFolder);
        uploadedPath = up.path;
        mainImageRemoved = false;
        preview.src = up.url;
        preview.style.display = 'block';
        preview.dataset.newUrl = up.url;
        removeMainBtn.style.display = 'inline-flex';
        Toast.ok('Image uploaded.');
      } catch (err) {
        Toast.err(err.message || 'Upload failed.');
      }
    });

    // ---- Gallery images ----
    // galItems: array of {src, caption} — mirrors the DB gallery JSONB
    var galItems = isEdit && Array.isArray(row.gallery) ? row.gallery.slice() : [];
    var removedGalleryPaths = [];

    function renderGalItems() {
      var host = modal.root.querySelector('#gal-items');
      host.innerHTML = '';
      if (!galItems.length) {
        host.innerHTML = '<span style="font-size:0.8rem;color:var(--a-muted)">No gallery images yet.</span>';
        return;
      }
      galItems.forEach(function (item, idx) {
        var card = document.createElement('div');
        card.style.cssText = 'position:relative;width:110px';
        var thumb = document.createElement('div');
        thumb.style.cssText = 'width:110px;height:72px;background-size:cover;background-position:center;border-radius:6px;border:1px solid var(--a-border)';
        thumb.style.backgroundImage = 'url("' + item.src + '")';

        var cap = document.createElement('input');
        cap.type = 'text';
        cap.value = item.caption || '';
        cap.placeholder = 'Caption';
        cap.style.cssText = 'width:100%;font-size:0.72rem;min-height:0;padding:4px 6px;margin-top:4px';
        cap.addEventListener('input', function () { galItems[idx].caption = cap.value; });

        var del = document.createElement('button');
        del.type = 'button';
        del.textContent = '✕';
        del.title = 'Remove';
        del.style.cssText = 'position:absolute;top:2px;right:2px;width:20px;height:20px;border-radius:50%;background:rgba(0,0,0,0.6);color:#fff;font-size:11px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0';
        del.addEventListener('click', async function () {
          var ok = await confirmDialog('Remove this gallery image? Storage file will be deleted when you save.', 'Remove Image');
          if (!ok) return;
          var removed = galItems.splice(idx, 1)[0];
          if (removed && removed.src) {
            var p = ImageUpload.extractPath(removed.src);
            if (p) removedGalleryPaths.push(p);
          }
          renderGalItems();
        });

        card.append(thumb, cap, del);
        host.appendChild(card);
      });
    }
    renderGalItems();

    modal.root.querySelector('#gal-upload-btn').addEventListener('click', async function () {
      var files = Array.from(modal.root.querySelector('#gal-files').files || []);
      if (!files.length) { Toast.err('Select at least one image.'); return; }
      var cap = (modal.root.querySelector('#gal-cap').value || '').trim();
      var prog = modal.root.querySelector('#gal-progress');
      var btn = modal.root.querySelector('#gal-upload-btn');
      btn.disabled = true;
      prog.textContent = 'Uploading…';

      var ok = 0;
      for (var i = 0; i < files.length; i++) {
        try {
          var up = await ImageUpload.upload(files[i], CFG.imgFolder + '-gallery');
          galItems.push({ src: up.url, caption: cap });
          ok++;
        } catch (err) {
          Toast.err('Failed: ' + (err.message || files[i].name));
        }
      }
      prog.textContent = ok + ' image' + (ok === 1 ? '' : 's') + ' added.';
      btn.disabled = false;
      modal.root.querySelector('#gal-files').value = '';
      modal.root.querySelector('#gal-cap').value = '';
      renderGalItems();
    });

    modal.root.querySelector('#pkg-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = modal.root.querySelector('#form-err');
      err.style.display = 'none';

      var payload = {};
      var title = fval('fld-title');
      if (!title) { err.textContent = 'Title is required.'; err.style.display = 'block'; return; }

      FIELDS.forEach(function (f) {
        var el = document.getElementById('fld-' + f.key);
        if (!el) return;
        if (f.type === 'checkbox') payload[f.key] = el.checked;
        else if (f.type === 'number') payload[f.key] = el.value === '' ? 999 : parseInt(el.value, 10) || 999;
        else payload[f.key] = el.value.trim() || null;
      });

      payload.title = title;
      payload.slug = slugify(fval('fld-slug') || title);
      if (preview.dataset.newUrl) payload.main_image = preview.dataset.newUrl;
      else if (mainImageRemoved) payload.main_image = null;
      if (CFG.fields !== 'courses') {
        payload.gallery = galItems;
      }

      // Persist
      var res;
      if (isEdit) {
        res = await state.client.from(TABLE).update(payload).eq('id', row.id);
      } else {
        res = await state.client.from(TABLE).insert(payload);
      }
      if (res.error) {
        err.textContent = res.error.message;
        err.style.display = 'block';
        return;
      }
      // If main image was replaced or removed, delete the OLD storage file.
      if (isEdit && (uploadedPath || mainImageRemoved) && row.main_image) {
        var oldMainPath = ImageUpload.extractPath(row.main_image);
        if (oldMainPath) ImageUpload.remove(oldMainPath);
      }
      // Delete any removed gallery images from storage
      removedGalleryPaths.forEach(function (p) { ImageUpload.remove(p); });

      modal.close();
      Toast.ok(isEdit ? CFG.label + ' updated.' : CFG.label + ' created.');
      var savedSlug = payload.slug || (isEdit ? row.slug : null);
      bustPublicCaches(savedSlug);
      await load();
    });

    // Enter submits; add a save button into form
    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'grid-column:1/-1;margin-top:16px;display:flex;justify-content:flex-end;gap:10px';
    btnRow.innerHTML = '<button type="button" class="btn btn--ghost" id="form-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary" id="form-save">Save ' + CFG.label + '</button>';
    modal.root.querySelector('#pkg-form').appendChild(btnRow);
    modal.root.querySelector('#form-cancel').addEventListener('click', modal.close);
  }

  async function togglePublish(row) {
    var res = await state.client.from(TABLE)
      .update({ published: !row.published }).eq('id', row.id);
    if (res.error) { Toast.err('Update failed: ' + res.error.message); return; }
    bustPublicCaches(row.slug);
    Toast.ok(row.published ? CFG.label + ' unpublished.' : CFG.label + ' published.');
    await load();
  }

  async function removeRow(row) {
    var ok = await confirmDialog(
      'Delete “' + row.title + '” permanently? This removes it from the website and deletes its images from storage. This cannot be undone.',
      'Delete ' + CFG.deleteNoun);
    if (!ok) return;
    var res = await state.client.from(TABLE).delete().eq('id', row.id);
    if (res.error) { Toast.err('Delete failed: ' + res.error.message); return; }
    // Delete associated storage files
    var mainPath = ImageUpload.extractPath(row.main_image);
    if (mainPath) ImageUpload.remove(mainPath);
    if (Array.isArray(row.gallery)) {
      row.gallery.forEach(function (item) {
        var gp = ImageUpload.extractPath(item && item.src);
        if (gp) ImageUpload.remove(gp);
      });
    }
    bustPublicCaches(row.slug);
    Toast.ok(CFG.label + ' deleted.');
    await load();
  }

  main();
})();
