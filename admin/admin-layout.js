/* ============================================================
   FRADPAIX ADMIN — admin-layout.js
   Builds the sidebar + topbar around <div id="admin-root">.
   Every admin page calls: AdminLayout.init('dashboard');
   ============================================================ */

var AdminLayout = (function () {
  var NAV = [
    { id: 'dashboard',    label: 'Dashboard',    ico: '▤', href: 'dashboard.html' },
    { id: 'packages',     label: 'Packages',     ico: '⛰', href: 'packages.html' },
    { id: 'expeditions',  label: 'Expeditions',  ico: '▲', href: 'expeditions.html' },
    { id: 'gallery',      label: 'Gallery',      ico: '▣', href: 'gallery.html' },
    { id: 'blogs',        label: 'Blogs',        ico: '✎', href: 'blogs.html' },
    { id: 'testimonials', label: 'Testimonials', ico: '★', href: 'testimonials.html' },
    { id: 'enquiries',    label: 'Enquiries',    ico: '✉', href: 'enquiries.html' },
    { id: 'settings',     label: 'Settings',     ico: '⚙', href: 'settings.html' }
  ];

  var TITLES = {
    dashboard: 'Dashboard', packages: 'Packages (Treks)', expeditions: 'Expeditions',
    gallery: 'Gallery', blogs: 'Blog Posts', testimonials: 'Testimonials',
    enquiries: 'Customer Enquiries', settings: 'Website Settings'
  };

  function init(activeId) {
    var root = document.getElementById('admin-root');
    if (!root) return;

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
      try {
        var client = await sb();
        await client.auth.signOut();
      } catch (e) { /* ignore */ }
      window.location.replace('login.html');
    });

    return { sidebar: sidebar, content: content };
  }

  function setUser(user) {
    var el = document.getElementById('admin-user');
    if (el && user) {
      el.innerHTML = ''; // safe text nodes
      var strong = document.createElement('strong');
      strong.textContent = user.email || 'Administrator';
      el.appendChild(strong);
      var span = document.createElement('span');
      span.textContent = 'Signed in';
      el.appendChild(span);
    }
  }

  return { init: init, setUser: setUser };
})();
