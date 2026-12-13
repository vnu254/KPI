/**
 * TỆP: assets/js/dashboard.js
 * CHỨC NĂNG: Điều khiển hiển thị 3 Dashboard chuyên biệt (SUPER_ADMIN, MANAGER, USER),
 *            gộp cột Mã NV + Phân loại + Huy hiệu tiến độ Cha-Con [REF:...],
 *            chấm đếm gợi ý chỉ đạo ưu tiên cao, vẽ 6 Biểu đồ Chart.js và Xuất 7 loại Báo cáo.
 */

const DashboardController = {
  chartInstances: {},
  rawData: null,
  requestVersion: 0,
  activeRoleView: null,
  directiveRefMap: {},
  commanderNotesMap: {},

  async init() {
    const dashboard = this.refreshDashboard();
    this.loadFilterGroups().catch(error => App.toast(error.message, 'error'));
    this.loadDirectiveIndicatorsSafe();
    await dashboard;
  },

  async loadFilterGroups() {
    const res = await ApiClient.call('groups.list');
    if (res.success) {
      const groups = res.data.groups || [];
      const sel = document.getElementById('db-flt-group');
      if (sel) {
        sel.innerHTML = '<option value="ALL">Toàn bộ đơn vị / bộ phận</option>' +
          groups.map(g => `<option value="${App.escapeHtml(g.Group_ID)}">${App.escapeHtml(g.Group_Code)} - ${App.escapeHtml(g.Group_Name)}</option>`).join('');
      }
      const expGroupSel = document.getElementById('exp-group-id');
      if (expGroupSel) {
        expGroupSel.innerHTML = '<option value="ALL">Toàn bộ đơn vị / bộ phận</option>' +
          groups.map(g => `<option value="${App.escapeHtml(g.Group_ID)}">${App.escapeHtml(g.Group_Code)} - ${App.escapeHtml(g.Group_Name)}</option>`).join('');
      }
      const expUserSel = document.getElementById('exp-assignee-id');
      if (expUserSel) {
        const uRes = await ApiClient.call('users.list');
        if (uRes.success && uRes.data && Array.isArray(uRes.data.users)) {
          expUserSel.innerHTML = '<option value="ALL">Tất cả cán bộ</option>' +
            uRes.data.users.map(u => `<option value="${App.escapeHtml(u.User_ID)}">${App.escapeHtml(u.Full_Name)} (${App.escapeHtml(u.Group_Name || u.User_ID)})</option>`).join('');
        }
      }
      const urgGroupSel = document.getElementById('urg-group-id');
      if (urgGroupSel) {
        urgGroupSel.innerHTML = '<option value="ALL">Toàn đơn vị</option>' +
          groups.map(g => `<option value="${App.escapeHtml(g.Group_ID)}">${App.escapeHtml(g.Group_Code)} - ${App.escapeHtml(g.Group_Name)}</option>`).join('');
      }
    }
  },

  /**
   * Tải ngầm dữ liệu Gợi ý Chỉ đạo cho SUPER_ADMIN / MANAGER:
   * - Hiện nút tắt + chấm đỏ đếm gợi ý Lớp 1 (quá hạn / sắp quá hạn)
   * - Nạp bản đồ tiến độ Cha-Con [REF:...] để hiển thị ngay trên bảng công việc của Chỉ huy
   */
  async loadDirectiveIndicatorsSafe() {
    const role = App.currentUser && App.currentUser.Role;
    if (role !== 'SUPER_ADMIN' && role !== 'MANAGER') return;

    const btn = document.getElementById('db-btn-directive');
    if (btn) btn.style.display = 'inline-flex';
    if (typeof DirectiveAdvisor === 'undefined') return;

    try {
      const res = await ApiClient.call('directive.getContext', {});
      if (!res.success || !res.data) return;

      this.directiveRefMap = res.data.refLookupMap || {};
      this.commanderNotesMap = {};
      (res.data.commanderTasks || []).forEach(ct => {
        if (ct && ct.Task_ID && ct.Notes) {
          this.commanderNotesMap[ct.Task_ID] = ct.Notes;
        }
      });

      const analysis = DirectiveAdvisor.generateSuggestions(res.data, {
        dateScope: '30D',
        mode: 'SMART'
      });

      const l1Count = (analysis && analysis.stats && analysis.stats.layer1Count) ? analysis.stats.layer1Count : 0;
      const badge = document.getElementById('db-badge-directive-l1');
      if (badge && l1Count > 0) {
        badge.textContent = l1Count;
        badge.style.display = 'inline-block';
        if (btn) btn.title = `Có ${l1Count} gợi ý đôn đốc ưu tiên cao (Lớp 1) cần chỉ đạo`;
      }

      if (this.rawData) {
        this.renderUserSection(this.rawData.user);
      }
    } catch (e) {
      // Cô lập lỗi an toàn để không ảnh hưởng Dashboard
    }
  },

  renderRefBadgeForTask(t) {
    if (typeof DirectiveAdvisor === 'undefined' || !t) return '';
    const notesStr = t.Notes || this.commanderNotesMap[t.Task_ID] || '';
    if (!notesStr) return '';
    return DirectiveAdvisor.renderRefProgressBadge(notesStr, this.directiveRefMap);
  },

  async refreshDashboard() {
    const groupId = document.getElementById('db-flt-group')?.value || 'ALL';
    const dateFrom = document.getElementById('db-flt-from')?.value || '';
    const dateTo = document.getElementById('db-flt-to')?.value || '';

    if (!this.rawData && typeof App.renderTableSkeleton === 'function') {
      App.renderTableSkeleton(document.getElementById('tbody-sa-groups'), 8, 3);
      App.renderTableSkeleton(document.getElementById('tbody-mg-confirm'), 4, 3);
      App.renderTableSkeleton(document.getElementById('tbody-mg-remind'), 4, 3);
      App.renderTableSkeleton(document.getElementById('tbody-us-tasks'), 4, 3);
    }

    const requestVersion = ++this.requestVersion;
    let res;
    try {
      res = await ApiClient.call('dashboard.getData', { groupId, dateFrom, dateTo });
      if (!res.success) throw new Error(res.message);
    } catch (error) {
      if (requestVersion === this.requestVersion) App.toast(error.message, 'error');
      return;
    }
    if (requestVersion !== this.requestVersion) return;

    this.rawData = res.data;
    const role = App.currentUser.Role;

    document.getElementById('btn-view-admin').style.display = (role === 'SUPER_ADMIN') ? 'inline-flex' : 'none';
    document.getElementById('btn-view-manager').style.display = (role === 'SUPER_ADMIN' || role === 'MANAGER') ? 'inline-flex' : 'none';

    this.renderSuperAdminSection(res.data.superAdmin);
    this.renderManagerSection(res.data.manager);
    this.renderUserSection(res.data.user);
    this.renderWorkloadHeatmap(res.data.workloadHeatmap || []);
    this.renderUrgentAndAbsences(res.data.urgentBroadcasts || [], res.data.activeAbsences || []);
    if (this._tvKioskActive) this.renderTvKioskContent();

    const allowedViews = ['USER'];
    if (role === 'MANAGER' || role === 'SUPER_ADMIN') allowedViews.unshift('MANAGER');
    if (role === 'SUPER_ADMIN') allowedViews.unshift('SUPER_ADMIN');
    this.switchRoleView(allowedViews.includes(this.activeRoleView) ? this.activeRoleView : allowedViews[0]);
    this.loadCharts(res.data.charts, requestVersion);
  },

  async loadCharts(charts, requestVersion) {
    if (!charts) return;
    try {
      await App.loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js', () => typeof Chart === 'function');
      if (requestVersion === this.requestVersion) this.renderAllSixCharts(charts);
    } catch (error) {
      if (requestVersion === this.requestVersion) App.toast(error.message, 'error');
    }
  },

  switchRoleView(viewRole) {
    this.activeRoleView = viewRole;
    document.getElementById('section-role-superadmin').style.display = (viewRole === 'SUPER_ADMIN') ? 'block' : 'none';
    document.getElementById('section-role-manager').style.display = (viewRole === 'MANAGER') ? 'block' : 'none';
    document.getElementById('section-role-user').style.display = (viewRole === 'USER') ? 'block' : 'none';

    document.getElementById('btn-view-admin').className = (viewRole === 'SUPER_ADMIN') ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    document.getElementById('btn-view-manager').className = (viewRole === 'MANAGER') ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    document.getElementById('btn-view-user').className = (viewRole === 'USER') ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
  },

  /**
   * 1. RENDER DASHBOARD SUPER ADMIN
   */
  renderSuperAdminSection(sa) {
    if (!sa) return;
    document.getElementById('sa-total-users').textContent = sa.totalAccounts || 0;
    document.getElementById('sa-active-users').textContent = `${sa.activeAccounts || 0} đang hoạt động`;
    document.getElementById('sa-total-tasks').textContent = sa.totalTasks || 0;
    document.getElementById('sa-completed-tasks').textContent = sa.completedTasks || 0;
    document.getElementById('sa-inprogress-tasks').textContent = sa.inProgressTasks || 0;
    document.getElementById('sa-overdue-tasks').textContent = sa.overdueTasks || 0;
    document.getElementById('sa-duesoon-tasks').textContent = sa.dueSoonTasks || 0;
    document.getElementById('sa-recurring-count').textContent = sa.recurringSeriesCount || 0;

    document.getElementById('sa-zalo-status').innerHTML = `
      <div>Thành công: <strong style="color:var(--success);">${sa.zaloStats.sent}</strong></div>
      <div>Dự phòng Email: <strong>${sa.zaloStats.fallbackEmail}</strong> | Lỗi: <strong style="color:var(--danger);">${sa.zaloStats.failed}</strong></div>
    `;

    document.getElementById('sa-cal-status').innerHTML = `
      <div>Đã đồng bộ: <strong style="color:var(--blue-600);">${sa.calendarStats.synced}</strong> sự kiện</div>
      <div>Lỗi đồng bộ: <strong style="color:var(--danger);">${sa.calendarStats.error}</strong></div>
    `;

    const tbodyGrp = document.getElementById('tbody-sa-groups');
    const grpList = sa.groupStatsTable || [];
    tbodyGrp.innerHTML = grpList.map(g => `
      <tr>
        <td><span class="role-badge role-SUPER_ADMIN">${App.escapeHtml(g.Group_Code)}</span></td>
        <td><strong>${App.escapeHtml(g.Group_Name)}</strong></td>
        <td><strong>${g.Total_Tasks}</strong></td>
        <td style="color:var(--success);font-weight:700;">${g.Completed_Tasks}</td>
        <td style="color:var(--blue-600);font-weight:700;">${g.In_Progress_Tasks}</td>
        <td style="color:var(--danger);font-weight:700;">${g.Overdue_Tasks}</td>
        <td>${TaskUI.renderProgressBar(g.Avg_Progress)}</td>
        <td><strong>${g.Completion_Rate}%</strong></td>
      </tr>
    `).join('');
  },

  /**
   * 2. RENDER DASHBOARD MANAGER
   */
  renderManagerSection(mg) {
    if (!mg) return;
    document.getElementById('mg-assigned').textContent = mg.assignedCount || 0;
    document.getElementById('mg-inprogress').textContent = mg.inProgressCount || 0;
    document.getElementById('mg-completed').textContent = mg.completedCount || 0;
    document.getElementById('mg-overdue').textContent = mg.overdueCount || 0;
    document.getElementById('mg-waiting-confirm').textContent = mg.waitingConfirmCount || 0;
    document.getElementById('mg-need-remind').textContent = mg.needRemindCount || 0;

    const tbodyConfirm = document.getElementById('tbody-mg-confirm');
    const confirmList = mg.tasksWaitingConfirmList || [];
    if (confirmList.length === 0) {
      tbodyConfirm.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:16px;color:#64748b;">Không có nhiệm vụ nào đang chờ xác nhận.</td></tr>';
    } else {
      tbodyConfirm.innerHTML = confirmList.map(t => `
        <tr>
          <td class="task-col-main">
            <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-title-main">
              ${App.escapeHtml(t.Title)}
            </a>
            <div class="task-sub-meta">
              <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-code-tag">${App.escapeHtml(t.Task_ID)}</a>
              ${t.Task_Category ? TaskUI.renderCategoryBadge(t.Task_Category) : ''}
            </div>
          </td>
          <td><strong>${App.escapeHtml(t.Primary_Assignee_Name)}</strong></td>
          <td>${TaskUI.renderProgressBar(t.Progress)}</td>
          <td style="white-space:nowrap;text-align:right;">
            <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="btn btn-primary btn-sm">✅ Duyệt</a>
          </td>
        </tr>
      `).join('');
    }

    const tbodyRemind = document.getElementById('tbody-mg-remind');
    const remindList = mg.tasksNeedRemindList || [];
    if (remindList.length === 0) {
      tbodyRemind.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:16px;color:#64748b;">Tất cả nhiệm vụ đang bám sát tiến độ.</td></tr>';
    } else {
      tbodyRemind.innerHTML = remindList.map(t => `
        <tr>
          <td class="task-col-main">
            <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-title-main">
              ${App.escapeHtml(t.Title)}
            </a>
            <div class="task-sub-meta">
              <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-code-tag">${App.escapeHtml(t.Task_ID)}</a>
              <span style="color:var(--danger);font-weight:600;">Hạn: ${TaskUI.formatVnDate(t.Due_Date, t.Due_Time)}</span>
            </div>
          </td>
          <td><strong>${App.escapeHtml(t.Primary_Assignee_Name)}</strong></td>
          <td>${TaskUI.renderStatusBadge(t.Status)}</td>
          <td style="white-space:nowrap;text-align:right;">
            <button class="btn btn-outline btn-sm" onclick="DashboardController.quickRemindZalo('${App.escapeHtml(t.Task_ID)}')">📢 Nhắc Zalo</button>
          </td>
        </tr>
      `).join('');
    }

    const tbodyStaff = document.getElementById('tbody-mg-staff');
    const staffList = mg.staffProgressTable || [];
    tbodyStaff.innerHTML = staffList.map(s => `
      <tr>
        <td><strong>${App.escapeHtml(s.Full_Name)}</strong><br><small style="color:var(--slate-500);">${App.escapeHtml(s.Position)}</small></td>
        <td>${App.escapeHtml(s.Group_Name)}</td>
        <td><strong>${s.Total_Assigned}</strong></td>
        <td style="color:var(--blue-600);font-weight:700;">${s.In_Progress}</td>
        <td style="color:var(--success);font-weight:700;">${s.Completed}</td>
        <td style="color:var(--danger);font-weight:700;">${s.Overdue}</td>
        <td>${TaskUI.renderProgressBar(s.Avg_Progress)}</td>
        <td><strong>${s.Avg_Score !== null ? s.Avg_Score + '/100' : '---'}</strong></td>
      </tr>
    `).join('');
  },

  /**
   * 3. RENDER DASHBOARD USER (Kèm huy hiệu tiến độ Cha-Con [REF:...] cho nhiệm vụ chỉ đạo)
   */
  renderUserSection(us) {
    if (!us) return;
    document.getElementById('us-personal').textContent = us.personalCount || 0;
    document.getElementById('us-assigned').textContent = us.assignedCount || 0;
    document.getElementById('us-duesoon').textContent = us.dueSoonCount || 0;
    document.getElementById('us-overdue').textContent = us.overdueCount || 0;
    document.getElementById('us-inprogress').textContent = us.inProgressCount || 0;
    document.getElementById('us-completed').textContent = us.completedCount || 0;
    document.getElementById('us-avg-progress').textContent = `${us.personalProgressRate || 0}%`;

    const tbodyMyTasks = document.getElementById('tbody-us-tasks');
    const myTasks = us.myActiveTasksList || [];
    if (myTasks.length === 0) {
      tbodyMyTasks.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:18px;color:#64748b;">Bạn không có công việc nào đang tồn đọng.</td></tr>';
    } else {
      tbodyMyTasks.innerHTML = myTasks.map(t => `
        <tr>
          <td class="task-col-main">
            <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-title-main">
              ${App.escapeHtml(t.Title)}
            </a>
            <div class="task-sub-meta">
              <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="task-code-tag">
                ${App.escapeHtml(t.Task_ID)}
              </a>
              ${TaskUI.renderCategoryBadge(t.Task_Category)}
              ${this.renderRefBadgeForTask(t)}
            </div>
          </td>
          <td style="white-space:nowrap;color:var(--slate-700);font-weight:500;">
            ${TaskUI.formatVnDate(t.Due_Date, t.Due_Time)}
          </td>
          <td>${TaskUI.renderProgressBar(t.Progress)}</td>
          <td style="white-space:nowrap;text-align:right;">
            <a href="${App.getRootPrefix()}pages/task-detail.html?id=${encodeURIComponent(t.Task_ID)}" class="btn btn-primary btn-sm">Cập nhật / Báo cáo</a>
          </td>
        </tr>
      `).join('');
    }

    const boxNotifs = document.getElementById('box-us-notifications');
    const notifs = us.myRecentNotifications || [];
    if (notifs.length === 0) {
      boxNotifs.innerHTML = '<p style="color:#94a3b8;font-size:13px;">Chưa có thông báo mới.</p>';
    } else {
      boxNotifs.innerHTML = notifs.map(n => `
        <div style="padding:8px 0;border-bottom:1px solid var(--slate-100);font-size:13px;">
          <div style="font-weight:700;color:var(--navy-800);">${App.escapeHtml(n.Title)}</div>
          <div style="font-size:12px;color:var(--slate-500);">${App.escapeHtml(n.Created_At)} — Kênh: ${App.escapeHtml(n.Channel)}</div>
        </div>
      `).join('');
    }
  },

  /**
   * 4. VẼ 6 BIỂU ĐỒ THỐNG KÊ CHART.JS LẤY TỪ DỮ LIỆU THỰC TẾ
   */
  destroyChart(key) {
    if (this.chartInstances[key]) {
      this.chartInstances[key].destroy();
      delete this.chartInstances[key];
    }
  },

  switchChartTab(chartKey) {
    document.querySelectorAll('.ui-chart-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-chart-tab') === chartKey);
    });
    document.querySelectorAll('.ui-chart-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'chart-panel-' + chartKey);
    });
    if (this.chartInstances[chartKey]) {
      setTimeout(() => {
        if (this.chartInstances[chartKey]) this.chartInstances[chartKey].resize();
      }, 20);
    }
  },

  renderAllSixCharts(charts) {
    if (!charts || typeof Chart === 'undefined') return;

    this.destroyChart('c1');
    const ctx1 = document.getElementById('chart-completion-rate');
    if (ctx1 && charts.completionRateChart) {
      this.chartInstances['c1'] = new Chart(ctx1, {
        type: 'doughnut',
        data: {
          labels: charts.completionRateChart.labels,
          datasets: [{
            data: charts.completionRateChart.data,
            backgroundColor: ['#15803d', '#2563eb', '#64748b', '#b91c1c', '#cbd5e1']
          }]
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
      });
    }

    this.destroyChart('c2');
    const ctx2 = document.getElementById('chart-status-dist');
    if (ctx2 && charts.statusDistributionChart) {
      this.chartInstances['c2'] = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: charts.statusDistributionChart.labels,
          datasets: [{
            label: 'Số lượng nhiệm vụ',
            data: charts.statusDistributionChart.data,
            backgroundColor: '#1d4ed8',
            borderRadius: 5
          }]
        },
        options: { responsive: true, plugins: { legend: { display: false } } }
      });
    }

    this.destroyChart('c3');
    const ctx3 = document.getElementById('chart-timeline-trend');
    if (ctx3 && charts.timelineTrendChart) {
      this.chartInstances['c3'] = new Chart(ctx3, {
        type: 'line',
        data: {
          labels: charts.timelineTrendChart.labels,
          datasets: [
            {
              label: 'Giao mới / Tạo mới',
              data: charts.timelineTrendChart.createdSeries,
              borderColor: '#2563eb',
              backgroundColor: 'rgba(37,99,235,0.1)',
              tension: 0.3,
              fill: true
            },
            {
              label: 'Đã hoàn thành',
              data: charts.timelineTrendChart.completedSeries,
              borderColor: '#15803d',
              backgroundColor: 'rgba(21,128,61,0.1)',
              tension: 0.3,
              fill: true
            }
          ]
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
      });
    }

    this.destroyChart('c4');
    const ctx4 = document.getElementById('chart-group-compare');
    if (ctx4 && charts.groupComparisonChart) {
      this.chartInstances['c4'] = new Chart(ctx4, {
        type: 'bar',
        data: {
          labels: charts.groupComparisonChart.labels,
          datasets: [
            { label: 'Tổng số việc', data: charts.groupComparisonChart.totalSeries, backgroundColor: '#0f2942' },
            { label: 'Đã hoàn thành', data: charts.groupComparisonChart.completedSeries, backgroundColor: '#15803d' },
            { label: 'Tiến độ TB (%)', data: charts.groupComparisonChart.avgProgressSeries, backgroundColor: '#3b82f6' }
          ]
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
      });
    }

    this.destroyChart('c5');
    const ctx5 = document.getElementById('chart-overdue');
    if (ctx5 && charts.overdueChart) {
      this.chartInstances['c5'] = new Chart(ctx5, {
        type: 'bar',
        data: {
          labels: charts.overdueChart.labels,
          datasets: [
            { label: 'Nhiệm vụ Quá hạn', data: charts.overdueChart.overdueSeries, backgroundColor: '#b91c1c' },
            { label: 'Đang thực hiện', data: charts.overdueChart.inProgressSeries, backgroundColor: '#f59e0b' }
          ]
        },
        options: { indexAxis: 'y', responsive: true, plugins: { legend: { position: 'bottom' } } }
      });
    }

    this.destroyChart('c6');
    const ctx6 = document.getElementById('chart-monthly-perf');
    if (ctx6 && charts.monthlyPerformanceChart) {
      this.chartInstances['c6'] = new Chart(ctx6, {
        type: 'bar',
        data: {
          labels: charts.monthlyPerformanceChart.labels,
          datasets: [
            {
              type: 'bar',
              label: 'Tổng nhiệm vụ tháng',
              data: charts.monthlyPerformanceChart.totalTasks,
              backgroundColor: '#93c5fd'
            },
            {
              type: 'bar',
              label: 'Hoàn thành trong tháng',
              data: charts.monthlyPerformanceChart.completedTasks,
              backgroundColor: '#1d4ed8'
            },
            {
              type: 'line',
              label: 'Điểm đánh giá TB',
              data: charts.monthlyPerformanceChart.avgScores,
              borderColor: '#15803d',
              borderWidth: 2,
              tension: 0.2
            }
          ]
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
      });
    }
  },

  async quickRemindZalo(taskId) {
    const note = await App.promptModal(
      'Nhập lời nhắc gửi qua Zalo Bot cho cán bộ:',
      'Đề nghị đồng chí khẩn trương cập nhật tiến độ và gửi báo cáo kết quả.',
      { title: 'Nhắc tiến độ qua Zalo Bot', confirmText: 'Gửi nhắc việc', multiline: true }
    );
    if (!note) return;
    const res = await ApiClient.call('reports.requestUpdate', { taskId, note });
    App.toast(res.message, res.success ? 'success' : 'error');
  },

  /**
   * 5. XUẤT BÁO CÁO RA TỆP EXCEL (.XLSX) HOẶC PDF (.PDF) TẢI VỀ TRỰC TIẾP & LƯU DRIVE
   */
  async executeExportReport(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-do-export');
    btn.disabled = true;
    btn.textContent = 'Đang kết xuất tệp báo cáo trên Google Drive...';

    try {
      const monthVal = document.getElementById('exp-month').value || '';
      const payload = {
        reportType: document.getElementById('exp-report-type').value,
        format: document.getElementById('exp-format').value,
        groupId: document.getElementById('exp-group-id').value,
        assigneeId: document.getElementById('exp-assignee-id')?.value || 'ALL',
        statusFilter: document.getElementById('exp-status')?.value || 'ALL',
        sortBy: document.getElementById('exp-sort-by')?.value || 'NEWEST',
        dateFrom: document.getElementById('exp-date-from')?.value || '',
        dateTo: document.getElementById('exp-date-to')?.value || '',
        periodMonth: monthVal,
        periodYear: (monthVal ? monthVal.slice(0, 4) : (document.getElementById('exp-year')?.value || String(new Date().getFullYear())))
      };

      const res = await ApiClient.call('dashboard.exportReport', payload);
      if (!res.success) {
        App.toast(res.message, 'error');
        return;
      }

      App.toast(res.message);
      const d = res.data;

      if (d.base64Data) {
        const byteCharacters = atob(d.base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: d.mimeType });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = d.fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }

      document.getElementById('exp-result-box').innerHTML = `
        <div style="padding:12px;background:#dcfce7;color:#166534;border-radius:8px;margin-top:12px;font-size:13px;">
          ✅ Đã tạo và tải xuống tệp: <strong>${App.escapeHtml(d.fileName)}</strong> (${d.rowsCount} dòng dữ liệu) —
          <a href="${App.escapeHtml(d.fileUrl)}" target="_blank" style="color:#15803d;font-weight:700;">Mở xem trên Google Drive →</a>
        </div>
      `;
    } catch (err) {
      App.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '📥 Kết xuất & Tải Báo cáo Ngay';
    }
  },

  renderWorkloadHeatmap(list) {
    const box = document.getElementById('box-workload-heatmap');
    const badge = document.getElementById('hm-overload-badge');
    if (!box) return;
    if (!list || !list.length) {
      box.innerHTML = '<div style="padding:16px;text-align:center;color:var(--slate-500);font-size:13px;">Chưa có dữ liệu phân bổ tải công việc.</div>';
      return;
    }
    const overloadCnt = list.filter(x => x.Level === 'OVERLOAD').length;
    if (badge) {
      if (overloadCnt > 0) {
        badge.className = 'status-badge status-LOCKED';
        badge.textContent = `🔴 ${overloadCnt} quá tải`;
      } else {
        badge.className = 'status-badge status-ACTIVE';
        badge.textContent = '🟢 Phân bổ cân bằng';
      }
    }
    const maxScore = Math.max(10, ...list.map(x => Number(x.Load_Score) || 0));
    box.innerHTML = list.slice(0, 12).map(h => {
      const pct = Math.min(100, Math.round(((Number(h.Load_Score) || 0) / maxScore) * 100));
      const barColor = h.Level === 'OVERLOAD' ? '#dc2626' : (h.Level === 'MEDIUM' ? '#d97706' : '#16a34a');
      const lvLabel = h.Level === 'OVERLOAD' ? '🔴 Quá tải' : (h.Level === 'MEDIUM' ? '🟡 Trung bình' : '🟢 Nhẹ tải');
      const absTag = h.Active_Absence
        ? `<span style="background:#fef3c7;color:#92400e;font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;margin-left:6px;">🗓️ Vắng: ${App.escapeHtml(h.Active_Absence.reason)}</span>`
        : '';
      return `
        <div style="padding:8px 10px;border-bottom:1px solid var(--slate-100);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <div>
              <strong style="color:var(--navy-800);font-size:13.5px;">${App.escapeHtml(h.Full_Name)}</strong>
              <span style="font-size:11.5px;color:var(--slate-500);margin-left:4px;">(${App.escapeHtml(h.Group_Name || '')})</span>
              ${absTag}
            </div>
            <div style="font-size:12px;font-weight:700;color:${barColor};">${lvLabel}</div>
          </div>
          <div style="height:8px;background:var(--slate-100);border-radius:6px;overflow:hidden;margin-bottom:4px;">
            <div style="height:100%;width:${Math.max(6, pct)}%;background:${barColor};border-radius:6px;transition:width .3s;"></div>
          </div>
          <div style="display:flex;gap:12px;font-size:11.5px;color:var(--slate-600);flex-wrap:wrap;">
            <span>Đang mở: <strong>${h.Active_Tasks}</strong></span>
            <span style="color:${h.Overdue > 0 ? '#dc2626' : 'inherit'};">Quá hạn: <strong>${h.Overdue}</strong></span>
            <span>Khẩn/Cao: <strong>${h.High_Priority ?? h.Urgent_High ?? 0}</strong></span>
            <span>Sắp hạn 48h: <strong>${h.Due_Soon ?? h.Due_Soon_48h ?? 0}</strong></span>
          </div>
        </div>
      `;
    }).join('');
  },

  renderUrgentAndAbsences(broadcasts, absences) {
    const box = document.getElementById('box-urgent-and-absences');
    const badge = document.getElementById('db-badge-urgent');
    const myId = App.currentUser && App.currentUser.User_ID;
    const isCmd = App.currentUser && ['SUPER_ADMIN', 'MANAGER'].includes(App.currentUser.Role);
    const pendingForMe = (broadcasts || []).filter(b => !b.myAcked && (b.unackedList || []).some(u => u.userId === myId));

    if (badge) {
      const cnt = isCmd ? (broadcasts[0] ? broadcasts[0].unackedCount : 0) : pendingForMe.length;
      badge.textContent = cnt;
      badge.style.display = cnt > 0 ? 'inline-block' : 'none';
    }
    if (!box) return;

    const parts = [];
    if (absences && absences.length) {
      parts.push(`
        <div style="padding:8px 10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;margin-bottom:10px;">
          <div style="font-weight:700;color:#92400e;font-size:12.5px;margin-bottom:4px;">🗓️ Đang công tác / vắng mặt hôm nay (${absences.length})</div>
          ${absences.map(a => `<div style="font-size:12.5px;color:#78350f;">• <strong>${App.escapeHtml(a.fullName)}</strong>: ${App.escapeHtml(a.reason)} (${App.escapeHtml(a.fromDate)} → ${App.escapeHtml(a.toDate)})</div>`).join('')}
        </div>
      `);
    } else {
      parts.push('<div style="padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;margin-bottom:10px;font-size:12.5px;color:#166534;">✅ Hôm nay 100% quân số có mặt, không có cán bộ báo vắng.</div>');
    }

    if (!broadcasts || !broadcasts.length) {
      parts.push('<div style="padding:12px;text-align:center;color:var(--slate-500);font-size:13px;">Chưa có thông báo khẩn nào.</div>');
    } else {
      broadcasts.slice(0, 3).forEach(b => {
        const pct = b.totalTargets ? Math.round((b.ackedCount / b.totalTargets) * 100) : 100;
        parts.push(`
          <div style="padding:10px 12px;border:1px solid #fecaca;background:#fff5f5;border-radius:8px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="color:#991b1b;font-size:13px;">🚨 [${App.escapeHtml(b.code)}] ${App.escapeHtml(b.title)}</strong>
              <span style="font-size:11.5px;font-weight:700;color:${b.unackedCount === 0 ? '#15803d' : '#b91c1c'};">✅ ${b.ackedCount}/${b.totalTargets} (${pct}%)</span>
            </div>
            <div style="font-size:12.5px;color:var(--slate-800);margin:4px 0;">${App.escapeHtml(b.content)}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">
              <small style="color:var(--slate-500);">${App.escapeHtml(b.senderName)} • ${App.escapeHtml(String(b.createdAt || '').slice(0, 16))}</small>
              <div style="display:flex;gap:6px;">
                ${!b.myAcked ? `<button type="button" class="btn btn-primary btn-sm" onclick="DashboardController.ackUrgent('${App.escapeHtml(b.code)}')">✅ Xác nhận đã đọc</button>` : '<span style="font-size:11.5px;color:#15803d;font-weight:700;">✓ Bạn đã xác nhận</span>'}
                ${isCmd && b.unackedCount > 0 ? `<button type="button" class="btn btn-outline btn-sm" onclick="DashboardController.remindUnacked('${App.escapeHtml(b.code)}')">🔔 Nhắc ${b.unackedCount} người</button>` : ''}
              </div>
            </div>
          </div>
        `);
      });
    }
    box.innerHTML = parts.join('');
  },

  async openUrgentModal() {
    const modal = document.getElementById('modal-urgent-broadcast');
    if (!modal) return;
    const isCmd = App.currentUser && ['SUPER_ADMIN', 'MANAGER'].includes(App.currentUser.Role);
    const wrap = document.getElementById('urgent-compose-wrap');
    if (wrap) wrap.style.display = isCmd ? 'block' : 'none';
    modal.classList.add('open');

    const form = document.getElementById('form-urgent-broadcast');
    if (form && !form._boundUrgent) {
      form._boundUrgent = true;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-send-urgent');
        btn.disabled = true;
        btn.textContent = 'Đang phát qua Zalo Bot...';
        try {
          const res = await ApiClient.call('urgent.send', {
            title: document.getElementById('urg-title').value.trim(),
            content: document.getElementById('urg-content').value.trim(),
            groupId: document.getElementById('urg-group-id').value
          });
          App.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            document.getElementById('urg-content').value = '';
            await this.loadUrgentModalList();
            this.refreshDashboard();
          }
        } catch (err) {
          App.toast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '🚨 Phát Thông báo Khẩn qua Zalo Bot';
        }
      });
    }
    await this.loadUrgentModalList();
  },

  async loadUrgentModalList() {
    const cont = document.getElementById('urgent-list-container');
    if (!cont) return;
    cont.innerHTML = '<div style="padding:14px;text-align:center;color:var(--slate-500);">Đang tải danh sách điểm danh...</div>';
    const res = await ApiClient.call('urgent.list', {});
    if (!res.success) {
      cont.innerHTML = `<div style="color:var(--danger);padding:12px;">${App.escapeHtml(res.message)}</div>`;
      return;
    }
    const list = res.data.broadcasts || [];
    const isCmd = App.currentUser && ['SUPER_ADMIN', 'MANAGER'].includes(App.currentUser.Role);
    if (!list.length) {
      cont.innerHTML = '<div style="padding:18px;text-align:center;color:var(--slate-500);">Chưa có thông báo khẩn nào được phát.</div>';
      return;
    }
    cont.innerHTML = list.map(b => `
      <div style="border:1px solid var(--slate-200);border-radius:10px;padding:12px 14px;margin-bottom:10px;background:var(--white);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <strong style="color:#991b1b;">🚨 [${App.escapeHtml(b.code)}] ${App.escapeHtml(b.title)}</strong>
          <span class="status-badge ${b.unackedCount === 0 ? 'status-ACTIVE' : 'status-LOCKED'}">Đã xác nhận: ${b.ackedCount}/${b.totalTargets}</span>
        </div>
        <div style="font-size:13px;margin:6px 0;color:var(--slate-800);">${App.escapeHtml(b.content)}</div>
        <div style="font-size:12px;color:#15803d;margin-bottom:4px;">✅ Đã xác nhận (${b.ackedCount}): ${b.ackedList.length ? b.ackedList.map(u => App.escapeHtml(u.fullName)).join(', ') : 'Chưa có'}</div>
        ${b.unackedList.length ? `<div style="font-size:12px;color:#b91c1c;margin-bottom:8px;">⏳ Chưa xác nhận (${b.unackedCount}): ${b.unackedList.map(u => App.escapeHtml(u.fullName)).join(', ')}</div>` : '<div style="font-size:12px;color:#15803d;font-weight:700;margin-bottom:8px;">🎉 100% cán bộ đã xác nhận!</div>'}
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${!b.myAcked ? `<button type="button" class="btn btn-primary btn-sm" onclick="DashboardController.ackUrgent('${App.escapeHtml(b.code)}')">✅ Tôi đã nhận thông báo này</button>` : ''}
          ${isCmd && b.unackedCount > 0 ? `<button type="button" class="btn btn-danger btn-sm" onclick="DashboardController.remindUnacked('${App.escapeHtml(b.code)}')">🔔 Nhắc lại ${b.unackedCount} người chưa xác nhận qua Zalo</button>` : ''}
        </div>
      </div>
    `).join('');
  },

  async ackUrgent(code) {
    const res = await ApiClient.call('urgent.ack', { code });
    App.toast(res.message, res.success ? 'success' : 'error');
    if (res.success) {
      this.loadUrgentModalList();
      this.refreshDashboard();
    }
  },

  async remindUnacked(code) {
    const res = await ApiClient.call('urgent.remindUnacked', { code });
    App.toast(res.message, res.success ? 'success' : 'error');
  },

  openTvKiosk() {
    const ov = document.getElementById('tv-kiosk-overlay');
    if (!ov) return;
    this._tvKioskActive = true;
    ov.style.display = 'block';
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    this.renderTvKioskContent();
    this._updateTvClock();
    clearInterval(this._tvClockTimer);
    clearInterval(this._tvRefreshTimer);
    this._tvClockTimer = setInterval(() => this._updateTvClock(), 1000);
    this._tvRefreshTimer = setInterval(() => this.refreshDashboard(), 60000);
  },

  closeTvKiosk() {
    this._tvKioskActive = false;
    const ov = document.getElementById('tv-kiosk-overlay');
    if (ov) ov.style.display = 'none';
    clearInterval(this._tvClockTimer);
    clearInterval(this._tvRefreshTimer);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  },

  _updateTvClock() {
    const now = new Date();
    const clk = document.getElementById('tv-kiosk-clock');
    const dt = document.getElementById('tv-kiosk-date');
    if (clk) clk.textContent = now.toLocaleTimeString('vi-VN', { hour12: false });
    if (dt) dt.textContent = now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  },

  renderTvKioskContent() {
    const body = document.getElementById('tv-kiosk-body');
    if (!body || !this.rawData) return;
    const sa = this.rawData.superAdmin || {};
    const mg = this.rawData.manager || {};
    const heat = this.rawData.workloadHeatmap || [];
    const abs = this.rawData.activeAbsences || [];
    const urg = (this.rawData.urgentBroadcasts || [])[0];
    const total = sa.totalTasks || mg.assignedCount || 0;
    const done = sa.completedTasks || mg.completedCount || 0;
    const rate = total ? Math.round((done / total) * 100) : 0;
    const overdue = sa.overdueTasks !== undefined ? sa.overdueTasks : (mg.overdueCount || 0);
    const wait = mg.waitingConfirmCount || 0;
    const remindList = (mg.tasksNeedRemindList || []).slice(0, 8);

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:18px;">
        <div style="background:#13233d;border-left:5px solid #38bdf8;border-radius:12px;padding:18px;">
          <div style="font-size:13px;color:#94a3b8;text-transform:uppercase;">Tổng số Công việc</div>
          <div style="font-size:40px;font-weight:800;color:#fff;">${total}</div>
        </div>
        <div style="background:#13233d;border-left:5px solid #22c55e;border-radius:12px;padding:18px;">
          <div style="font-size:13px;color:#94a3b8;text-transform:uppercase;">Hoàn thành</div>
          <div style="font-size:40px;font-weight:800;color:#4ade80;">${done} <span style="font-size:20px;">(${rate}%)</span></div>
        </div>
        <div style="background:#13233d;border-left:5px solid #ef4444;border-radius:12px;padding:18px;">
          <div style="font-size:13px;color:#94a3b8;text-transform:uppercase;">Nhiệm vụ Quá hạn</div>
          <div style="font-size:40px;font-weight:800;color:#f87171;">${overdue}</div>
        </div>
        <div style="background:#13233d;border-left:5px solid #f59e0b;border-radius:12px;padding:18px;">
          <div style="font-size:13px;color:#94a3b8;text-transform:uppercase;">Chờ Duyệt / Xác nhận</div>
          <div style="font-size:40px;font-weight:800;color:#fbbf24;">${wait}</div>
        </div>
      </div>
      ${urg ? `
        <div style="background:#450a0a;border:1px solid #ef4444;border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <div style="font-weight:800;color:#fca5a5;font-size:15px;">🚨 THÔNG BÁO KHẨN [${App.escapeHtml(urg.code)}]: ${App.escapeHtml(urg.title)}</div>
            <div style="color:#fee2e2;font-size:14px;margin-top:2px;">${App.escapeHtml(urg.content)}</div>
          </div>
          <div style="font-size:16px;font-weight:800;color:#4ade80;">✅ Đã xác nhận: ${urg.ackedCount}/${urg.totalTargets}</div>
        </div>
      ` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:18px;">
        <div style="background:#13233d;border-radius:12px;padding:18px;">
          <div style="font-size:16px;font-weight:800;color:#38bdf8;margin-bottom:12px;">🔥 BẢN ĐỒ TẢI CÔNG VIỆC CÁN BỘ</div>
          ${heat.slice(0, 8).map(h => {
            const c = h.Level === 'OVERLOAD' ? '#ef4444' : (h.Level === 'MEDIUM' ? '#f59e0b' : '#22c55e');
            return `
              <div style="padding:8px 0;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <strong style="font-size:15px;color:#fff;">${App.escapeHtml(h.Full_Name)}</strong>
                  <span style="font-size:12px;color:#94a3b8;margin-left:6px;">${App.escapeHtml(h.Group_Name || '')}</span>
                  ${h.Active_Absence ? `<span style="background:#78350f;color:#fde68a;font-size:11px;padding:1px 6px;border-radius:6px;margin-left:6px;">Vắng</span>` : ''}
                </div>
                <div style="font-size:14px;font-weight:700;color:${c};">${h.Active_Tasks} việc mở • ${h.Overdue} quá hạn</div>
              </div>
            `;
          }).join('') || '<div style="color:#94a3b8;">Chưa có dữ liệu.</div>'}
        </div>
        <div style="background:#13233d;border-radius:12px;padding:18px;">
          <div style="font-size:16px;font-weight:800;color:#f87171;margin-bottom:12px;">🔴 VIỆC CẦN ĐÔN ĐỐC / QUÁ HẠN</div>
          ${remindList.map(t => `
            <div style="padding:8px 0;border-bottom:1px solid #1e3a5f;">
              <div style="font-size:14.5px;font-weight:700;color:#fff;">[${App.escapeHtml(t.Task_ID)}] ${App.escapeHtml(t.Title)}</div>
              <div style="font-size:12.5px;color:#cbd5e1;margin-top:2px;">👤 ${App.escapeHtml(t.Primary_Assignee_Name)} • Hạn: <strong style="color:#fca5a5;">${TaskUI.formatVnDate(t.Due_Date, t.Due_Time)}</strong> • ${t.Progress || 0}%</div>
            </div>
          `).join('') || '<div style="color:#4ade80;font-size:15px;padding:14px 0;">✅ Không có nhiệm vụ nào quá hạn cần đôn đốc!</div>'}
          <div style="margin-top:16px;padding-top:12px;border-top:1px solid #1e3a5f;">
            <div style="font-size:14px;font-weight:800;color:#fbbf24;margin-bottom:6px;">🗓️ VẮNG MẶT / CÔNG TÁC HÔM NAY (${abs.length})</div>
            ${abs.map(a => `<div style="font-size:13px;color:#fde68a;">• ${App.escapeHtml(a.fullName)}: ${App.escapeHtml(a.reason)} (đến ${App.escapeHtml(a.toDate)})</div>`).join('') || '<div style="font-size:13px;color:#94a3b8;">100% quân số có mặt.</div>'}
          </div>
        </div>
      </div>
    `;
  }
};

window.DashboardController = DashboardController;
