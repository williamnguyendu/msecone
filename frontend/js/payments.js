window.DEFAULT_VN_BANKS = window.DEFAULT_VN_BANKS || [
  'Vietcombank (VCB)',
  'BIDV',
  'VietinBank',
  'Techcombank',
  'MB Bank (MB)',
  'ACB',
  'VPBank',
  'TPBank',
  'Sacombank',
  'VIB',
  'HDBank',
  'SHB',
  'OCB',
  'MSB',
  'Agribank'
];

window.paymentState = Object.assign(window.paymentState || {}, {
  banks: [...window.DEFAULT_VN_BANKS],
  groups: [],
  details: [],
  activeFiscalYear: null,
  statusFilter: 'ALL',
  searchQuery: '',
  currentPage: 1,
  totalPages: 1,
  pageSize: 20,
  items: [],
  selectedItem: null,
  editingItem: null,
  fileSlots: [
    { mode: 'empty', existingUrl: '' },
    { mode: 'empty', existingUrl: '' },
    { mode: 'empty', existingUrl: '' }
  ]
});

async function loadBankList() {
  try {
    const res = await fetch('./frontend/data/DS_nganhang.txt');
    if (res.ok) {
      const text = await res.text();
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length) {
        paymentState.banks = lines;
      }
    }
  } catch {}

  const datalist = document.getElementById('pay-bank-datalist');
  if (datalist) {
    datalist.innerHTML = paymentState.banks
      .map(b => `<option value="${escapeAttr(b)}"></option>`)
      .join('');
  }
}

function getPaymentStatusBadge(status) {
  const map = {
    'Chờ xem xét': 'bg-sky-100 text-sky-700',
    'Yêu cầu điều chỉnh': 'bg-amber-100 text-amber-800',
    'Đang xử lý': 'bg-indigo-100 text-indigo-700',
    'Đã thanh toán': 'bg-emerald-100 text-emerald-700',
    'Không hợp lệ': 'bg-rose-100 text-rose-700',
    'Đã huỷ': 'bg-slate-200 text-slate-600'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${escapeHTML(status || 'Chờ xem xét')}</span>`;
}

/* ==================== TẢI DỮ LIỆU THANH TOÁN CHI PHÍ ==================== */
async function loadPaymentsPage(page = 1) {
  const tbody = document.getElementById('payments-table-body');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7">${renderProgressLoader('Đang tải danh sách yêu cầu thanh toán...')}</td></tr>`;

  try {
    const res = await callAPI('getPaymentData', {
      status: paymentState.statusFilter,
      search: paymentState.searchQuery,
      page,
      pageSize: paymentState.pageSize
    });

    if (!res || !res.success) {
      const errMsg = (res && res.message) || 'Không thể tải dữ liệu thanh toán.';
      tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-rose-500">${escapeHTML(errMsg)}</td></tr>`;
      return showToast(errMsg, 'error');
    }

    loadedPages.payments = true;
    paymentState.groups = res.groups || [];
    paymentState.details = res.details || [];
    paymentState.activeFiscalYear = res.activeFiscalYear || null;

    const fyBadge = document.getElementById('pay-fiscal-year-badge');
    if (fyBadge) {
      fyBadge.textContent = paymentState.activeFiscalYear
        ? `Năm tài chính: ${paymentState.activeFiscalYear.TenNamTaiChinh}`
        : 'Chưa mở năm tài chính';
    }

    const s = res.summary || {};
    document.getElementById('pay-stat-pending-count').textContent = s.pendingCount || 0;
    document.getElementById('pay-stat-pending-amount').textContent = formatCurrency(s.pendingAmount || 0);
    document.getElementById('pay-stat-adjust-count').textContent = s.adjustCount || 0;
    document.getElementById('pay-stat-adjust-amount').textContent = formatCurrency(s.adjustAmount || 0);
    document.getElementById('pay-stat-paid-count').textContent = s.paidCount || 0;
    document.getElementById('pay-stat-paid-amount').textContent = formatCurrency(s.paidAmount || 0);

    paymentState.items = res.payments || [];
    const pg = res.pagination || { currentPage: 1, totalPages: 1, totalItems: paymentState.items.length };
    paymentState.currentPage = pg.currentPage;
    paymentState.totalPages = pg.totalPages;

    document.getElementById('pay-pagination-info').textContent =
      `Hiển thị trang ${pg.currentPage} / ${pg.totalPages} (Tổng ${pg.totalItems} yêu cầu)`;
    document.getElementById('pay-pagination-current').textContent = pg.currentPage;
    document.getElementById('btn-pay-prev').disabled = pg.currentPage <= 1;
    document.getElementById('btn-pay-next').disabled = pg.currentPage >= pg.totalPages;

    if (!paymentState.items.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-slate-400">Không có yêu cầu thanh toán nào phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = paymentState.items.map((item, idx) => {
      const fileCount = [item.FileDinhKem1, item.FileDinhKem2, item.FileDinhKem3].filter(Boolean).length;
      return `
        <tr onclick="openPaymentDetailModal(${idx})" class="hover:bg-sky-50/60 cursor-pointer transition">
          <td class="py-3.5 px-4 font-bold text-sky-700 whitespace-nowrap">${escapeHTML(item.MaYeuCauThanhToan)}</td>
          <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${escapeHTML(item.NgayYeuCau || '--')}</td>
          <td class="py-3.5 px-4 text-xs">
            <div class="font-bold text-slate-800">${escapeHTML(item.TenNhomChiPhiChiTiet || '--')}</div>
            <div class="text-slate-400">${escapeHTML(item.TenNhomChiPhi || '')}</div>
          </td>
          <td class="py-3.5 px-4 text-slate-600 max-w-xs truncate">${escapeHTML(item.NoiDungYeuCau || '--')}</td>
          <td class="py-3.5 px-4 font-extrabold text-slate-800 text-right whitespace-nowrap">${escapeHTML(formatCurrency(item.SoTienYeuCau))}</td>
          <td class="py-3.5 px-4 text-center whitespace-nowrap">
            ${fileCount > 0
              ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-xs font-bold"><i class="fa-solid fa-paperclip"></i>${fileCount}</span>`
              : '<span class="text-xs text-slate-300">--</span>'}
          </td>
          <td class="py-3.5 px-4 whitespace-nowrap">${getPaymentStatusBadge(item.TrangThaiYeuCau)}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Lỗi loadPaymentsPage:', err);
    tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải dữ liệu.</td></tr>';
    showToast('Lỗi kết nối khi tải dữ liệu.', 'error');
  }
}

function onPaymentFilterChange() {
  paymentState.statusFilter = document.getElementById('pay-status-filter').value;
  updatePaymentClearBtn();
  loadPaymentsPage(1);
}

function updatePaymentClearBtn() {
  const hasFilter = Boolean(paymentState.searchQuery || paymentState.statusFilter !== 'ALL');
  document.getElementById('btn-clear-pay-search').classList.toggle('hidden', !hasFilter);
}

function clearPaymentSearch() {
  document.getElementById('pay-search-input').value = '';
  document.getElementById('pay-status-filter').value = 'ALL';
  paymentState.searchQuery = '';
  paymentState.statusFilter = 'ALL';
  updatePaymentClearBtn();
  loadPaymentsPage(1);
}

function changePaymentPage(delta) {
  const next = paymentState.currentPage + delta;
  if (next >= 1 && next <= paymentState.totalPages) {
    loadPaymentsPage(next);
  }
}

/* ==================== CHI TIẾT YÊU CẦU THANH TOÁN ==================== */
function openPaymentDetailModal(index) {
  const item = paymentState.items[index];
  if (!item) return;
  paymentState.selectedItem = item;

  document.getElementById('pd-detail-code').textContent = item.MaYeuCauThanhToan;
  document.getElementById('pd-detail-status').innerHTML = getPaymentStatusBadge(item.TrangThaiYeuCau);
  document.getElementById('pd-detail-amount').textContent = formatCurrency(item.SoTienYeuCau);
  document.getElementById('pd-detail-req-date').textContent = item.NgayYeuCau || '--';
  document.getElementById('pd-detail-paid-date').textContent = item.NgayThanhToan || 'Chưa thanh toán';
  document.getElementById('pd-detail-group').textContent = item.TenNhomChiPhi || '--';
  document.getElementById('pd-detail-detail-cat').textContent = item.TenNhomChiPhiChiTiet || '--';
  document.getElementById('pd-detail-fiscal-year').textContent = item.TenNamTaiChinh || item.MaNamTaiChinh || '--';
  document.getElementById('pd-detail-bank').textContent = item.NganHang || '--';
  document.getElementById('pd-detail-acc-num').textContent = item.SoTaiKhoan || '--';
  document.getElementById('pd-detail-acc-name').textContent = item.ChuTaiKhoan || '--';
  document.getElementById('pd-detail-content').textContent = item.NoiDungYeuCau || '--';

  const files = [
    { label: 'File đính kèm 1', url: item.FileDinhKem1 },
    { label: 'File đính kèm 2', url: item.FileDinhKem2 },
    { label: 'File đính kèm 3', url: item.FileDinhKem3 }
  ].filter(f => sanitizeUrl(f.url) !== '#');

  const filesEl = document.getElementById('pd-detail-files');
  if (!files.length) {
    filesEl.innerHTML = '<div class="text-xs text-slate-400 italic">Không có chứng từ đính kèm.</div>';
  } else {
    filesEl.innerHTML = files.map(f => {
      const safeUrl = sanitizeUrl(f.url);
      const title = `${item.MaYeuCauThanhToan} - ${f.label}`;
      return `
        <div class="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between gap-2 text-xs">
          <span class="font-bold text-sky-900 truncate"><i class="fa-solid fa-file-invoice mr-2 text-sky-600"></i>${escapeHTML(f.label)}</span>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-url="${escapeAttr(safeUrl)}" data-title="${escapeAttr(title)}"
              onclick="openFilePreview(this.dataset.url, this.dataset.title)"
              class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold transition">
              <i class="fa-regular fa-eye mr-1"></i>Xem trước
            </button>
            <a href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer"
              class="px-2 py-1 rounded-lg bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 font-semibold transition" title="Mở tab mới">
              <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
          </div>
        </div>
      `;
    }).join('');
  }

  const isOwner = item.MaNhanVienYeuCau === currentUser.MaNhanVien;
  const canModify = isOwner && (item.TrangThaiYeuCau === 'Chờ xem xét' || item.TrangThaiYeuCau === 'Yêu cầu điều chỉnh');
  document.getElementById('btn-edit-payment').classList.toggle('hidden', !canModify);
  document.getElementById('btn-cancel-payment').classList.toggle('hidden', !canModify);

  document.getElementById('payment-detail-modal').classList.remove('hidden');
}

function closePaymentDetailModal() {
  document.getElementById('payment-detail-modal').classList.add('hidden');
}

async function openPaymentDetailByCode(code) {
  showLoading(true, 'Đang mở yêu cầu thanh toán...', `Đang tải thông tin mã ${code}`);
  try {
    const res = await callAPI('getPaymentByCode', { maYeuCau: code });
    showLoading(false);
    if (!res || !res.success) return showToast((res && res.message) || 'Không tìm thấy yêu cầu thanh toán.', 'error');

    const idx = paymentState.items.findIndex(i => i.MaYeuCauThanhToan === code);
    if (idx >= 0) {
      openPaymentDetailModal(idx);
    } else {
      paymentState.items.unshift(res.item);
      openPaymentDetailModal(0);
    }
  } catch {
    showLoading(false);
    showToast('Không thể tải chi tiết yêu cầu thanh toán.', 'error');
  }
}

/* ==================== FORM TẠO / CHỈNH SỬA YÊU CẦU THANH TOÁN ==================== */
function populatePaymentGroupDropdown(selectedGroupCode = '', selectedDetailCode = '') {
  const groupSelect = document.getElementById('pay-form-group');
  groupSelect.innerHTML = '<option value="">-- Chọn nhóm chi phí --</option>' +
    paymentState.groups.map(g =>
      `<option value="${escapeAttr(g.MaNhomChiPhi)}">${escapeHTML(g.TenNhomChiPhi)}</option>`
    ).join('');

  if (selectedGroupCode) {
    groupSelect.value = selectedGroupCode;
  }
  onPaymentGroupChange(selectedDetailCode);
}

function onPaymentGroupChange(preselectDetailCode = '') {
  const selectedGroup = document.getElementById('pay-form-group').value;
  const detailSelect = document.getElementById('pay-form-detail-cat');

  const filteredDetails = selectedGroup
    ? paymentState.details.filter(d => d.MaNhomChiPhi === selectedGroup)
    : paymentState.details;

  detailSelect.innerHTML = '<option value="">-- Chọn chi tiết chi phí --</option>' +
    filteredDetails.map(d =>
      `<option value="${escapeAttr(d.MaNhomChiPhiChiTiet)}">${escapeHTML(d.TenNhomChiPhiChiTiet)}</option>`
    ).join('');

  if (preselectDetailCode) {
    detailSelect.value = preselectDetailCode;
  }
}

function onPaymentAmountInput() {
  const val = Number(document.getElementById('pay-form-amount').value) || 0;
  document.getElementById('pay-form-amount-preview').textContent = formatCurrency(val);
}

function renderPaymentFileSlotUI(slotIdx) {
  const slot = paymentState.fileSlots[slotIdx - 1];
  const labelEl = document.getElementById(`pay-file-label-${slotIdx}`);
  const actionsEl = document.getElementById(`pay-file-actions-${slotIdx}`);
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);

  if (slot.mode === 'new' && inputEl.files && inputEl.files[0]) {
    labelEl.textContent = `Tệp mới: ${inputEl.files[0].name}`;
    labelEl.className = 'text-[11px] text-emerald-700 font-semibold truncate';
    actionsEl.innerHTML = `
      <button type="button" onclick="clearPaymentFileSlot(${slotIdx})"
        class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold" title="Bỏ chọn">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
  } else if (slot.mode === 'keep' && slot.existingUrl) {
    const safeUrl = sanitizeUrl(slot.existingUrl);
    labelEl.textContent = 'Đang giữ tệp đã tải lên';
    labelEl.className = 'text-[11px] text-sky-700 font-semibold truncate';
    actionsEl.innerHTML = `
      <button type="button" data-url="${escapeAttr(safeUrl)}" data-title="${escapeAttr('File đính kèm ' + slotIdx)}"
        onclick="openFilePreview(this.dataset.url, this.dataset.title)"
        class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold" title="Xem file hiện tại">
        <i class="fa-regular fa-eye"></i>
      </button>
      <button type="button" onclick="clearPaymentFileSlot(${slotIdx})"
        class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold" title="Xoá file này">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
  } else {
    labelEl.textContent = 'Chưa chọn tệp';
    labelEl.className = 'text-[11px] text-slate-400 truncate';
    actionsEl.innerHTML = '';
  }
}

function onPaymentFileChange(slotIdx) {
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    inputEl.value = '';
    return showToast(`File đính kèm ${slotIdx} vượt quá dung lượng tối đa 10MB.`, 'error');
  }

  paymentState.fileSlots[slotIdx - 1].mode = 'new';
  renderPaymentFileSlotUI(slotIdx);
}

function clearPaymentFileSlot(slotIdx) {
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);
  inputEl.value = '';
  paymentState.fileSlots[slotIdx - 1] = { mode: 'empty', existingUrl: '' };
  renderPaymentFileSlotUI(slotIdx);
}

function openCreatePaymentModal() {
  paymentState.editingItem = null;
  document.getElementById('form-payment-submit').reset();
  document.getElementById('pay-form-modal-title').textContent = 'Tạo yêu cầu thanh toán chi phí';

  populatePaymentGroupDropdown('', '');
  document.getElementById('pay-form-amount-preview').textContent = '0 ₫';

  if (currentUser && currentUser.HoTenNhanVien) {
    document.getElementById('pay-form-acc-name').value = removeAccents(currentUser.HoTenNhanVien).toUpperCase();
  }

  for (let i = 1; i <= 3; i++) {
    document.getElementById(`pay-file-input-${i}`).value = '';
    paymentState.fileSlots[i - 1] = { mode: 'empty', existingUrl: '' };
    renderPaymentFileSlotUI(i);
  }

  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function openEditPaymentModalFromDetail() {
  const item = paymentState.selectedItem;
  if (!item) return;

  closePaymentDetailModal();
  paymentState.editingItem = item;
  document.getElementById('form-payment-submit').reset();
  document.getElementById('pay-form-modal-title').textContent = `Chỉnh sửa yêu cầu ${item.MaYeuCauThanhToan}`;

  populatePaymentGroupDropdown(item.MaNhomChiPhi, item.MaNhomChiPhiChiTiet);
  document.getElementById('pay-form-amount').value = item.SoTienYeuCau;
  onPaymentAmountInput();
  document.getElementById('pay-form-content').value = item.NoiDungYeuCau || '';
  document.getElementById('pay-form-bank').value = item.NganHang || '';
  document.getElementById('pay-form-acc-num').value = item.SoTaiKhoan || '';
  document.getElementById('pay-form-acc-name').value = item.ChuTaiKhoan || '';

  const existingFiles = [item.FileDinhKem1, item.FileDinhKem2, item.FileDinhKem3];
  for (let i = 1; i <= 3; i++) {
    document.getElementById(`pay-file-input-${i}`).value = '';
    const url = existingFiles[i - 1] || '';
    paymentState.fileSlots[i - 1] = url
      ? { mode: 'keep', existingUrl: url }
      : { mode: 'empty', existingUrl: '' };
    renderPaymentFileSlotUI(i);
  }

  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function closePaymentFormModal() {
  document.getElementById('payment-form-modal').classList.add('hidden');
}

/* ==================== HUỶ YÊU CẦU THANH TOÁN ==================== */
function openPaymentCancelConfirmModal() {
  const item = paymentState.selectedItem;
  if (!item) return;
  document.getElementById('pay-cancel-code').textContent = item.MaYeuCauThanhToan;
  document.getElementById('payment-cancel-modal').classList.remove('hidden');
}

function closePaymentCancelConfirmModal() {
  document.getElementById('payment-cancel-modal').classList.add('hidden');
}

async function confirmCancelPayment() {
  const item = paymentState.selectedItem;
  if (!item) return;

  await runWithActionLock(`cancel-payment:${item.MaYeuCauThanhToan}`, null, async () => {
    closePaymentCancelConfirmModal();
    showLoading(true, 'Đang huỷ yêu cầu thanh toán...', 'Đang cập nhật trạng thái yêu cầu');
    try {
      const res = await callAPI('cancelPaymentRequest', { maYeuCauThanhToan: item.MaYeuCauThanhToan });
      showLoading(false);
      if (!res || !res.success) return showToast((res && res.message) || 'Không thể huỷ yêu cầu.', 'error');

      showToast(res.message, 'success');
      closePaymentDetailModal();
      loadPaymentsPage(paymentState.currentPage);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi huỷ yêu cầu thanh toán.', 'error');
    }
  });
}

/* ==================== KHỞI TẠO SỰ KIỆN ==================== */
function initPaymentHandlers() {
  const searchForm = document.getElementById('form-search-payments');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      paymentState.searchQuery = document.getElementById('pay-search-input').value.trim();
      updatePaymentClearBtn();
      loadPaymentsPage(1);
    });
  }

  const submitForm = document.getElementById('form-payment-submit');
  if (submitForm) {
    submitForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      await runWithActionLock('save-payment', submitForm, async () => {
        const maNhomChiPhiChiTiet = document.getElementById('pay-form-detail-cat').value.trim();
        const soTienYeuCau = Number(document.getElementById('pay-form-amount').value) || 0;
        const noiDungYeuCau = document.getElementById('pay-form-content').value.trim();
        const nganHang = document.getElementById('pay-form-bank').value.trim();
        const soTaiKhoan = document.getElementById('pay-form-acc-num').value.trim();
        const chuTaiKhoan = document.getElementById('pay-form-acc-name').value.trim().toUpperCase();

        if (!maNhomChiPhiChiTiet) return showToast('Vui lòng chọn Nhóm chi phí chi tiết.', 'error');
        if (soTienYeuCau <= 0) return showToast('Số tiền yêu cầu phải lớn hơn 0.', 'error');
        if (!noiDungYeuCau) return showToast('Vui lòng nhập nội dung yêu cầu thanh toán.', 'error');
        if (!nganHang || !soTaiKhoan || !chuTaiKhoan) {
          return showToast('Vui lòng nhập đầy đủ thông tin tài khoản ngân hàng.', 'error');
        }

        const isEditing = Boolean(paymentState.editingItem);
        showLoading(
          true,
          isEditing ? 'Đang cập nhật yêu cầu thanh toán...' : 'Đang gửi yêu cầu thanh toán...',
          'Hệ thống đang tải chứng từ và lưu dữ liệu'
        );

        try {
          const filesPayload = [];
          for (let i = 1; i <= 3; i++) {
            const slot = paymentState.fileSlots[i - 1];
            const inputEl = document.getElementById(`pay-file-input-${i}`);
            if (slot.mode === 'new' && inputEl.files && inputEl.files.length > 0) {
              filesPayload.push(await readFileAsBase64(inputEl));
            } else if (slot.mode === 'keep' && slot.existingUrl) {
              filesPayload.push('KEEP');
            } else {
              filesPayload.push(null);
            }
          }

          const actionName = isEditing ? 'updatePaymentRequest' : 'createPaymentRequest';
          const payload = {
            maYeuCauThanhToan: isEditing ? paymentState.editingItem.MaYeuCauThanhToan : '',
            maNhomChiPhiChiTiet,
            soTienYeuCau,
            noiDungYeuCau,
            nganHang,
            soTaiKhoan,
            chuTaiKhoan,
            files: filesPayload
          };

          const res = await callAPI(actionName, payload);
          showLoading(false);
          if (!res || !res.success) {
            return showToast((res && res.message) || 'Không thể lưu yêu cầu thanh toán.', 'error');
          }

          showToast(res.message, 'success');
          closePaymentFormModal();
          loadPaymentsPage(1);
        } catch {
          showLoading(false);
          showToast('Lỗi kết nối khi lưu yêu cầu thanh toán.', 'error');
        }
      });
    });
  }
}