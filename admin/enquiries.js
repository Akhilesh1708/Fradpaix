/* ============================================================
   FRADPAIX ADMIN — enquiries.js
   View enquiries, open details, change status
   (pending → contacted → resolved), delete.
   Rows are readable only by admins (RLS enforced server-side).
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, rows: [] };
  var STATUSES = ['pending', 'contacted', 'qualified', 'resolved', 'closed'];
  var STATUS_PILL = { pending: 'warn', contacted: 'info', qualified: 'info', resolved: 'ok', closed: 'ok' };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('enquiries');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="Search name / email / subject…" />' +
      '<select id="f-status"><option value="">All statuses</option>' +
      STATUSES.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('') +
      '</select>' +
      '</div><button class="btn btn--ghost" id="btn-refresh">⟳ Refresh</button></div>' +
      '<div class="panel__body" id="list" style="padding:0"></div>';
    c.appendChild(panel);

    document.getElementById('q').addEventListener('input', render);
    document.getElementById('f-status').addEventListener('change', render);
    document.getElementById('btn-refresh').addEventListener('click', load);

    await load();
  }

  async function load() {
    var r = await state.client.from('enquiries')
      .select('*').order('submitted_at', { ascending: false });
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.rows = r.data || [];
    render();
  }

  function render() {
    var host = document.getElementById('list');
    var q = document.getElementById('q').value;
    var st = document.getElementById('f-status').value;

    var rows = filterRows(state.rows, q, ['name', 'email', 'phone', 'subject', 'message']);
    if (st) rows = rows.filter(function (r) { return r.status === st; });

    if (!rows.length) {
      host.innerHTML = '<p class="empty">No enquiries found. New enquiries from the website contact form will appear here.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<th>Customer</th><th>Subject</th><th>Received</th><th>Status</th><th>Actions</th>';
    var tbody = document.createElement('tbody');

    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        openDetail(row);
      });

      var tdC = document.createElement('td');
      var strong = document.createElement('strong');
      strong.textContent = row.name;
      tdC.appendChild(strong);
      var br = document.createElement('br');
      var small = document.createElement('span');
      small.style.cssText = 'font-size:0.78rem;color:var(--a-muted)';
      small.textContent = row.email + (row.phone ? ' · ' + row.phone : '');
      tdC.append(br, small);

      var tdS = document.createElement('td');
      tdS.style.maxWidth = '300px';
      tdS.textContent = row.subject || (row.message || '').slice(0, 70) + '…';

      var tdD = document.createElement('td');
      tdD.style.whiteSpace = 'nowrap';
      tdD.textContent = new Date(row.submitted_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

      var tdSt = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (STATUS_PILL[row.status] || 'warn');
      pill.textContent = row.status;
      tdSt.appendChild(pill);

      var tdA = document.createElement('td');
      tdA.style.whiteSpace = 'nowrap';
      // Status advance: pending → contacted → qualified → resolved → closed
      var order = ['pending', 'contacted', 'qualified', 'resolved', 'closed'];
      var nextIdx = order.indexOf(row.status) + 1;
      var nextLabel = nextIdx < order.length ? order[nextIdx] : null;
      if (nextLabel) {
        var bNext = btn('→ ' + nextLabel, 'btn--ghost', function () { setStatus(row, nextLabel); });
        tdA.appendChild(bNext);
        tdA.appendChild(document.createTextNode(' '));
      }
      var bDel = btn('Delete', 'btn--danger', function () { removeRow(row); });
      tdA.appendChild(bDel);

      tr.append(tdC, tdS, tdD, tdSt, tdA);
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

  function openDetail(row) {
    var html =
      '<div id="detail-body"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:22px">' +
      '<button class="btn btn--ghost" id="d-close">Close</button>' +
      '<a class="btn btn--ghost" href="mailto:' + encodeURIComponent(row.email) + '">Reply by Email</a>' +
      (row.phone ? '<a class="btn btn--ghost" target="_blank" rel="noopener" href="https://wa.me/' +
        encodeURIComponent(row.phone.replace(/\D/g, '')) + '">WhatsApp</a>' : '') +
      '</div>';

    var modal = openModal('Enquiry from ' + row.name, html);
    var body = modal.root.querySelector('#detail-body');

    function kv(label, value) {
      var wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:130px 1fr;gap:10px;padding:8px 0;border-bottom:1px solid var(--a-border)';
      var k = document.createElement('strong');
      k.style.cssText = 'font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--a-muted)';
      k.textContent = label;
      var v = document.createElement('div');
      v.style.wordBreak = 'break-word';
      v.textContent = value || '—';
      wrap.append(k, v);
      return wrap;
    }

    body.append(
      kv('Status', row.status),
      kv('Received', new Date(row.submitted_at).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' })),
      kv('Name', row.name),
      kv('Email', row.email),
      kv('Phone', row.phone),
      kv('Location', row.location),
      kv('Subject', row.subject),
      kv('Source page', row.source),
      kv('Message', row.message)
    );

    // Status selector in the detail modal
    var statusRow = document.createElement('div');
    statusRow.style.cssText = 'display:flex;align-items:center;gap:10px;margin-top:16px';
    var lbl = document.createElement('label');
    lbl.style.cssText = 'font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--a-muted)';
    lbl.textContent = 'Set status:';
    var sel = document.createElement('select');
    sel.style.width = '160px';
    STATUSES.forEach(function (s) {
      var o = document.createElement('option');
      o.value = s; o.textContent = s;
      if (s === row.status) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', async function () {
      var res = await state.client.from('enquiries')
        .update({ status: sel.value }).eq('id', row.id);
      if (res.error) { Toast.err(res.error.message); return; }
      Toast.ok('Marked as ' + sel.value + '.');
      modal.close();
      await load();
    });
    statusRow.append(lbl, sel);
    body.appendChild(statusRow);

    modal.root.querySelector('#d-close').addEventListener('click', modal.close);
  }

  async function setStatus(row, status) {
    var res = await state.client.from('enquiries')
      .update({ status: status }).eq('id', row.id);
    if (res.error) { Toast.err('Update failed: ' + res.error.message); return; }
    Toast.ok('Marked as ' + status + '.');
    await load();
  }

  async function removeRow(row) {
    var ok = await confirmDialog(
      'Delete the enquiry from “' + row.name + '” permanently? This also removes the customer record.',
      'Delete Enquiry');
    if (!ok) return;
    var res = await state.client.from('enquiries').delete().eq('id', row.id);
    if (res.error) { Toast.err(res.error.message); return; }
    Toast.ok('Enquiry deleted.');
    await load();
  }

  main();
})();
