window.leaveApprovalState = Object.assign(window.leaveApprovalState || {}, {
  filterYear: 'ALL',
  searchQuery: '',
  currentPage: 1,
  totalPages: 1,
  pageSize: 20,
  items: [],
  selectedItem: null
});

async function loadLeaveApprovalsPage(page = 1) {
  const tbody = document.getElementById('la-table-body');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="9">${renderProgressLoader('Đang tải danh sách đơn cần phê duyệt...')}</td></tr>`;

  try {
    const res = await callAPI('getLeaveApprovals', {
      filterYear: leaveApprovalState.filterYear,
      search: leaveApprovalState.searchQuery,
      page: page,
      pageSize: leaveApprovalState.pageSize
    });

    if (!res || !res.success) {
      const msg = (res && res.message) || 'Không có quyền truy cập.';
      tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-rose-500">${escapeHTML(msg)}</td></tr>`;
      return showToast(msg, 'error');
    }

    loadedPages.leaveApprovals = true;

    const yearSelect = document.getElementById('la-filter-year');
    if (yearSelect) {
      const years = res.availableYears || [new Date().getFullYear()];
      yearSelect.innerHTML =
        `<option value="ALL">Tất cả các năm</option>` +
        years.map(y => `<option value="${Number(y)}">Năm ${Number(y)}</option>`).join('');
      yearSelect.value = String(leaveApprovalState.filterYear);
    }

    leaveApprovalState.items = res.items || res.leaves || [];
    const pg = res.pagination || { currentPage: 1, totalPages: 1, totalItems: leaveApprovalState.items.length };
    leaveApprovalState.currentPage = pg.currentPage;
    leaveApprovalState.totalPages = pg.totalPages;

    document.getElementById('la-pagination-info').textContent =
      `Hiển thị trang ${pg.currentPage} / ${pg.totalPages} (Tổng ${pg.totalItems} đơn)`;
    document.getElementById('la-pagination-current').textContent = pg.currentPage;
    document.getElementById('btn-la-prev').disabled = pg.currentPage <= 1;
    document.getElementById('btn-la-next').disabled = pg.currentPage >= pg.totalPages;

    if (!leaveApprovalState.items.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="py-8 text-center text-slate-400">Không có đơn nghỉ phép nào cần phê duyệt.</td></tr>';
      return;
    }

    tbody.innerHTML = leaveApprovalState.items.map((item, idx) => `
      <tr onclick="openLeaveApprovalDetailModal(${idx})" class="hover:bg-sky-50/60 cursor-pointer transition">
        <td class="py-3.5 px-4 font-semibold text-sky-700 whitespace-nowrap">${escapeHTML(item.MaDonXinNghiPhep)}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="font-semibold text-slate-800">${escapeHTML(item.HoTen_XinNghi)}</div>
          <div class="text-xs text-slate-400">${escapeHTML(item.MaNhanVien_XinNghi)}</div>
        </td>
        <td class="py-3.5 px-4 text-xs">
          <div class="font-semibold text-slate-700">${escapeHTML(item.TenLoaiPhep)}</div>
          <div class="text-slate-400">${escapeHTML(item.MaDanhMucPhep)}</div>
        </td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${escapeHTML(item.NgayBatDauNghi)}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${escapeHTML(item.NgayKetThucNghi)}</td>
        <td class="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">${escapeHTML(item.TongSoNgayNghiThucTe)} ngày</td>
        <td class="py-3.5 px-4 text-slate-600 max-w-xs truncate">${escapeHTML(item.NoiDungNghi)}</td>
        <td class="py-3.5 px-4">${getLeaveStatusBadge(item.TrangThai)}</td>
        <td class="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">${escapeHTML(item.ThoiGianTaoDon || '--')}</td>
      </tr>
    `).join('');
  } catch {
    tbody.innerHTML = '<tr><td colspan="9" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải danh sách phê duyệt.</td></tr>';
  }
}

function onLeaveApprovalYearChange(val) {
  leaveApprovalState.filterYear = val === 'ALL' ? 'ALL' : Number(val);
  loadLeaveApprovalsPage(1);
}

function changeLeaveApprovalPage(delta) {
  const next = leaveApprovalState.currentPage + delta;
  if (next >= 1 && next <= leaveApprovalState.totalPages) loadLeaveApprovalsPage(next);
}

function clearLeaveApprovalSearch() {
  document.getElementById('la-search-input').value = '';
  leaveApprovalState.searchQuery = '';
  document.getElementById('btn-clear-la-search').classList.add('hidden');
  loadLeaveApprovalsPage(1);
}

function populateLeaveApprovalDetail(item) {
  leaveApprovalState.selectedItem = item;

  document.getElementById('la-detail-code').textContent = item.MaDonXinNghiPhep;
  document.getElementById('la-detail-type').textContent = `${item.TenLoaiPhep} (${item.MaDanhMucPhep})`;
  document.getElementById('la-detail-status').innerHTML = getLeaveStatusBadge(item.TrangThai);

  document.getElementById('la-detail-start-date').textContent = item.NgayBatDauNghi || '--';
  document.getElementById('la-detail-start-session').innerHTML = getSessionBadge(item.NgayBatDauNghi_LoaiNghi);
  document.getElementById('la-detail-end-date').textContent = item.NgayKetThucNghi || '--';
  document.getElementById('la-detail-end-session').innerHTML = getSessionBadge(item.NgayKetThucNghi_LoaiNghi);
  document.getElementById('la-detail-total-days').textContent = `${item.TongSoNgayNghiThucTe} ngày`;

  document.getElementById('la-detail-requester').textContent = `${item.HoTen_XinNghi} (${item.MaNhanVien_XinNghi})`;
  document.getElementById('la-detail-handover').textContent = item.NhanVienNhanBanGiao ? `${item.HoTen_BanGiao} (${item.NhanVienNhanBanGiao})` : 'Không có';
  document.getElementById('la-detail-content').textContent = item.NoiDungNghi || '--';
  document.getElementById('la-detail-created').textContent = item.ThoiGianTaoDon || '--';
  document.getElementById('la-detail-approved-at').textContent = item.ThoiGianPheDuyet || 'Chưa phê duyệt';
  document.getElementById('la-detail-note').textContent = item.GhiChu || 'Không có ghi chú.';

  const fileEl = document.getElementById('la-detail-file');
  const safeUrl = sanitizeUrl(item.FileDinhKem);
  if (item.FileDinhKem && safeUrl !== '#') {
    const title = `Minh chứng đơn ${item.MaDonXinNghiPhep}`;
    fileEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-50 border border-sky-100">
        <span class="text-sky-800 font-semibold truncate"><i class="fa-solid fa-paperclip mr-2"></i>File đính kèm minh chứng</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-url="${escapeAttr(safeUrl)}" data-title="${escapeAttr(title)}"
            onclick="openFilePreview(this.dataset.url, this.dataset.title)"
            class="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold transition">
            <i class="fa-regular fa-eye mr-1"></i>Xem trước
          </button>
          <a href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer"
            class="px-2 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 font-semibold transition" title="Mở tab mới">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
      </div>
    `;
  } else {
    fileEl.innerHTML = '<span class="text-slate-400">Không có file đính kèm.</span>';
  }

  const isPending = item.TrangThai === 'Chờ duyệt';
  document.getElementById('la-action-buttons').classList.toggle('hidden', !isPending);
  document.getElementById('la-detail-modal').classList.remove('hidden');
}

function openLeaveApprovalDetailModal(idx) {
  const item = leaveApprovalState.items[idx];
  if (item) populateLeaveApprovalDetail(item);
}

async function openLeaveApprovalDetailByCode(code) {
  showLoading(true, 'Đang mở chi tiết đơn nghỉ phép...', `Đang tải thông tin mã ${code}`);
  try {
    const res = await callAPI('getLeaveByCode', { maDon: code });
    showLoading(false);
    if (!res.success) return showToast(res.message, 'error');
    populateLeaveApprovalDetail(res.item);
  } catch {
    showLoading(false);
    showToast('Không thể tải chi tiết đơn nghỉ phép.', 'error');
  }
}

function closeLeaveApprovalDetailModal() {
  document.getElementById('la-detail-modal').classList.add('hidden');
}

/* ---------- DUYỆT ĐƠN ---------- */
function openApproveConfirmModal() {
  const item = leaveApprovalState.selectedItem;
  if (!item) return;
  document.getElementById('la-approve-confirm-code').textContent = item.MaDonXinNghiPhep;
  document.getElementById('la-approve-confirm-emp').textContent = item.HoTen_XinNghi;
  document.getElementById('la-approve-confirm-modal').classList.remove('hidden');
}

function closeApproveConfirmModal() {
  document.getElementById('la-approve-confirm-modal').classList.add('hidden');
}

async function confirmApproveLeave() {
  const item = leaveApprovalState.selectedItem;
  if (!item) return;

  await runWithActionLock(`approve-leave:${item.MaDonXinNghiPhep}`, null, async () => {
    closeApproveConfirmModal();
    showLoading(true, 'Đang phê duyệt đơn nghỉ phép...', 'Đang cập nhật quỹ phép năm và gửi thông báo');
    try {
      const res = await callAPI('approveLeaveRequest', { maDon: item.MaDonXinNghiPhep });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      closeLeaveApprovalDetailModal();
      loadLeaveApprovalsPage(leaveApprovalState.currentPage);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi duyệt đơn nghỉ phép.', 'error');
    }
  });
}

/* ---------- TỪ CHỐI ĐƠN ---------- */
function openRejectConfirmModal() {
  const item = leaveApprovalState.selectedItem;
  if (!item) return;
  document.getElementById('la-reject-confirm-code').textContent = item.MaDonXinNghiPhep;
  document.getElementById('la-reject-reason').value = '';
  document.getElementById('la-reject-confirm-modal').classList.remove('hidden');
}

function closeRejectConfirmModal() {
  document.getElementById('la-reject-confirm-modal').classList.add('hidden');
}

function initLeaveApprovalHandlers() {
  const searchForm = document.getElementById('form-search-leave-approvals');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      leaveApprovalState.searchQuery = document.getElementById('la-search-input').value.trim();
      document.getElementById('btn-clear-la-search').classList.toggle('hidden', !leaveApprovalState.searchQuery);
      loadLeaveApprovalsPage(1);
    });
  }

  const rejectForm = document.getElementById('form-reject-leave');
  if (rejectForm) {
    rejectForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const item = leaveApprovalState.selectedItem;
      if (!item) return;

      const reason = document.getElementById('la-reject-reason').value.trim();
      if (!reason) return showToast('Vui lòng nhập lý do từ chối.', 'error');

      await runWithActionLock(`reject-leave:${item.MaDonXinNghiPhep}`, rejectForm, async () => {
        closeRejectConfirmModal();
        showLoading(true, 'Đang từ chối đơn nghỉ phép...', 'Đang cập nhật trạng thái và gửi thông báo');
        try {
          const res = await callAPI('rejectLeaveRequest', { maDon: item.MaDonXinNghiPhep, ghiChu: reason });
          showLoading(false);
          if (!res.success) return showToast(res.message, 'error');

          showToast(res.message, 'success');
          closeLeaveApprovalDetailModal();
          loadLeaveApprovalsPage(leaveApprovalState.currentPage);
        } catch {
          showLoading(false);
          showToast('Lỗi kết nối khi từ chối đơn nghỉ phép.', 'error');
        }
      });
    });
  }
}