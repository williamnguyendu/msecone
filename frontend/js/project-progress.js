const projectProgressState = {
  projects: [],
  filteredProjects: [],
  incomes: [],
  expenses: [],
  docsMap: {},
  selectedProject: null,
  activeTab: 'income',
  currentTimelineItems: [],
  selectedHoSo: null
};

function calcProgressMetrics(total, paid, pending) {
  const safeTotal = Number(total) || 0;
  const safePaid = Number(paid) || 0;
  const safePending = Number(pending) || 0;
  const remaining = Math.max(0, Number((safeTotal - safePaid - safePending).toFixed(2)));

  const paidPct = safeTotal > 0 ? Number(((safePaid / safeTotal) * 100).toFixed(1)) : 0;
  const pendingPct = safeTotal > 0 ? Number(((safePending / safeTotal) * 100).toFixed(1)) : 0;
  const remainingPct = safeTotal > 0 ? Math.max(0, Number((100 - paidPct - pendingPct).toFixed(1))) : 0;

  const paidWidth = safeTotal > 0 ? Math.min(100, Math.max(0, (safePaid / safeTotal) * 100)) : 0;
  const pendingWidth = safeTotal > 0 ? Math.min(100 - paidWidth, Math.max(0, (safePending / safeTotal) * 100)) : 0;

  return {
    total: safeTotal,
    paid: safePaid,
    pending: safePending,
    remaining,
    paidPct,
    pendingPct,
    remainingPct,
    paidWidth,
    pendingWidth
  };
}

function buildCompactProgressBarHTML(type, proj) {
  const isIncome = type === 'income';
  const m = isIncome
    ? calcProgressMetrics(proj.tongDoanhThu, proj.daThu, proj.choThu)
    : calcProgressMetrics(proj.tongChiPhi, proj.daChi, proj.choChi);

  const title = isIncome ? 'Doanh thu' : 'Chi phí';
  const paidLabel = isIncome ? 'Đã thu' : 'Đã chi';
  const pendingLabel = isIncome ? 'Chờ thu' : 'Chờ chi';
  const paidBarCls = isIncome
    ? 'bg-gradient-to-r from-emerald-500 to-green-500'
    : 'bg-gradient-to-r from-rose-500 to-red-500';
  const paidTextCls = isIncome ? 'text-emerald-700' : 'text-rose-700';
  const paidDotCls = isIncome ? 'bg-emerald-500' : 'bg-rose-500';

  const totalText = escapeHTML(formatCurrency(m.total));
  const paidText = escapeHTML(formatCurrency(m.paid));
  const pendingText = escapeHTML(formatCurrency(m.pending));

  return `
    <div class="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="font-extrabold text-slate-700 flex items-center gap-1.5">
          <i class="fa-solid ${isIncome ? 'fa-circle-arrow-up text-emerald-600' : 'fa-circle-arrow-down text-rose-600'}"></i>
          ${title}
        </span>
        <span class="text-slate-500">Tổng: <strong class="text-slate-800">${totalText}</strong></span>
      </div>

      <div class="w-full h-3.5 rounded-full bg-slate-200/80 overflow-hidden flex shadow-inner">
        ${m.paidWidth > 0 ? `<div class="h-full ${paidBarCls} progress-shimmer-bar transition-all duration-500" style="width:${m.paidWidth}%" title="${escapeAttr(paidLabel + ': ' + formatCurrency(m.paid) + ' (' + m.paidPct + '%)')}"></div>` : ''}
        ${m.pendingWidth > 0 ? `<div class="h-full bg-gradient-to-r from-amber-400 to-yellow-400 progress-shimmer-bar transition-all duration-500" style="width:${m.pendingWidth}%" title="${escapeAttr(pendingLabel + ': ' + formatCurrency(m.pending) + ' (' + m.pendingPct + '%)')}"></div>` : ''}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span class="inline-flex items-center gap-1.5 ${paidTextCls} font-bold">
          <span class="w-2 h-2 rounded-full ${paidDotCls}"></span>
          ${paidLabel}: ${paidText} (${m.paidPct}%)
        </span>
        <span class="inline-flex items-center gap-1.5 text-amber-700 font-bold">
          <span class="w-2 h-2 rounded-full bg-amber-400"></span>
          ${pendingLabel}: ${pendingText} (${m.pendingPct}%)
        </span>
      </div>
    </div>
  `;
}

/* ==================== TẢI DỮ LIỆU TIẾN ĐỘ THANH TOÁN ==================== */
async function loadProjectProgressPage(forceReload = false) {
  showProgressPageView('projects');
  const grid = document.getElementById('pp-projects-grid');
  grid.innerHTML = `<div class="col-span-full">${renderProgressLoader('Đang tải tiến độ doanh thu và chi phí các dự án...')}</div>`;

  try {
    const res = await callAPI('getProjectProgressInit');
    if (!res.success) {
      grid.innerHTML = `<div class="col-span-full py-10 text-center text-sm text-rose-500">${escapeHTML(res.message || 'Không có quyền truy cập.')}</div>`;
      return showToast(res.message || 'Lỗi tải dữ liệu tiến độ dự án.', 'error');
    }

    loadedPages.projectProgress = true;
    projectProgressState.projects = res.projects || [];
    projectProgressState.filteredProjects = [...projectProgressState.projects];
    projectProgressState.incomes = res.incomes || [];
    projectProgressState.expenses = res.expenses || [];
    projectProgressState.docsMap = res.docsMap || {};

    const searchInput = document.getElementById('pp-project-search');
    if (searchInput) searchInput.value = '';
    renderProgressProjectCards();
  } catch {
    grid.innerHTML = '<div class="col-span-full py-10 text-center text-sm text-rose-500">Lỗi kết nối khi tải dữ liệu tiến độ dự án.</div>';
  }
}

function showProgressPageView(viewName) {
  ['projects', 'project-detail'].forEach(v => {
    const el = document.getElementById(`pp-view-${v}`);
    if (el) el.classList.toggle('hidden', v !== viewName);
  });
}

function filterProgressProjectCards(query = '') {
  const norm = removeAccents(String(query || '').trim());
  projectProgressState.filteredProjects = norm
    ? projectProgressState.projects.filter(p =>
        removeAccents(p.TenDuAn).includes(norm) ||
        removeAccents(p.MaDuAn).includes(norm) ||
        removeAccents(p.MoTa).includes(norm)
      )
    : [...projectProgressState.projects];
  renderProgressProjectCards();
}

function renderProgressProjectCards() {
  const grid = document.getElementById('pp-projects-grid');
  const list = projectProgressState.filteredProjects;

  if (!list.length) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
        <div class="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center text-2xl mx-auto">
          <i class="fa-solid fa-bars-progress"></i>
        </div>
        <div class="text-base font-bold text-slate-700">Chưa có dự án nào được hiển thị</div>
        <p class="text-xs text-slate-400">Bạn chưa được cấp quyền truy cập dự án hoặc không có dự án nào phù hợp.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map(proj => `
    <div data-project-id="${escapeAttr(proj.MaDuAn)}" onclick="openProgressProjectDetail(this.dataset.projectId)"
      class="group bg-white rounded-2xl border border-slate-200/80 hover:border-sky-400 p-5 shadow-sm hover:shadow-lg hover:shadow-sky-500/10 cursor-pointer transition flex flex-col justify-between gap-4">
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-100">${escapeHTML(proj.MaDuAn)}</span>
          ${getProjectStatusBadge(proj.TrangThai)}
        </div>
        <div>
          <h4 class="font-extrabold text-slate-800 group-hover:text-sky-700 text-base leading-snug transition">${escapeHTML(proj.TenDuAn)}</h4>
          ${proj.MoTa ? `<p class="text-xs text-slate-500 mt-1 line-clamp-2">${escapeHTML(proj.MoTa)}</p>` : ''}
        </div>

        <div class="space-y-2.5 pt-1">
          ${buildCompactProgressBarHTML('income', proj)}
          ${buildCompactProgressBarHTML('expense', proj)}
        </div>
      </div>

      <div class="pt-3 border-t border-slate-100 flex items-center justify-end text-xs">
        <span class="text-sky-600 font-bold group-hover:translate-x-1 transition-transform">
          Xem chi tiết tiến độ thu / chi <i class="fa-solid fa-arrow-right ml-1"></i>
        </span>
      </div>
    </div>
  `).join('');
}

/* ==================== CHI TIẾT TIẾN ĐỘ DỰ ÁN ==================== */
function backToProgressProjectList() {
  projectProgressState.selectedProject = null;
  showProgressPageView('projects');
}

function openProgressProjectDetail(maDuAn) {
  const proj = projectProgressState.projects.find(p => p.MaDuAn === maDuAn);
  if (!proj) return;

  projectProgressState.selectedProject = proj;
  document.getElementById('pp-proj-code').textContent = proj.MaDuAn;
  document.getElementById('pp-proj-status').innerHTML = getProjectStatusBadge(proj.TrangThai);
  document.getElementById('pp-proj-name').textContent = proj.TenDuAn;
  document.getElementById('pp-proj-desc').textContent = proj.MoTa || 'Không có mô tả chi tiết.';

  const incCount = projectProgressState.incomes.filter(i => i.MaDuAn.toUpperCase() === proj.MaDuAn.toUpperCase()).length;
  const expCount = projectProgressState.expenses.filter(e => e.MaDuAn.toUpperCase() === proj.MaDuAn.toUpperCase()).length;
  document.getElementById('pp-tab-income-count').textContent = incCount;
  document.getElementById('pp-tab-expense-count').textContent = expCount;

  showProgressPageView('project-detail');
  switchProgressDetailTab('income');
}

function switchProgressDetailTab(tab) {
  projectProgressState.activeTab = tab;
  const isIncome = tab === 'income';

  document.querySelectorAll('.pp-tab-btn').forEach(btn => {
    const active = btn.dataset.ppTab === tab;
    btn.classList.remove('bg-emerald-600', 'bg-rose-600', 'text-white', 'shadow-sm', 'text-slate-600');
    if (active) {
      btn.classList.add(isIncome ? 'bg-emerald-600' : 'bg-rose-600', 'text-white', 'shadow-sm');
    } else {
      btn.classList.add('text-slate-600');
    }
  });

  renderLargeProgressSummaryBox();
  renderProgressTimeline();
}

function renderLargeProgressSummaryBox() {
  const proj = projectProgressState.selectedProject;
  if (!proj) return;

  const isIncome = projectProgressState.activeTab === 'income';
  const m = isIncome
    ? calcProgressMetrics(proj.tongDoanhThu, proj.daThu, proj.choThu)
    : calcProgressMetrics(proj.tongChiPhi, proj.daChi, proj.choChi);

  const headerTitle = isIncome ? 'Tổng quan tiến độ thu doanh thu' : 'Tổng quan tiến độ chi phí dự án';
  const totalLabel = isIncome ? 'Tổng doanh thu đăng ký' : 'Tổng chi phí đăng ký';
  const paidLabel = isIncome ? 'Đã thu tiền' : 'Đã thanh toán';
  const pendingLabel = isIncome ? 'Chờ thu tiền' : 'Chờ thanh toán';
  const remainLabel = isIncome ? 'Chưa lập đợt thu' : 'Chưa lập đợt chi';

  const paidBarCls = isIncome
    ? 'bg-gradient-to-r from-emerald-500 to-green-500'
    : 'bg-gradient-to-r from-rose-500 to-red-500';
  const paidCardCls = isIncome
    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
    : 'bg-rose-50/80 border-rose-200 text-rose-900';
  const paidAmtCls = isIncome ? 'text-emerald-700' : 'text-rose-700';

  document.getElementById('pp-summary-box').innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="font-extrabold text-slate-800 text-base sm:text-lg flex items-center gap-2">
          <span class="w-9 h-9 rounded-xl ${isIncome ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'} flex items-center justify-center">
            <i class="fa-solid ${isIncome ? 'fa-sack-dollar' : 'fa-file-invoice-dollar'}"></i>
          </span>
          ${headerTitle}
        </h4>
        <div class="flex items-center gap-4 text-xs font-bold">
          <span class="inline-flex items-center gap-1.5 ${paidAmtCls}">
            <span class="w-3 h-3 rounded ${isIncome ? 'bg-emerald-500' : 'bg-rose-500'}"></span>${paidLabel} (${m.paidPct}%)
          </span>
          <span class="inline-flex items-center gap-1.5 text-amber-700">
            <span class="w-3 h-3 rounded bg-amber-400"></span>${pendingLabel} (${m.pendingPct}%)
          </span>
        </div>
      </div>

      <div class="w-full h-7 rounded-2xl bg-slate-100 border border-slate-200/80 overflow-hidden flex shadow-inner">
        ${m.paidWidth > 0 ? `
          <div class="h-full ${paidBarCls} progress-shimmer-bar flex items-center justify-center text-white text-xs font-extrabold transition-all duration-500"
            style="width:${m.paidWidth}%">
            ${m.paidWidth >= 10 ? m.paidPct + '%' : ''}
          </div>
        ` : ''}
        ${m.pendingWidth > 0 ? `
          <div class="h-full bg-gradient-to-r from-amber-400 to-yellow-400 progress-shimmer-bar flex items-center justify-center text-amber-950 text-xs font-extrabold transition-all duration-500"
            style="width:${m.pendingWidth}%">
            ${m.pendingWidth >= 10 ? m.pendingPct + '%' : ''}
          </div>
        ` : ''}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
          <div class="text-xs font-semibold text-slate-500">${totalLabel}</div>
          <div class="text-lg sm:text-xl font-extrabold text-slate-800 mt-1">${escapeHTML(formatCurrency(m.total))}</div>
          <div class="text-[11px] font-bold text-slate-400 mt-0.5">100% kế hoạch</div>
        </div>

        <div class="p-4 rounded-2xl border ${paidCardCls}">
          <div class="text-xs font-semibold opacity-80">${paidLabel}</div>
          <div class="text-lg sm:text-xl font-extrabold ${paidAmtCls} mt-1">${escapeHTML(formatCurrency(m.paid))}</div>
          <div class="text-[11px] font-extrabold ${paidAmtCls} mt-0.5">${m.paidPct}% tổng giá trị</div>
        </div>

        <div class="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950">
          <div class="text-xs font-semibold text-amber-800">${pendingLabel}</div>
          <div class="text-lg sm:text-xl font-extrabold text-amber-700 mt-1">${escapeHTML(formatCurrency(m.pending))}</div>
          <div class="text-[11px] font-extrabold text-amber-700 mt-0.5">${m.pendingPct}% tổng giá trị</div>
        </div>

        <div class="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/70">
          <div class="text-xs font-semibold text-sky-700">${remainLabel}</div>
          <div class="text-lg sm:text-xl font-extrabold text-sky-800 mt-1">${escapeHTML(formatCurrency(m.remaining))}</div>
          <div class="text-[11px] font-bold text-sky-600 mt-0.5">${m.remainingPct}% còn lại</div>
        </div>
      </div>
    </div>
  `;
}

/* ==================== RENDER TIMELINE THU / CHI ==================== */
function renderProgressTimeline() {
  const proj = projectProgressState.selectedProject;
  if (!proj) return;

  const isIncome = projectProgressState.activeTab === 'income';
  const listEl = document.getElementById('pp-timeline-list');
  const mdaNorm = proj.MaDuAn.toUpperCase();

  const items = isIncome
    ? projectProgressState.incomes.filter(i => i.MaDuAn.toUpperCase() === mdaNorm)
    : projectProgressState.expenses.filter(e => e.MaDuAn.toUpperCase() === mdaNorm);

  projectProgressState.currentTimelineItems = items;

  document.getElementById('pp-timeline-title').textContent = isIncome
    ? 'Timeline các đợt thu tiền dự án'
    : 'Timeline các đợt chi phí dự án';
  document.getElementById('pp-timeline-icon').className = isIncome
    ? 'w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center'
    : 'w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center';
  document.getElementById('pp-timeline-count').textContent = `${items.length} đợt`;

  if (!items.length) {
    listEl.innerHTML = `<div class="py-10 text-center text-sm text-slate-400">Chưa có dữ liệu ${isIncome ? 'thực thu' : 'thực chi'} nào cho dự án này.</div>`;
    return;
  }

  listEl.innerHTML = items.map((item, idx) => {
    const amount = isIncome ? item.SoTienThucThu : item.SoTienThucChi;
    const status = isIncome ? item.TrangThaiThu : item.TrangThaiChi;
    const dateStr = isIncome ? item.NgayThuTien : item.NgayChiTien;
    const invoiceCode = isIncome ? item.MaHoaDonBanRa : item.MaHoaDonMuaVao;
    const invoiceLabel = isIncome ? 'HĐ bán ra' : 'HĐ mua vào';

    const isDone = isIncome ? status === 'Đã thu tiền' : status === 'Đã thanh toán';
    const dotCls = isDone
      ? (isIncome ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-rose-500 ring-4 ring-rose-100')
      : 'bg-amber-400 ring-4 ring-amber-100';
    const statusBadgeCls = isDone
      ? (isIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700')
      : 'bg-amber-100 text-amber-800';
    const amountCls = isDone
      ? (isIncome ? 'text-emerald-700' : 'text-rose-700')
      : 'text-amber-700';

    const hoSoCode = item.MaHoSoDuAn;
    const hoSoDisplay = hoSoCode
      ? `${hoSoCode}${item.MaSoHoSo ? ' (' + item.MaSoHoSo + ')' : ''}`
      : 'Chưa gắn hồ sơ';

    return `
      <div class="relative">
        <span class="w-3.5 h-3.5 rounded-full ${dotCls} absolute -left-[22px] sm:-left-[26px] top-5"></span>

        <div onclick="openProgressItemModal(${idx})"
          class="p-4 sm:p-5 rounded-2xl border border-slate-200/80 hover:border-sky-400 bg-slate-50/40 hover:bg-white shadow-sm hover:shadow-md cursor-pointer transition">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2.5">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-100 text-sky-700 text-xs font-extrabold">
                <i class="fa-regular fa-calendar-days"></i>
                ${escapeHTML(dateStr || 'Chưa cập nhật ngày')}
              </span>
              <span class="text-xs font-semibold text-slate-400">${escapeHTML(isIncome ? item.MaDoanhThuThucThu : item.MaChiPhiThucChi)}</span>
            </div>
            <span class="text-xs font-bold px-3 py-1 rounded-full self-start sm:self-auto ${statusBadgeCls}">${escapeHTML(status)}</span>
          </div>

          <div class="pt-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div class="text-[11px] font-semibold uppercase text-slate-400">${isIncome ? 'Số tiền thực thu' : 'Số tiền thực chi'}</div>
              <div class="text-xl sm:text-2xl font-extrabold ${amountCls} mt-0.5">${escapeHTML(formatCurrency(amount))}</div>
            </div>

            <div class="flex flex-wrap items-center gap-2 text-xs">
              ${hoSoCode ? `
                <button type="button" data-hoso-code="${escapeAttr(hoSoCode)}"
                  onclick="event.stopPropagation(); openProgressHoSoModal(this.dataset.hosoCode)"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 font-bold transition"
                  title="Bấm để xem chi tiết hồ sơ dự án">
                  <i class="fa-solid fa-folder-open"></i>
                  <span>HS: ${escapeHTML(hoSoDisplay)}</span>
                </button>
              ` : `
                <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 font-semibold">
                  <i class="fa-solid fa-folder-open"></i> HS: --
                </span>
              `}

              <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold">
                <i class="fa-solid fa-receipt text-slate-400"></i>
                <span>${invoiceLabel}: <strong>${escapeHTML(invoiceCode || '--')}${item.MaSoHoaDon ? ' (' + escapeHTML(item.MaSoHoaDon) + ')' : ''}</strong></span>
              </span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

/* ==================== POPUP CHI TIẾT ĐỢT THU / ĐỢT CHI ==================== */
function openProgressItemModal(idx) {
  const item = projectProgressState.currentTimelineItems[idx];
  if (!item) return;

  const isIncome = projectProgressState.activeTab === 'income';
  const amount = isIncome ? item.SoTienThucThu : item.SoTienThucChi;
  const status = isIncome ? item.TrangThaiThu : item.TrangThaiChi;
  const dateStr = isIncome ? item.NgayThuTien : item.NgayChiTien;
  const invoiceCode = isIncome ? item.MaHoaDonBanRa : item.MaHoaDonMuaVao;
  const isDone = isIncome ? status === 'Đã thu tiền' : status === 'Đã thanh toán';

  document.getElementById('ppi-modal-icon').className = isIncome
    ? 'w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-lg'
    : 'w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-lg';
  document.getElementById('ppi-modal-title').textContent = isIncome ? 'Chi tiết đợt thu tiền' : 'Chi tiết đợt chi phí';
  document.getElementById('ppi-modal-code').textContent = isIncome ? item.MaDoanhThuThucThu : item.MaChiPhiThucChi;

  document.getElementById('ppi-amount-label').textContent = isIncome ? 'Số tiền thực thu' : 'Số tiền thực chi';
  document.getElementById('ppi-amount-value').textContent = formatCurrency(amount);
  document.getElementById('ppi-amount-value').className = `text-2xl font-extrabold mt-0.5 ${
    isDone ? (isIncome ? 'text-emerald-700' : 'text-rose-700') : 'text-amber-700'
  }`;

  const badgeCls = isDone
    ? (isIncome ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700')
    : 'bg-amber-100 text-amber-800';
  document.getElementById('ppi-status-badge').innerHTML =
    `<span class="text-xs font-bold px-3 py-1 rounded-full ${badgeCls}">${escapeHTML(status)}</span>`;

  document.getElementById('ppi-project-name').textContent = `${item.TenDuAn} (${item.MaDuAn})`;
  document.getElementById('ppi-date-label').textContent = isIncome ? 'Ngày thu tiền' : 'Ngày chi tiền';
  document.getElementById('ppi-date-value').textContent = dateStr || '--';

  document.getElementById('ppi-invoice-label').textContent = isIncome ? 'Mã hoá đơn bán ra' : 'Mã hoá đơn mua vào';
  const invoiceText = invoiceCode ? `${invoiceCode}${item.MaSoHoaDon ? ' - Số HĐ: ' + item.MaSoHoaDon : ''}` : 'Không có';
  const safeInvUrl = sanitizeUrl(item.FileHoaDon);
  document.getElementById('ppi-invoice-value').innerHTML = item.FileHoaDon && safeInvUrl !== '#'
    ? `<div class="flex items-center justify-between gap-2">
         <span>${escapeHTML(invoiceText)}</span>
         <button type="button" data-url="${escapeAttr(safeInvUrl)}" data-title="${escapeAttr('Hoá đơn ' + invoiceCode)}"
           onclick="openFilePreview(this.dataset.url, this.dataset.title)"
           class="text-xs text-sky-600 hover:underline shrink-0"><i class="fa-regular fa-eye mr-1"></i>Xem HĐ</button>
       </div>`
    : escapeHTML(invoiceText);

  const hoSoWrap = document.getElementById('ppi-hoso-wrap');
  if (item.MaHoSoDuAn) {
    hoSoWrap.innerHTML = `
      <button type="button" data-hoso-code="${escapeAttr(item.MaHoSoDuAn)}"
        onclick="openProgressHoSoModal(this.dataset.hosoCode)"
        class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition">
        <i class="fa-solid fa-folder-open"></i>
        <span>${escapeHTML(item.MaHoSoDuAn)}${item.MaSoHoSo ? ' (' + escapeHTML(item.MaSoHoSo) + ')' : ''}</span>
        <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
      </button>
    `;
  } else {
    hoSoWrap.innerHTML = '<span class="text-slate-400 text-xs">Không có mã hồ sơ dự án</span>';
  }

  document.getElementById('ppi-note').textContent = item.GhiChu || 'Không có ghi chú.';
  document.getElementById('ppi-detail-modal').classList.remove('hidden');
}

function closeProgressItemModal() {
  document.getElementById('ppi-detail-modal').classList.add('hidden');
}

/* ==================== POPUP CHI TIẾT HỒ SƠ DỰ ÁN (TỪ TIMELINE) ==================== */
function openProgressHoSoModal(maHoSoDuAn) {
  const doc = projectProgressState.docsMap[String(maHoSoDuAn || '').trim().toUpperCase()];
  if (!doc) {
    return showToast(`Không tìm thấy thông tin chi tiết của hồ sơ ${maHoSoDuAn}.`, 'info');
  }

  projectProgressState.selectedHoSo = doc;

  document.getElementById('pph-header-code').textContent = doc.MaSoHoSo || doc.MaHoSoDuAn;
  document.getElementById('pph-header-status').innerHTML = getProjectDocStatusBadge(doc.TrangThaiHoSoDuAn);
  document.getElementById('pph-header-sub').textContent = `${doc.TenDuAn} • ${doc.LoaiHoSoDuAn}`;

  document.getElementById('pph-ma-so').textContent = doc.MaSoHoSo || '--';
  document.getElementById('pph-ma-he-thong').textContent = `Mã hệ thống: ${doc.MaHoSoDuAn}`;
  document.getElementById('pph-loai-ho-so').textContent = doc.LoaiHoSoDuAn || '--';
  document.getElementById('pph-mua-ban').textContent = doc.MuaVaoBanRa || '--';
  document.getElementById('pph-khdt-name').textContent = doc.TenKhachHangDoiTac || doc.MaKhachHangDoiTac || '--';
  document.getElementById('pph-khdt-code').textContent = doc.MaKhachHangDoiTac ? `Mã: ${doc.MaKhachHangDoiTac}` : '';
  document.getElementById('pph-ngay-ky').textContent = doc.NgayKy || '--';

  const expMeta = getProjectDocExpiryMeta(doc.NgayHetHieuLucISO);
  document.getElementById('pph-expiry-box').className = `p-3 rounded-xl border ${
    expMeta.status === 'expired'
      ? 'border-rose-300 bg-rose-50 text-rose-900'
      : (expMeta.status === 'expiring' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-100')
  }`;
  document.getElementById('pph-ngay-het-hieu-luc').textContent = doc.NgayHetHieuLuc || 'Không thời hạn';
  document.getElementById('pph-expiry-badge').innerHTML = expMeta.badgeHtml;

  document.getElementById('pph-mo-ta').textContent = doc.MoTaHoSoDuAn || 'Không có mô tả.';
  document.getElementById('pph-ghi-chu').textContent = doc.GhiChu || 'Không có ghi chú.';

  const safeScanUrl = sanitizeUrl(doc.FileScanHoSoDuAn);
  const hasScan = safeScanUrl !== '#';
  document.getElementById('pph-scan-status').textContent = hasScan ? 'Đã đính kèm' : 'Chưa có file';
  document.getElementById('pph-scan-actions').innerHTML = hasScan
    ? `
      <button type="button" onclick="switchProgressHoSoPreview('scan')"
        class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition">
        <i class="fa-regular fa-eye mr-1"></i>Xem trước bản scan
      </button>
      <button type="button" onclick="openProgressHoSoDownloadModal()"
        class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition">
        <i class="fa-solid fa-download mr-1"></i>Tải về
      </button>
    `
    : '<span class="text-xs text-slate-400 italic">Chưa tải lên file scan hồ sơ.</span>';

  const safeSoftUrl = sanitizeUrl(doc.FileMemHoSoDuAn);
  const hasSoft = safeSoftUrl !== '#';
  document.getElementById('pph-soft-status').textContent = hasSoft ? 'Có liên kết' : 'Chưa có link';
  document.getElementById('pph-soft-actions').innerHTML = hasSoft
    ? `
      <button type="button" onclick="switchProgressHoSoPreview('soft')"
        class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:text-sky-700 text-slate-700 text-xs font-bold transition">
        <i class="fa-regular fa-eye mr-1"></i>Xem trước bản mềm
      </button>
      <a href="${escapeAttr(safeSoftUrl)}" target="_blank" rel="noopener noreferrer"
        class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
        <i class="fa-solid fa-arrow-up-right-from-square mr-1"></i>Mở tab mới
      </a>
    `
    : '<span class="text-xs text-slate-400 italic">Chưa có link bản mềm.</span>';

  document.getElementById('pph-doc-modal').classList.remove('hidden');
  switchProgressHoSoPreview(hasScan ? 'scan' : (hasSoft ? 'soft' : 'none'));
}

function closeProgressHoSoModal() {
  document.getElementById('pph-preview-iframe').src = '';
  document.getElementById('pph-doc-modal').classList.add('hidden');
}

function switchProgressHoSoPreview(mode) {
  const doc = projectProgressState.selectedHoSo;
  if (!doc) return;

  const iframe = document.getElementById('pph-preview-iframe');
  const emptyEl = document.getElementById('pph-preview-empty');
  const openTabEl = document.getElementById('pph-preview-open-tab');
  const btnScan = document.getElementById('btn-pph-preview-scan');
  const btnSoft = document.getElementById('btn-pph-preview-soft');

  const safeScanEmbed = buildEmbedPreviewUrl(doc.FileScanHoSoDuAn);
  const safeSoftUrl = sanitizeUrl(doc.FileMemHoSoDuAn);
  const safeSoftEmbed = buildEmbedPreviewUrl(doc.FileMemHoSoDuAn);

  const isScan = mode === 'scan' && Boolean(safeScanEmbed);
  const isSoft = mode === 'soft' && Boolean(safeSoftEmbed);

  btnScan.className = isScan
    ? 'px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold transition'
    : 'px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-sky-50 text-xs font-bold transition';
  btnScan.classList.toggle('hidden', !safeScanEmbed);

  btnSoft.className = isSoft
    ? 'px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold transition'
    : 'px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-sky-50 text-xs font-bold transition';
  btnSoft.classList.toggle('hidden', !safeSoftEmbed);

  if (isScan) {
    document.getElementById('pph-preview-title').textContent = 'Xem trước File scan hồ sơ';
    document.getElementById('pph-preview-subtitle').textContent = `${doc.MaSoHoSo || doc.MaHoSoDuAn} • Bản scan`;
    iframe.src = safeScanEmbed;
    iframe.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    openTabEl.classList.add('hidden');
  } else if (isSoft) {
    document.getElementById('pph-preview-title').textContent = 'Xem trước Bản mềm hồ sơ';
    document.getElementById('pph-preview-subtitle').textContent = `${doc.MaSoHoSo || doc.MaHoSoDuAn} • Bản mềm`;
    iframe.src = safeSoftEmbed;
    iframe.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    openTabEl.href = safeSoftUrl;
    openTabEl.classList.remove('hidden');
  } else {
    document.getElementById('pph-preview-title').textContent = 'Khung xem trước tài liệu';
    document.getElementById('pph-preview-subtitle').textContent = 'Không có tệp đính kèm';
    iframe.src = '';
    iframe.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    openTabEl.classList.add('hidden');
  }
}

function openProgressHoSoDownloadModal() {
  const doc = projectProgressState.selectedHoSo;
  if (!doc || !doc.FileScanHoSoDuAn) return;
  document.getElementById('ppd-download-doc-label').textContent = doc.MaSoHoSo || doc.MaHoSoDuAn;
  document.getElementById('ppd-download-pwd-input').value = '';
  document.getElementById('ppd-download-pwd-modal').classList.remove('hidden');
  setTimeout(() => document.getElementById('ppd-download-pwd-input').focus(), 80);
}

function closeProgressHoSoDownloadModal() {
  document.getElementById('ppd-download-pwd-modal').classList.add('hidden');
}

function initProjectProgressHandlers() {
  const form = document.getElementById('form-ppd-download-verify');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const doc = projectProgressState.selectedHoSo;
    if (!doc) return;

    const password = document.getElementById('ppd-download-pwd-input').value;
    if (!password) return showToast('Vui lòng nhập mật khẩu đăng nhập.', 'error');

    showLoading(true, 'Đang xác thực mật khẩu...', 'Hệ thống đang kiểm tra quyền và chuẩn bị tệp tải về');
    try {
      const res = await callAPI('downloadProjectDocFile', {
        maHoSoDuAn: doc.MaHoSoDuAn,
        password
      });
      showLoading(false);

      if (!res.success) {
        return showToast(res.message || 'Mật khẩu không chính xác.', 'error');
      }

      closeProgressHoSoDownloadModal();
      showToast('Xác thực thành công! Đang tải file scan xuống...', 'success');

      if (res.base64) {
        triggerBase64FileDownload(res.base64, res.mimeType, res.fileName);
      } else if (res.downloadUrl) {
        const safeDl = sanitizeUrl(res.downloadUrl);
        if (safeDl !== '#') window.open(safeDl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi xác thực tải tài liệu.', 'error');
    }
  });
}