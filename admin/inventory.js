/* ============================================================
   FRADPAIX ADMIN — inventory.js
   Gear inventory: items, stock levels, check-out / return
   tracking. All data lives in Supabase (admin-only RLS).
   Replaces the old localStorage/Sheets CRM inventory.
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, items: [], history: [] };

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('inventory');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    // ---- Stats ----
    var stats = document.createElement('div');
    stats.className = 'stats';
    stats.id = 'inv-stats';
    c.appendChild(stats);

    // ---- Items panel ----
    var items = document.createElement('div');
    items.className = 'panel';
    items.innerHTML =
      '<div class="panel__head"><div class="toolbar">' +
      '<input type="search" id="q" placeholder="Search gear…" />' +
      '<select id="f-cat"><option value="">All categories</option>' +
      '<option>Tents</option><option>Sleeping Bags</option><option>Crampons</option>' +
      '<option>Ice Axes</option><option>Ropes</option><option>Harnesses</option>' +
      '<option>Mountaineering Boots</option><option>Clothing</option><option>General</option></select>' +
      '<select id="f-status"><option value="">All stock</option>' +
      '<option value="ok">In stock</option><option value="low">Low</option><option value="out">Out</option></select>' +
      '</div><button class="btn btn--primary" id="btn-add">+ Add Item</button></div>' +
      '<div class="panel__body" id="inv-list" style="padding:0"></div>';
    c.appendChild(items);

    // ---- Check-out panel ----
    var co = document.createElement('div');
    co.className = 'panel';
    co.innerHTML =
      '<div class="panel__head"><h2>Check-out / Return</h2>' +
      '<div><button class="btn btn--primary btn--sm" id="btn-checkout">📤 Check Out</button> ' +
      '<button class="btn btn--ghost btn--sm" id="btn-export">⬇ Export CSV</button></div></div>' +
      '<div class="panel__body" id="co-list" style="padding:0"></div>';
    c.appendChild(co);

    document.getElementById('q').addEventListener('input', renderItems);
    document.getElementById('f-cat').addEventListener('change', renderItems);
    document.getElementById('f-status').addEventListener('change', renderItems);
    document.getElementById('btn-add').addEventListener('click', function () { openItemForm(null); });
    document.getElementById('btn-checkout').addEventListener('click', function () { openCheckoutForm(null); });
    document.getElementById('btn-export').addEventListener('click', exportCsv);

    await load();
  }

  async function load() {
    var r = await state.client.from('inventory').select('*').order('name');
    if (r.error) { Toast.err('Load failed: ' + r.error.message); return; }
    state.items = r.data || [];
    var h = await state.client.from('inventory_checkouts')
      .select('*').order('created_at', { ascending: false }).limit(200);
    state.history = h.data || [];
    renderStats(); renderItems(); renderHistory();
  }

  function stockStatus(it) {
    if (it.available <= 0) return 'out';
    if (it.available <= (it.low_at || 2)) return 'low';
    return 'ok';
  }

  function renderStats() {
    var el = document.getElementById('inv-stats');
    var inStock = state.items.reduce(function (s, i) { return s + Math.max(0, i.available); }, 0);
    var low = state.items.filter(function (i) { return stockStatus(i) === 'low'; }).length;
    var out = state.items.filter(function (i) { return stockStatus(i) === 'out'; }).length;
    var outOnLoan = state.history.filter(function (h) { return !h.returned; }).length;
    el.innerHTML =
      '<div class="stat-card"><div class="num">' + state.items.length + '</div><div class="lbl">Items</div></div>' +
      '<div class="stat-card"><div class="num">' + inStock + '</div><div class="lbl">Units In Stock</div></div>' +
      '<div class="stat-card"><div class="num">' + low + '</div><div class="lbl">Low Stock</div></div>' +
      '<div class="stat-card"><div class="num">' + outOnLoan + '</div><div class="lbl">On Loan</div>' +
      '<div class="hint">' + out + ' items fully out</div></div>';
  }

  function renderItems() {
    var host = document.getElementById('inv-list');
    var q = document.getElementById('q').value;
    var cat = document.getElementById('f-cat').value;
    var st = document.getElementById('f-status').value;

    var rows = filterRows(state.items, q, ['name', 'sku', 'location', 'notes']);
    if (cat) rows = rows.filter(function (i) { return i.category === cat; });
    if (st) rows = rows.filter(function (i) { return stockStatus(i) === st; });

    if (!rows.length) {
      host.innerHTML = '<p class="empty">No inventory items. Add your first gear item.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<th>Item</th><th>Category</th><th>SKU</th><th>Total</th>' +
      '<th>Available</th><th>Condition</th><th>Location</th><th>Actions</th>';
    var tbody = document.createElement('tbody');

    rows.forEach(function (it) {
      var tr = document.createElement('tr');
      var stc = stockStatus(it);

      var tdN = document.createElement('td');
      var strong = document.createElement('strong');
      strong.textContent = it.name;
      tdN.appendChild(strong);

      var mk = function (v) { var td = document.createElement('td'); td.textContent = v || '—'; return td; };

      var tdAv = document.createElement('td');
      tdAv.style.fontWeight = '700';
      tdAv.style.color = stc === 'ok' ? 'var(--a-ok)' : stc === 'low' ? 'var(--a-warn)' : 'var(--a-danger)';
      tdAv.textContent = it.available;

      var tdCond = document.createElement('td');
      var condPill = document.createElement('span');
      condPill.className = 'pill pill--' +
        (it.condition === 'Good' ? 'ok' : it.condition === 'Fair' ? 'warn' : 'danger');
      condPill.textContent = it.condition || 'Good';
      tdCond.appendChild(condPill);

      var tdA = document.createElement('td');
      tdA.style.whiteSpace = 'nowrap';
      var bCo = btn('📤', '', function () { openCheckoutForm(it); });
      bCo.title = 'Check out';
      var bEdit = btn('Edit', 'btn--ghost', function () { openItemForm(it); });
      var bDel = btn('Del', 'btn--danger', function () { removeItem(it); });
      tdA.append(bCo, ' ', bEdit, ' ', bDel);

      tr.append(tdN, mk(it.category), mk(it.sku), mk(it.total), tdAv, tdCond, mk(it.location), tdA);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    host.innerHTML = '';
    host.appendChild(wrap);
  }

  function renderHistory() {
    var host = document.getElementById('co-list');
    if (!state.history.length) {
      host.innerHTML = '<p class="empty">No check-outs yet. Use 📤 on an item to lend gear to a guide/client.</p>';
      return;
    }

    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    var table = document.createElement('table');
    var thead = document.createElement('thead');
    thead.innerHTML = '<th>Item</th><th>Qty</th><th>Person</th><th>Trek</th>' +
      '<th>Out</th><th>Status</th><th></th>';
    var tbody = document.createElement('tbody');

    state.history.forEach(function (h) {
      var tr = document.createElement('tr');

      var mk = function (v) { var td = document.createElement('td'); td.textContent = v || '—'; return td; };

      var tdSt = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'pill pill--' + (h.returned ? 'ok' : 'warn');
      pill.textContent = h.returned ? 'Returned' : 'On loan';
      tdSt.appendChild(pill);

      var tdA = document.createElement('td');
      if (!h.returned) {
        var bRet = btn('📥 Return', 'btn--ghost', function () { openReturnForm(h); });
        tdA.appendChild(bRet);
      }

      tr.append(mk(h.item_name), mk(h.qty), mk(h.person), mk(h.trek),
        new Date(h.out_date || h.created_at).toLocaleDateString('en-IN'), tdSt, tdA);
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

  // ---------- Item form ----------
  function openItemForm(it) {
    var isEdit = !!it;
    var html =
      '<form id="it-form" class="form-grid">' +
      '<div><label>Name *</label><input type="text" id="it-name" /></div>' +
      '<div><label>Category *</label><select id="it-category">' +
      ['Tents','Sleeping Bags','Crampons','Ice Axes','Ropes','Harnesses','Mountaineering Boots','Clothing','General']
        .map(function (c) { return '<option>' + c + '</option>'; }).join('') +
      '</select></div>' +
      '<div><label>SKU</label><input type="text" id="it-sku" /></div>' +
      '<div><label>Location</label><input type="text" id="it-location" placeholder="e.g. Manali store" /></div>' +
      '<div><label>Total Qty *</label><input type="number" id="it-total" min="0" value="1" /></div>' +
      '<div><label>Available Qty *</label><input type="number" id="it-available" min="0" value="1" /></div>' +
      '<div><label>Low-stock Alert At</label><input type="number" id="it-lowat" min="0" value="2" /></div>' +
      '<div><label>Condition</label><select id="it-condition">' +
      ['Good','Fair','Needs Repair','Retired'].map(function (c) { return '<option>' + c + '</option>'; }).join('') +
      '</select></div>' +
      '<div><label>Price / Value</label><input type="text" id="it-price" placeholder="e.g. ₹4,500" /></div>' +
      '<div class="full"><label>Notes</label><textarea id="it-notes" style="min-height:60px"></textarea></div>' +
      '<div class="field-error" id="it-err" style="grid-column:1/-1"></div>' +
      '<div class="full" style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
      '<button type="button" class="btn btn--ghost" id="it-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary">Save Item</button></div>' +
      '</form>';

    var modal = openModal(isEdit ? 'Edit Item' : 'Add Item', html);
    if (isEdit) {
      fset('it-name', it.name); fset('it-sku', it.sku); fset('it-location', it.location);
      fset('it-total', it.total); fset('it-available', it.available);
      fset('it-lowat', it.low_at); fset('it-price', it.price); fset('it-notes', it.notes);
      document.getElementById('it-category').value = it.category || 'General';
      document.getElementById('it-condition').value = it.condition || 'Good';
    }
    modal.root.querySelector('#it-cancel').addEventListener('click', modal.close);

    modal.root.querySelector('#it-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = modal.root.querySelector('#it-err');
      err.style.display = 'none';
      var name = fval('it-name');
      if (!name) { err.textContent = 'Name is required.'; err.style.display = 'block'; return; }

      var payload = {
        name: name,
        category: document.getElementById('it-category').value,
        sku: fval('it-sku') || null,
        location: fval('it-location') || null,
        total: parseInt(fval('it-total'), 10) || 0,
        available: parseInt(fval('it-available'), 10) || 0,
        low_at: parseInt(fval('it-lowat'), 10) || 2,
        condition: document.getElementById('it-condition').value,
        price: fval('it-price') || null,
        notes: fval('it-notes') || null,
        updated_at: new Date().toISOString()
      };

      var res = isEdit
        ? await state.client.from('inventory').update(payload).eq('id', it.id)
        : await state.client.from('inventory').insert(payload);
      if (res.error) { err.textContent = res.error.message; err.style.display = 'block'; return; }
      modal.close();
      Toast.ok(isEdit ? 'Item updated.' : 'Item added.');
      await load();
    });
  }

  // ---------- Check-out form ----------
  function openCheckoutForm(item) {
    var available = state.items.filter(function (i) { return i.available > 0; });
    if (!available.length) { Toast.err('No items available to check out.'); return; }

    var preselect = item ? item.id : '';
    var html =
      '<form id="co-form" class="form-grid">' +
      '<div class="full"><label>Item *</label><select id="co-item">' +
      available.map(function (i) {
        return '<option value="' + i.id + '">' + escapeHtml(i.name) + ' (' + i.available + ' avail.)</option>';
      }).join('') +
      '</select></div>' +
      '<div><label>Quantity *</label><input type="number" id="co-qty" min="1" value="1" /></div>' +
      '<div><label>Checked Out To *</label><input type="text" id="co-person" placeholder="Guide / client name" /></div>' +
      '<div><label>For Trek / Trip</label><input type="text" id="co-trek" /></div>' +
      '<div><label>Out Date</label><input type="date" id="co-outdate" /></div>' +
      '<div><label>Expected Return</label><input type="date" id="co-returndate" /></div>' +
      '<div class="full"><label>Notes</label><input type="text" id="co-notes" /></div>' +
      '<div class="field-error" id="co-err" style="grid-column:1/-1"></div>' +
      '<div class="full" style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
      '<button type="button" class="btn btn--ghost" id="co-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary">Check Out</button></div>' +
      '</form>';

    var modal = openModal('Check Out Gear', html);
    modal.root.querySelector('#co-outdate').value = new Date().toISOString().slice(0, 10);
    if (preselect) modal.root.querySelector('#co-item').value = preselect;
    modal.root.querySelector('#co-cancel').addEventListener('click', modal.close);

    modal.root.querySelector('#co-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = modal.root.querySelector('#co-err');
      err.style.display = 'none';

      var itemId = modal.root.querySelector('#co-item').value;
      var qty = parseInt(fval('co-qty'), 10) || 0;
      var person = fval('co-person');
      if (!itemId || qty < 1 || !person) {
        err.textContent = 'Item, quantity and person are required.';
        err.style.display = 'block';
        return;
      }
      var item = state.items.find(function (i) { return i.id === itemId; });
      if (!item || qty > item.available) {
        err.textContent = 'Only ' + (item ? item.available : 0) + ' available.';
        err.style.display = 'block';
        return;
      }

      var checkout = {
        item_id: itemId,
        item_name: item.name,
        qty: qty,
        person: person,
        trek: fval('co-trek') || null,
        out_date: fval('co-outdate') || new Date().toISOString().slice(0, 10),
        return_date: fval('co-returndate') || null,
        notes: fval('co-notes') || null
      };
      var ins = await state.client.from('inventory_checkouts').insert(checkout);
      if (ins.error) { err.textContent = ins.error.message; err.style.display = 'block'; return; }

      var upd = await state.client.from('inventory')
        .update({ available: item.available - qty, updated_at: new Date().toISOString() })
        .eq('id', itemId);
      if (upd.error) { Toast.err('Checkout saved but stock not decremented: ' + upd.error.message); }

      modal.close();
      Toast.ok('Checked out ' + qty + ' × ' + item.name + ' to ' + person + '.');
      await load();
    });
  }

  // ---------- Return form ----------
  function openReturnForm(h) {
    var html =
      '<form id="ret-form">' +
      '<label>Quantity Returned</label><input type="number" id="ret-qty" min="1" max="' + h.qty + '" value="' + h.qty + '" />' +
      '<label>Condition After Use</label><select id="ret-condition">' +
      ['Good','Fair','Needs Repair','Retired'].map(function (c) { return '<option>' + c + '</option>'; }).join('') +
      '</select>' +
      '<label>Notes</label><textarea id="ret-notes" style="min-height:60px"></textarea>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
      '<button type="button" class="btn btn--ghost" id="ret-cancel">Cancel</button>' +
      '<button type="submit" class="btn btn--primary">Mark Returned</button></div>' +
      '</form>';

    var modal = openModal('Return Gear', html);
    modal.root.querySelector('#ret-cancel').addEventListener('click', modal.close);

    modal.root.querySelector('#ret-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var retQty = parseInt(fval('ret-qty'), 10) || h.qty;
      var retCond = fval('ret-condition');

      var updH = await state.client.from('inventory_checkouts')
        .update({ returned: true, returned_at: new Date().toISOString(),
                  return_notes: fval('ret-notes') || null })
        .eq('id', h.id);
      if (updH.error) { Toast.err(updH.error.message); return; }

      var item = state.items.find(function (i) { return i.id === h.item_id; });
      if (item) {
        await state.client.from('inventory').update({
          available: item.available + retQty,
          condition: retCond,
          updated_at: new Date().toISOString()
        }).eq('id', h.item_id);
      }
      modal.close();
      Toast.ok('Returned ' + retQty + ' × ' + h.item_name + '.');
      await load();
    });
  }

  async function removeItem(it) {
    var ok = await confirmDialog(
      'Delete “' + it.name + '” and its check-out history permanently?', 'Delete Item');
    if (!ok) return;
    var res = await state.client.from('inventory').delete().eq('id', it.id);
    if (res.error) { Toast.err(res.error.message); return; }
    Toast.ok('Item deleted.');
    await load();
  }

  function exportCsv() {
    var rows = state.items;
    var header = ['Name','Category','SKU','Total','Available','LowAt','Condition','Location','Price','Notes'];
    var csv = [header.join(',')].concat(rows.map(function (i) {
      return [i.name, i.category, i.sku, i.total, i.available, i.low_at, i.condition, i.location, i.price, i.notes]
        .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; })
        .join(',');
    })).join('\n');
    var blob = new Blob([csv], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fradpaix-inventory.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  main();
})();
