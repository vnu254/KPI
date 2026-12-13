/**
 * TỆP: assets/js/calendar.js
 * CHỨC NĂNG: Tích hợp thư viện FullCalendar hiển thị Lịch công việc nội bộ (Cá nhân, Nhiệm vụ giao, Nhiệm vụ nhóm, Định kỳ).
 */

let calendarInstance = null;
let cachedCalendarEvents = [];
let selectedEventTaskId = '';

const CalendarController = {
  async init() {
    const calendarEl = document.getElementById('fullcalendar-box');
    if (!calendarEl) return;

    calendarInstance = new FullCalendar.Calendar(calendarEl, {
      initialView: window.innerWidth < 768 ? 'listMonth' : 'dayGridMonth',
      locale: 'vi',
      firstDay: 1, // Bắt đầu tuần từ Thứ Hai
      height: 'auto',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,timeGridDay,listMonth'
      },
      buttonText: {
        today: 'Hôm nay',
        month: 'Tháng',
        week: 'Tuần',
        day: 'Ngày',
        list: 'Lịch biểu'
      },
      eventClick: (info) => {
        this.openEventModal(info.event);
      }
    });

    calendarInstance.render();
    this.bindQuickAddRightClick(calendarEl);
    await this.loadFilterDropdowns();
    await this.refreshEvents();
    await this.loadGmailQuota();
  },

  _quickUsersLoaded: false,
  _quickUsersList: [],

  bindQuickAddRightClick(calendarEl) {
    calendarEl.addEventListener('contextmenu', (e) => {
      const cell = e.target && e.target.closest ? e.target.closest('.fc-daygrid-day[data-date], .fc-timegrid-col[data-date]') : null;
      if (!cell) return;
      e.preventDefault();
      const dateStr = cell.getAttribute('data-date');
      if (dateStr) this.openQuickAddModal(dateStr);
    });

    const catSel = document.getElementById('qct-category');
    if (catSel) {
      catSel.addEventListener('change', () => {
        const aw = document.getElementById('qct-assignee-wrap');
        if (aw) aw.style.display = catSel.value === 'ASSIGNED' ? 'block' : 'none';
      });
    }

    const fullBtn = document.getElementById('btn-qct-full-form');
    if (fullBtn) {
      fullBtn.addEventListener('click', () => {
        const params = new URLSearchParams();
        const dueDate = document.getElementById('qct-due-date')?.value || '';
        const dueTime = document.getElementById('qct-due-time')?.value || '';
        const title = document.getElementById('qct-title')?.value.trim() || '';
        const desc = document.getElementById('qct-desc')?.value.trim() || '';
        const cat = document.getElementById('qct-category')?.value || '';
        const prio = document.getElementById('qct-priority')?.value || '';
        if (dueDate) params.set('dueDate', dueDate);
        if (dueTime) params.set('dueTime', dueTime);
        if (title) params.set('title', title);
        if (desc) params.set('desc', desc);
        if (cat) params.set('category', cat);
        if (prio) params.set('priority', prio);
        window.location.href = `./task-create.html?${params.toString()}`;
      });
    }

    const form = document.getElementById('form-quick-cal-task');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-qct-submit');
        const u = App.currentUser || {};
        const isPrivileged = u.Role === 'SUPER_ADMIN' || u.Role === 'MANAGER';
        const cat = isPrivileged ? (document.getElementById('qct-category')?.value || 'PERSONAL') : 'PERSONAL';
        const dueDate = document.getElementById('qct-due-date').value;
        const dueTime = document.getElementById('qct-due-time').value || '17:00';
        const todayIso = new Date().toISOString().slice(0, 10);
        const startDate = dueDate < todayIso ? dueDate : todayIso;

        let primaryAssigneeId = u.User_ID;
        let groupId = u.Group_ID || 'GRP_001';
        if (cat === 'ASSIGNED' && isPrivileged) {
          const selUid = document.getElementById('qct-assignee')?.value || u.User_ID;
          primaryAssigneeId = selUid;
          const targetObj = this._quickUsersList.find(x => String(x.User_ID) === String(selUid));
          if (targetObj && targetObj.Group_ID) groupId = targetObj.Group_ID;
        }

        if (btn) { btn.disabled = true; btn.textContent = 'Đang lưu...'; }
        try {
          const res = await ApiClient.call('tasks.create', {
            taskCategory: cat,
            taskNature: 'ADHOC',
            priority: document.getElementById('qct-priority').value || 'MEDIUM',
            title: document.getElementById('qct-title').value.trim(),
            description: document.getElementById('qct-desc').value.trim(),
            groupId,
            primaryAssigneeId,
            cooperatorIds: [],
            requireApproval: cat === 'ASSIGNED',
            startDate,
            dueDate,
            dueTime,
            remindBeforeMins: [1440, 120, 30]
          });
          App.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            document.getElementById('modal-quick-cal-task').classList.remove('open');
            form.reset();
            await this.refreshEvents();
          }
        } catch (err) {
          App.toast(err.message || 'Lỗi tạo nhiệm vụ.', 'error');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = '💾 Lưu & Đồng bộ Lịch'; }
        }
      });
    }
  },

  async openQuickAddModal(dateStr) {
    const u = App.currentUser || {};
    const isPrivileged = u.Role === 'SUPER_ADMIN' || u.Role === 'MANAGER';
    const [y, m, d] = String(dateStr).split('-');
    const vnDate = (d && m && y) ? `${d}/${m}/${y}` : dateStr;

    document.getElementById('qct-modal-title').textContent = `⚡ Thêm nhanh Nhiệm vụ — Ngày ${vnDate}`;
    document.getElementById('qct-title').value = '';
    document.getElementById('qct-desc').value = '';
    document.getElementById('qct-due-date').value = dateStr;
    document.getElementById('qct-due-time').value = '17:00';
    document.getElementById('qct-priority').value = 'MEDIUM';

    const catWrap = document.getElementById('qct-cat-wrap');
    const catSel = document.getElementById('qct-category');
    const asgWrap = document.getElementById('qct-assignee-wrap');
    if (catWrap) catWrap.style.display = isPrivileged ? '' : 'none';
    if (catSel) catSel.value = 'PERSONAL';
    if (asgWrap) asgWrap.style.display = 'none';

    if (isPrivileged && !this._quickUsersLoaded) {
      const res = await ApiClient.call('users.list');
      if (res.success && res.data && Array.isArray(res.data.users)) {
        this._quickUsersList = res.data.users.filter(x => {
          if (String(x.Status || 'ACTIVE').toUpperCase() === 'LOCKED') return false;
          if (u.Role === 'MANAGER' && String(x.User_ID) !== String(u.User_ID) && String(x.Role).toUpperCase() !== 'USER') return false;
          return true;
        });
        const sel = document.getElementById('qct-assignee');
        if (sel) {
          sel.innerHTML = this._quickUsersList.map(x =>
            `<option value="${App.escapeHtml(x.User_ID)}">${App.escapeHtml(x.Full_Name)} (${App.escapeHtml(x.Group_Name || x.User_ID)})</option>`
          ).join('');
        }
        this._quickUsersLoaded = true;
      }
    }

    document.getElementById('modal-quick-cal-task').classList.add('open');
    setTimeout(() => document.getElementById('qct-title')?.focus(), 50);
  },

  async loadFilterDropdowns() {
    const res = await ApiClient.call('groups.list');
    if (res.success) {
      const groups = res.data.groups || [];
      const sel = document.getElementById('cal-flt-group');
      if (sel) {
        sel.innerHTML = '<option value="ALL">Tất cả đơn vị / bộ phận</option>' +
          groups.map(g => `<option value="${App.escapeHtml(g.Group_ID)}">${App.escapeHtml(g.Group_Code)} - ${App.escapeHtml(g.Group_Name)}</option>`).join('');
      }
    }
  },

  async loadGmailQuota() {
    const res = await ApiClient.call('gmail.quota');
    if (res.success && res.data) {
      const el = document.getElementById('gmail-quota-badge');
      if (el) {
        el.textContent = `Hạn mức Gmail còn lại hôm nay: ${res.data.remainingQuota} email`;
      }
    }
  },

  async refreshEvents() {
    const scope = document.getElementById('cal-flt-scope').value;
    const groupId = document.getElementById('cal-flt-group').value;
    const status = document.getElementById('cal-flt-status').value;

    const res = await ApiClient.call('calendar.events', {
      calendarScope: scope,
      groupId: groupId,
      status: status
    });

    if (!res.success) {
      App.toast(res.message, 'error');
      return;
    }

    cachedCalendarEvents = res.data.events || [];

    if (calendarInstance) {
      calendarInstance.removeAllEvents();
      calendarInstance.addEventSource(cachedCalendarEvents);
    }
  },

  openEventModal(fcEvent) {
    const p = fcEvent.extendedProps || {};
    selectedEventTaskId = p.Task_ID;

    document.getElementById('ev-modal-title').textContent = p.Raw_Title || fcEvent.title;
    document.getElementById('ev-modal-body').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
        <div><small style="color:var(--slate-500);">Mã nhiệm vụ:</small><br><strong>${App.escapeHtml(p.Task_ID)}</strong></div>
        <div><small style="color:var(--slate-500);">Phân loại:</small><br>${TaskUI.renderCategoryBadge(p.Task_Category)}</div>
        <div><small style="color:var(--slate-500);">Người giao:</small><br><strong>${App.escapeHtml(p.Assigner_Name)}</strong></div>
        <div><small style="color:var(--slate-500);">Người thực hiện:</small><br><strong>${App.escapeHtml(p.Primary_Assignee_Name)}</strong></div>
        <div><small style="color:var(--slate-500);">Đơn vị:</small><br><strong>${App.escapeHtml(p.Group_Name)}</strong></div>
        <div><small style="color:var(--slate-500);">Thời hạn:</small><br><strong style="color:var(--danger);">${TaskUI.formatVnDate(p.Due_Date, p.Due_Time)}</strong></div>
        <div><small style="color:var(--slate-500);">Trạng thái:</small><br>${TaskUI.renderStatusBadge(p.Status)}</div>
        <div><small style="color:var(--slate-500);">Tiến độ:</small><br>${TaskUI.renderProgressBar(p.Progress)}</div>
      </div>
      <div style="padding:10px 12px;background:var(--slate-100);border-radius:8px;font-size:12px;color:var(--slate-600);">
        📅 Sự kiện được quản lý trực tiếp trên <strong>Lịch Công việc Nội bộ</strong> của phần mềm.
      </div>
    `;

    document.getElementById('btn-ev-goto-detail').href = `./task-detail.html?id=${encodeURIComponent(p.Task_ID)}`;
    document.getElementById('modal-cal-event').classList.add('open');
  }
};

window.CalendarController = CalendarController;