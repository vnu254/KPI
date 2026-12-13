/**
 * TỆP: assets/js/app.js
 * CHỨC NĂNG: Quản lý khung giao diện Sidebar (hỗ trợ thu gọn), Topbar, Dark Mode,
 *            Bottom Bar di động (Android + iPhone), FAB tạo việc, Thanh tiến trình toàn cục,
 *            Hộp thoại Modal (Confirm/Prompt), kiểm tra phiên đăng nhập và điều hướng.
 */

(function initEarlyTheme() {
  try {
    const savedTheme = localStorage.getItem('UI_THEME');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      document.documentElement.dataset.theme = savedTheme;
    }
  } catch (e) {}
})();

const App = {
  currentUser: null,
  groups: [],
  unreadCount: 0,
  enabledPages: ['dashboard', 'tasks', 'directive', 'calendar', 'reports', 'notifications', 'users', 'profile', 'settings', 'kpi'],

  scriptLoads: new Map(),

  icons: {
    dashboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
    directive: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    reports: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    kpi: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    users: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    profile: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    guide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>'
  },

  loadScript(url, isReady) {
    if (isReady()) return Promise.resolve();
    if (this.scriptLoads.has(url)) return this.scriptLoads.get(url);

    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timer);
        script.remove();
        reject(new Error('Không tải được thư viện. Vui lòng kiểm tra kết nối và thử lại.'));
      };
      const timer = setTimeout(fail, 15000);
      script.src = url;
      script.onload = () => {
        if (!isReady()) return fail();
        clearTimeout(timer);
        resolve();
      };
      script.onerror = fail;
      document.head.append(script);
    }).catch(error => {
      this.scriptLoads.delete(url);
      throw error;
    });
    this.scriptLoads.set(url, pending);
    return pending;
  },

  getRootPrefix() {
    return window.location.pathname.includes('/pages/') ? '../' : './';
  },

  isIOS() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  },

  setGlobalLoading(isLoading) {
    if (!document.body) return;
    let bar = document.getElementById('app-top-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'app-top-progress';
      bar.className = 'app-top-progress';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', 'Đang tải dữ liệu');
      document.body.appendChild(bar);
    }
    bar.classList.toggle('active', Boolean(isLoading));
  },

  renderTableSkeleton(tbodyEl, colCount = 5, rows = 4) {
    if (!tbodyEl) return;
    const trs = [];
    for (let r = 0; r < rows; r++) {
      const tds = [];
      for (let c = 0; c < colCount; c++) {
        const w = c === 0 ? 78 : (c === colCount - 1 ? 52 : 65);
        tds.push(`<td><span class="skeleton skeleton-line" style="width:${w}%;"></span></td>`);
      }
      trs.push(`<tr class="skeleton-row">${tds.join('')}</tr>`);
    }
    tbodyEl.innerHTML = trs.join('');
  },

  getTheme() {
    const t = document.documentElement.dataset.theme;
    if (t === 'dark' || t === 'light') return t;
    try {
      return localStorage.getItem('UI_THEME') === 'dark' ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  },

  applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = normalized;
    try {
      localStorage.setItem('UI_THEME', normalized);
    } catch (e) {}
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', normalized === 'dark' ? '#0b1220' : '#0f2942');
    }
    const btn = document.getElementById('btn-toggle-theme');
    if (btn) {
      btn.innerHTML = `<span class="ui-ico">${normalized === 'dark' ? this.icons.sun : this.icons.moon}</span>`;
      btn.title = normalized === 'dark' ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối';
      btn.setAttribute('aria-label', btn.title);
    }
  },

  toggleTheme() {
    this.applyTheme(this.getTheme() === 'dark' ? 'light' : 'dark');
  },

  isSidebarCollapsed() {
    try {
      return localStorage.getItem('UI_SIDEBAR_COLLAPSED') === '1';
    } catch (e) {
      return false;
    }
  },

  applySidebarCollapsed(collapsed) {
    const flag = Boolean(collapsed);
    if (document.body) {
      document.body.classList.toggle('sidebar-collapsed', flag);
    }
    try {
      localStorage.setItem('UI_SIDEBAR_COLLAPSED', flag ? '1' : '0');
    } catch (e) {}
    const btn = document.getElementById('btn-collapse-sidebar');
    if (btn) {
      btn.title = flag ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
      btn.setAttribute('aria-expanded', String(!flag));
    }
  },

  toggleDesktopSidebar() {
    this.applySidebarCollapsed(!this.isSidebarCollapsed());
  },

  toast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => item.remove(), 4000);
  },

  confirmModal(message, options = {}) {
    const {
      title = 'Xác nhận thao tác',
      confirmText = 'Xác nhận',
      cancelText = 'Hủy',
      danger = false
    } = options || {};

    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open ui-dialog-backdrop';
      backdrop.innerHTML = `
        <div class="modal-box ui-dialog-box" role="dialog" aria-modal="true" aria-labelledby="ui-dlg-title">
          <div class="card-header">
            <div class="card-title" id="ui-dlg-title">${this.escapeHtml(title)}</div>
            <button type="button" class="btn btn-outline btn-sm ui-dlg-close" aria-label="Đóng">✕</button>
          </div>
          <div class="ui-dialog-message">${this.escapeHtml(message).replace(/\n/g, '<br>')}</div>
          <div class="ui-dialog-actions">
            <button type="button" class="btn btn-outline ui-dlg-cancel">${this.escapeHtml(cancelText)}</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} ui-dlg-ok">${this.escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;

      const cleanup = (val) => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve(val);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          cleanup(true);
        }
      };

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      });
      backdrop.querySelector('.ui-dlg-close').addEventListener('click', () => cleanup(false));
      backdrop.querySelector('.ui-dlg-cancel').addEventListener('click', () => cleanup(false));
      backdrop.querySelector('.ui-dlg-ok').addEventListener('click', () => cleanup(true));

      document.body.appendChild(backdrop);
      document.addEventListener('keydown', onKey);
      backdrop.querySelector('.ui-dlg-ok').focus();
    });
  },

  promptModal(message, defaultValue = '', options = {}) {
    const {
      title = 'Nhập thông tin',
      confirmText = 'Xác nhận',
      cancelText = 'Hủy',
      placeholder = '',
      inputType = 'text',
      multiline = false,
      allowEmpty = false
    } = options || {};

    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open ui-dialog-backdrop';
      const fieldHtml = multiline
        ? `<textarea class="form-control ui-dlg-input" rows="3" placeholder="${this.escapeHtml(placeholder)}">${this.escapeHtml(defaultValue)}</textarea>`
        : `<input type="${this.escapeHtml(inputType)}" class="form-control ui-dlg-input" value="${this.escapeHtml(defaultValue)}" placeholder="${this.escapeHtml(placeholder)}">`;

      backdrop.innerHTML = `
        <div class="modal-box ui-dialog-box" role="dialog" aria-modal="true" aria-labelledby="ui-dlg-title">
          <div class="card-header">
            <div class="card-title" id="ui-dlg-title">${this.escapeHtml(title)}</div>
            <button type="button" class="btn btn-outline btn-sm ui-dlg-close" aria-label="Đóng">✕</button>
          </div>
          <form class="ui-dlg-form">
            <div class="ui-dialog-message">${this.escapeHtml(message).replace(/\n/g, '<br>')}</div>
            <div class="form-group" style="margin-top:10px;margin-bottom:4px;">
              ${fieldHtml}
            </div>
            <div class="ui-dialog-actions">
              <button type="button" class="btn btn-outline ui-dlg-cancel">${this.escapeHtml(cancelText)}</button>
              <button type="submit" class="btn btn-primary ui-dlg-ok">${this.escapeHtml(confirmText)}</button>
            </div>
          </form>
        </div>
      `;

      const inputEl = backdrop.querySelector('.ui-dlg-input');
      const cleanup = (val) => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve(val);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(null);
        }
      };

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(null);
      });
      backdrop.querySelector('.ui-dlg-close').addEventListener('click', () => cleanup(null));
      backdrop.querySelector('.ui-dlg-cancel').addEventListener('click', () => cleanup(null));
      backdrop.querySelector('.ui-dlg-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = inputEl.value;
        if (!allowEmpty && !raw.trim()) {
          inputEl.focus();
          return;
        }
        cleanup(raw);
      });

      document.body.appendChild(backdrop);
      document.addEventListener('keydown', onKey);
      inputEl.focus();
      if (!multiline && typeof inputEl.select === 'function') {
        inputEl.select();
      }
    });
  },

  async toggleAndroidLandscapeFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const docEl = document.documentElement;
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          await screen.orientation.lock('landscape');
        }
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        if (screen.orientation && typeof screen.orientation.unlock === 'function') {
          screen.orientation.unlock();
        }
      }
      this.closeMobileSidebar();
    } catch (e) {
      this.toast('Hãy tắt khóa xoay trên điện thoại rồi xoay ngang máy để xem rộng hơn.', 'error');
    }
  },

  closeMobileSidebar() {
    const sb = document.getElementById('app-sidebar');
    const ov = document.getElementById('sidebar-overlay');
    if (sb) sb.classList.remove('open');
    if (ov) ov.classList.remove('open');
  },

  toggleMobileSidebar() {
    const sb = document.getElementById('app-sidebar');
    const ov = document.getElementById('sidebar-overlay');
    if (sb) sb.classList.toggle('open');
    if (ov) ov.classList.toggle('open');
  },

  async initProtectedPage(pageKey, pageTitle) {
    const sess = ApiClient.getSession();
    const root = this.getRootPrefix();

    if (!sess || !sess.token) {
      window.location.href = root + 'login.html';
      return null;
    }

    try {
      const res = await ApiClient.call('auth.me');
      if (!res.success) {
        ApiClient.clearSession();
        window.location.href = root + 'login.html';
        return null;
      }

      this.currentUser = res.data.user;
      this.groups = res.data.groups || [];
      this.unreadCount = Number(res.data.unreadNotificationsCount) || 0;
      sess.user = this.currentUser;
      ApiClient.saveSession(sess);

      this.renderShell(pageKey, pageTitle);
      return this.currentUser;
    } catch (err) {
      this.toast(err.message, 'error');
      return null;
    }
  },

  renderShell(activeKey, pageTitle) {
    const root = this.getRootPrefix();
    const u = this.currentUser;
    const isAdmin = u.Role === 'SUPER_ADMIN';
    const isManagerOrAdmin = (u.Role === 'SUPER_ADMIN' || u.Role === 'MANAGER');
    const badgeHtml = this.unreadCount > 0
      ? `<span class="nav-badge">${this.unreadCount > 99 ? '99+' : this.unreadCount}</span>`
      : '';

    const canLockLandscape = !this.isIOS() && screen.orientation && typeof screen.orientation.lock === 'function';
    const collapsed = this.isSidebarCollapsed();
    this.applySidebarCollapsed(collapsed);

    // 0. Đảm bảo favicon & Apple Touch Icon đồng bộ Mẫu A trên mọi trang
    if (document.head && !document.querySelector('link[rel="icon"][href*="icon.svg"]')) {
      const l1 = document.createElement('link');
      l1.rel = 'icon';
      l1.type = 'image/svg+xml';
      l1.href = root + 'assets/icons/icon.svg';
      document.head.appendChild(l1);
      const l2 = document.createElement('link');
      l2.rel = 'apple-touch-icon';
      l2.href = root + 'assets/icons/icon-192.png';
      document.head.appendChild(l2);
    }

    // 1. Tạo màn che tối (Overlay) cho Mobile
    let overlayEl = document.getElementById('sidebar-overlay');
    if (!overlayEl) {
      overlayEl = document.createElement('div');
      overlayEl.id = 'sidebar-overlay';
      overlayEl.className = 'sidebar-overlay';
      document.body.appendChild(overlayEl);
      overlayEl.addEventListener('click', () => this.closeMobileSidebar());
    }

    // 2. Render Sidebar
    const sidebarEl = document.getElementById('app-sidebar');
    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="sidebar-brand">
          <div class="brand-badge" style="background:transparent;padding:0;overflow:hidden;"><img src="${root}assets/icons/icon.svg" alt="QLCV & KPI" style="width:100%;height:100%;display:block;border-radius:10px;"></div>
          <div class="brand-text">
            <div class="brand-title">QUẢN LÝ CÔNG VIỆC</div>
            <div class="brand-subtitle">Hệ thống điều hành nội bộ</div>
          </div>
          <button type="button" class="sidebar-collapse-btn" id="btn-collapse-sidebar" title="${collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}" aria-expanded="${!collapsed}">
            <span class="ui-ico">${this.icons.collapse}</span>
          </button>
        </div>
        <div class="sidebar-nav">
          <div class="nav-section-label">Công việc</div>
          <a href="${root}dashboard.html" data-page="dashboard" title="Bảng điều khiển" class="nav-item ${activeKey === 'dashboard' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.dashboard}</span><span class="nav-label">Bảng điều khiển</span>
          </a>
          <a href="${root}pages/tasks.html" data-page="tasks" title="Quản lý Công việc" class="nav-item ${activeKey === 'tasks' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.tasks}</span><span class="nav-label">Quản lý Công việc</span>
          </a>
          ${isManagerOrAdmin ? `<a href="${root}pages/directive-advisor.html" data-page="directive" title="Gợi ý Chỉ đạo" class="nav-item ${activeKey === 'directive' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.directive}</span><span class="nav-label">Gợi ý Chỉ đạo</span>
          </a>` : ''}
          <a href="${root}pages/calendar.html" data-page="calendar" title="Lịch công việc" class="nav-item ${activeKey === 'calendar' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.calendar}</span><span class="nav-label">Lịch công việc</span>
          </a>

          <div class="nav-section-label">Báo cáo & KPI</div>
          <a href="${root}pages/reports.html" data-page="reports" title="Báo cáo & Đánh giá" class="nav-item ${activeKey === 'reports' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.reports}</span><span class="nav-label">Báo cáo & Đánh giá</span>
          </a>
          <a href="${root}pages/kpi-monthly.html" data-page="kpi" title="Đánh giá KPI" class="nav-item ${activeKey === 'kpi' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.kpi}</span><span class="nav-label">Đánh giá KPI</span>
          </a>

          <div class="nav-section-label">Thông báo</div>
          <a href="${root}pages/notifications.html" data-page="notifications" title="Thông báo & Zalo" class="nav-item ${activeKey === 'notifications' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.bell}</span><span class="nav-label">Thông báo & Zalo</span>${badgeHtml}
          </a>

          <div class="nav-section-label">Quản trị & tài khoản</div>
          ${isManagerOrAdmin ? `<a href="${root}pages/users.html" data-page="users" title="Quản lý Cán bộ & Đơn vị" class="nav-item ${activeKey === 'users' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.users}</span><span class="nav-label">Quản lý Cán bộ & Đơn vị</span>
          </a>` : ''}
          <a href="${root}pages/profile.html" data-page="profile" title="Hồ sơ & Zalo Bot" class="nav-item ${activeKey === 'profile' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.profile}</span><span class="nav-label">Hồ sơ & Zalo Bot</span>
          </a>
          ${isAdmin ? `<a href="${root}pages/settings.html" data-page="settings" title="Cài đặt Hệ thống" class="nav-item ${activeKey === 'settings' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.settings}</span><span class="nav-label">Cài đặt Hệ thống</span>
          </a>` : ''}
          <a href="${root}pages/guide.html" title="Hướng dẫn sử dụng theo vai trò & Zalo Bot" class="nav-item ${activeKey === 'guide' ? 'active' : ''}">
            <span class="nav-ico">${this.icons.guide}</span><span class="nav-label">Hướng dẫn sử dụng</span>
          </a>
        </div>
        <div class="sidebar-footer">
          ${canLockLandscape ? `
            <button type="button" id="btn-toggle-land-mode" class="btn btn-outline btn-sm sidebar-land-btn">
              🔄 Bật/Tắt Màn hình ngang
            </button>
          ` : ''}
          <div class="sidebar-footer-details">
            <div>Tài khoản: <strong style="color:#fff;">${this.escapeHtml(u.Full_Name)}</strong></div>
            <div>Phiên bản: 9.6 (KPI & Zalo Bot)</div>
            <div>Zalo: <strong>${u.Zalo_Linked ? '✅ Đã liên kết' : '⚠️ Chưa liên kết'}</strong></div>
            <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.12);font-size:10.8px;line-height:1.45;word-break:break-word;">
              <div>Tác giả: <strong style="color:#fff;">Nguyễn Xuân Lành</strong></div>
              <div>Email: <span style="color:#93c5fd;cursor:pointer;" onclick="window.location.href='mailto:xuanlanh24@gmail.com'">xuanlanh24@gmail.com</span></div>
            </div>
          </div>
        </div>
      `;

      const collapseBtn = document.getElementById('btn-collapse-sidebar');
      if (collapseBtn) {
        collapseBtn.addEventListener('click', () => this.toggleDesktopSidebar());
      }

      const landBtn = document.getElementById('btn-toggle-land-mode');
      if (landBtn) {
        landBtn.addEventListener('click', () => this.toggleAndroidLandscapeFullscreen());
      }

      sidebarEl.querySelectorAll('.nav-item').forEach(link => {
        link.addEventListener('click', (e) => {
          const pageKey = link.getAttribute('data-page');
          if (pageKey && !this.enabledPages.includes(pageKey)) {
            e.preventDefault();
            this.toast('Phân hệ này sẽ được kích hoạt ở giai đoạn tiếp theo.', 'error');
            return;
          }
          if (window.innerWidth <= 960 || window.innerHeight <= 520) {
            this.closeMobileSidebar();
          }
        });
      });
    }

    // 3. Render Topbar
    const topbarEl = document.getElementById('app-topbar');
    if (topbarEl) {
      const currentTheme = this.getTheme();
      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="menu-toggle-btn" id="btn-toggle-sidebar" aria-label="Mở danh mục">
            <span class="ui-ico">${this.icons.menu}</span>
          </button>
          <div class="page-heading">${this.escapeHtml(pageTitle)}</div>
        </div>
        <div class="topbar-right">
          <button type="button" class="btn btn-outline btn-sm topbar-icon-btn" id="btn-toggle-theme" title="${currentTheme === 'dark' ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối'}" aria-label="Chuyển chế độ Sáng/Tối">
            <span class="ui-ico">${currentTheme === 'dark' ? this.icons.sun : this.icons.moon}</span>
          </button>
          <a href="${root}pages/notifications.html" class="btn btn-outline btn-sm topbar-icon-btn" title="Thông báo" aria-label="Thông báo">
            <span class="ui-ico">${this.icons.bell}</span>
            ${this.unreadCount > 0 ? `<span class="topbar-unread-dot">${this.unreadCount > 99 ? '99+' : this.unreadCount}</span>` : ''}
          </a>
          <a href="${root}pages/profile.html" class="user-pill" title="Mở Hồ sơ cá nhân & Zalo Bot">
            <span><strong>${this.escapeHtml(u.Full_Name)}</strong></span>
            <span class="role-badge role-${this.escapeHtml(u.Role)}">${this.escapeHtml(u.Role)}</span>
          </a>
          <button type="button" class="btn btn-outline btn-sm topbar-icon-btn" id="btn-logout" title="Đăng xuất" aria-label="Đăng xuất">
            <span class="ui-ico">${this.icons.logout}</span>
          </button>
        </div>
      `;

      this.applyTheme(currentTheme);

      document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
        this.toggleMobileSidebar();
      });

      document.getElementById('btn-toggle-theme').addEventListener('click', () => {
        this.toggleTheme();
      });

      document.getElementById('btn-logout').addEventListener('click', async () => {
        const ok = await this.confirmModal('Bạn có chắc muốn đăng xuất khỏi hệ thống?', {
          title: 'Xác nhận đăng xuất',
          confirmText: 'Đăng xuất',
          cancelText: 'Ở lại',
          danger: true
        });
        if (!ok) return;
        try {
          await ApiClient.call('auth.logout');
        } catch (e) {}
        ApiClient.clearSession();
        window.location.href = root + 'login.html';
      });
    }

    // 4. Render Thanh điều hướng 1 tay dưới đáy cho Điện thoại (Android + iPhone)
    this.renderMobileBottomNav(activeKey, root);

    // 5. Render Nút nổi (+) Tạo công việc nhanh trên Mobile cho Dashboard & Tasks
    this.renderMobileFab(activeKey, root);

    // 6. Ẩn thanh xem trước đường dẫn góc dưới bên trái trình duyệt
    this.stripHoverUrlPreview(document);
  },

  stripHoverUrlPreview(container) {
    try {
      const rootNode = container || document;
      rootNode.querySelectorAll('a[href]').forEach(a => {
        if (a.hasAttribute('download')) return;
        const href = a.getAttribute('href');
        if (!href || href.startsWith('javascript:')) return;
        a.setAttribute('data-nav-href', href);
        a.removeAttribute('href');
        if (!a.getAttribute('role')) a.setAttribute('role', 'link');
        if (!a.hasAttribute('tabindex')) a.setAttribute('tabindex', '0');
        a.style.cursor = 'pointer';
      });
    } catch (e) {}
  },

  renderMobileBottomNav(activeKey, root) {
    let nav = document.getElementById('mob-bottom-nav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'mob-bottom-nav';
      nav.setAttribute('aria-label', 'Điều hướng di động');
      document.body.appendChild(nav);
    }

    const isMoreActive = ['directive', 'calendar', 'notifications', 'users', 'profile', 'settings'].includes(activeKey);
    const notifDot = this.unreadCount > 0
      ? `<span class="mbn-dot">${this.unreadCount > 99 ? '99+' : this.unreadCount}</span>`
      : '';

    nav.innerHTML = `
      <a href="${root}dashboard.html" class="${activeKey === 'dashboard' ? 'active' : ''}">
        <span class="mbn-ico">${this.icons.dashboard}</span><span>Tổng quan</span>
      </a>
      <a href="${root}pages/tasks.html" class="${activeKey === 'tasks' ? 'active' : ''}">
        <span class="mbn-ico">${this.icons.tasks}</span><span>Công việc</span>
      </a>
      <a href="${root}pages/reports.html" class="${activeKey === 'reports' ? 'active' : ''}">
        <span class="mbn-ico">${this.icons.reports}</span><span>Báo cáo</span>
      </a>
      <a href="${root}pages/kpi-monthly.html" class="${activeKey === 'kpi' ? 'active' : ''}">
        <span class="mbn-ico">${this.icons.kpi}</span><span>KPI</span>
      </a>
      <button type="button" id="mbn-open-more" class="${isMoreActive ? 'active' : ''}">
        ${notifDot}
        <span class="mbn-ico">${this.icons.menu}</span><span>Thêm</span>
      </button>
    `;

    document.getElementById('mbn-open-more').addEventListener('click', () => {
      this.toggleMobileSidebar();
    });
  },

  renderMobileFab(activeKey, root) {
    const existing = document.getElementById('mob-fab-create');
    if (activeKey !== 'dashboard' && activeKey !== 'tasks') {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    const fab = document.createElement('a');
    fab.id = 'mob-fab-create';
    fab.className = 'mob-fab-create';
    fab.href = `${root}pages/task-create.html`;
    fab.title = 'Tạo công việc mới';
    fab.setAttribute('aria-label', 'Tạo công việc mới');
    fab.innerHTML = `<span class="ui-ico">${this.icons.plus}</span>`;
    document.body.appendChild(fab);
  }
};

window.App = App;

// Ẩn hoàn toàn khung xem trước URL góc dưới bên trái trình duyệt khi rê chuột vào bất kỳ liên kết nào
(function initHideBrowserUrlBar() {
  if (window.__qlcvNoUrlPreviewInstalled) return;
  window.__qlcvNoUrlPreviewInstalled = true;

  const detachHref = (a) => {
    if (!a || a.tagName !== 'A' || a.hasAttribute('download')) return a;
    const href = a.getAttribute('href');
    if (href && !href.startsWith('javascript:')) {
      a.setAttribute('data-nav-href', href);
      a.removeAttribute('href');
      if (!a.getAttribute('role')) a.setAttribute('role', 'link');
      if (!a.hasAttribute('tabindex')) a.setAttribute('tabindex', '0');
      a.style.cursor = 'pointer';
    }
    return a;
  };

  document.addEventListener('pointerover', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) detachHref(a);
  }, true);

  document.addEventListener('focusin', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) detachHref(a);
  }, true);

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented) return;
    const el = e.target && e.target.closest ? e.target.closest('a[data-nav-href]') : null;
    if (!el) return;
    const dest = el.getAttribute('data-nav-href');
    if (!dest) return;
    const openBlank = el.getAttribute('target') === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey;
    if (openBlank) window.open(dest, '_blank', 'noopener');
    else window.location.href = dest;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.querySelector('.ui-dialog-box')) return;
      const openModals = document.querySelectorAll('.modal-backdrop.open');
      if (openModals.length > 0) {
        openModals[openModals.length - 1].classList.remove('open');
      }
      return;
    }
    if (e.key !== 'Enter') return;
    const el = e.target && e.target.closest ? e.target.closest('a[data-nav-href]') : null;
    if (!el) return;
    e.preventDefault();
    const dest = el.getAttribute('data-nav-href');
    if (dest) {
      if (el.getAttribute('target') === '_blank') window.open(dest, '_blank', 'noopener');
      else window.location.href = dest;
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.stripHoverUrlPreview(document));
  } else {
    App.stripHoverUrlPreview(document);
  }
})();

// TÍCH HỢP SERVICE WORKER (PWA)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const rootPath = window.location.pathname.includes('/pages/') ? '../sw.js' : './sw.js';
    navigator.serviceWorker.register(rootPath).catch(err => {
      console.log('Lỗi đăng ký PWA: ', err);
    });
  });
}
