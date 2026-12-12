/* ============================================================
   FRADPAIX ADMIN — dashboard.js
   Overview: totals, CRM lead stats, recent enquiries, quick actions.
   ============================================================ */

(function () {
  'use strict';

  /* ---- localStorage CRM helpers (same keys as crm.js) ---- */
  var CRM_STORE_KEY = 'fradpaix-crm-leads';
  function getCrmLeads() {
    try { return JSON.parse(localStorage.getItem(CRM_STORE_KEY)) || []; } catch (e) { return []; }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    var client = ctx.client;

    var layout = AdminLayout.init('dashboard');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    // ---- Supabase stat queries — all parallel ----
    var totals = {};
    function countQ(table, extra) {
      var q = client.from(table).select('id', { count: 'exact', head: true });
      if (extra) q = extra(q);
      return q.then(function (r) { return r.error ? 0 : (r.count || 0); });
    }

    try {
      var results = await Promise.all([
        countQ('packages'),
        countQ('packages',    function (q) { return q.eq('published', true); }),
        countQ('expeditions'),
        countQ('expeditions', function (q) { return q.eq('published', true); }),
        countQ('courses'),
        countQ('courses',     function (q) { return q.eq('published', true); }),
        countQ('enquiries'),
        countQ('enquiries',   function (q) { return q.eq('status', 'pending'); }),
        countQ('gallery'),
        countQ('inventory'),
        countQ('inventory',   function (q) { return q.lt('available', 3); })
      ]);
      totals = {
        treks:            results[0],
        treksPub:         results[1],
        expeditions:      results[2],
        expeditionsPub:   results[3],
        courses:          results[4],
        coursesPub:       results[5],
        enquiries:        results[6],
        enquiriesPending: results[7],
        gallery:          results[8],
        inventory:        results[9],
        inventoryLow:     results[10]
      };
    } catch (e) {
      Toast.err('Could not load statistics: ' + e.message);
    }

    // ---- CRM lead stats from localStorage ----
    var leads       = getCrmLeads();
    var crmTotal    = leads.length;
    var crmNew      = leads.filter(function (l) { return l.status === 'New'; }).length;
    var crmContacted= leads.filter(function (l) { return l.status === 'Contacted'; }).length;
    var crmConfirmed= leads.filter(function (l) { return l.status === 'Confirmed'; }).length;
    var crmRate     = crmTotal ? Math.round((crmConfirmed / crmTotal) * 100) : 0;

    // ---- Row 1: Content stats ----
    var statsContent = document.createElement('div');
    statsContent.className = 'stats';
    statsContent.style.cssText = 'margin-bottom:0';
    statsContent.innerHTML =
      mkStat(totals.treks,       'Treks',       totals.treksPub + ' published',       '#2f7df6') +
      mkStat(totals.expeditions, 'Expeditions', totals.expeditionsPub + ' published', '#7aaef5') +
      mkStat(totals.courses,     'Courses',     totals.coursesPub + ' published',     '#9b59b6') +
      mkStat(totals.enquiries,   'Enquiries',   totals.enquiriesPending + ' pending', '#e6b800') +
      mkStat(totals.inventory,   'Gear Items',
        totals.inventoryLow ? totals.inventoryLow + ' low stock' : 'stock healthy',
        totals.inventoryLow ? '#e6c84a' : '#7ed67e');

    var row1 = document.createElement('div');
    row1.className = 'panel';
    row1.innerHTML = '<div class="panel__head"><h2>Content Overview</h2></div>';
    var row1body = document.createElement('div');
    row1body.className = 'panel__body';
    row1body.style.paddingTop = '18px';
    row1body.appendChild(statsContent);
    row1.appendChild(row1body);
    c.appendChild(row1);

    // ---- Row 2: CRM lead stats ----
    var statsCrm = document.createElement('div');
    statsCrm.className = 'stats';
    statsCrm.style.cssText = 'margin-bottom:0';
    statsCrm.innerHTML =
      mkStat(crmTotal,     'Total Leads',  'all time',          '#2c4fc4') +
      mkStat(crmNew,       'New Leads',    'awaiting action',   '#e6b800') +
      mkStat(crmContacted, 'Contacted',    'in progress',       '#7aaef5') +
      mkStat(crmConfirmed, 'Confirmed',    'booked trips',      '#2e7d32') +
      mkStat(crmRate + '%','Conversion',   'confirm rate',      '#9b59b6');

    var row2 = document.createElement('div');
    row2.className = 'panel';
    row2.innerHTML =
      '<div class="panel__head"><h2>CRM — Lead Pipeline</h2>' +
      '<a class="btn btn--ghost btn--sm" href="crm.html">Open CRM →</a></div>';
    var row2body = document.createElement('div');
    row2body.className = 'panel__body';
    row2body.style.paddingTop = '18px';
    row2body.appendChild(statsCrm);

    // Recent CRM leads mini-table
    if (leads.length) {
      var recentLeads = leads.slice(0, 5);
      var crmTable = document.createElement('div');
      crmTable.style.marginTop = '18px';
      var tw = document.createElement('div');
      tw.className = 'table-wrap';
      var t = document.createElement('table');
      var th = document.createElement('thead');
      th.innerHTML = '<tr><th>Name</th><th>Trip</th><th>Source</th><th>Status</th><th>Date</th></tr>';
      var tb = document.createElement('tbody');
      recentLeads.forEach(function (lead) {
        var tr = document.createElement('tr');
        var statusColors = { 'New':'#2c4fc4','Contacted':'#b88a00','Qualified':'#7aaef5','Confirmed':'#2e7d32','Closed':'#555' };
        var color = statusColors[lead.status] || '#2c4fc4';
        tr.innerHTML =
          '<td><strong style="color:#fff">' + esc(lead.name) + '</strong></td>' +
          '<td style="color:#abc4e7">' + esc(lead.trip || '—') + '</td>' +
          '<td style="color:var(--a-muted)">' + esc(lead.source || '—') + '</td>' +
          '<td><span style="display:inline-block;padding:2px 10px;border-radius:100px;font-size:.7rem;font-weight:700;background:' + color + '22;color:' + color + ';border:1px solid ' + color + '44">' + esc(lead.status) + '</span></td>' +
          '<td style="color:var(--a-muted-2);white-space:nowrap;font-size:.8rem">' + esc(lead.createdAt || '') + '</td>';
        tb.appendChild(tr);
      });
      t.append(th, tb);
      tw.appendChild(t);
      crmTable.appendChild(tw);
      row2body.appendChild(crmTable);
    }
    row2.appendChild(row2body);
    c.appendChild(row2);

    // ---- Quick actions ----
    var qa = document.createElement('div');
    qa.className = 'panel';
    qa.innerHTML =
      '<div class="panel__head"><h2>Quick Actions</h2></div>' +
      '<div class="panel__body"><div class="quick-actions">' +
      '<a class="btn btn--primary" href="treks.html">+ Add Trek</a>' +
      '<a class="btn btn--primary" href="expeditions.html">+ Add Expedition</a>' +
      '<a class="btn btn--ghost" href="crm.html">👥 CRM Leads</a>' +
      '<a class="btn btn--ghost" href="analytics.html">📊 Analytics</a>' +
      '<a class="btn btn--ghost" href="inventory.html">🎒 Inventory</a>' +
      '<a class="btn btn--ghost" href="gallery.html">▣ Gallery</a>' +
      '<a class="btn btn--ghost" href="blogs.html">✎ Blog Posts</a>' +
      '<a class="btn btn--ghost" href="enquiries.html">✉ Enquiries</a>' +
      '<a class="btn btn--ghost" href="courses.html">❄ Courses</a>' +
      '<a class="btn btn--ghost" href="settings.html">⚙ Settings</a>' +
      '</div></div>';
    c.appendChild(qa);

    // ---- Recent Supabase enquiries ----
    var enqPanel = document.createElement('div');
    enqPanel.className = 'panel';
    enqPanel.innerHTML =
      '<div class="panel__head"><h2>Recent Form Enquiries</h2>' +
      '<a class="btn btn--ghost btn--sm" href="enquiries.html">View all →</a></div>' +
      '<div class="panel__body"><div id="recent-enq"></div></div>';
    c.appendChild(enqPanel);

    try {
      var r = await client.from('enquiries')
        .select('id, name, email, subject, message, status, submitted_at')
        .order('submitted_at', { ascending: false }).limit(6);
      var host = enqPanel.querySelector('#recent-enq');

      if (r.error) {
        host.innerHTML = '<p class="empty">Could not load enquiries.</p>';
      } else if (!r.data.length) {
        host.innerHTML = '<p class="empty">No enquiries yet — they appear here when customers contact you.</p>';
      } else {
        var wrap = document.createElement('div');
        wrap.className = 'table-wrap';
        var table = document.createElement('table');
        var thead = document.createElement('thead');
        thead.innerHTML = '<tr><th>Customer</th><th>Subject</th><th>Status</th><th>Received</th></tr>';
        var tbody = document.createElement('tbody');
        r.data.forEach(function (enq) {
          var tr = document.createElement('tr');

          var tdName = document.createElement('td');
          var strong = document.createElement('strong');
          strong.style.color = '#fff';
          strong.textContent = enq.name;
          tdName.appendChild(strong);
          tdName.appendChild(document.createElement('br'));
          var small = document.createElement('span');
          small.style.cssText = 'font-size:0.78rem;color:var(--a-muted)';
          small.textContent = enq.email || '';
          tdName.appendChild(small);

          var tdSub = document.createElement('td');
          tdSub.textContent = enq.subject || (enq.message || '').slice(0, 60) + '…';

          var tdStat = document.createElement('td');
          var pill = document.createElement('span');
          pill.className = 'pill pill--' + (enq.status === 'pending' ? 'warn' : enq.status === 'contacted' ? 'info' : 'ok');
          pill.textContent = enq.status;
          tdStat.appendChild(pill);

          var tdDate = document.createElement('td');
          tdDate.style.whiteSpace = 'nowrap';
          tdDate.textContent = new Date(enq.submitted_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

          tr.append(tdName, tdSub, tdStat, tdDate);
          tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        wrap.appendChild(table);
        host.innerHTML = '';
        host.appendChild(wrap);
      }
    } catch (e) {
      Toast.err('Recent enquiries failed to load.');
    }
  }

  function mkStat(num, label, hint, color) {
    return '<div class="stat-card" style="border-left:3px solid ' + color + '">' +
      '<div class="num" style="color:#fff">' + num + '</div>' +
      '<div class="lbl">' + label + '</div>' +
      '<div class="hint">' + hint + '</div>' +
      '</div>';
  }

  main();
})();
