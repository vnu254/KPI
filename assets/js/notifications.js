/**
 * TỆP: assets/js/notifications.js
 * CHỨC NĂNG: Điều khiển hiển thị Trung tâm Thông báo, Lịch sử gửi Zalo Bot / Gmail,
 *            Kích hoạt quét nhắc việc tức thì và Thử gửi lại tin nhắn lỗi.
 */

const NotificationsController = {
  TYPE_LABELS: {
    TASK_NEW:              'Giao nhiệm vụ mới',
    TASK_GROUP_NEW:        'Nhiệm vụ nhóm / Phối hợp',
    TASK_ACCEPTED:         'Cán bộ đã tiếp nhận việc',
    TASK_PROGRESS_UPDATED: 'Cập nhật tiến độ / Chuyển thẻ Kanban',
    TASK_UPDATED:          'Cập nhật nhiệm vụ',
    TASK_EXTENDED:    'Gia hạn nhiệm vụ',
    TASK_CANCELLED:   'Hủy nhiệm vụ',
    REMIND_DEADLINE:  'Nhắc việc sắp đến hạn',
    REMIND_REPORT:    'Báo cáo tiến độ mới',
    TASK_OVERDUE:          'Cảnh báo quá hạn (Người thực hiện)',
    TASK_OVERDUE_ASSIGNER: 'Việc đã giao bị quá hạn (Người giao)',
    DAILY_BRIEFING:        'Bản tin Giao ban sáng',
    WEEKLY_SUMMARY:        'Tổng kết công việc tuần',
    REQUEST_PROGRESS: 'Yêu cầu báo cáo tiến độ',
    REPORT_APPROVED:  'Xác nhận hoàn thành',
    REPORT_REJECTED:  'Yêu cầu bổ sung / Làm lại',
    NEW_COMMENT:        'Trao đổi mới',
    TASK_TRANSFERRED:   'Chuyển giao nhiệm vụ',
    EXTENSION_REQUEST:  'Đề nghị gia hạn',
    EXTENSION_APPROVED: 'Phê duyệt gia hạn',
    EXTENSION_REJECTED: 'Từ chối gia hạn',
    URGENT_BROADCAST:   'Thông báo khẩn toàn đơn vị',
    URGENT_ACK_REPORT:  'Xác nhận đã đọc thông báo khẩn',
    DAILY_CHECKIN:      'Điểm danh / Giao ban sáng',
    SYSTEM_WAKE:        'Hệ thống khởi động sẵn sàng',
    SYSTEM_SLEEP:       'Hệ thống tạm nghỉ theo lịch',
    TEST_BOT:           'Kiểm thử Zalo Bot',
    TEST_EMAIL:         'Kiểm thử Gmail'
  },

  renderChannelBadge(channel) {
    if (channel === 'ZALO_BOT') {
      return '<span class="status-badge" style="background:#dbeafe;color:#1d4ed8;">💬 Zalo Bot</span>';
    }
    if (channel === 'FALLBACK_EMAIL') {
      return '<span class="status-badge" style="background:#fef3c7;color:#b45309;">📧 Gmail Dự phòng</span>';
    }
    if (channel === 'GMAIL') {
      return '<span class="status-badge" style="background:#e0f2fe;color:#0369a1;">📧 Gmail</span>';
    }
    return `<span class="status-badge" style="background:#e0f2fe;color:#0369a1;">📧 ${App.escapeHtml(channel)}</span>`;
  },

  renderSendStatusBadge(status) {
    if (status === 'SENT') {
      return '<span class="status-badge status-ACTIVE">✅ Đã gửi</span>';
    }
    if (status === 'FALLBACK_SENT') {
      return '<span class="status-badge status-ACTIVE">✅ Đã gửi (Dự phòng Email)</span>';
    }
    if (status === 'FAILED') {
      return '<span class="status-badge status-LOCKED">❌ Thất bại</span>';
    }
    return `<span class="status-badge">${App.escapeHtml(status)}</span>`;
  },

  humanizeMessageText(text) {
    const map = {
      OVERDUE: 'Quá hạn',
      IN_PROGRESS: 'Đang thực hiện',
      PENDING: 'Chưa tiếp nhận',
      ACCEPTED: 'Đã tiếp nhận',
      WAITING_REPORT: 'Chờ báo cáo',
      REPORTED: 'Đã báo cáo',
      WAITING_CONFIRM: 'Chờ xác nhận',
      COMPLETED: 'Hoàn thành',
      PAUSED: 'Tạm dừng',
      CANCELLED: 'Đã hủy',
      URGENT: 'Khẩn cấp',
      HIGH: 'Cao',
      MEDIUM: 'Trung bình',
      LOW: 'Thấp',
      SUPER_ADMIN: 'Quản trị viên',
      MANAGER: 'Quản lý / Chỉ huy',
      USER: 'Cán bộ'
    };
    return String(text || '').replace(/\b(OVERDUE|IN_PROGRESS|PENDING|ACCEPTED|WAITING_REPORT|REPORTED|WAITING_CONFIRM|COMPLETED|PAUSED|CANCELLED|URGENT|HIGH|MEDIUM|LOW|SUPER_ADMIN|MANAGER|USER)\b/g, m => map[m] || m);
  },

  async loadNotifications() {
    const scopeEl = document.getElementById('ntf-flt-scope');
    const payload = {
      scope: scopeEl ? scopeEl.value : 'MINE',
      channel: document.getElementById('ntf-flt-channel').value,
      sendStatus: document.getElementById('ntf-flt-status').value,
      notifyType: document.getElementById('ntf-flt-type').value,
      limit: 120
    };

    const tbodyPre = document.getElementById('tbody-notifications');
    if (typeof App.renderTableSkeleton === 'function' && tbodyPre && !tbodyPre.children.length) {
      App.renderTableSkeleton(tbodyPre, 8, 4);
    }

    const res = await ApiClient.call('notifications.list', payload);
    if (!res.success) {
      App.toast(res.message, 'error');
      return;
    }

    const list = res.data.notifications || [];
    const sum = res.data.summary || {};

    document.getElementById('ntf-st-total').textContent = sum.total || 0;
    document.getElementById('ntf-st-zalo').textContent = sum.sentZalo || 0;
    document.getElementById('ntf-st-email').textContent = sum.sentEmail || 0;
    document.getElementById('ntf-st-failed').textContent = sum.failed || 0;

    const tbody = document.getElementById('tbody-notifications');
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">Chưa có bản ghi thông báo nào.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(n => {
      const typeLabel = this.TYPE_LABELS[n.Notify_Type] || n.Notify_Type;
      const taskLink = n.Related_Task_ID
        ? `<a href="./task-detail.html?id=${encodeURIComponent(n.Related_Task_ID)}" style="font-weight:700;color:var(--blue-600);text-decoration:none;">${App.escapeHtml(n.Related_Task_ID)}</a>`
        : '---';

      return `
        <tr style="${!n.Is_Read_In_App ? 'background:var(--surface-muted);' : ''}">
          <td data-label="Mã TB / Thời gian">
            <strong>${App.escapeHtml(n.Notification_ID)}</strong>
            <div style="font-size:11px;color:var(--slate-500);">${App.escapeHtml(n.Created_At)}</div>
          </td>
          <td data-label="Phân loại & Nhiệm vụ">
            <span class="role-badge role-SUPER_ADMIN">${App.escapeHtml(typeLabel)}</span>
            <div style="margin-top:4px;">Nhiệm vụ: ${taskLink}</div>
          </td>
          <td data-label="Người nhận">
            <strong>${App.escapeHtml(n.Recipient_Name)}</strong>
            <div style="font-size:11px;color:var(--slate-500);">
              ${n.Target_Zalo_Chat_ID ? `ChatID: <code>${App.escapeHtml(n.Target_Zalo_Chat_ID)}</code>` : App.escapeHtml(n.Target_Email)}
            </div>
          </td>
          <td data-label="Nội dung">
            <div style="font-weight:700;color:var(--navy-800);">${App.escapeHtml(n.Title)}</div>
            <div style="font-size:12px;white-space:pre-wrap;color:var(--slate-700);max-width:380px;">${App.escapeHtml(this.humanizeMessageText(n.Message_Body))}</div>
          </td>
          <td data-label="Kênh gửi">${this.renderChannelBadge(n.Channel)}</td>
          <td data-label="Trạng thái">
            ${this.renderSendStatusBadge(n.Send_Status)}
            ${n.Error_Message ? `<div style="font-size:11px;color:var(--danger);margin-top:3px;">${App.escapeHtml(n.Error_Message)}</div>` : ''}
          </td>
          <td data-label="Thử lại"><small>${n.Retry_Count || 0} lần</small></td>
          <td class="mobile-card-actions" style="white-space:nowrap;">
            ${!n.Is_Read_In_App ? `<button class="btn btn-outline btn-sm" onclick="markSingleRead('${App.escapeHtml(n.Notification_ID)}')">Đã đọc</button>` : ''}
            ${n.Send_Status === 'FAILED' ? `<button class="btn btn-primary btn-sm" onclick="retrySingleNotif('${App.escapeHtml(n.Notification_ID)}')">🔄 Gửi lại</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }
};

window.NotificationsController = NotificationsController;