const currentYearVN = new Date().getFullYear();

const leaveState = {
  calendarYear: currentYearVN,
  filterYear: currentYearVN,
  searchQuery: '',
  currentPage: 1,
  totalPages: 1,
  pageSize: 20,
  items: [],
  selectedItem: null,
  quota: null,
  manager: null,
  leaveTypes: [],
  activeEmployees: [],
  companyEvents: [],
  holidaySet: new Set(),
  eventMap: {}
};

const leaveFormState = {
  selectedType: null,
  pickerYear: currentYearVN,
  pickerMonth: new Date().getMonth(),
  startDateISO: '',
  endDateISO: '',
  startSession: 'Nguyên ngày',
  endSession: 'Nguyên ngày',
  calculatedDays: 0,
  isValid: false,
  validationMsg: ''
};

/* ---------- HELPER NGÀY THÁNG ---------- */
function toISOFromDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISOToDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatVNFromISO(iso) {
  if (!iso) return '--';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function generateClientLeaveCode(maNV) {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const ts = `${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `DNP-${maNV}-${ts}`;
}

function getLeaveStatusBadge(status) {
  const map = {
    'Chờ duyệt': 'bg-amber-100 text-amber-700',
    'Đã duyệt': 'bg-emerald-100 text-emerald-700',
    'Từ chối': 'bg-rose-100 text-rose-700',
    'Đã huỷ': 'bg-slate-200 text-slate-600'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${escapeHTML(status || '--')}</span>`;
}

function getSessionBadge(loaiNghi) {
  const map = {
    'Nguyên ngày': 'bg-sky-100 text-sky-700',
    'Buổi sáng': 'bg-amber-100 text-amber-700',
    'Buổi chiều': 'bg-indigo-100 text-indigo-700'
  };
  const cls = map[loaiNghi] || 'bg-slate-100 text-slate-600';
  return `<span class="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${cls}">${escapeHTML(loaiNghi || 'Nguyên ngày')}</span>`;
}

/* ---------- TẢI DỮ LIỆU TRANG NGHỈ PHÉP ---------- */
async function loadLeavesPage(page = 1) {
  const calGrid = document.getElementById('leave-calendar-grid');
  const tbody = document.getElementById('leaves-table-body');

  calGrid.innerHTML = `<div class="col-span-full">${renderProgressLoader('Đang tải lịch nghỉ phép năm ' + Number(leaveState.calendarYear) + '...')}</div>`;
  tbody.innerHTML = `<tr><td colspan="7">${renderProgressLoader('Đang tải danh sách đơn nghỉ phép...')}</td></tr>`;

  try {
    const res = await callAPI('getLeaveData', {
      calendarYear: leaveState.calendarYear,
      filterYear: leaveState.filterYear,
      search: leaveState.searchQuery,
      page: page,
      pageSize: leaveState.pageSize
    });

    if (!res.success) return showToast(res.message || 'Lỗi tải dữ liệu nghỉ phép.', 'error');

    loadedPages.leaves = true;
    leaveState.quota = res.quota;
    leaveState.manager = res.manager;
    leaveState.leaveTypes = res.leaveTypes || [];
    leaveState.activeEmployees = res.activeEmployees || [];
    leaveState.companyEvents = res.companyEvents || [];

    leaveState.holidaySet = new Set();
    leaveState.eventMap = {};
    leaveState.companyEvents.forEach(ev => {
      if (!leaveState.eventMap[ev.dateISO]) leaveState.eventMap[ev.dateISO] = [];
      leaveState.eventMap[ev.dateISO].push(ev);
      const loai = String(ev.LoaiSuKien || '').trim().toLowerCase();
      if (loai === 'ngày lễ' || loai === 'nghỉ lễ') leaveState.holidaySet.add(ev.dateISO);
    });

    const phepNamNay = Number(((Number(res.quota.tongDuocCap) || 0) + (Number(res.quota.thamNien) || 0)).toFixed(2));
    document.getElementById('leave-quota-year').textContent = res.quota.namApDung;
    document.getElementById('leave-quota-remaining').textContent = `${res.quota.conHieuLuc} ngày`;
    document.getElementById('leave-quota-granted').textContent = `${phepNamNay} ngày`;
    document.getElementById('leave-quota-carryover').textContent = `${res.quota.phepTon} ngày`;
    document.getElementById('leave-quota-carryover-exp').textContent = res.quota.ngayHetHanPhepTon
      ? `HSD: ${res.quota.ngayHetHanPhepTon}`
      : 'Không có hạn';
    document.getElementById('leave-quota-used').textContent = `${res.quota.daNghi} ngày`;

    document.getElementById('leave-pending-count').textContent = res.pendingCount;
    document.getElementById('leave-quota-pending-days').textContent = `${res.quota.choDuyet} ngày`;

    document.getElementById('leave-cal-year-label').textContent = res.calendarYear;
    const nowMonth = new Date().getMonth() + 1;
    let calHtml = '';
    for (let m = 1; m <= 12; m++) {
      const st = (res.monthlyStats && res.monthlyStats[m]) || { used: 0, pending: 0, holiday: 0 };
      const isCurrentMonth = (res.calendarYear === currentYearVN && m === nowMonth);
      const hasActivity = st.used > 0 || st.pending > 0 || st.holiday > 0;

      calHtml += `
        <div class="p-3 rounded-xl border transition ${isCurrentMonth ? 'border-sky-400 bg-sky-50/70 ring-2 ring-sky-100' : (hasActivity ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50/60')}">
          <div class="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
            <span class="text-xs font-bold ${isCurrentMonth ? 'text-sky-700' : 'text-slate-700'}">Tháng ${m}</span>
            ${isCurrentMonth ? '<span class="w-2 h-2 rounded-full bg-sky-500" title="Tháng hiện tại"></span>' : ''}
          </div>
          <div class="space-y-1 text-[11px]">
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Đã nghỉ</span>
              <strong class="${st.used > 0 ? 'text-emerald-700' : 'text-slate-400'}">${Number(st.used) || 0} ngày</strong>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Chờ duyệt</span>
              <strong class="${st.pending > 0 ? 'text-amber-600' : 'text-slate-400'}">${Number(st.pending) || 0} ngày</strong>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500">Nghỉ lễ</span>
              <strong class="${st.holiday > 0 ? 'text-rose-600' : 'text-slate-400'}">${Number(st.holiday) || 0} ngày</strong>
            </div>
          </div>
        </div>
      `;
    }
    calGrid.innerHTML = calHtml;

    const yearSelect = document.getElementById('leave-filter-year');
    const prevVal = String(leaveState.filterYear);
    const years = res.availableYears || [currentYearVN];
    yearSelect.innerHTML =
      years.map(y => `<option value="${Number(y)}">Năm ${Number(y)}</option>`).join('') +
      `<option value="ALL">Tất cả các năm</option>`;
    yearSelect.value = prevVal;

    leaveState.items = res.leaves || [];
    leaveState.currentPage = res.pagination.currentPage;
    leaveState.totalPages = res.pagination.totalPages;

    document.getElementById('leave-pagination-info').textContent =
      `Hiển thị trang ${res.pagination.currentPage} / ${res.pagination.totalPages} (Tổng ${res.pagination.totalItems} đơn)`;
    document.getElementById('leave-pagination-current').textContent = res.pagination.currentPage;
    document.getElementById('btn-leave-prev').disabled = res.pagination.currentPage <= 1;
    document.getElementById('btn-leave-next').disabled = res.pagination.currentPage >= res.pagination.totalPages;

    if (!leaveState.items.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400">Không có đơn nghỉ phép nào phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = leaveState.items.map((item, idx) => `
      <tr onclick="openLeaveDetailModal(${idx})" class="hover:bg-sky-50/60 cursor-pointer transition">
        <td class="py-3.5 px-4 font-semibold text-sky-700 whitespace-nowrap">${escapeHTML(item.MaDonXinNghiPhep)}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${escapeHTML(item.NgayBatDauNghi)}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${escapeHTML(item.NgayKetThucNghi)}</td>
        <td class="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">${escapeHTML(item.TongSoNgayNghiThucTe)} ngày</td>
        <td class="py-3.5 px-4 text-xs">
          <div class="font-semibold text-slate-700">${escapeHTML(item.TenLoaiPhep)}</div>
          <div class="text-slate-400">${escapeHTML(item.MaDanhMucPhep)}</div>
        </td>
        <td class="py-3.5 px-4 text-slate-600 max-w-xs truncate">${escapeHTML(item.NoiDungNghi)}</td>
        <td class="py-3.5 px-4">${getLeaveStatusBadge(item.TrangThai)}</td>
      </tr>
    `).join('');
  } catch {
    calGrid.innerHTML = '<div class="col-span-full text-sm text-rose-500 py-6 text-center">Lỗi kết nối khi tải lịch phép.</div>';
    tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải dữ liệu.</td></tr>';
  }
}

function changeLeaveCalendarYear(delta) {
  leaveState.calendarYear += delta;
  loadLeavesPage(leaveState.currentPage);
}

function onLeaveFilterYearChange(val) {
  leaveState.filterYear = val === 'ALL' ? 'ALL' : Number(val);
  loadLeavesPage(1);
}

function changeLeavePage(delta) {
  const next = leaveState.currentPage + delta;
  if (next >= 1 && next <= leaveState.totalPages) loadLeavesPage(next);
}

function clearLeaveSearch() {
  document.getElementById('leave-search-input').value = '';
  leaveState.searchQuery = '';
  document.getElementById('btn-clear-leave-search').classList.add('hidden');
  loadLeavesPage(1);
}

/* ---------- POPUP LỊCH SỬ BIẾN ĐỘNG QUỸ PHÉP NĂM ---------- */
async function openLeaveLogsModal() {
  const modal = document.getElementById('leave-logs-modal');
  const tbody = document.getElementById('lv-logs-table-body');
  document.getElementById('lv-logs-year-label').textContent = currentYearVN;

  tbody.innerHTML = `<tr><td colspan="6">${renderProgressLoader('Đang tải lịch sử biến động phép năm...')}</td></tr>`;
  modal.classList.remove('hidden');

  try {
    const res = await callAPI('getLeaveQuotaLogs');
    if (!res.success) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-rose-500">${escapeHTML(res.message || 'Không thể tải dữ liệu.')}</td></tr>`;
      return;
    }

    document.getElementById('lv-logs-year-label').textContent = res.year || currentYearVN;
    const logs = res.logs || [];

    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có lịch sử biến động phép năm nào trong năm nay.</td></tr>';
      return;
    }

    tbody.innerHTML = logs.map(item => {
      const loai = String(item.LoaiBienDong || '').trim();
      const rawVal = Number(item.SoNgayBienDong) || 0;
      const isDeduct = rawVal < 0 || /^trừ|^hết hạn/i.test(loai);
      const isAdd = rawVal > 0 && !isDeduct;
      const absDays = Math.abs(rawVal);

      let rowCls = 'hover:bg-slate-50 text-slate-700';
      let daysText = `${absDays} ngày`;

      if (isDeduct && absDays > 0) {
        rowCls = 'bg-rose-50/80 text-rose-700 hover:bg-rose-100/70';
        daysText = `-${absDays} ngày`;
      } else if (isAdd && absDays > 0) {
        rowCls = 'bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100/70';
        daysText = `+${absDays} ngày`;
      }

      return `
        <tr class="${rowCls} transition">
          <td class="py-3.5 px-4 font-semibold whitespace-nowrap">${escapeHTML(item.MaDonXinNghiPhep || '--')}</td>
          <td class="py-3.5 px-4 font-extrabold whitespace-nowrap">${escapeHTML(daysText)}</td>
          <td class="py-3.5 px-4 font-semibold">${escapeHTML(loai || '--')}</td>
          <td class="py-3.5 px-4">${escapeHTML(item.DienGiai || '--')}</td>
          <td class="py-3.5 px-4 font-semibold whitespace-nowrap">${escapeHTML(item.HoTen_NguoiThucHien || item.NguoiThucHien || '--')}</td>
          <td class="py-3.5 px-4 text-xs whitespace-nowrap">${escapeHTML(item.ThoiDiemThucHien || '--')}</td>
        </tr>
      `;
    }).join('');
  } catch {
    tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải lịch sử biến động.</td></tr>';
  }
}

function closeLeaveLogsModal() {
  document.getElementById('leave-logs-modal').classList.add('hidden');
}

/* ---------- POPUP CHI TIẾT & HUỶ ĐƠN NGHỈ PHÉP ---------- */
function openLeaveDetailModal(index) {
  const item = leaveState.items[index];
  if (!item) return;
  leaveState.selectedItem = item;

  document.getElementById('lv-detail-code').textContent = item.MaDonXinNghiPhep;
  document.getElementById('lv-detail-type').textContent = `${item.TenLoaiPhep} (${item.MaDanhMucPhep})`;
  document.getElementById('lv-detail-status').innerHTML = getLeaveStatusBadge(item.TrangThai);

  document.getElementById('lv-detail-start-date').textContent = item.NgayBatDauNghi || '--';
  document.getElementById('lv-detail-start-session').innerHTML = getSessionBadge(item.NgayBatDauNghi_LoaiNghi);
  document.getElementById('lv-detail-end-date').textContent = item.NgayKetThucNghi || '--';
  document.getElementById('lv-detail-end-session').innerHTML = getSessionBadge(item.NgayKetThucNghi_LoaiNghi);
  document.getElementById('lv-detail-total-days').textContent = `${item.TongSoNgayNghiThucTe} ngày`;

  document.getElementById('lv-detail-requester').textContent = `${item.HoTen_XinNghi} (${item.MaNhanVien_XinNghi})`;
  document.getElementById('lv-detail-approver').textContent = item.MaNhanVien_PheDuyet ? `${item.HoTen_PheDuyet} (${item.MaNhanVien_PheDuyet})` : '--';
  document.getElementById('lv-detail-handover').textContent = item.NhanVienNhanBanGiao ? `${item.HoTen_BanGiao} (${item.NhanVienNhanBanGiao})` : 'Không có';

  document.getElementById('lv-detail-content').textContent = item.NoiDungNghi || '--';
  document.getElementById('lv-detail-created').textContent = item.ThoiGianTaoDon || '--';
  document.getElementById('lv-detail-approved-at').textContent = item.ThoiGianPheDuyet || 'Chưa phê duyệt';
  document.getElementById('lv-detail-note').textContent = item.GhiChu || 'Không có ghi chú.';

  const fileEl = document.getElementById('lv-detail-file');
  const safeFileUrl = sanitizeUrl(item.FileDinhKem);
  if (item.FileDinhKem && safeFileUrl !== '#') {
    const previewTitle = `Minh chứng đơn ${item.MaDonXinNghiPhep}`;
    fileEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-50 border border-sky-100">
        <span class="text-sky-800 font-semibold truncate"><i class="fa-solid fa-paperclip mr-2"></i>File đính kèm minh chứng</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-url="${escapeAttr(safeFileUrl)}" data-title="${escapeAttr(previewTitle)}"
            onclick="openFilePreview(this.dataset.url, this.dataset.title)"
            class="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold transition">
            <i class="fa-regular fa-eye mr-1"></i>Xem trước
          </button>
          <a href="${escapeAttr(safeFileUrl)}" target="_blank" rel="noopener noreferrer"
            class="px-2 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 font-semibold transition" title="Mở tab mới">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
      </div>
    `;
  } else {
    fileEl.innerHTML = '<span class="text-slate-400">Không có file đính kèm.</span>';
  }

  const canCancel = item.TrangThai === 'Chờ duyệt' && item.MaNhanVien_XinNghi === currentUser.MaNhanVien;
  document.getElementById('btn-cancel-leave').classList.toggle('hidden', !canCancel);
  document.getElementById('leave-detail-modal').classList.remove('hidden');
}

function closeLeaveDetailModal() {
  document.getElementById('leave-detail-modal').classList.add('hidden');
}

async function openLeaveDetailByCode(code) {
  showLoading(true, 'Đang mở chi tiết đơn nghỉ phép...', `Đang tải thông tin mã ${code}`);
  try {
    const res = await callAPI('getLeaveByCode', { maDon: code });
    showLoading(false);
    if (!res.success) return showToast(res.message, 'error');

    const tempIdx = leaveState.items.findIndex(i => i.MaDonXinNghiPhep === code);
    if (tempIdx >= 0) {
      openLeaveDetailModal(tempIdx);
    } else {
      leaveState.items.unshift(res.item);
      openLeaveDetailModal(0);
    }
  } catch {
    showLoading(false);
    showToast('Không thể tải chi tiết đơn nghỉ phép.', 'error');
  }
}

function openLeaveCancelConfirmModal() {
  const item = leaveState.selectedItem;
  if (!item) return;
  document.getElementById('leave-cancel-confirm-code').textContent = item.MaDonXinNghiPhep;
  document.getElementById('leave-cancel-confirm-modal').classList.remove('hidden');
}

function closeLeaveCancelConfirmModal() {
  document.getElementById('leave-cancel-confirm-modal').classList.add('hidden');
}

async function confirmCancelLeave() {
  const item = leaveState.selectedItem;
  if (!item) return;

  await runWithActionLock(`cancel-leave:${item.MaDonXinNghiPhep}`, null, async () => {
    closeLeaveCancelConfirmModal();
    showLoading(true, 'Đang huỷ đơn nghỉ phép...', 'Đang cập nhật trạng thái và hoàn trả ngày phép');

    try {
      const res = await callAPI('cancelLeaveRequest', { maDon: item.MaDonXinNghiPhep });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      closeLeaveDetailModal();
      loadLeavesPage(leaveState.currentPage);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi huỷ đơn nghỉ phép.', 'error');
    }
  });
}

/* ---------- POPUP XEM QUY TRÌNH XỬ LÝ NGHỈ PHÉP ---------- */
function openLeaveWorkflowModal() {
  document.getElementById('leave-workflow-modal').classList.remove('hidden');
}

function closeLeaveWorkflowModal() {
  document.getElementById('leave-workflow-modal').classList.add('hidden');
}

/* ---------- POPUP TẠO ĐƠN NGHỈ PHÉP ---------- */
function openCreateLeaveModal() {
  if (!leaveState.quota) {
    return showToast('Đang đồng bộ dữ liệu phép, vui lòng thử lại sau giây lát.', 'info');
  }

  document.getElementById('form-create-leave').reset();
  const today = new Date();

  leaveFormState.selectedType = null;
  leaveFormState.pickerYear = today.getFullYear();
  leaveFormState.pickerMonth = today.getMonth();
  leaveFormState.startDateISO = '';
  leaveFormState.endDateISO = '';
  leaveFormState.startSession = 'Nguyên ngày';
  leaveFormState.endSession = 'Nguyên ngày';
  leaveFormState.calculatedDays = 0;
  leaveFormState.isValid = false;

  document.getElementById('lv-form-code').value = generateClientLeaveCode(currentUser.MaNhanVien);
  document.getElementById('lv-form-requester').value = currentUser.HoTenNhanVien;
  document.getElementById('lv-form-approver').value = leaveState.manager
    ? leaveState.manager.HoTenNhanVien
    : 'Chưa thiết lập quản lý trực tiếp';

  const handoverEl = document.getElementById('lv-form-handover');
  handoverEl.innerHTML = '<option value="">-- Không chọn --</option>' +
    leaveState.activeEmployees.map(e =>
      `<option value="${escapeAttr(e.MaNhanVien)}">${escapeHTML(e.HoTenNhanVien)} (${escapeHTML(e.MaNhanVien)})</option>`
    ).join('');

  document.getElementById('lv-type-info-card').classList.add('hidden');
  document.getElementById('lv-attachment-box').classList.add('hidden');
  document.getElementById('lv-annual-summary-box').classList.add('hidden');
  document.getElementById('lv-validation-alert').classList.add('hidden');
  document.getElementById('btn-clear-lv-file').classList.add('hidden');
  document.getElementById('lv-file-name-label').textContent = '';

  document.getElementById('lv-start-session').value = 'Nguyên ngày';
  document.getElementById('lv-end-session').value = 'Nguyên ngày';

  renderLeavePickerCalendar();
  recalculateLeaveSelection();
  document.getElementById('leave-form-modal').classList.remove('hidden');
}

function closeCreateLeaveModal() {
  document.getElementById('lv-type-suggestions').classList.add('hidden');
  document.getElementById('leave-form-modal').classList.add('hidden');
}

/* ---------- AUTOCOMPLETE LOẠI PHÉP ---------- */
function renderLeaveTypeSuggestions(query = '') {
  const listEl = document.getElementById('lv-type-suggestions');
  const norm = removeAccents(query.trim());
  const matches = norm
    ? leaveState.leaveTypes.filter(t => removeAccents(t.TenLoaiPhep).includes(norm) || removeAccents(t.MaDanhMucPhep).includes(norm))
    : leaveState.leaveTypes;

  if (!matches.length) {
    listEl.innerHTML = '<li class="px-3.5 py-2.5 text-xs text-slate-400">Không tìm thấy loại phép phù hợp</li>';
  } else {
    listEl.innerHTML = matches.map(t => `
      <li data-code="${escapeAttr(t.MaDanhMucPhep)}" onclick="selectLeaveType(this.dataset.code)"
        class="px-3.5 py-2.5 hover:bg-sky-50 cursor-pointer transition">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-slate-800 text-sm">${escapeHTML(t.TenLoaiPhep)}</span>
          <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${t.HuongLuong ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">
            ${t.HuongLuong ? 'Có hưởng lương' : 'Không hưởng lương'}
          </span>
        </div>
        ${t.MoTaLoaiPhep ? `<div class="text-xs text-slate-500 mt-0.5 line-clamp-1">${escapeHTML(t.MoTaLoaiPhep)}</div>` : ''}
      </li>
    `).join('');
  }
  listEl.classList.remove('hidden');
}

function selectLeaveType(maDMP) {
  const found = leaveState.leaveTypes.find(t => t.MaDanhMucPhep === maDMP);
  if (!found) return;

  leaveFormState.selectedType = found;
  document.getElementById('lv-form-type-input').value = found.TenLoaiPhep;
  document.getElementById('lv-type-suggestions').classList.add('hidden');

  document.getElementById('lv-type-desc').textContent = found.MoTaLoaiPhep || 'Không có mô tả chi tiết.';
  document.getElementById('lv-type-max-days').textContent = found.SoNgayToiDa > 0 ? `${found.SoNgayToiDa} ngày / tháng` : 'Không giới hạn';
  document.getElementById('lv-type-paid').innerHTML = found.HuongLuong
    ? '<span class="text-emerald-700 font-bold"><i class="fa-solid fa-check-circle mr-1"></i>Có hưởng lương</span>'
    : '<span class="text-slate-500 font-bold"><i class="fa-solid fa-circle-minus mr-1"></i>Không hưởng lương</span>';
  document.getElementById('lv-type-deduct').innerHTML = found.TruQuyPhepNam
    ? '<span class="text-amber-700 font-bold"><i class="fa-solid fa-minus-circle mr-1"></i>Có trừ quỹ phép năm</span>'
    : '<span class="text-sky-700 font-bold"><i class="fa-solid fa-shield-check mr-1"></i>Không trừ quỹ phép năm</span>';

  document.getElementById('lv-type-info-card').classList.remove('hidden');

  const attachBox = document.getElementById('lv-attachment-box');
  attachBox.classList.toggle('hidden', !found.DinhKemMinhChung);
  if (!found.DinhKemMinhChung) clearLeaveFileInput();

  recalculateLeaveSelection();
}

/* ---------- XỬ LÝ FILE MINH CHỨNG ---------- */
function onLeaveFileChange() {
  const input = document.getElementById('lv-form-file');
  const file = input.files && input.files[0];
  document.getElementById('btn-clear-lv-file').classList.toggle('hidden', !file);
  document.getElementById('lv-file-name-label').textContent = file ? `Đã chọn: ${file.name}` : '';
}

function clearLeaveFileInput() {
  document.getElementById('lv-form-file').value = '';
  document.getElementById('btn-clear-lv-file').classList.add('hidden');
  document.getElementById('lv-file-name-label').textContent = '';
}

/* ---------- CALENDAR TRỰC QUAN CHỌN NGÀY NGHỈ ---------- */
function changeLeavePickerMonth(delta) {
  let m = leaveFormState.pickerMonth + delta;
  let y = leaveFormState.pickerYear;
  if (m < 0) { m = 11; y -= 1; }
  if (m > 11) { m = 0; y += 1; }
  leaveFormState.pickerMonth = m;
  leaveFormState.pickerYear = y;
  renderLeavePickerCalendar();
}

function renderLeavePickerCalendar() {
  const y = leaveFormState.pickerYear;
  const m = leaveFormState.pickerMonth;
  document.getElementById('lv-picker-month-label').textContent = `Tháng ${m + 1} / ${y}`;

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const minTs = todayMidnight - 30 * 86400000;
  const maxTs = todayMidnight + 180 * 86400000;
  const todayISO = toISOFromDate(today);

  const firstDay = new Date(y, m, 1);
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;

  let html = '';
  for (let i = 0; i < startOffset; i++) {
    html += '<div class="h-10"></div>';
  }

  const sISO = leaveFormState.startDateISO;
  const eISO = leaveFormState.endDateISO || sISO;

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(y, m, day);
    const iso = toISOFromDate(d);
    const ts = d.getTime();
    const dow = d.getDay();
    const isWeekend = (dow === 0 || dow === 6);
    const isOutOfRange = ts < minTs || ts > maxTs;

    const events = leaveState.eventMap[iso] || [];
    const isHoliday = leaveState.holidaySet.has(iso);
    const hasOtherEvent = events.length > 0 && !isHoliday;
    const tooltip = events.map(e => `${e.LoaiSuKien}: ${e.TenSuKienCongTy}`).join(' | ');

    const isStart = sISO && iso === sISO;
    const isEnd = eISO && iso === eISO;
    const isInRange = sISO && eISO && iso > sISO && iso < eISO;

    let cls = 'relative h-10 rounded-xl flex flex-col items-center justify-center text-xs font-semibold transition select-none ';
    if (isOutOfRange) {
      cls += 'text-slate-300 bg-slate-50/50 cursor-not-allowed';
    } else if (isStart || isEnd) {
      cls += 'bg-sky-600 text-white font-extrabold shadow-md shadow-sky-500/30 cursor-pointer';
    } else if (isInRange) {
      cls += isWeekend || isHoliday
        ? 'bg-sky-100/60 text-slate-400 cursor-pointer'
        : 'bg-sky-100 text-sky-800 cursor-pointer';
    } else if (isHoliday) {
      cls += 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 cursor-pointer';
    } else if (isWeekend) {
      cls += 'bg-slate-100 text-slate-400 hover:bg-slate-200/70 cursor-pointer';
    } else {
      cls += 'bg-white text-slate-700 border border-slate-100 hover:border-sky-300 hover:bg-sky-50 cursor-pointer';
    }

    const todayRing = iso === todayISO && !isStart && !isEnd ? ' ring-2 ring-sky-400' : '';

    html += `
      <button type="button" ${isOutOfRange ? 'disabled' : `onclick="onPickLeaveDate('${iso}')"`}
        title="${escapeAttr(tooltip || (isWeekend ? 'Nghỉ cuối tuần' : formatVNFromISO(iso)))}"
        class="${cls}${todayRing}">
        <span>${day}</span>
        ${isHoliday ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-500 absolute bottom-1"></span>' : ''}
        ${hasOtherEvent ? '<span class="w-1.5 h-1.5 rounded-full bg-indigo-500 absolute bottom-1"></span>' : ''}
      </button>
    `;
  }

  document.getElementById('lv-picker-grid').innerHTML = html;

  const monthPrefix = `${y}-${String(m + 1).padStart(2, '0')}-`;
  const monthEvents = leaveState.companyEvents.filter(e => e.dateISO.startsWith(monthPrefix));
  const evBox = document.getElementById('lv-picker-events');
  if (monthEvents.length) {
    evBox.innerHTML = monthEvents.map(e => {
      const isHol = String(e.LoaiSuKien || '').trim().toLowerCase().includes('lễ');
      return `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${isHol ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'}">
          <i class="fa-solid fa-star text-[9px]"></i>${escapeHTML(e.NgaySuKien)}: ${escapeHTML(e.TenSuKienCongTy)}
        </span>
      `;
    }).join('');
    evBox.classList.remove('hidden');
  } else {
    evBox.classList.add('hidden');
  }
}

function onPickLeaveDate(iso) {
  if (!leaveFormState.startDateISO || (leaveFormState.startDateISO && leaveFormState.endDateISO)) {
    leaveFormState.startDateISO = iso;
    leaveFormState.endDateISO = '';
  } else if (iso < leaveFormState.startDateISO) {
    leaveFormState.endDateISO = leaveFormState.startDateISO;
    leaveFormState.startDateISO = iso;
  } else {
    leaveFormState.endDateISO = iso;
  }
  renderLeavePickerCalendar();
  recalculateLeaveSelection();
}

function onLeaveSessionChange() {
  leaveFormState.startSession = document.getElementById('lv-start-session').value;
  leaveFormState.endSession = document.getElementById('lv-end-session').value;
  recalculateLeaveSelection();
}

/* ---------- TÍNH TOÁN NGÀY NGHỈ & KIỂM TRA QUY ĐỊNH ---------- */
function recalculateLeaveSelection() {
  const sISO = leaveFormState.startDateISO;
  const eISO = leaveFormState.endDateISO || sISO;
  const isSingleDay = Boolean(sISO && sISO === eISO);

  document.getElementById('lv-selected-start-label').textContent = formatVNFromISO(sISO);
  document.getElementById('lv-selected-end-label').textContent = formatVNFromISO(eISO);

  const endSessionWrap = document.getElementById('lv-end-session-wrap');
  if (isSingleDay) {
    endSessionWrap.classList.add('opacity-50', 'pointer-events-none');
    document.getElementById('lv-end-session').value = leaveFormState.startSession;
    leaveFormState.endSession = leaveFormState.startSession;
  } else {
    endSessionWrap.classList.remove('opacity-50', 'pointer-events-none');
  }

  const expISO = leaveState.quota ? leaveState.quota.ngayHetHanPhepTonISO : '';
  let totalDays = 0;
  let eligibleCarryOverDays = 0;

  if (sISO && eISO) {
    const startD = parseISOToDate(sISO);
    const endD = parseISOToDate(eISO);
    const cur = new Date(startD.getTime());

    while (cur.getTime() <= endD.getTime()) {
      const iso = toISOFromDate(cur);
      const dow = cur.getDay();
      const isOff = (dow === 0 || dow === 6 || leaveState.holidaySet.has(iso));

      if (!isOff) {
        let weight = 1;
        if (isSingleDay) {
          weight = (leaveFormState.startSession === 'Nguyên ngày') ? 1 : 0.5;
        } else if (iso === sISO) {
          weight = (leaveFormState.startSession === 'Nguyên ngày') ? 1 : 0.5;
        } else if (iso === eISO) {
          weight = (leaveFormState.endSession === 'Nguyên ngày') ? 1 : 0.5;
        }
        totalDays += weight;
        if (!expISO || iso <= expISO) {
          eligibleCarryOverDays += weight;
        }
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  totalDays = Number(totalDays.toFixed(2));
  eligibleCarryOverDays = Number(eligibleCarryOverDays.toFixed(2));
  leaveFormState.calculatedDays = totalDays;
  document.getElementById('lv-calc-total-days').textContent = `${totalDays} ngày`;

  const selectedType = leaveFormState.selectedType;
  const annualBox = document.getElementById('lv-annual-summary-box');
  const alertBox = document.getElementById('lv-validation-alert');
  let errMsg = '';

  if (sISO && eISO) {
    const sYear = parseISOToDate(sISO).getFullYear();
    const eYear = parseISOToDate(eISO).getFullYear();
    if (sYear !== eYear) {
      errMsg = 'Không được chọn ngày nghỉ phép vắt qua 2 năm. Vui lòng tạo đơn riêng cho năm mới.';
    }
  }

  if (selectedType && selectedType.TruQuyPhepNam && leaveState.quota) {
    const q = leaveState.quota;
    const deductCarryOver = Number(Math.min(q.phepTon, eligibleCarryOverDays).toFixed(2));
    const deductCurrentYear = Number(Math.max(0, totalDays - deductCarryOver).toFixed(2));
    const availableCurrentYear = Math.max(0, Number((q.tongDuocCap + q.thamNien - q.daNghi - q.choDuyet).toFixed(2)));
    const availableForThisRequest = Number((availableCurrentYear + deductCarryOver).toFixed(2));
    const remaining = Number((availableForThisRequest - totalDays).toFixed(2));

    document.getElementById('lv-annual-available').textContent = `${availableForThisRequest} ngày`;
    document.getElementById('lv-annual-remaining').textContent = `${remaining} ngày`;
    document.getElementById('lv-annual-remaining').className = `text-base font-extrabold ${remaining < 0 ? 'text-rose-600' : 'text-emerald-700'}`;
    annualBox.classList.remove('hidden');

    if (!errMsg && deductCurrentYear > availableCurrentYear) {
      errMsg = `Số ngày xin nghỉ (${totalDays} ngày) vượt quá số phép khả dụng (${availableForThisRequest} ngày).`;
    }
  } else {
    annualBox.classList.add('hidden');
  }

  if (!errMsg && selectedType && selectedType.SoNgayToiDa > 0 && sISO && eISO) {
    const startD = parseISOToDate(sISO);
    const endD = parseISOToDate(eISO);
    const monthsSpanned = (endD.getFullYear() - startD.getFullYear()) * 12 + (endD.getMonth() - startD.getMonth()) + 1;
    const maxAllowed = selectedType.SoNgayToiDa * Math.max(1, monthsSpanned);
    if (totalDays > maxAllowed) {
      errMsg = `Tổng số ngày nghỉ (${totalDays} ngày) vượt quá giới hạn cho phép (${maxAllowed} ngày cho ${monthsSpanned} tháng).`;
    }
  }

  if (!errMsg && sISO && totalDays === 0) {
    errMsg = 'Khoảng thời gian chọn chỉ rơi vào ngày nghỉ cuối tuần hoặc ngày lễ (0 ngày làm việc).';
  }

  leaveFormState.validationMsg = errMsg;
  leaveFormState.isValid = !errMsg;

  if (errMsg) {
    document.getElementById('lv-validation-msg').textContent = errMsg;
    alertBox.classList.remove('hidden');
  } else {
    alertBox.classList.add('hidden');
  }
}

/* ---------- KHỞI TẠO SỰ KIỆN ---------- */
function initLeaveHandlers() {
  const searchForm = document.getElementById('form-search-leaves');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      leaveState.searchQuery = document.getElementById('leave-search-input').value.trim();
      document.getElementById('btn-clear-leave-search').classList.toggle('hidden', !leaveState.searchQuery);
      loadLeavesPage(1);
    });
  }

  const typeInput = document.getElementById('lv-form-type-input');
  if (typeInput) {
    typeInput.addEventListener('focus', () => renderLeaveTypeSuggestions(typeInput.value));
    typeInput.addEventListener('input', (e) => renderLeaveTypeSuggestions(e.target.value));
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('lv-type-autocomplete-wrap');
      if (wrap && !wrap.contains(e.target)) {
        document.getElementById('lv-type-suggestions').classList.add('hidden');
      }
    });
  }

  const createForm = document.getElementById('form-create-leave');
  if (createForm) {
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      await runWithActionLock('create-leave', createForm, async () => {
        if (!leaveFormState.selectedType) {
          return showToast('Vui lòng chọn Loại phép từ danh sách gợi ý.', 'error');
        }
        if (!leaveFormState.startDateISO) {
          return showToast('Vui lòng chọn ngày nghỉ trên lịch.', 'error');
        }
        if (!leaveFormState.isValid) {
          return showToast(leaveFormState.validationMsg || 'Thông tin ngày nghỉ chưa hợp lệ.', 'error');
        }

        const fileInput = document.getElementById('lv-form-file');
        if (leaveFormState.selectedType.DinhKemMinhChung && (!fileInput.files || !fileInput.files.length)) {
          return showToast('Loại phép này bắt buộc phải đính kèm file minh chứng.', 'error');
        }

        const noiDung = document.getElementById('lv-form-content').value.trim();
        if (!noiDung) return showToast('Vui lòng nhập nội dung xin nghỉ phép.', 'error');

        showLoading(true, 'Đang tạo đơn xin nghỉ phép...', 'Đang lưu thông tin và cập nhật quỹ phép năm');
        try {
          const fileObj = leaveFormState.selectedType.DinhKemMinhChung
            ? await readFileAsBase64(fileInput)
            : null;

          const eISO = leaveFormState.endDateISO || leaveFormState.startDateISO;
          const res = await callAPI('createLeaveRequest', {
            maDonXinNghiPhep: document.getElementById('lv-form-code').value,
            maDanhMucPhep: leaveFormState.selectedType.MaDanhMucPhep,
            ngayBatDauNghi: formatVNFromISO(leaveFormState.startDateISO),
            ngayKetThucNghi: formatVNFromISO(eISO),
            ngayBatDauLoaiNghi: leaveFormState.startSession,
            ngayKetThucLoaiNghi: leaveFormState.endSession,
            tongSoNgayNghiThucTe: leaveFormState.calculatedDays,
            noiDungNghi: noiDung,
            nhanVienNhanBanGiao: document.getElementById('lv-form-handover').value,
            file: fileObj
          });

          showLoading(false);
          if (!res.success) return showToast(res.message, 'error');

          showToast(res.message, 'success');
          closeCreateLeaveModal();
          loadLeavesPage(1);
        } catch {
          showLoading(false);
          showToast('Lỗi kết nối khi tạo đơn nghỉ phép.', 'error');
        }
      });
    });
  }
}