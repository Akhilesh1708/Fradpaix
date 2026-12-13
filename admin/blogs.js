/* ============================================================
   FRADPAIX ADMIN — blogs.js
   Create / edit / delete / publish blog posts with cover images.
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, rows: [] };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('blogs');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="Search blog posts…" /></div>' +
      '<button class="btn btn--primary" id="btn-new">+ New Post</button></div>' +
      '<div class="panel__body" id="list" style="padding:0"></div>';
    c.appendChild(panel);

    document.getElementById('q').addEventListener('input', render);
    document.getElementById('btn-new').addEventListener('click', function () { openForm(null); });

    await load();
  }

  async function load() {
    var r = await state.client.from('blogs')
      .select('*').order('created_at', { ascending: false });
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.rows = r.data || [];
    render();
  }

  function render() {
    var host = document.getElementById('list');
    var rows = filterRows(state.rows, document.getElementById('q').value, ['title', 'slug', 'category']);

    if (!rows.length) {
      host.innerHTML = '<p class="empty">No blog posts yet. Click “+ New Post” to write your first one.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<th>Title</th><th>Category</th><th>Status</th><th>Created</th><th>Actions</th>';
    var tbody = document.createElement('tbody');

    rows.forEach(function (row) {
      var tr = document.createElement('tr');

      var tdT = document.createElement('td');
      var strong = document.createElement('strong');
      strong.textContent = row.title;
      tdT.appendChild(strong);

      var mk = function (v) { var td = document.createElement('td'); td.textContent = v || '—'; return td; };

      var tdPub = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (row.published ? 'ok' : 'off');
      pill.textContent = row.published ? 'Published' : 'Draft';
      tdPub.appendChild(pill);

      var tdAct = document.createElement('td');
      tdAct.style.whiteSpace = 'nowrap';
      var bEdit = mkBtn('Edit', 'btn--ghost', function () { openForm(row); });
      var bPub = mkBtn(row.published ? 'Unpublish' : 'Publish', 'btn--ghost', function () { togglePublish(row); });
      var bDel = mkBtn('Delete', 'btn--danger', function () { removeRow(row); });
      tdAct.append(bEdit, ' ', bPub, ' ', bDel);

      tr.append(tdT, mk(row.category), tdPub,
        mk(new Date(row.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })), tdAct);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    host.innerHTML = '';
    host.appendChild(wrap);
  }

  function mkBtn(label, cls, fn) {
    var b = document.createElement('button');
    b.className = 'btn ' + cls + ' btn--sm';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function openForm(row) {
    var isEdit = !!row;
    var html =
      '<form id="blog-form" class="form-grid">' +
      '<div class="full"><label>Title *</label><input type="text" id="fld-title" /></div>' +
      '<div><label>Slug (auto from title)</label><input type="text" id="fld-slug" /></div>' +
      '<div><label>Category</label><input type="text" id="fld-category" placeholder="e.g. Trekking Guide" /></div>' +
      '<div class="full"><label>Short Description</label><textarea id="fld-description" style="min-height:70px"></textarea></div>' +
      '<div class="full"><label>Content</label><textarea id="fld-content" style="min-height:260px" placeholder="Write your post here…"></textarea></div>' +
      '<div class="full"><label>Cover Image</label>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
      '<img id="img-preview" style="width:140px;height:80px;object-fit:cover;border-radius:8px;border:1px solid var(--a-border)" alt="cover preview" />' +
      '<input type="file" id="img-file" accept="image/jpeg,image/png,image/webp" style="width:auto;min-height:0" />' +
      '<button type="button" class="btn btn--danger btn--sm" id="img-remove-btn" style="display:none">Remove Cover</button></div></div>' +
      '<div class="full"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:0.85rem">' +
      '<input type="checkbox" id="fld-published" style="width:auto;min-height:0" /> Published (visible on website)</label></div>' +
      '<div class="field-error" id="form-err" style="grid-column:1/-1"></div>' +
      '<div class="full" style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
      '<button type="button" class="btn btn--ghost" id="form-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary">Save Post</button></div>' +
      '</form>';

    var modal = openModal(isEdit ? 'Edit Post' : 'New Post', html);
    var preview = modal.root.querySelector('#img-preview');
    var removeCoverBtn = modal.root.querySelector('#img-remove-btn');
    preview.style.display = 'none';

    if (isEdit) {
      fset('fld-title', row.title);
      fset('fld-slug', row.slug);
      fset('fld-category', row.category);
      fset('fld-description', row.description);
      fset('fld-content', row.content);
      document.getElementById('fld-published').checked = !!row.published;
      if (row.cover_image) {
        preview.src = row.cover_image;
        preview.style.display = 'block';
        removeCoverBtn.style.display = 'inline-flex';
      }
    }

    var newCover = null;
    var coverRemoved = false;
    removeCoverBtn.addEventListener('click', async function () {
      var ok = await confirmDialog('Remove the cover image from this post? The file will be deleted from storage when you save.', 'Remove Cover');
      if (!ok) return;
      coverRemoved = true;
      newCover = null;
      preview.removeAttribute('src');
      preview.style.display = 'none';
      removeCoverBtn.style.display = 'none';
      modal.root.querySelector('#img-file').value = '';
    });

    modal.root.querySelector('#img-file').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var up = await ImageUpload.upload(file, 'blogs');
        newCover = up.url;
        coverRemoved = false;
        preview.src = up.url;
        preview.style.display = 'block';
        removeCoverBtn.style.display = 'inline-flex';
        Toast.ok('Cover image uploaded.');
      } catch (err) { Toast.err(err.message || 'Upload failed.'); }
    });

    modal.root.querySelector('#form-cancel').addEventListener('click', modal.close);

    modal.root.querySelector('#blog-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = modal.root.querySelector('#form-err');
      err.style.display = 'none';

      var title = fval('fld-title');
      if (!title) { err.textContent = 'Title is required.'; err.style.display = 'block'; return; }

      var payload = {
        title: title,
        slug: slugify(fval('fld-slug') || title),
        category: fval('fld-category') || null,
        description: fval('fld-description') || null,
        content: fval('fld-content') || null,
        published: document.getElementById('fld-published').checked,
        updated_at: new Date().toISOString()
      };
      if (newCover) payload.cover_image = newCover;
      else if (coverRemoved) payload.cover_image = null;
      if (payload.published && (!isEdit || !row.published)) {
        payload.published_at = new Date().toISOString();
      }

      var res = isEdit
        ? await state.client.from('blogs').update(payload).eq('id', row.id)
        : await state.client.from('blogs').insert(payload);

      if (res.error) { err.textContent = res.error.message; err.style.display = 'block'; return; }
      if (isEdit && (newCover || coverRemoved) && row.cover_image) {
        var oldCoverPath = ImageUpload.extractPath(row.cover_image);
        if (oldCoverPath) ImageUpload.remove(oldCoverPath);
      }
      modal.close();
      Toast.ok(isEdit ? 'Post updated.' : 'Post created.');
      await load();
    });
  }

  async function togglePublish(row) {
    var res = await state.client.from('blogs')
      .update({ published: !row.published, published_at: new Date().toISOString() }).eq('id', row.id);
    if (res.error) { Toast.err(res.error.message); return; }
    Toast.ok(row.published ? 'Post unpublished.' : 'Post published.');
    await load();
  }

  async function removeRow(row) {
    var ok = await confirmDialog('Delete the post “' + row.title + '” permanently?', 'Delete Post');
    if (!ok) return;
    var res = await state.client.from('blogs').delete().eq('id', row.id);
    if (res.error) { Toast.err(res.error.message); return; }
    var coverPath = ImageUpload.extractPath(row.cover_image);
    if (coverPath) ImageUpload.remove(coverPath);
    Toast.ok('Post deleted.');
    await load();
  }

  main();
})();
