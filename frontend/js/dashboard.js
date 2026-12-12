const ACTIVE_PAGE_KEY = 'msec_active_page';
const ACTIVE_PROFILE_TAB_KEY = 'msec_active_profile_tab';

const loadedPages = {
  dashboard: false,
  profileDocs: false,
  projectProgress: false,
  projectDocs: false,
  payments: false,
  contracts: false,
  leaves: false,
  leaveApprovals: false
};

const dashCalState = {
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  events: [],
  approvedLeaves: []
};

function setTextById(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function enterApp(withTransition = false) {
  loadedPages.dashboard = false;
  loadedPages.profileDocs = false;
  loadedPages.projectProgress = false;
  loadedPages.projectDocs = false;
  loadedPages.payments = false;
  loadedPages.contracts = false;
  loadedPages.leaves = false;
  loadedPages.leaveApprovals = false;

  const authEl = document.getElementById('auth-section');
  const appEl = document.getElementById('app-section');

  if (withTransition && authEl && !authEl.classList.contains('hidden')) {
    if (appEl) {
      appEl.classList.remove('hidden');
      appEl.classList.add('app-enter-animate');
    }
    authEl.classList.add('fixed', 'inset-0', 'z-50', 'auth-exit-animate');

    setTimeout(() => {
      authEl.classList.add('hidden');
      authEl.classList.remove('fixed', 'inset-0', 'z-50', 'auth-exit-animate');
      if (appEl) appEl.classList.remove('app-enter-animate');
    }, 900);
  } else {
    if (authEl) {
      authEl.classList.add('hidden');
      authEl.classList.remove('fixed', 'inset-0', 'z-50', 'auth-exit-animate');
    }
    if (appEl) appEl.classList.remove('hidden', 'app-enter-animate');
  }

  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.HoTenNhanVien || 'U')}&background=0284c7&color=fff&size=128`;
  const avatarEl = document.getElementById('user-avatar');
  if (avatarEl) {
    avatarEl.src = sanitizeImageUrl(currentUser.HinhAnhDaiDien) || fallbackAvatar;
    avatarEl.onerror = () => { avatarEl.src = fallbackAvatar; };
  }

  setTextById('header-user-name', currentUser.HoTenNhanVien);
  setTextById('user-fullname', currentUser.HoTenNhanVien);
  setTextById('user-status', currentUser.TrangThaiHoatDong);
  setTextById('user-email', currentUser.Email);
  setTextById('user-gender', currentUser.GioiTinh || '--');
  setTextById('user-dob', currentUser.NgaySinh || '--');

  const isManager = Boolean(currentUser.roles && currentUser.roles.quanLy);
  const navApproval = document.getElementById('nav-leave-approvals');
  if (navApproval) navApproval.classList.toggle('hidden', !isManager);
  const navProjects = document.getElementById('nav-group-projects');
  if (navProjects) navProjects.classList.toggle('hidden', !isManager);

  loadHeaderNotifications();

  const params = new URLSearchParams(window.location.search);
  const targetPage = params.get('page');
  const targetCode = params.get('code');

  if (targetPage === 'payments') {
    switchProfileTab('general');
    navigateTo('payments');
    if (targetCode) openPaymentDetailByCode(targetCode);
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'contracts') {
    switchProfileTab('general');
    navigateTo('contracts');
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'leaves') {
    switchProfileTab('general');
    navigateTo('leaves');
    if (targetCode) openLeaveDetailByCode(targetCode);
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'leave-approvals' && isManager) {
    switchProfileTab('general');
    navigateTo('leave-approvals');
    if (targetCode) openLeaveApprovalDetailByCode(targetCode);
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'project-docs' && isManager) {
    switchProfileTab('general');
    navigateTo('project-docs');
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'project-progress' && isManager) {
    switchProfileTab('general');
    navigateTo('project-progress');
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (targetPage === 'notifications') {
    switchProfileTab('general');
    navigateTo('notifications');
    window.history.replaceState({}, document.title, window.location.pathname);
  } else {
    const validPages = [
      'dashboard',
      'project-progress',
      'project-docs',
      'payments',
      'contracts',
      'leaves',
      'leave-approvals',
      'notifications',
      'change-password'
    ];
    let savedPage = sessionStorage.getItem(ACTIVE_PAGE_KEY) || 'dashboard';
    if (!validPages.includes(savedPage)) savedPage = 'dashboard';
    if ((savedPage === 'leave-approvals' || savedPage === 'project-docs' || savedPage === 'project-progress') && !isManager) {
      savedPage = 'dashboard';
    }

    if (savedPage === 'dashboard') {
      const savedTab = sessionStorage.getItem(ACTIVE_PROFILE_TAB_KEY) || 'general';
      switchProfileTab(['general', 'docs', 'achievements'].includes(savedTab) ? savedTab : 'general');
    } else {
      switchProfileTab('general');
    }

    navigateTo(savedPage);
  }
}

function toggleSidebar(open) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.toggle('-translate-x-full', !open);
  if (backdrop) backdrop.classList.toggle('hidden', !open);
}

function navigateTo(page, forceReload = false) {
  toggleSidebar(false);

  const isManager = Boolean(currentUser && currentUser.roles && currentUser.roles.quanLy);
  if ((page === 'leave-approvals' || page === 'project-docs' || page === 'project-progress') && !isManager) {
    showToast('Bạn không có quyền truy cập chức năng này.', 'error');
    return navigateTo('dashboard');
  }

  try {
    sessionStorage.setItem(ACTIVE_PAGE_KEY, page);
  } catch {}

  const titles = {
    'dashboard': 'Trang cá nhân',
    'project-progress': 'Tiến độ thanh toán',
    'project-docs': 'Hồ sơ dự án',
    'payments': 'Thanh toán chi phí',
    'contracts': 'Hợp đồng lao động',
    'leaves': 'Nghỉ phép',
    'leave-approvals': 'Phê duyệt nghỉ phép',
    'notifications': 'Thông báo',
    'change-password': 'Đổi mật khẩu'
  };
  setTextById('page-title', titles[page] || 'Trang cá nhân');

  ['dashboard', 'project-progress', 'project-docs', 'payments', 'contracts', 'leaves', 'leave-approvals', 'notifications', 'change-password'].forEach(p => {
    const el = document.getElementById(`page-${p}`);
    if (el) el.classList.toggle('hidden', p !== page);
  });

  document.querySelectorAll('.nav-item').forEach(btn => {
    const active = btn.dataset.nav === page;
    btn.classList.toggle('bg-sky-50', active);
    btn.classList.toggle('text-sky-700', active);
  });

  if (page === 'dashboard' && (!loadedPages.dashboard || forceReload)) {
    loadDashboardData();
  }
  if (page === 'project-progress' && (!loadedPages.projectProgress || forceReload)) {
    loadProjectProgressPage(forceReload);
  }
  if (page === 'project-docs' && (!loadedPages.projectDocs || forceReload)) {
    loadProjectDocsPage(forceReload);
  }
  if (page === 'payments' && (!loadedPages.payments || forceReload)) {
    loadBankList();
    loadPaymentsPage(1);
  }
  if (page === 'contracts' && (!loadedPages.contracts || forceReload)) {
    loadContractsPage();
  }
  if (page === 'leaves' && (!loadedPages.leaves || forceReload)) {
    loadLeavesPage(1);
  }
  if (page === 'leave-approvals' && (!loadedPages.leaveApprovals || forceReload)) {
    loadLeaveApprovalsPage(1);
  }
  if (page === 'notifications') {
    loadNotificationsPage(1);
  }
}

function switchProfileTab(tab) {
  try {
    sessionStorage.setItem(ACTIVE_PROFILE_TAB_KEY, tab);
  } catch {}

  ['general', 'docs', 'achievements'].forEach(t => {
    const el = document.getElementById(`profile-tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== tab);
  });

  document.querySelectorAll('.profile-tab-btn').forEach(btn => {
    const active = btn.dataset.profileTab === tab;
    btn.classList.toggle('bg-sky-600', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('text-slate-600', !active);
  });

  if (tab === 'docs' && !loadedPages.profileDocs) {
    loadPersonalDocsTab();
  }
}

async function loadDashboardData() {
  const payList = document.getElementById('dashboard-payments-list');
  const leaveList = document.getElementById('dashboard-leaves-list');
  const calGrid = document.getElementById('dashboard-calendar-grid');
  if (!payList || !leaveList || !calGrid) return;

  payList.innerHTML = renderProgressLoader('Đang tải yêu cầu thanh toán...');
  leaveList.innerHTML = renderProgressLoader('Đang tải đơn nghỉ phép...');
  calGrid.innerHTML = `<div class="col-span-7">${renderProgressLoader('Đang tải lịch sự kiện...')}</div>`;

  try {
    const res = await callAPI('getDashboardData', { maNhanVien: currentUser.MaNhanVien });
    if (!res.success) return;

    loadedPages.dashboard = true;

    if (!res.pendingPayments.length) {
      payList.innerHTML = `<p class="text-sm text-slate-400 py-8 text-center">Bạn chưa có yêu cầu thanh toán nào đang chờ xử lý.</p>`;
    } else {
      payList.innerHTML = res.pendingPayments.slice(0, 6).map(item => `
        <div onclick="navigateTo('payments')" class="py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-sky-50/60 px-2 -mx-2 rounded-xl transition">
          <div>
            <div class="font-bold text-slate-800 text-sm">${escapeHTML(formatCurrency(item.SoTienYeuCau))}</div>
            <div class="text-xs text-slate-500 mt-0.5"><i class="fa-regular fa-calendar mr-1"></i>${escapeHTML(item.NgayYeuCau)}</div>
          </div>
          ${getStatusBadge(item.TrangThaiYeuCau)}
        </div>
      `).join('');
    }

    const pendingLeaves = res.pendingLeaves || [];
    if (!pendingLeaves.length) {
      leaveList.innerHTML = `<p class="text-sm text-slate-400 py-8 text-center">Không có đơn nghỉ phép nào đang chờ duyệt.</p>`;
    } else {
      leaveList.innerHTML = pendingLeaves.map(lv => `
        <div data-leave-code="${escapeAttr(lv.MaDonXinNghiPhep)}" onclick="openLeaveDetailByCode(this.dataset.leaveCode)"
          class="py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-sky-50/60 px-2 -mx-2 rounded-xl transition">
          <div class="min-w-0">
            <div class="font-bold text-slate-800 text-sm truncate">${escapeHTML(lv.TenLoaiPhep)}</div>
            <div class="text-xs text-slate-500 mt-0.5">
              <i class="fa-regular fa-calendar-days mr-1 text-sky-500"></i>${escapeHTML(lv.NgayBatDauNghi)} - ${escapeHTML(lv.NgayKetThucNghi)}
            </div>
          </div>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 shrink-0">Chờ duyệt</span>
        </div>
      `).join('');
    }

    dashCalState.events = res.calendarEvents || [];
    dashCalState.approvedLeaves = res.approvedLeaves || [];
    const now = new Date();
    dashCalState.year = now.getFullYear();
    dashCalState.month = now.getMonth();
    renderDashboardCalendar();
  } catch {
    payList.innerHTML = '<p class="text-sm text-rose-500 py-6 text-center">Không thể tải dữ liệu.</p>';
    leaveList.innerHTML = '<p class="text-sm text-rose-500 py-6 text-center">Không thể tải dữ liệu.</p>';
    calGrid.innerHTML = '<div class="col-span-7 text-sm text-rose-500 py-6 text-center">Không thể tải lịch sự kiện.</div>';
    showToast('Không thể tải dữ liệu Trang cá nhân.', 'error');
  }
}

function changeDashboardCalMonth(delta) {
  const now = new Date();
  const minDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 180);

  let m = dashCalState.month + delta;
  let y = dashCalState.year;
  if (m < 0) { m = 11; y -= 1; }
  if (m > 11) { m = 0; y += 1; }

  const monthStart = new Date(y, m, 1);
  const monthEnd = new Date(y, m + 1, 0);
  if (monthEnd < minDate || monthStart > maxDate) {
    return showToast('Chỉ hỗ trợ xem lịch trong phạm vi 60 ngày trước và 180 ngày sau hiện tại.', 'info');
  }

  dashCalState.year = y;
  dashCalState.month = m;
  renderDashboardCalendar();
}

function renderDashboardCalendar() {
  const y = dashCalState.year;
  const m = dashCalState.month;
  setTextById('dash-cal-month-label', `Tháng ${m + 1} / ${y}`);

  const gridEl = document.getElementById('dashboard-calendar-grid');
  if (!gridEl) return;

  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const firstDay = new Date(y, m, 1);
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;

  let html = '';
  for (let i = 0; i < startOffset; i++) {
    html += '<div class="min-h-[74px] rounded-xl bg-slate-50/40"></div>';
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(y, m, day);
    const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dow = d.getDay();
    const isWeekend = (dow === 0 || dow === 6);
    const isToday = iso === todayISO;

    const dayEvents = dashCalState.events.filter(e => e.dateISO === iso);
    const dayLeaves = dashCalState.approvedLeaves.filter(l => iso >= l.startISO && iso <= l.endISO);

    let cellBg = isWeekend ? 'bg-slate-100/90 border-slate-200/70' : 'bg-white border-slate-100';
    if (isToday) cellBg += ' ring-2 ring-sky-400';

    const badges = [];
    dayEvents.forEach((ev, idx) => {
      const loai = String(ev.LoaiSuKien || '').toLowerCase();
      let c = 'bg-amber-100 text-amber-800';
      if (loai.includes('lễ')) c = 'bg-rose-100 text-rose-700';
      else if (loai.includes('kỷ niệm')) c = 'bg-blue-100 text-blue-700';

      badges.push(`
        <button type="button" onclick="openDashEventModal('event', '${iso}', ${idx})"
          class="w-full text-left text-[10px] font-bold px-1.5 py-0.5 rounded truncate ${c} hover:opacity-80 transition">
          ${escapeHTML(ev.TenSuKienCongTy)}
        </button>
      `);
    });

    dayLeaves.forEach((lv, idx) => {
      badges.push(`
        <button type="button" onclick="openDashEventModal('leave', '${iso}', ${idx})"
          class="w-full text-left text-[10px] font-bold px-1.5 py-0.5 rounded truncate bg-emerald-100 text-emerald-700 hover:opacity-80 transition">
          Nghỉ phép: ${escapeHTML(lv.TenLoaiPhep)}
        </button>
      `);
    });

    html += `
      <div class="min-h-[74px] p-1.5 rounded-xl border ${cellBg} flex flex-col gap-1 overflow-hidden">
        <div class="text-[11px] font-bold ${isToday ? 'text-sky-600' : (isWeekend ? 'text-rose-400' : 'text-slate-600')}">${day}</div>
        <div class="space-y-1 overflow-y-auto">${badges.join('')}</div>
      </div>
    `;
  }

  gridEl.innerHTML = html;
}

function openDashEventModal(type, iso, idx) {
  const titleEl = document.getElementById('dash-ev-title');
  const bodyEl = document.getElementById('dash-ev-body');
  if (!titleEl || !bodyEl) return;

  if (type === 'event') {
    const ev = dashCalState.events.filter(e => e.dateISO === iso)[idx];
    if (!ev) return;
    titleEl.textContent = ev.TenSuKienCongTy;
    bodyEl.innerHTML = `
      <div class="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
        <span class="font-semibold text-slate-500"><i class="fa-regular fa-calendar mr-1.5 text-sky-500"></i>${escapeHTML(ev.NgaySuKien)}</span>
        <span class="px-2.5 py-0.5 rounded-full font-bold bg-sky-100 text-sky-700">${escapeHTML(ev.LoaiSuKien)}</span>
      </div>
      <p class="text-sm text-slate-700 leading-relaxed pt-3 whitespace-pre-line">${escapeHTML(ev.NoiDungSuKien || 'Không có mô tả chi tiết.')}</p>
    `;
  } else {
    const lv = dashCalState.approvedLeaves.filter(l => iso >= l.startISO && iso <= l.endISO)[idx];
    if (!lv) return;
    titleEl.textContent = 'Thông tin ngày nghỉ phép (Đã duyệt)';
    bodyEl.innerHTML = `
      <div class="space-y-3 text-sm">
        <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
          <div class="text-xs text-emerald-700 font-semibold">Loại phép</div>
          <div class="font-extrabold text-emerald-900 mt-0.5">${escapeHTML(lv.MaDanhMucPhep)} (${escapeHTML(lv.TenLoaiPhep)})</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
          <div class="text-xs text-slate-500 font-semibold">Thời gian nghỉ</div>
          <div class="font-bold text-slate-800 mt-0.5">${escapeHTML(lv.NgayBatDauNghi)} - ${escapeHTML(lv.NgayKetThucNghi)}</div>
        </div>
      </div>
    `;
  }

  document.getElementById('dash-event-modal').classList.remove('hidden');
}

function closeDashEventModal() {
  const modal = document.getElementById('dash-event-modal');
  if (modal) modal.classList.add('hidden');
}

/* ==================== CẬP NHẬT & CROP ẢNH ĐẠI DIỆN ==================== */
let avatarCropper = null;

function triggerAvatarUpload() {
  const input = document.getElementById('avatar-file-input');
  if (!input) return;
  input.value = '';
  input.click();
}

function onAvatarFileSelected(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    return showToast('Vui lòng chọn đúng định dạng tệp hình ảnh.', 'error');
  }
  if (file.size > 10 * 1024 * 1024) {
    return showToast('Kích thước ảnh tối đa là 10MB.', 'error');
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const imgEl = document.getElementById('avatar-crop-image');
    if (!imgEl) return;
    imgEl.src = e.target.result;
    document.getElementById('avatar-crop-modal').classList.remove('hidden');

    if (avatarCropper) {
      avatarCropper.destroy();
      avatarCropper = null;
    }

    avatarCropper = new Cropper(imgEl, {
      aspectRatio: 1,
      viewMode: 1,
      dragMode: 'move',
      autoCropArea: 0.85,
      responsive: true,
      background: false
    });
  };
  reader.readAsDataURL(file);
}

function zoomAvatar(ratio) {
  if (avatarCropper) avatarCropper.zoom(ratio);
}

function rotateAvatar(deg) {
  if (avatarCropper) avatarCropper.rotate(deg);
}

function closeAvatarCropModal() {
  if (avatarCropper) {
    avatarCropper.destroy();
    avatarCropper = null;
  }
  const modal = document.getElementById('avatar-crop-modal');
  if (modal) modal.classList.add('hidden');
}

async function saveCroppedAvatar() {
  if (!avatarCropper) return;

  const canvas = avatarCropper.getCroppedCanvas({
    width: 400,
    height: 400,
    imageSmoothingQuality: 'high'
  });

  if (!canvas) return showToast('Không thể xử lý ảnh đã cắt.', 'error');

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  const base64 = dataUrl.split(',')[1];

  closeAvatarCropModal();
  showLoading(true, 'Ảnh đại diện đang được cập nhật', 'Vui lòng đợi trong giây lát');

  try {
    const res = await callAPI('updateAvatar', {
      maNhanVien: currentUser.MaNhanVien,
      file: { mimeType: 'image/jpeg', base64 }
    });
    showLoading(false);

    if (!res.success) return showToast(res.message, 'error');

    const avatarEl = document.getElementById('user-avatar');
    if (avatarEl) avatarEl.src = dataUrl;
    currentUser.HinhAnhDaiDien = res.avatarUrl;

    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const session = JSON.parse(raw);
        session.user = currentUser;
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
    } catch {}

    showToast(res.message, 'success');
  } catch {
    showLoading(false);
    showToast('Lỗi kết nối khi cập nhật ảnh đại diện.', 'error');
  }
}