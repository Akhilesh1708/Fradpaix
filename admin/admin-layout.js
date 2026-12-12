/* ============================================================
   FRADPAIX ADMIN — admin-layout.js
   Builds the sidebar + topbar around <div id="admin-root">.
   Every admin page calls: AdminLayout.init('dashboard');
   ============================================================ */

var AdminLayout = (function () {
  var NAV = [
    { id: 'dashboard',       label: 'Dashboard',         ico: '▤', href: 'dashboard.html' },
    { id: 'treks',           label: 'Treks',              ico: '⛰', href: 'treks.html' },
    { id: 'expeditions',     label: 'Expeditions',       ico: '▲', href: 'expeditions.html' },
    { id: 'courses',         label: 'Courses',           ico: '❄', href: 'courses.html' },
    { id: 'gallery',         label: 'Gallery',           ico: '▣', href: 'gallery.html' },
    { id: 'blogs',           label: 'Blogs',              ico: '✎', href: 'blogs.html' },
    { id: 'testimonials',    label: 'Testimonials',      ico: '★', href: 'testimonials.html' },
    { id: 'scrolling-strip', label: 'Scrolling Strip',   ico: '📢', href: 'scrolling-strip.html' },
    { id: 'crm',             label: 'CRM / Leads',       ico: '👥', href: 'crm.html' },
    { id: 'enquiries',       label: 'Enquiries',         ico: '✉', href: 'enquiries.html' },
    { id: 'inventory',       label: 'Gear Inventory',    ico: '🎒', href: 'inventory.html' },
    { id: 'analytics',       label: 'Analytics',         ico: '📊', href: 'analytics.html' },
    { id: 'settings',        label: 'Settings',          ico: '⚙', href: 'settings.html' }
  ];

  var TITLES = {
    dashboard:        'Dashboard',
    treks:            'Treks',
    expeditions:      'Expeditions',
    courses:          'Courses',
    gallery:          'Gallery',
    blogs:            'Blog Posts',
    testimonials:     'Testimonials',
    'scrolling-strip':'Scrolling Strip',
    crm:              'CRM — Lead Management',
    enquiries:        'Customer Enquiries',
    inventory:        'Gear Inventory',
    analytics:        'Analytics',
    settings:         'Website Settings'
  };

  /* init() can be called before auth resolves to build the shell immediately.
     Pass activeId to highlight the correct nav item.
     setUser() updates the user display once auth resolves.
     Calling init() twice on the same root is a no-op after the first call. */
  function init(activeId) {
    var root = document.getElementById('admin-root');
    if (!root) return;
    // Idempotent — if already wrapped, just return the existing content div
    if (root.querySelector('.admin-shell')) {
      return { sidebar: root.querySelector('.sidebar'), content: root.querySelector('.content') };
    }

    var shell = document.createElement('div');
    shell.className = 'admin-shell';

    // ---- Sidebar ----
    var sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.id = 'admin-sidebar';
    sidebar.innerHTML =
      '<div class="sidebar__brand"><img src="../logo.png" alt="Fradpaix"><span>FRADPAIX</span></div>' +
      '<nav class="sidebar__nav">' +
      NAV.map(function (n) {
        return '<a href="' + n.href + '" class="' + (n.id === activeId ? 'active' : '') + '">' +
               '<span class="nav-ico">' + n.ico + '</span>' + n.label + '</a>';
      }).join('') +
      '</nav>' +
      '<div class="sidebar__footer">' +
      '<div class="sidebar__user" id="admin-user"></div>' +
      '<button class="btn btn--ghost btn--sm" id="admin-logout" style="color:#fff;border-color:rgba(255,255,255,.25);width:100%">Logout</button>' +
      '</div>';

    // ---- Main ----
    var main = document.createElement('div');
    main.className = 'main';
    var topbar = document.createElement('header');
    topbar.className = 'topbar';
    topbar.innerHTML =
      '<button class="burger" id="admin-burger" aria-label="Menu">☰</button>' +
      '<h1>' + (TITLES[activeId] || 'Admin') + '</h1>' +
      '<a class="btn btn--ghost btn--sm" href="../index.html" target="_blank" rel="noopener">View Site ↗</a>';
    var content = document.createElement('div');
    content.className = 'content';

    // Move the page's existing root content into the content area
    while (root.firstChild) content.appendChild(root.firstChild);

    main.appendChild(topbar);
    main.appendChild(content);
    shell.appendChild(sidebar);
    shell.appendChild(main);

    var overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.id = 'admin-overlay';

    root.innerHTML = '';
    root.appendChild(shell);
    root.appendChild(overlay);

    // ---- Mobile burger ----
    var burger = document.getElementById('admin-burger');
    if (burger) burger.addEventListener('click', function () {
      sidebar.classList.toggle('open');
      overlay.classList.toggle('show');
    });
    overlay.addEventListener('click', function () {
      sidebar.classList.remove('open');
      overlay.classList.remove('show');
    });

    // ---- Logout ----
    var logout = document.getElementById('admin-logout');
    if (logout) logout.addEventListener('click', async function () {
      AdminGuard.clearCache();
      try {
        var client = await sb();
        await client.auth.signOut();
      } catch (e) { /* ignore */ }
      window.location.replace('login.html');
    });

    return { sidebar: sidebar, content: content };
  }

  function setUser(identity) {
    // identity = { user, admin } from AdminGuard.requireAdmin()
    var el = document.getElementById('admin-user');
    if (!el || !identity) return;
    el.innerHTML = '';
    var strong = document.createElement('strong');
    strong.textContent =
      (identity.admin && identity.admin.name) ||
      (identity.user && identity.user.email) ||
      'Administrator';
    el.appendChild(strong);
    var span = document.createElement('span');
    span.textContent = (identity.user && identity.user.email) || '';
    el.appendChild(span);
  }

  return { init: init, setUser: setUser };
})();
