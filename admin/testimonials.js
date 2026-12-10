/* ============================================================
   FRADPAIX ADMIN — testimonials.js
   Add / edit / delete / show-hide customer testimonials.
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, rows: [] };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('testimonials');
    AdminLayout.setUser(ctx.user);
    var c = layout.content;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="Search testimonials…" /></div>' +
      '<button class="btn btn--primary" id="btn-new">+ Add Testimonial</button></div>' +
      '<div class="panel__body" id="list" style="padding:0"></div>';
    c.appendChild(panel);

    document.getElementById('q').addEventListener('input', render);
    document.getElementById('btn-new').addEventListener('click', function () { openForm(null); });

    await load();
  }

  async function load() {
    var r = await state.client.from('testimonials')
      .select('*').order('created_at', { ascending: false });
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.rows = r.data || [];
    render();
  }

  function render() {
    var host = document.getElementById('list');
    var rows = filterRows(state.rows, document.getElementById('q').value, ['customer_name', 'description']);

    if (!rows.length) {
      host.innerHTML = '<p class="empty">No testimonials yet. Add your first customer review.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<th>Customer</th><th>Rating</th><th>Review</th><th>Status</th><th>Actions</th>';
    var tbody = document.createElement('tbody');

    rows.forEach(function (row) {
      var tr = document.createElement('tr');

      var tdName = document.createElement('td');
      var strong = document.createElement('strong');
      strong.textContent = row.customer_name;
      tdName.appendChild(strong);

      var tdStars = document.createElement('td');
      tdStars.className = 'stars';
      tdStars.textContent = '★'.repeat(row.rating) + '☆'.repeat(5 - row.rating);

      var tdDesc = document.createElement('td');
      tdDesc.style.maxWidth = '420px';
      tdDesc.textContent = (row.description || '').slice(0, 140) +
        (row.description && row.description.length > 140 ? '…' : '');

      var tdPub = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (row.published ? 'ok' : 'off');
      pill.textContent = row.published ? 'Visible' : 'Hidden';
      tdPub.appendChild(pill);

      var tdAct = document.createElement('td');
      tdAct.style.whiteSpace = 'nowrap';
      var bEdit = btn('Edit', 'btn--ghost', function () { openForm(row); });
      var bPub = btn(row.published ? 'Hide' : 'Show', 'btn--ghost', function () { toggle(row); });
      var bDel = btn('Delete', 'btn--danger', function () { removeRow(row); });
      tdAct.append(bEdit, ' ', bPub, ' ', bDel);

      tr.append(tdName, tdStars, tdDesc, tdPub, tdAct);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    host.innerHTML = '';
    host.appendChild(wrap);
  }

  function btn(label, cls, fn) {
    var b = document.createElement('button');
    b.className = 'btn ' + cls + ' btn--sm';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function openForm(row) {
    var isEdit = !!row;
    var html =
      '<form id="tst-form">' +
      '<label>Customer Name *</label><input type="text" id="fld-name" />' +
      '<label>Rating</label><select id="fld-rating">' +
      [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (n === 5 ? ' selected' : '') + '>' + n + ' star' + (n > 1 ? 's' : '') + '</option>'; }).join('') +
      '</select>' +
      '<label>Review Description *</label><textarea id="fld-description"></textarea>' +
      '<label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:0.85rem;margin-top:14px">' +
      '<input type="checkbox" id="fld-published" style="width:auto;min-height:0" checked /> Visible on website</label>' +
      '<div class="field-error" id="form-err"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px">' +
      '<button type="button" class="btn btn--ghost" id="form-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary">Save Testimonial</button></div>' +
      '</form>';

    var modal = openModal(isEdit ? 'Edit Testimonial' : 'Add Testimonial', html);

    if (isEdit) {
      fset('fld-name', row.customer_name);
      fset('fld-description', row.description);
      document.getElementById('fld-rating').value = row.rating;
      document.getElementById('fld-published').checked = !!row.published;
    }

    modal.root.querySelector('#form-cancel').addEventListener('click', modal.close);
    modal.root.querySelector('#tst-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = modal.root.querySelector('#form-err');
      err.style.display = 'none';

      var name = fval('fld-name');
      var desc = fval('fld-description');
      if (!name || !desc) {
        err.textContent = 'Name and review are both required.';
        err.style.display = 'block';
        return;
      }

      var payload = {
        customer_name: name,
        rating: parseInt(document.getElementById('fld-rating').value, 10) || 5,
        description: desc,
        published: document.getElementById('fld-published').checked,
        updated_at: new Date().toISOString()
      };

      var res = isEdit
        ? await state.client.from('testimonials').update(payload).eq('id', row.id)
        : await state.client.from('testimonials').insert(payload);

      if (res.error) { err.textContent = res.error.message; err.style.display = 'block'; return; }
      modal.close();
      Toast.ok(isEdit ? 'Testimonial updated.' : 'Testimonial added.');
      await load();
    });
  }

  async function toggle(row) {
    var res = await state.client.from('testimonials')
      .update({ published: !row.published }).eq('id', row.id);
    if (res.error) { Toast.err(res.error.message); return; }
    await load();
  }

  async function removeRow(row) {
    var ok = await confirmDialog('Delete the testimonial from “' + row.customer_name + '” permanently?', 'Delete Testimonial');
    if (!ok) return;
    var res = await state.client.from('testimonials').delete().eq('id', row.id);
    if (res.error) { Toast.err(res.error.message); return; }
    Toast.ok('Testimonial deleted.');
    await load();
  }

  main();
})();
