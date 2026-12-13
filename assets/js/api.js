/**
 * TỆP: assets/js/api.js
 * CHỨC NĂNG: Kết nối Fetch API từ GitHub Pages sang Google Apps Script (Không lỗi CORS,
 *            hỗ trợ thời gian chờ mở rộng cho tác vụ tải/lưu hàng loạt).
 */

// ===> LINK WEB APP (/exec) CỦA GOOGLE APPS SCRIPT <===
const DEFAULT_GAS_EXEC_URL = 'https://script.google.com/macros/s/AKfycbzHi3YAEUari5dvB0d14M7MTCngh7zc3ADY60pioMqolwWi-jwr6JKL5Pftr0W0Ftuz/exec';

const AppConfig = {
  GAS_WEB_APP_URL: localStorage.getItem('CUSTOM_GAS_URL') || DEFAULT_GAS_EXEC_URL,
  REQUEST_TIMEOUT_MS: 45000,
  BULK_REQUEST_TIMEOUT_MS: 120000,
  SESSION_STORAGE_KEY: 'INTERNAL_TASK_APP_SESSION'
};

const ApiClient = {
  _pendingRequests: 0,

  _trackLoading(delta) {
    this._pendingRequests = Math.max(0, this._pendingRequests + delta);
    if (window.App && typeof window.App.setGlobalLoading === 'function') {
      window.App.setGlobalLoading(this._pendingRequests > 0);
    }
  },

  normalizeGasUrl(rawUrl) {
    if (!rawUrl) return '';
    return String(rawUrl).trim().replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
  },

  getSession() {
    try {
      const raw = localStorage.getItem(AppConfig.SESSION_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  saveSession(sessionObj) {
    localStorage.setItem(AppConfig.SESSION_STORAGE_KEY, JSON.stringify(sessionObj));
  },

  clearSession() {
    localStorage.removeItem(AppConfig.SESSION_STORAGE_KEY);
  },

  getSessionToken() {
    const sess = this.getSession();
    return (sess && sess.token) ? sess.token : '';
  },

  setGasUrl(url) {
    const cleanUrl = this.normalizeGasUrl(url);
    if (cleanUrl) {
      localStorage.setItem('CUSTOM_GAS_URL', cleanUrl);
      AppConfig.GAS_WEB_APP_URL = cleanUrl;
    }
  },

  getActiveExecUrl() {
    const rawEndpoint = localStorage.getItem('CUSTOM_GAS_URL') || AppConfig.GAS_WEB_APP_URL;
    return this.normalizeGasUrl(rawEndpoint);
  },

  async call(action, payload = {}, options = {}) {
    const rawEndpoint = localStorage.getItem('CUSTOM_GAS_URL') || AppConfig.GAS_WEB_APP_URL;
    const endpoint = this.normalizeGasUrl(rawEndpoint);

    if (!endpoint || endpoint.includes('PASTE_YOUR_') || endpoint.includes('THAY_MA_DEPLOYMENT')) {
      throw new Error('Chưa cấu hình URL Google Apps Script (/exec). Vui lòng dán link vào dòng 7 của tệp assets/js/api.js hoặc nhập tại mục Cấu hình API URL.');
    }

    const isBulkAction = (action === 'kpi.saveMonthlyEvaluation' || action === 'recurring.generateDue');
    const timeoutMs = Number(options.timeoutMs) || (isBulkAction ? AppConfig.BULK_REQUEST_TIMEOUT_MS : AppConfig.REQUEST_TIMEOUT_MS);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const requestBody = JSON.stringify({
      action: action,
      token: this.getSessionToken(),
      payload: payload,
      clientInfo: navigator.userAgent
    });

    const trackLoading = !(options && options.silentLoading === true);
    if (trackLoading) this._trackLoading(1);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        credentials: 'omit',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: requestBody,
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`Lỗi kết nối HTTP ${response.status}`);
      }

      const result = await response.json();

      if (!result.success && (result.errorCode === 'SESSION_EXPIRED' || result.errorCode === 'UNAUTHORIZED')) {
        this.clearSession();
        if (!window.location.pathname.endsWith('login.html')) {
          const rootPrefix = window.location.pathname.includes('/pages/') ? '../' : './';
          window.location.href = rootPrefix + 'login.html?reason=expired';
        }
      }

      return result;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`Yêu cầu quá thời gian chờ (${Math.round(timeoutMs / 1000)} giây). Hãy bấm "Lọc nhiệm vụ" để kiểm tra xem dữ liệu đã lưu trên máy chủ chưa trước khi thao tác lại.`);
      }
      throw error;
    } finally {
      if (trackLoading) this._trackLoading(-1);
    }
  }
};

window.AppConfig = AppConfig;
window.ApiClient = ApiClient;

// Khóa menu chuột phải, Xem nguồn trang (Ctrl+U), Lưu trang (Ctrl+S) và mở DevTools (F12 / Ctrl+Shift+I/J/C) trên toàn ứng dụng
(function protectClientSource() {
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  }, { capture: true });

  document.addEventListener('keydown', (e) => {
    const k = String(e.key || '').toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    const isF12 = k === 'f12' || e.keyCode === 123;
    const isViewSource = ctrlOrMeta && (k === 'u' || k === 's');
    const isDevTools = (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) ||
      (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(k));
    if (isF12 || isViewSource || isDevTools) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, { capture: true });
})();
