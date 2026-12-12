/* ============================================================
   FRADPAIX ADMIN — analytics.js
   CRM analytics rebuilt on Supabase: enquiry pipeline, conversion,
   top trips/regions, gear utilization. Admin-only data (RLS).
   ============================================================ */

(function () {
  'use strict';

  var state = { client: null, enquiries: [], checkouts: [] };

  var COLORS = ['#2c4fc4', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#2980b9', '#c0392b', '#64748b'];

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    state.client = ctx.client;
    var layout = AdminLayout.init('analytics');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    // ---- Load data ----
    try {
      var e = await state.client.from('enquiries').select('*').order('submitted_at', { ascending: false });
      if (e.error) throw e.error;
      state.enquiries = e.data || [];
      var h = await state.client.from('inventory_checkouts').select('*').order('created_at', { ascending: false });
      state.checkouts = h.data || [];
    } catch (err) {
      Toast.err('Load failed: ' + err.message);
    }

    // ---- KPI cards ----
    var kpi = document.createElement('div');
    kpi.className = 'stats';
    var total = state.enquiries.length;
    var resolved = state.enquiries.filter(function (x) { return x.status === 'resolved' || x.status === 'closed'; }).length;
    var contacted = state.enquiries.filter(function (x) { return x.status !== 'pending'; }).length;
    var rate = total ? Math.round((contacted / total) * 100) : 0;
    var thisMonth = state.enquiries.filter(function (x) {
      return new Date(x.submitted_at) > new Date(Date.now() - 30 * 864e5);
    }).length;

    kpi.innerHTML =
      '<div class="stat-card"><div class="num">' + total + '</div><div class="lbl">Total Enquiries</div></div>' +
      '<div class="stat-card"><div class="num">' + thisMonth + '</div><div class="lbl">Last 30 Days</div></div>' +
      '<div class="stat-card"><div class="num">' + contacted + '</div><div class="lbl">Contacted</div>' +
      '<div class="hint">' + rate + '% response rate</div></div>' +
      '<div class="stat-card"><div class="num">' + resolved + '</div><div class="lbl">Resolved / Closed</div></div>';
    c.appendChild(kpi);

    // ---- Pipeline funnel ----
    var funnelPanel = document.createElement('div');
    funnelPanel.className = 'panel';
    funnelPanel.innerHTML =
      '<div class="panel__head"><h2>Enquiry Pipeline</h2></div>' +
      '<div class="panel__body"><div id="funnel"></div></div>';
    c.appendChild(funnelPanel);

    var STATUSES = ['pending', 'contacted', 'qualified', 'resolved', 'closed'];
    var funnelHost = funnelPanel.querySelector('#funnel');
    var maxCnt = Math.max.apply(null, STATUSES.map(function (s) {
      return state.enquiries.filter(function (x) { return x.status === s; }).length;
    }).concat([1]));
    STATUSES.forEach(function (s, i) {
      var cnt = state.enquiries.filter(function (x) { return x.status === s; }).length;
      var row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:110px 1fr 60px;gap:12px;align-items:center;margin:8px 0';
      var lbl = document.createElement('span');
      lbl.textContent = s.charAt(0).toUpperCase() + s.slice(1);
      lbl.style.cssText = 'font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--a-muted)';
      var track = document.createElement('div');
      track.style.cssText = 'background:#eef1f4;border-radius:6px;height:22px;overflow:hidden';
      var fill = document.createElement('div');
      fill.style.cssText = 'width:' + Math.max(4, (cnt / maxCnt) * 100) + '%;height:100%;border-radius:6px;background:' + COLORS[i % COLORS.length];
      track.appendChild(fill);
      var num = document.createElement('span');
      num.textContent = cnt;
      num.style.cssText = 'font-weight:800;text-align:right';
      row.append(lbl, track, num);
      funnelHost.appendChild(row);
    });

    // ---- Top subjects / trips ----
    var barsPanel = document.createElement('div');
    barsPanel.className = 'panel';
    barsPanel.innerHTML =
      '<div class="panel__head"><h2>Enquiries by Trip / Subject</h2></div>' +
      '<div class="panel__body"><div id="bars"></div></div>';
    c.appendChild(barsPanel);
    renderBarList(barsPanel.querySelector('#bars'), countBy(state.enquiries, function (x) {
      return x.subject || 'General enquiry';
    }));

    // ---- Locations ----
    var locPanel = document.createElement('div');
    locPanel.className = 'panel';
    locPanel.innerHTML =
      '<div class="panel__head"><h2>Enquiries by Location</h2></div>' +
      '<div class="panel__body"><div id="locbars"></div></div>';
    c.appendChild(locPanel);
    renderBarList(locPanel.querySelector('#locbars'), countBy(state.enquiries, function (x) {
      return x.location || 'Unspecified';
    }));

    // ---- Gear utilization ----
    var gearPanel = document.createElement('div');
    gearPanel.className = 'panel';
    gearPanel.innerHTML =
      '<div class="panel__head"><h2>Gear Utilization (Check-outs by Item)</h2></div>' +
      '<div class="panel__body"><div id="gearbars"></div></div>';
    c.appendChild(gearPanel);
    renderBarList(gearPanel.querySelector('#gearbars'), countBy(state.checkouts, function (x) {
      return x.item_name || '—';
    }));

    // ---- Export ----
    var exp = document.createElement('div');
    exp.className = 'panel';
    exp.innerHTML =
      '<div class="panel__head"><h2>Export</h2></div>' +
      '<div class="panel__body"><div class="quick-actions">' +
      '<button class="btn btn--ghost" id="exp-enq">⬇ Enquiries CSV</button>' +
      '</div></div>';
    c.appendChild(exp);
    document.getElementById('exp-enq').addEventListener('click', exportEnquiries);
  }

  function countBy(arr, getter) {
    return arr.reduce(function (acc, item) {
      var k = getter(item) || 'Unspecified';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
  }

  function renderBarList(host, counts) {
    var entries = Object.keys(counts).map(function (k) { return [k, counts[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10);
    if (!entries.length) {
      var p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'No data yet.';
      host.appendChild(p);
      return;
    }
    var max = entries[0][1] || 1;
    entries.forEach(function (pair, i) {
      var row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:180px 1fr 40px;gap:12px;align-items:center;margin:8px 0';
      var lbl = document.createElement('span');
      lbl.textContent = pair[0];
      lbl.title = pair[0];
      lbl.style.cssText = 'font-size:0.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      var track = document.createElement('div');
      track.style.cssText = 'background:#eef1f4;border-radius:6px;height:18px;overflow:hidden';
      var fill = document.createElement('div');
      fill.style.cssText = 'width:' + Math.max(4, (pair[1] / max) * 100) + '%;height:100%;background:' + COLORS[i % COLORS.length];
      track.appendChild(fill);
      var num = document.createElement('span');
      num.textContent = pair[1];
      num.style.fontWeight = '700';
      num.style.textAlign = 'right';
      row.append(lbl, track, num);
      host.appendChild(row);
    });
  }

  function exportEnquiries() {
    var header = ['Name','Email','Phone','Location','Subject','Message','Status','Source','Submitted'];
    var csv = [header.join(',')].concat(state.enquiries.map(function (x) {
      return [x.name, x.email, x.phone, x.location, x.subject, x.message, x.status, x.source, x.submitted_at]
        .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; })
        .join(',');
    })).join('\n');
    var blob = new Blob([csv], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fradpaix-enquiries.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  main();
})();
