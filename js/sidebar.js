// js/sidebar.js
// Injects the sidebar into every page and marks the active item.
// Include after firebase-config.js, store.js, auth.js.

(function () {
  const NAV = [
    { id: 'dashboard',    href: 'dashboard.html',    icon: '⊞',  label: 'Dashboard' },
    { id: 'shop',         href: 'index.html',         icon: '＋',  label: 'New record',  section: 'Shop' },
    { id: 'tracker',      href: 'shop-tracker.html',  icon: '📋', label: 'Tracker' },
    { id: 'invoice',      href: 'invoice.html',       icon: '🧾', label: 'Invoice' },
    { id: 'advance',      href: 'advance.html',       icon: '⏱',  label: 'Advance',     alert: true },
    { id: 'inventory',    href: 'inventory.html',     icon: '📦', label: 'Inventory',   section: 'Stock' },
    { id: 'bike-models',  href: 'bike-models.html',   icon: '🏍',  label: 'Bike models' },
    { id: 'stock-entry',  href: 'stock-entry.html',   icon: '＋',  label: 'Add stock' },
    { id: 'import',       href: 'import.html',         icon: '⬆',  label: 'Import data' },
  ];

  // Detect active page from current filename
  const page = location.pathname.split('/').pop().replace('.html', '') || 'dashboard';

  function buildSidebar() {
    const itemHtml = (n) => {
      const active = page === n.id || (n.id === 'shop' && page === 'index');
      // FIX: advance item uses id="nav-advance" so all page scripts can find it
      const itemId = n.id === 'advance' ? 'nav-advance' : `sb-${n.id}`;
      return `<a class="sidebar-item ${active ? 'active' : ''}" href="${n.href}" id="${itemId}">
        <span class="sidebar-icon">${n.icon}</span>
        <span class="sidebar-item-label">${n.label}</span>
      </a>`;
    };

    return `
      <div class="sidebar-brand">
        <div class="sidebar-logo-mark">⚡</div>
        <div class="sidebar-brand-text">
          <div class="sidebar-brand-name">Yadea</div>
          <div class="sidebar-brand-sub">Moratuwa</div>
        </div>
      </div>
      <nav class="sidebar-nav">
        <div class="sidebar-section">
          ${itemHtml(NAV[0])}
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-label">Sales</div>
          ${NAV.slice(1, 5).map(itemHtml).join('')}
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-label">Inventory</div>
          ${NAV.slice(5).map(itemHtml).join('')}
        </div>
      </nav>
      <div class="sidebar-bottom">
        <div class="sidebar-user-row">
          <div class="sidebar-user-avatar" id="sb-avatar">Y</div>
          <div class="sidebar-user-email" id="sb-email">loading…</div>
        </div>
        <div class="sidebar-controls">
          <button class="sidebar-ctrl-btn" onclick="toggleTheme()">
            <span id="sb-theme-icon">🌙</span> Theme
          </button>
          <button class="sidebar-ctrl-btn" onclick="Auth.signOut()">
            ↩ Sign out
          </button>
        </div>
      </div>`;
  }

  function inject() {
    const existingContent = document.body.innerHTML;
    const pageTitle = document.title.replace(' — Yadea Moratuwa', '').trim();

    document.body.innerHTML = `
      <div class="app-shell">
        <div class="sidebar-overlay" id="sidebar-overlay" onclick="closeSidebar()"></div>
        <aside class="sidebar" id="sidebar">${buildSidebar()}</aside>
        <div class="main-content">
          <div class="main-topbar">
            <div style="display:flex;align-items:center;gap:12px;">
              <button class="sidebar-hamburger" onclick="openSidebar()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
              </button>
              <div class="main-topbar-title" id="main-topbar-title">${pageTitle}</div>
            </div>
            <div class="main-topbar-right" id="topbar-right"></div>
          </div>
          <div class="main-body">
            ${existingContent}
          </div>
        </div>
      </div>`;

    updateThemeIcon();
  }

  function updateThemeIcon() {
    const icon = document.getElementById('sb-theme-icon');
    if (icon) icon.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀' : '🌙';
  }

  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('open');
  }

  window.closeSidebar = function() {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('open');
  };

  const _origToggle = window.toggleTheme;
  window.toggleTheme = function() {
    if (_origToggle) _origToggle();
    updateThemeIcon();
  };

  function setUserInfo() {
    if (typeof firebase === 'undefined') return;
    firebase.auth().onAuthStateChanged(user => {
      const el = document.getElementById('sb-email');
      const av = document.getElementById('sb-avatar');
      if (el && user) {
        el.textContent = user.email;
        if (av) av.textContent = (user.email || 'Y')[0].toUpperCase();
      }
    });
  }

  // FIX: update the label span inside nav-advance, not a separate hidden dot element
  async function checkAdvanceDot() {
    if (typeof AdvanceStore === 'undefined') return;
    try {
      const advances = await AdvanceStore.getAll();
      const hasAlert = advances.some(a => a.status === 'active' &&
        (AdvanceStore.isExpired(a) || AdvanceStore.needsCallReminder(a)));
      Utils.setAdvanceNavDot(hasAlert);
    } catch(e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { inject(); setUserInfo(); setTimeout(checkAdvanceDot, 1500); });
  } else {
    inject(); setUserInfo(); setTimeout(checkAdvanceDot, 1500);
  }

  window.openSidebar = openSidebar;
})();