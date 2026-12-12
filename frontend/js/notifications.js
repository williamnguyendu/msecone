const notifState = {
  unreadCount: 0,
  latestFive: [],
  items: [],
  currentPage: 1,
  totalPages: 1
};

async function loadHeaderNotifications() {
  try {
    const res = await callAPI('getNotifications', { page: 1, pageSize: 5 });
    if (!res.success) return;

    notifState.unreadCount = res.unreadCount || 0;
    notifState.latestFive = res.latestFive || [];
    updateNotificationBadge();
    renderNotificationDropdown();
  } catch {}
}

function updateNotificationBadge() {
  const badge = document.getElementById('notif-badge');
  if (!badge) return;
  if (notifState.unreadCount > 0) {
    badge.textContent = notifState.unreadCount > 99 ? '99+' : notifState.unreadCount;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function renderNotificationDropdown() {
  const listEl = document.getElementById('notif-dropdown-list');
  if (!listEl) return;

  if (!notifState.latestFive.length) {
    listEl.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">Bạn chưa có thông báo nào.</div>';
    return;
  }

  listEl.innerHTML = notifState.latestFive.map(n => `
    <div data-id="${escapeAttr(n.MaThongBao)}" data-link="${escapeAttr(n.LinkDieuHuong || '')}" data-read="${n.DaDoc ? '1' : '0'}"
      onclick="onClickNotification(this.dataset.id, this.dataset.link, this.dataset.read === '1')"
      class="p-3.5 cursor-pointer hover:bg-sky-50/70 transition flex items-start gap-2.5 ${n.DaDoc ? 'bg-white' : 'bg-sky-50/40'}">
      <span class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.DaDoc ? 'bg-transparent' : 'bg-sky-500'}"></span>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-800 truncate">${escapeHTML(n.TieuDe)}</span>
          ${n.LoaiThongBao ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 shrink-0">${escapeHTML(n.LoaiThongBao)}</span>` : ''}
        </div>
        <div class="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">${escapeHTML(n.NoiDung)}</div>
        <div class="text-[10px] text-slate-400 mt-1"><i class="fa-regular fa-clock mr-1"></i>${escapeHTML(n.ThoiGianTao)}</div>
      </div>
    </div>
  `).join('');
}

function toggleNotificationDropdown(event) {
  event.stopPropagation();
  const dd = document.getElementById('notif-dropdown');
  const willOpen = dd.classList.contains('hidden');
  dd.classList.toggle('hidden');
  if (willOpen) loadHeaderNotifications();
}

async function onClickNotification(maTB, link, isRead) {
  document.getElementById('notif-dropdown').classList.add('hidden');

  if (!isRead) {
    callAPI('markNotificationRead', { maThongBao: maTB }).then(() => {
      loadHeaderNotifications();
      if (!document.getElementById('page-notifications').classList.contains('hidden')) {
        loadNotificationsPage(notifState.currentPage);
      }
    }).catch(() => {});
  }

  if (!link) return;
  if (link.startsWith('?') && !link.startsWith('//')) {
    const params = new URLSearchParams(link);
    const page = params.get('page');
    const code = params.get('code');
    if (page === 'leaves') {
      navigateTo('leaves');
      if (code) openLeaveDetailByCode(code);
    } else if (page === 'leave-approvals') {
      navigateTo('leave-approvals');
      if (code) openLeaveApprovalDetailByCode(code);
    } else if (page === 'payments') {
      navigateTo('payments');
      if (code) openPaymentDetailByCode(code);
    } else if (page === 'project-docs') {
      navigateTo('project-docs');
    } else if (page === 'project-progress') {
      navigateTo('project-progress');
    } else if (page) {
      navigateTo(page);
    }
  } else {
    const safeUrl = sanitizeUrl(link, false);
    if (safeUrl !== '#') {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    }
  }
}

async function markAllNotificationsRead() {
  try {
    const res = await callAPI('markAllNotificationsRead');
    if (!res.success) return;
    showToast('Đã đánh dấu đọc tất cả thông báo.', 'success');
    loadHeaderNotifications();
    if (!document.getElementById('page-notifications').classList.contains('hidden')) {
      loadNotificationsPage(notifState.currentPage);
    }
  } catch {
    showToast('Lỗi kết nối khi cập nhật thông báo.', 'error');
  }
}

async function loadNotificationsPage(page = 1) {
  const listEl = document.getElementById('notifications-page-list');
  listEl.innerHTML = renderProgressLoader('Đang tải danh sách thông báo...');

  try {
    const res = await callAPI('getNotifications', { page, pageSize: 20 });
    if (!res.success) return;

    notifState.unreadCount = res.unreadCount || 0;
    notifState.latestFive = res.latestFive || [];
    notifState.items = res.notifications || [];
    notifState.currentPage = res.pagination.currentPage;
    notifState.totalPages = res.pagination.totalPages;
    updateNotificationBadge();

    document.getElementById('notif-pagination-info').textContent =
      `Hiển thị trang ${res.pagination.currentPage} / ${res.pagination.totalPages} (Tổng ${res.pagination.totalItems} thông báo)`;
    document.getElementById('notif-pagination-current').textContent = res.pagination.currentPage;
    document.getElementById('btn-notif-prev').disabled = res.pagination.currentPage <= 1;
    document.getElementById('btn-notif-next').disabled = res.pagination.currentPage >= res.pagination.totalPages;

    if (!notifState.items.length) {
      listEl.innerHTML = '<div class="py-12 text-center text-sm text-slate-400">Bạn chưa có thông báo nào.</div>';
      return;
    }

    listEl.innerHTML = notifState.items.map(n => `
      <div data-id="${escapeAttr(n.MaThongBao)}" data-link="${escapeAttr(n.LinkDieuHuong || '')}" data-read="${n.DaDoc ? '1' : '0'}"
        onclick="onClickNotification(this.dataset.id, this.dataset.link, this.dataset.read === '1')"
        class="p-4 cursor-pointer hover:bg-sky-50/70 transition flex items-start gap-3 ${n.DaDoc ? 'bg-white' : 'bg-sky-50/40'}">
        <span class="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${n.DaDoc ? 'bg-slate-200' : 'bg-sky-500 ring-4 ring-sky-100'}"></span>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-sm font-bold text-slate-800">${escapeHTML(n.TieuDe)}</span>
              ${n.LoaiThongBao ? `<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">${escapeHTML(n.LoaiThongBao)}</span>` : ''}
            </div>
            <span class="text-xs text-slate-400"><i class="fa-regular fa-clock mr-1"></i>${escapeHTML(n.ThoiGianTao)}</span>
          </div>
          <p class="text-sm text-slate-600 mt-1 leading-relaxed">${escapeHTML(n.NoiDung)}</p>
        </div>
      </div>
    `).join('');
  } catch {
    listEl.innerHTML = '<div class="py-10 text-center text-sm text-rose-500">Lỗi kết nối khi tải thông báo.</div>';
  }
}

function changeNotifPage(delta) {
  const next = notifState.currentPage + delta;
  if (next >= 1 && next <= notifState.totalPages) loadNotificationsPage(next);
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('notif-wrapper');
  const dd = document.getElementById('notif-dropdown');
  if (wrap && dd && !wrap.contains(e.target)) {
    dd.classList.add('hidden');
  }
});