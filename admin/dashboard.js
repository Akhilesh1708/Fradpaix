/* ============================================================
   FRADPAIX ADMIN — dashboard.js
   Overview: totals, published counts, recent enquiries, quick actions.
   ============================================================ */

(function () {
  'use strict';

  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return; // redirected
    var client = ctx.client;

    var layout = AdminLayout.init('dashboard');
    AdminLayout.setUser(ctx.user);
    var c = layout.content;

    // ---- Stat queries (all admin-authorized via RLS) ----
    var totals = {};
    async function count(table, extra) {
      var q = client.from(table).select('id', { count: 'exact', head: true });
      if (extra) q = extra(q);
      var r = await q;
      return r.error ? 0 : (r.count || 0);
    }

    try {
      totals = {
        packages:        await count('packages'),
        packagesPub:     await count('packages', function (q) { return q.eq('published', true); }),
        expeditions:      await count('expeditions'),
        expeditionsPub:  await count('expeditions', function (q) { return q.eq('published', true); }),
        enquiries:       await count('enquiries'),
        enquiriesPending: await count('enquiries', function (q) { return q.eq('status', 'pending'); }),
        gallery:         await count('gallery'),
        blogs:           await count('blogs'),
        testimonials:    await count('testimonials')
      };
    } catch (e) {
      Toast.err('Could not load statistics: ' + e.message);
    }

    // ---- Stat cards ----
    var stats = document.createElement('div');
    stats.className = 'stats';
    stats.innerHTML =
      '<div class="stat-card"><div class="num">' + totals.packages + '</div><div class="lbl">Total Packages</div>' +
      '<div class="hint">' + totals.packagesPub + ' published</div></div>' +
      '<div class="stat-card"><div class="num">' + totals.expeditions + '</div><div class="lbl">Total Expeditions</div>' +
      '<div class="hint">' + totals.expeditionsPub + ' published</div></div>' +
      '<div class="stat-card"><div class="num">' + totals.enquiries + '</div><div class="lbl">Total Enquiries</div>' +
      '<div class="hint">' + totals.enquiriesPending + ' pending</div></div>' +
      '<div class="stat-card"><div class="num">' + totals.gallery + '</div><div class="lbl">Gallery Images</div>' +
      '<div class="hint">' + totals.blogs + ' blogs · ' + totals.testimonials + ' testimonials</div></div>';
    c.appendChild(stats);

    // ---- Quick actions ----
    var qa = document.createElement('div');
    qa.className = 'panel';
    qa.innerHTML =
      '<div class="panel__head"><h2>Quick Actions</h2></div>' +
      '<div class="panel__body"><div class="quick-actions">' +
      '<a class="btn btn--primary" href="packages.html">+ Manage Packages</a>' +
      '<a class="btn btn--primary" href="expeditions.html">+ Manage Expeditions</a>' +
      '<a class="btn btn--ghost" href="gallery.html">Upload Gallery Images</a>' +
      '<a class="btn btn--ghost" href="blogs.html">Write a Blog Post</a>' +
      '<a class="btn btn--ghost" href="enquiries.html">View Enquiries</a>' +
      '<a class="btn btn--ghost" href="settings.html">Website Settings</a>' +
      '</div></div>';
    c.appendChild(qa);

    // ---- Recent enquiries ----
    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.innerHTML =
      '<div class="panel__head"><h2>Recent Enquiries</h2>' +
      '<a class="btn btn--ghost btn--sm" href="enquiries.html">View all →</a></div>' +
      '<div class="panel__body"><div id="recent-enq"></div></div>';
    c.appendChild(panel);

    try {
      var r = await client.from('enquiries')
        .select('id, name, email, subject, message, status, submitted_at')
        .order('submitted_at', { ascending: false }).limit(6);
      var host = panel.querySelector('#recent-enq');

      if (r.error) {
        host.innerHTML = '<p class="empty">Could not load enquiries: ' + escapeHtml(r.error.message) + '</p>';
      } else if (!r.data.length) {
        host.innerHTML = '<p class="empty">No enquiries yet. They will appear here when customers contact you.</p>';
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
          strong.textContent = enq.name;                    // textContent — XSS safe
          tdName.appendChild(strong);
          var br = document.createElement('br');
          tdName.appendChild(br);
          var small = document.createElement('span');
          small.style.cssText = 'font-size:0.78rem;color:var(--a-muted)';
          small.textContent = enq.email || '';
          tdName.appendChild(small);

          var tdSub = document.createElement('td');
          tdSub.textContent = enq.subject || enq.message.slice(0, 60) + '…';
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

  main();
})();
