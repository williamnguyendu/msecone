const DEFAULT_PROJECT_DOC_TYPES = [
  'Hợp đồng',
  'Phụ lục',
  'Biên bản thanh lý',
  'Biên bản xác nhân công việc',
  'Khác'
];

const projectDocsState = {
  docTypes: [...DEFAULT_PROJECT_DOC_TYPES],
  projects: [],
  filteredProjects: [],
  allDocs: [],
  partnersMap: {},
  selectedProject: null,
  activeTab: 'customer',
  tabFilteredDocs: [],
  currentPage: 1,
  pageSize: 20,
  totalPages: 1,
  selectedDoc: null
};

async function loadProjectDocTypesFromTxt() {
  try {
    const res = await fetch('./frontend/data/DS_DuAn_LoaiHoSoDuAn.txt');
    if (res.ok) {
      const text = await res.text();
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length) {
        projectDocsState.docTypes = lines;
      }
    }
  } catch {}

  const selectEl = document.getElementById('pd-doc-type-filter');
  if (selectEl) {
    selectEl.innerHTML = '<option value="">Tất cả loại hồ sơ</option>' +
      projectDocsState.docTypes.map(t => `<option value="${escapeAttr(t)}">${escapeHTML(t)}</option>`).join('');
  }
}

function getProjectStatusBadge(status) {
  const s = String(status || '').trim();
  const isDone = s.toLowerCase().includes('hoàn thành');
  const cls = isDone
    ? 'bg-emerald-100 text-emerald-700'
    : 'bg-sky-100 text-sky-700';
  return `<span class="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${escapeHTML(s || 'Đang thực hiện')}</span>`;
}

function getProjectDocStatusBadge(status) {
  const s = String(status || '').trim();
  const isSigned = s.toLowerCase().includes('hoàn thành ký');
  const cls = isSigned
    ? 'bg-emerald-100 text-emerald-700'
    : 'bg-amber-100 text-amber-700';
  return `<span class="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${escapeHTML(s || 'Đang soạn thảo')}</span>`;
}

function getProjectDocExpiryMeta(isoDate) {
  if (!isoDate) {
    return { status: 'none', rowClass: 'hover:bg-sky-50/60', badgeHtml: '' };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const expDate = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / 86400000);

  if (diffDays < 0) {
    return {
      status: 'expired',
      rowClass: 'bg-rose-50/90 hover:bg-rose-100/80 text-rose-900',
      badgeHtml: `<span class="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white">Đã hết hạn</span>`
    };
  }
  if (diffDays <= 30) {
    return {
      status: 'expiring',
      rowClass: 'bg-amber-50/90 hover:bg-amber-100/80 text-amber-900',
      badgeHtml: `<span class="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-amber-950">Còn ${diffDays} ngày</span>`
    };
  }
  return {
    status: 'valid',
    rowClass: 'hover:bg-sky-50/60',
    badgeHtml: ''
  };
}

function buildEmbedPreviewUrl(rawUrl) {
  const safe = sanitizeUrl(rawUrl, false);
  if (safe === '#') return '';
  const m = safe.match(/\/d\/([a-zA-Z0-9_-]+)/) || safe.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return safe;
}

/* ==================== TẢI DỮ LIỆU KHỞI TẠO HỒ SƠ DỰ ÁN ==================== */
async function loadProjectDocsPage(forceReload = false) {
  showProjectSubView('projects');
  const grid = document.getElementById('pd-projects-grid');
  grid.innerHTML = `<div class="col-span-full">${renderProgressLoader('Đang tải danh sách dự án được phân quyền...')}</div>`;

  await loadProjectDocTypesFromTxt();

  try {
    const res = await callAPI('getProjectDocsInit');
    if (!res.success) {
      grid.innerHTML = `<div class="col-span-full py-10 text-center text-sm text-rose-500">${escapeHTML(res.message || 'Không có quyền truy cập.')}</div>`;
      return showToast(res.message || 'Lỗi tải dữ liệu dự án.', 'error');
    }

    loadedPages.projectDocs = true;
    projectDocsState.projects = res.projects || [];
    projectDocsState.filteredProjects = [...projectDocsState.projects];
    projectDocsState.allDocs = res.docs || [];
    projectDocsState.partnersMap = res.partnersMap || {};

    const searchInput = document.getElementById('pd-project-search');
    if (searchInput) searchInput.value = '';
    renderProjectCards();
  } catch {
    grid.innerHTML = '<div class="col-span-full py-10 text-center text-sm text-rose-500">Lỗi kết nối khi tải danh sách dự án.</div>';
  }
}

function showProjectSubView(viewName) {
  ['projects', 'project-detail', 'doc-detail'].forEach(v => {
    const el = document.getElementById(`pd-view-${v}`);
    if (el) el.classList.toggle('hidden', v !== viewName);
  });
}

function filterProjectCards(query = '') {
  const norm = removeAccents(String(query || '').trim());
  projectDocsState.filteredProjects = norm
    ? projectDocsState.projects.filter(p =>
        removeAccents(p.TenDuAn).includes(norm) ||
        removeAccents(p.MaDuAn).includes(norm) ||
        removeAccents(p.MoTa).includes(norm)
      )
    : [...projectDocsState.projects];
  renderProjectCards();
}

function renderProjectCards() {
  const grid = document.getElementById('pd-projects-grid');
  const list = projectDocsState.filteredProjects;

  if (!list.length) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
        <div class="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center text-2xl mx-auto">
          <i class="fa-solid fa-folder-open"></i>
        </div>
        <div class="text-base font-bold text-slate-700">Chưa có dự án nào được hiển thị</div>
        <p class="text-xs text-slate-400">Bạn chưa được cấp quyền truy cập dự án hoặc không có dự án nào khớp từ khoá tìm kiếm.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map(proj => `
    <div data-project-id="${escapeAttr(proj.MaDuAn)}" onclick="openProjectDetail(this.dataset.projectId)"
      class="group bg-white rounded-2xl border border-slate-200/80 hover:border-sky-400 p-5 shadow-sm hover:shadow-lg hover:shadow-sky-500/10 cursor-pointer transition flex flex-col justify-between gap-4">
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-100">${escapeHTML(proj.MaDuAn)}</span>
          ${getProjectStatusBadge(proj.TrangThai)}
        </div>
        <div>
          <h4 class="font-extrabold text-slate-800 group-hover:text-sky-700 text-base leading-snug transition">${escapeHTML(proj.TenDuAn)}</h4>
          <p class="text-xs text-slate-500 mt-1.5 line-clamp-3 leading-relaxed">${escapeHTML(proj.MoTa || 'Chưa có mô tả chi tiết cho dự án này.')}</p>
        </div>
      </div>

      <div class="pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
        <div class="flex items-center gap-3 text-slate-500">
          <span><strong class="text-sky-700">${Number(proj.countBanRa) || 0}</strong> HS Khách hàng</span>
          <span>•</span>
          <span><strong class="text-indigo-700">${Number(proj.countMuaVao) || 0}</strong> HS Đối tác</span>
        </div>
        <span class="text-sky-600 font-bold group-hover:translate-x-1 transition-transform">
          Xem hồ sơ <i class="fa-solid fa-arrow-right ml-1"></i>
        </span>
      </div>
    </div>
  `).join('');
}

/* ==================== CHI TIẾT DỰ ÁN & 2 TAB KHÁCH HÀNG / ĐỐI TÁC ==================== */
function backToProjectList() {
  projectDocsState.selectedProject = null;
  showProjectSubView('projects');
}

function openProjectDetail(maDuAn) {
  const proj = projectDocsState.projects.find(p => p.MaDuAn === maDuAn);
  if (!proj) return;

  projectDocsState.selectedProject = proj;
  document.getElementById('pd-proj-code').textContent = proj.MaDuAn;
  document.getElementById('pd-proj-status').innerHTML = getProjectStatusBadge(proj.TrangThai);
  document.getElementById('pd-proj-name').textContent = proj.TenDuAn;
  document.getElementById('pd-proj-desc').textContent = proj.MoTa || 'Không có mô tả chi tiết.';

  const projDocs = projectDocsState.allDocs.filter(d => d.MaDuAn.toUpperCase() === proj.MaDuAn.toUpperCase());
  const customerCount = projDocs.filter(d => d.MuaVaoBanRa.toLowerCase() === 'bán ra').length;
  const partnerCount = projDocs.filter(d => d.MuaVaoBanRa.toLowerCase() === 'mua vào').length;

  document.getElementById('pd-tab-customer-count').textContent = customerCount;
  document.getElementById('pd-tab-partner-count').textContent = partnerCount;

  showProjectSubView('project-detail');
  switchProjectPartnerTab('customer');
}

function switchProjectPartnerTab(tab) {
  projectDocsState.activeTab = tab;

  document.querySelectorAll('.pd-tab-btn').forEach(btn => {
    const active = btn.dataset.pdTab === tab;
    btn.classList.toggle('bg-sky-600', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('text-slate-600', !active);
  });

  document.getElementById('pd-partners-box-title').innerHTML = tab === 'customer'
    ? `<span class="w-7 h-7 rounded-lg bg-sky-100 text-sky-600 flex items-center justify-center"><i class="fa-solid fa-building-user"></i></span><span>Khách hàng của dự án</span>`
    : `<span class="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center"><i class="fa-solid fa-handshake"></i></span><span>Đối tác của dự án</span>`;

  const partnerColHeader = document.getElementById('pd-col-partner-header');
  if (partnerColHeader) {
    partnerColHeader.textContent = tab === 'customer' ? 'Khách hàng' : 'Đối tác';
  }

  document.getElementById('pd-doc-search-input').value = '';
  document.getElementById('pd-doc-type-filter').value = '';
  document.getElementById('pd-doc-sign-from').value = '';
  document.getElementById('pd-doc-sign-to').value = '';
  document.getElementById('btn-clear-pd-filter').classList.add('hidden');

  renderProjectPartnersBox();
  applyProjectDocsFilter(1);
}

function getCurrentTabBaseDocs() {
  const proj = projectDocsState.selectedProject;
  if (!proj) return [];
  const targetDirection = projectDocsState.activeTab === 'customer' ? 'bán ra' : 'mua vào';
  return projectDocsState.allDocs.filter(d =>
    d.MaDuAn.toUpperCase() === proj.MaDuAn.toUpperCase() &&
    d.MuaVaoBanRa.toLowerCase() === targetDirection
  );
}

function renderProjectPartnersBox() {
  const container = document.getElementById('pd-partners-list');
  const docs = getCurrentTabBaseDocs();

  const uniqueMap = new Map();
  docs.forEach(d => {
    const code = String(d.MaKhachHangDoiTac || '').trim();
    if (!code) return;
    const norm = code.toUpperCase();
    if (!uniqueMap.has(norm)) {
      const info = projectDocsState.partnersMap[norm];
      uniqueMap.set(norm, {
        code,
        name: info ? info.TenKhachHangDoiTac : (d.TenKhachHangDoiTac || code),
        loai: info ? info.LoaiKHDT : ''
      });
    }
  });

  if (uniqueMap.size === 0) {
    container.innerHTML = `<span class="text-xs text-slate-400 italic">Chưa có thông tin ${projectDocsState.activeTab === 'customer' ? 'khách hàng' : 'đối tác'} trong danh sách hồ sơ này.</span>`;
    return;
  }

  container.innerHTML = Array.from(uniqueMap.values()).map(p => `
    <button type="button" data-partner-code="${escapeAttr(p.code)}" onclick="openPartnerDetailModal(this.dataset.partnerCode)"
      class="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-sky-50/80 hover:bg-sky-100 border border-sky-200 text-left transition group">
      <span class="w-7 h-7 rounded-lg bg-white text-sky-600 flex items-center justify-center shadow-sm shrink-0">
        <i class="fa-solid fa-building text-xs"></i>
      </span>
      <div>
        <div class="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-sky-700">${escapeHTML(p.name)}</div>
        <div class="text-[10px] text-slate-500">${escapeHTML(p.code)}${p.loai ? ' • ' + escapeHTML(p.loai) : ''}</div>
      </div>
      <i class="fa-solid fa-circle-info text-sky-500 text-xs ml-1"></i>
    </button>
  `).join('');
}

function applyProjectDocsFilter(page = 1) {
  const baseDocs = getCurrentTabBaseDocs();
  const kw = removeAccents(document.getElementById('pd-doc-search-input').value.trim());
  const typeVal = document.getElementById('pd-doc-type-filter').value.trim();
  const fromISO = document.getElementById('pd-doc-sign-from').value;
  const toISO = document.getElementById('pd-doc-sign-to').value;

  const hasFilter = Boolean(kw || typeVal || fromISO || toISO);
  document.getElementById('btn-clear-pd-filter').classList.toggle('hidden', !hasFilter);

  let filtered = baseDocs.filter(d => {
    if (kw) {
      const matchText =
        removeAccents(d.MaSoHoSo).includes(kw) ||
        removeAccents(d.LoaiHoSoDuAn).includes(kw) ||
        removeAccents(d.TenKhachHangDoiTac).includes(kw);
      if (!matchText) return false;
    }
    if (typeVal && d.LoaiHoSoDuAn !== typeVal) return false;
    if (fromISO && (!d.NgayKyISO || d.NgayKyISO < fromISO)) return false;
    if (toISO && (!d.NgayKyISO || d.NgayKyISO > toISO)) return false;
    return true;
  });

  projectDocsState.tabFilteredDocs = filtered;
  const totalItems = filtered.length;
  const totalPages = Math.max(Math.ceil(totalItems / projectDocsState.pageSize), 1);
  const currentPage = Math.min(Math.max(Number(page) || 1, 1), totalPages);

  projectDocsState.currentPage = currentPage;
  projectDocsState.totalPages = totalPages;

  document.getElementById('pd-pagination-info').textContent =
    `Hiển thị trang ${currentPage} / ${totalPages} (Tổng ${totalItems} hồ sơ)`;
  document.getElementById('pd-pagination-current').textContent = currentPage;
  document.getElementById('btn-pd-prev').disabled = currentPage <= 1;
  document.getElementById('btn-pd-next').disabled = currentPage >= totalPages;

  const startIdx = (currentPage - 1) * projectDocsState.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + projectDocsState.pageSize);
  const tbody = document.getElementById('pd-docs-table-body');

  if (!pageItems.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-slate-400">Không có hồ sơ dự án nào phù hợp.</td></tr>';
    return;
  }

  tbody.innerHTML = pageItems.map(doc => {
    const expMeta = getProjectDocExpiryMeta(doc.NgayHetHieuLucISO);
    const partnerDisplay = doc.TenKhachHangDoiTac || doc.MaKhachHangDoiTac || '--';
    return `
      <tr data-doc-id="${escapeAttr(doc.MaHoSoDuAn)}" onclick="openProjectDocDetail(this.dataset.docId)"
        class="${expMeta.rowClass} cursor-pointer transition">
        <td class="py-3.5 px-4 font-bold text-sky-700 whitespace-nowrap">${escapeHTML(doc.MaSoHoSo || doc.MaHoSoDuAn)}</td>
        <td class="py-3.5 px-4 font-semibold text-slate-800 max-w-[230px] truncate" title="${escapeAttr(partnerDisplay)}">${escapeHTML(partnerDisplay)}</td>
        <td class="py-3.5 px-4 font-semibold whitespace-nowrap">${escapeHTML(doc.LoaiHoSoDuAn || '--')}</td>
        <td class="py-3.5 px-4 max-w-xs truncate">${escapeHTML(doc.MoTaHoSoDuAn || '--')}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">${escapeHTML(doc.NgayKy || '--')}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="flex items-center gap-2">
            <span class="font-semibold">${escapeHTML(doc.NgayHetHieuLuc || 'Không thời hạn')}</span>
            ${expMeta.badgeHtml}
          </div>
        </td>
        <td class="py-3.5 px-4 whitespace-nowrap">${getProjectDocStatusBadge(doc.TrangThaiHoSoDuAn)}</td>
      </tr>
    `;
  }).join('');
}

function changeProjectDocsPage(delta) {
  const next = projectDocsState.currentPage + delta;
  if (next >= 1 && next <= projectDocsState.totalPages) {
    applyProjectDocsFilter(next);
  }
}

function clearProjectDocsFilter() {
  document.getElementById('pd-doc-search-input').value = '';
  document.getElementById('pd-doc-type-filter').value = '';
  document.getElementById('pd-doc-sign-from').value = '';
  document.getElementById('pd-doc-sign-to').value = '';
  document.getElementById('btn-clear-pd-filter').classList.add('hidden');
  applyProjectDocsFilter(1);
}

/* ==================== POPUP CHI TIẾT KHÁCH HÀNG / ĐỐI TÁC ==================== */
function openPartnerDetailModal(maKHDT) {
  const info = projectDocsState.partnersMap[String(maKHDT || '').trim().toUpperCase()];
  if (!info) {
    return showToast('Không tìm thấy thông tin chi tiết khách hàng / đối tác.', 'info');
  }

  document.getElementById('pdp-name').textContent = info.TenKhachHangDoiTac || '--';
  document.getElementById('pdp-code').textContent = `${info.MaKhachHangDoiTac} • ${info.TrangThai || ''}`;
  document.getElementById('pdp-loai-khdt').textContent = info.LoaiKHDT || '--';
  document.getElementById('pdp-loai-phap-nhan').textContent = info.LoaiPhapNhap || '--';
  document.getElementById('pdp-mst').textContent = info.MaSoThue || '--';
  document.getElementById('pdp-nguoi-dai-dien').textContent = info.NguoiDaiDien || '--';
  document.getElementById('pdp-sdt').textContent = info.SoDienThoai || '--';
  document.getElementById('pdp-email').textContent = info.Email || '--';
  document.getElementById('pdp-dia-chi').textContent = info.DiaChiGiaoDich || '--';
  document.getElementById('pdp-ghi-chu').textContent = info.GhiChu || 'Không có ghi chú.';

  document.getElementById('pd-partner-modal').classList.remove('hidden');
}

function closePartnerDetailModal() {
  document.getElementById('pd-partner-modal').classList.add('hidden');
}

/* ==================== CHI TIẾT HỒ SƠ DỰ ÁN ==================== */
function backToProjectDetail() {
  document.getElementById('pdd-preview-iframe').src = '';
  showProjectSubView('project-detail');
}

function openCurrentDocPartnerDetail() {
  const doc = projectDocsState.selectedDoc;
  if (doc && doc.MaKhachHangDoiTac) {
    openPartnerDetailModal(doc.MaKhachHangDoiTac);
  }
}

function openProjectDocDetail(maHoSoDuAn) {
  const doc = projectDocsState.allDocs.find(d => d.MaHoSoDuAn === maHoSoDuAn);
  if (!doc) return;

  projectDocsState.selectedDoc = doc;

  document.getElementById('pdd-header-code').textContent = doc.MaSoHoSo || doc.MaHoSoDuAn;
  document.getElementById('pdd-header-status').innerHTML = getProjectDocStatusBadge(doc.TrangThaiHoSoDuAn);
  document.getElementById('pdd-header-sub').textContent = `${doc.TenDuAn} • ${doc.LoaiHoSoDuAn}`;

  document.getElementById('pdd-ma-so').textContent = doc.MaSoHoSo || '--';
  document.getElementById('pdd-ma-he-thong').textContent = `Mã hệ thống: ${doc.MaHoSoDuAn}`;
  document.getElementById('pdd-loai-ho-so').textContent = doc.LoaiHoSoDuAn || '--';
  document.getElementById('pdd-mua-ban').textContent = doc.MuaVaoBanRa || '--';
  document.getElementById('pdd-khdt-name').textContent = doc.TenKhachHangDoiTac || doc.MaKhachHangDoiTac || '--';
  document.getElementById('pdd-khdt-code').textContent = doc.MaKhachHangDoiTac ? `Mã: ${doc.MaKhachHangDoiTac}` : '';
  document.getElementById('pdd-ngay-ky').textContent = doc.NgayKy || '--';

  const expMeta = getProjectDocExpiryMeta(doc.NgayHetHieuLucISO);
  const expBox = document.getElementById('pdd-expiry-box');
  expBox.className = `p-3 rounded-xl border ${
    expMeta.status === 'expired'
      ? 'border-rose-300 bg-rose-50 text-rose-900'
      : (expMeta.status === 'expiring' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-100')
  }`;
  document.getElementById('pdd-ngay-het-hieu-luc').textContent = doc.NgayHetHieuLuc || 'Không thời hạn';
  document.getElementById('pdd-expiry-badge').innerHTML = expMeta.badgeHtml;

  document.getElementById('pdd-mo-ta').textContent = doc.MoTaHoSoDuAn || 'Không có mô tả.';
  document.getElementById('pdd-ghi-chu').textContent = doc.GhiChu || 'Không có ghi chú.';

  const safeScanUrl = sanitizeUrl(doc.FileScanHoSoDuAn);
  const hasScan = safeScanUrl !== '#';
  document.getElementById('pdd-scan-status').textContent = hasScan ? 'Đã đính kèm' : 'Chưa có file';
  document.getElementById('pdd-scan-actions').innerHTML = hasScan
    ? `
      <button type="button" onclick="switchDocPreviewPane('scan')"
        class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition">
        <i class="fa-regular fa-eye mr-1"></i>Xem trước bản scan
      </button>
      <button type="button" onclick="openProjectDocDownloadModal()"
        class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition">
        <i class="fa-solid fa-download mr-1"></i>Tải về
      </button>
    `
    : '<span class="text-xs text-slate-400 italic">Chưa tải lên file scan hồ sơ.</span>';

  const safeSoftUrl = sanitizeUrl(doc.FileMemHoSoDuAn);
  const hasSoft = safeSoftUrl !== '#';
  document.getElementById('pdd-soft-status').textContent = hasSoft ? 'Có liên kết' : 'Chưa có link';
  document.getElementById('pdd-soft-actions').innerHTML = hasSoft
    ? `
      <button type="button" onclick="switchDocPreviewPane('soft')"
        class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:text-sky-700 text-slate-700 text-xs font-bold transition">
        <i class="fa-regular fa-eye mr-1"></i>Xem trước bản mềm
      </button>
      <a href="${escapeAttr(safeSoftUrl)}" target="_blank" rel="noopener noreferrer"
        class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
        <i class="fa-solid fa-arrow-up-right-from-square mr-1"></i>Mở tab mới
      </a>
    `
    : '<span class="text-xs text-slate-400 italic">Chưa có link bản mềm.</span>';

  document.getElementById('btn-switch-preview-scan').classList.toggle('hidden', !hasScan);
  document.getElementById('btn-switch-preview-soft').classList.toggle('hidden', !hasSoft);

  showProjectSubView('doc-detail');
  switchDocPreviewPane(hasScan ? 'scan' : (hasSoft ? 'soft' : 'none'));
}

function switchDocPreviewPane(mode) {
  const doc = projectDocsState.selectedDoc;
  if (!doc) return;

  const iframe = document.getElementById('pdd-preview-iframe');
  const emptyEl = document.getElementById('pdd-preview-empty');
  const openTabEl = document.getElementById('pdd-preview-open-tab');
  const btnScan = document.getElementById('btn-switch-preview-scan');
  const btnSoft = document.getElementById('btn-switch-preview-soft');

  const safeScanEmbed = buildEmbedPreviewUrl(doc.FileScanHoSoDuAn);
  const safeSoftUrl = sanitizeUrl(doc.FileMemHoSoDuAn);
  const safeSoftEmbed = buildEmbedPreviewUrl(doc.FileMemHoSoDuAn);

  const isScan = mode === 'scan' && Boolean(safeScanEmbed);
  const isSoft = mode === 'soft' && Boolean(safeSoftEmbed);

  btnScan.className = isScan
    ? 'px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold transition'
    : 'px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-sky-50 text-xs font-bold transition';
  if (!safeScanEmbed) btnScan.classList.add('hidden');

  btnSoft.className = isSoft
    ? 'px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold transition'
    : 'px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-sky-50 text-xs font-bold transition';
  if (!safeSoftEmbed) btnSoft.classList.add('hidden');

  if (isScan) {
    document.getElementById('pdd-preview-title').textContent = 'Xem trước File scan hồ sơ';
    document.getElementById('pdd-preview-subtitle').textContent = `${doc.MaSoHoSo || doc.MaHoSoDuAn} • Bản scan`;
    iframe.src = safeScanEmbed;
    iframe.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    openTabEl.classList.add('hidden');
  } else if (isSoft) {
    document.getElementById('pdd-preview-title').textContent = 'Xem trước Bản mềm hồ sơ';
    document.getElementById('pdd-preview-subtitle').textContent = `${doc.MaSoHoSo || doc.MaHoSoDuAn} • Bản mềm`;
    iframe.src = safeSoftEmbed;
    iframe.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    openTabEl.href = safeSoftUrl;
    openTabEl.classList.remove('hidden');
  } else {
    document.getElementById('pdd-preview-title').textContent = 'Khung xem trước tài liệu';
    document.getElementById('pdd-preview-subtitle').textContent = 'Không có tệp đính kèm';
    iframe.src = '';
    iframe.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    openTabEl.classList.add('hidden');
  }
}

/* ==================== XÁC THỰC MẬT KHẨU ĐỂ TẢI FILE SCAN ==================== */
function openProjectDocDownloadModal() {
  const doc = projectDocsState.selectedDoc;
  if (!doc || !doc.FileScanHoSoDuAn) return;
  document.getElementById('pdd-download-doc-label').textContent = doc.MaSoHoSo || doc.MaHoSoDuAn;
  document.getElementById('pd-download-pwd-input').value = '';
  document.getElementById('pd-download-pwd-modal').classList.remove('hidden');
  setTimeout(() => document.getElementById('pd-download-pwd-input').focus(), 80);
}

function closeProjectDocDownloadModal() {
  document.getElementById('pd-download-pwd-modal').classList.add('hidden');
}

function triggerBase64FileDownload(base64, mimeType, fileName) {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

function initProjectDocsHandlers() {
  const searchForm = document.getElementById('form-search-project-docs');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      applyProjectDocsFilter(1);
    });
  }

  const downloadForm = document.getElementById('form-pd-download-verify');
  if (downloadForm) {
    downloadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const doc = projectDocsState.selectedDoc;
      if (!doc) return;

      const password = document.getElementById('pd-download-pwd-input').value;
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

        closeProjectDocDownloadModal();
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
}