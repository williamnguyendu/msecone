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
  'Agribank',
  'Eximbank',
  'SeABank',
  'LPBank',
  'Nam A Bank',
  'ABBank'
];

function getPaymentState() {
  if (!window.paymentState || typeof window.paymentState !== 'object') {
    window.paymentState = {};
  }
  const ps = window.paymentState;
  if (!Array.isArray(ps.banks) || !ps.banks.length) {
    ps.banks = [...window.DEFAULT_VN_BANKS];
  }
  if (!Array.isArray(ps.items)) ps.items = [];
  if (!ps.statusFilter) ps.statusFilter = 'ALL';
  if (typeof ps.searchQuery !== 'string') ps.searchQuery = '';
  if (!ps.currentPage) ps.currentPage = 1;
  if (!ps.totalPages) ps.totalPages = 1;
  if (!ps.pageSize) ps.pageSize = 20;
  if (!Array.isArray(ps.fileSlots) || ps.fileSlots.length !== 3) {
    ps.fileSlots = [
      { mode: 'empty', existingUrl: '' },
      { mode: 'empty', existingUrl: '' },
      { mode: 'empty', existingUrl: '' }
    ];
  }
  return ps;
}

async function loadBankList() {
  const ps = getPaymentState();
  const candidateUrls = [
    './frontend/data/DS_nganhang.txt',
    './data/DS_nganhang.txt',
    'DS_nganhang.txt'
  ];

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url);
      if (res && res.ok) {
        const text = await res.text();
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length) {
          ps.banks = lines;
          break;
        }
      }
    } catch {}
  }
}

/* ==================== ĐỊNH DẠNG SỐ TIỀN HÀNG NGHÌN ==================== */
function parsePaymentAmountRaw(val) {
  const digits = String(val || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatPaymentAmountDisplay(val) {
  const num = parsePaymentAmountRaw(val);
  return num > 0 ? num.toLocaleString('vi-VN') : '';
}

function onPaymentAmountInput(inputEl) {
  const el = inputEl || document.getElementById('pay-form-amount');
  if (!el) return;
  el.value = formatPaymentAmountDisplay(el.value);
}

/* ==================== AUTOCOMPLETE NGÂN HÀNG ==================== */
function renderBankSuggestions(query = '') {
  const ps = getPaymentState();
  const listEl = document.getElementById('pay-bank-suggestions');
  if (!listEl) return;

  const banksList = Array.isArray(ps.banks) && ps.banks.length ? ps.banks : window.DEFAULT_VN_BANKS;
  const norm = removeAccents(String(query || '').trim().toLowerCase());
  const matches = norm
    ? banksList.filter(b => removeAccents(b.toLowerCase()).includes(norm))
    : banksList;

  if (!matches.length) {
    listEl.innerHTML = '<li class="px-3.5 py-2.5 text-xs text-slate-400">Không tìm thấy ngân hàng phù hợp</li>';
  } else {
    listEl.innerHTML = matches.slice(0, 30).map(b => `
      <li data-bank="${escapeAttr(b)}" onclick="selectPaymentBank(this.dataset.bank)"
        class="px-3.5 py-2 text-sm text-slate-700 hover:bg-sky-50 hover:text-sky-700 font-medium cursor-pointer transition">
        ${escapeHTML(b)}
      </li>
    `).join('');
  }
  listEl.classList.remove('hidden');
}

function selectPaymentBank(bankName) {
  const input = document.getElementById('pay-form-bank');
  if (input) input.value = bankName;
  const listEl = document.getElementById('pay-bank-suggestions');
  if (listEl) listEl.classList.add('hidden');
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
  const ps = getPaymentState();
  const tbody = document.getElementById('payments-table-body');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7">${renderProgressLoader('Đang tải danh sách yêu cầu thanh toán...')}</td></tr>`;

  try {
    const res = await callAPI('getPaymentData', {
      status: ps.statusFilter,
      search: ps.searchQuery,
      page,
      pageSize: ps.pageSize
    });

    if (!res || !res.success) {
      const errMsg = (res && res.message) || 'Không thể tải dữ liệu thanh toán.';
      tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-rose-500">${escapeHTML(errMsg)}</td></tr>`;
      return showToast(errMsg, 'error');
    }

    loadedPages.payments = true;
    ps.activeFiscalYear = res.activeFiscalYear || null;

    const fyBadge = document.getElementById('pay-fiscal-year-badge');
    if (fyBadge) {
      fyBadge.textContent = ps.activeFiscalYear
        ? `Năm tài chính: ${ps.activeFiscalYear.TenNamTaiChinh}`
        : 'Chưa mở năm tài chính';
    }

    const s = res.summary || {};
    document.getElementById('pay-stat-pending-count').textContent = s.pendingCount || 0;
    document.getElementById('pay-stat-pending-amount').textContent = formatCurrency(s.pendingAmount || 0);
    document.getElementById('pay-stat-adjust-count').textContent = s.adjustCount || 0;
    document.getElementById('pay-stat-adjust-amount').textContent = formatCurrency(s.adjustAmount || 0);
    document.getElementById('pay-stat-paid-count').textContent = s.paidCount || 0;
    document.getElementById('pay-stat-paid-amount').textContent = formatCurrency(s.paidAmount || 0);

    ps.items = res.payments || [];
    const pg = res.pagination || { currentPage: 1, totalPages: 1, totalItems: ps.items.length };
    ps.currentPage = pg.currentPage;
    ps.totalPages = pg.totalPages;

    document.getElementById('pay-pagination-info').textContent =
      `Hiển thị trang ${pg.currentPage} / ${pg.totalPages} (Tổng ${pg.totalItems} yêu cầu)`;
    document.getElementById('pay-pagination-current').textContent = pg.currentPage;
    document.getElementById('btn-pay-prev').disabled = pg.currentPage <= 1;
    document.getElementById('btn-pay-next').disabled = pg.currentPage >= pg.totalPages;

    if (!ps.items.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-slate-400">Không có yêu cầu thanh toán nào phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = ps.items.map((item, idx) => {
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
  const ps = getPaymentState();
  ps.statusFilter = document.getElementById('pay-status-filter').value;
  updatePaymentClearBtn();
  loadPaymentsPage(1);
}

function updatePaymentClearBtn() {
  const ps = getPaymentState();
  const hasFilter = Boolean(ps.searchQuery || ps.statusFilter !== 'ALL');
  document.getElementById('btn-clear-pay-search').classList.toggle('hidden', !hasFilter);
}

function clearPaymentSearch() {
  const ps = getPaymentState();
  document.getElementById('pay-search-input').value = '';
  document.getElementById('pay-status-filter').value = 'ALL';
  ps.searchQuery = '';
  ps.statusFilter = 'ALL';
  updatePaymentClearBtn();
  loadPaymentsPage(1);
}

function changePaymentPage(delta) {
  const ps = getPaymentState();
  const next = ps.currentPage + delta;
  if (next >= 1 && next <= ps.totalPages) {
    loadPaymentsPage(next);
  }
}

/* ==================== CHI TIẾT YÊU CẦU THANH TOÁN ==================== */
function openPaymentDetailModal(index) {
  const ps = getPaymentState();
  const item = ps.items[index];
  if (!item) return;
  ps.selectedItem = item;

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
    { label: 'Chứng từ 1', url: item.FileDinhKem1 },
    { label: 'Chứng từ 2', url: item.FileDinhKem2 },
    { label: 'Chứng từ 3', url: item.FileDinhKem3 }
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
  const ps = getPaymentState();
  showLoading(true, 'Đang mở yêu cầu thanh toán...', `Đang tải thông tin mã ${code}`);
  try {
    const res = await callAPI('getPaymentByCode', { maYeuCau: code });
    showLoading(false);
    if (!res || !res.success) return showToast((res && res.message) || 'Không tìm thấy yêu cầu thanh toán.', 'error');

    const idx = ps.items.findIndex(i => i.MaYeuCauThanhToan === code);
    if (idx >= 0) {
      openPaymentDetailModal(idx);
    } else {
      ps.items.unshift(res.item);
      openPaymentDetailModal(0);
    }
  } catch {
    showLoading(false);
    showToast('Không thể tải chi tiết yêu cầu thanh toán.', 'error');
  }
}

/* ==================== FORM TẠO / CHỈNH SỬA YÊU CẦU THANH TOÁN ==================== */
function triggerPaymentFileInput(slotIdx) {
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);
  if (inputEl) inputEl.click();
}

function renderPaymentFileSlotUI(slotIdx) {
  const ps = getPaymentState();
  const slot = ps.fileSlots[slotIdx - 1];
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
      <button type="button" data-url="${escapeAttr(safeUrl)}" data-title="${escapeAttr('Chứng từ ' + slotIdx)}"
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
  const ps = getPaymentState();
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    inputEl.value = '';
    return showToast(`Chứng từ ${slotIdx} vượt quá dung lượng tối đa 10MB.`, 'error');
  }

  ps.fileSlots[slotIdx - 1].mode = 'new';
  renderPaymentFileSlotUI(slotIdx);
}

function clearPaymentFileSlot(slotIdx) {
  const ps = getPaymentState();
  const inputEl = document.getElementById(`pay-file-input-${slotIdx}`);
  inputEl.value = '';
  ps.fileSlots[slotIdx - 1] = { mode: 'empty', existingUrl: '' };
  renderPaymentFileSlotUI(slotIdx);
}

function openCreatePaymentModal() {
  const ps = getPaymentState();
  ps.editingItem = null;
  document.getElementById('form-payment-submit').reset();
  document.getElementById('pay-form-modal-title').textContent = 'Tạo yêu cầu thanh toán chi phí';
  document.getElementById('pay-form-amount').value = '';

  const sugEl = document.getElementById('pay-bank-suggestions');
  if (sugEl) sugEl.classList.add('hidden');

  if (currentUser && currentUser.HoTenNhanVien) {
    document.getElementById('pay-form-acc-name').value = removeAccents(currentUser.HoTenNhanVien).toUpperCase();
  }

  for (let i = 1; i <= 3; i++) {
    document.getElementById(`pay-file-input-${i}`).value = '';
    ps.fileSlots[i - 1] = { mode: 'empty', existingUrl: '' };
    renderPaymentFileSlotUI(i);
  }

  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function openEditPaymentModalFromDetail() {
  const ps = getPaymentState();
  const item = ps.selectedItem;
  if (!item) return;

  const canEdit = item.TrangThaiYeuCau === 'Chờ xem xét' || item.TrangThaiYeuCau === 'Yêu cầu điều chỉnh';
  if (!canEdit) {
    return showToast('Chỉ được chỉnh sửa yêu cầu ở trạng thái Chờ xem xét hoặc Yêu cầu điều chỉnh.', 'error');
  }

  closePaymentDetailModal();
  ps.editingItem = item;
  document.getElementById('form-payment-submit').reset();
  document.getElementById('pay-form-modal-title').textContent = `Chỉnh sửa yêu cầu ${item.MaYeuCauThanhToan}`;

  document.getElementById('pay-form-amount').value = formatPaymentAmountDisplay(item.SoTienYeuCau);
  document.getElementById('pay-form-content').value = item.NoiDungYeuCau || '';
  document.getElementById('pay-form-bank').value = item.NganHang || '';
  document.getElementById('pay-form-acc-num').value = item.SoTaiKhoan || '';
  document.getElementById('pay-form-acc-name').value = item.ChuTaiKhoan || '';

  const sugEl = document.getElementById('pay-bank-suggestions');
  if (sugEl) sugEl.classList.add('hidden');

  const existingFiles = [item.FileDinhKem1, item.FileDinhKem2, item.FileDinhKem3];
  for (let i = 1; i <= 3; i++) {
    document.getElementById(`pay-file-input-${i}`).value = '';
    const url = existingFiles[i - 1] || '';
    ps.fileSlots[i - 1] = url
      ? { mode: 'keep', existingUrl: url }
      : { mode: 'empty', existingUrl: '' };
    renderPaymentFileSlotUI(i);
  }

  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function closePaymentFormModal() {
  const sugEl = document.getElementById('pay-bank-suggestions');
  if (sugEl) sugEl.classList.add('hidden');
  document.getElementById('payment-form-modal').classList.add('hidden');
}

/* ==================== HUỶ YÊU CẦU THANH TOÁN ==================== */
function openPaymentCancelConfirmModal() {
  const ps = getPaymentState();
  const item = ps.selectedItem;
  if (!item) return;
  document.getElementById('pay-cancel-code').textContent = item.MaYeuCauThanhToan;
  document.getElementById('payment-cancel-modal').classList.remove('hidden');
}

function closePaymentCancelConfirmModal() {
  document.getElementById('payment-cancel-modal').classList.add('hidden');
}

async function confirmCancelPayment() {
  const ps = getPaymentState();
  const item = ps.selectedItem;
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
      loadPaymentsPage(ps.currentPage);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi huỷ yêu cầu thanh toán.', 'error');
    }
  });
}

/* ==================== KHỞI TẠO SỰ KIỆN ==================== */
function initPaymentHandlers() {
  const ps = getPaymentState();
  loadBankList();

  const bankInput = document.getElementById('pay-form-bank');
  if (bankInput) {
    bankInput.addEventListener('focus', () => renderBankSuggestions(bankInput.value));
    bankInput.addEventListener('input', (e) => renderBankSuggestions(e.target.value));
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('pay-bank-autocomplete-wrap');
      if (wrap && !wrap.contains(e.target)) {
        const sugEl = document.getElementById('pay-bank-suggestions');
        if (sugEl) sugEl.classList.add('hidden');
      }
    });
  }

  const searchForm = document.getElementById('form-search-payments');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      ps.searchQuery = document.getElementById('pay-search-input').value.trim();
      updatePaymentClearBtn();
      loadPaymentsPage(1);
    });
  }

  const submitForm = document.getElementById('form-payment-submit');
  if (submitForm) {
    submitForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      await runWithActionLock('save-payment', submitForm, async () => {
        const soTienYeuCau = parsePaymentAmountRaw(document.getElementById('pay-form-amount').value);
        const noiDungYeuCau = document.getElementById('pay-form-content').value.trim();
        const nganHang = document.getElementById('pay-form-bank').value.trim();
        const soTaiKhoan = document.getElementById('pay-form-acc-num').value.trim();
        const chuTaiKhoan = document.getElementById('pay-form-acc-name').value.trim().toUpperCase();

        if (soTienYeuCau <= 0) return showToast('Số tiền yêu cầu phải lớn hơn 0.', 'error');
        if (!noiDungYeuCau) return showToast('Vui lòng nhập nội dung thanh toán.', 'error');
        if (!nganHang || !soTaiKhoan || !chuTaiKhoan) {
          return showToast('Vui lòng nhập đầy đủ thông tin tài khoản nhận thanh toán.', 'error');
        }

        const isEditing = Boolean(ps.editingItem);
        showLoading(
          true,
          isEditing ? 'Đang cập nhật yêu cầu thanh toán...' : 'Đang gửi yêu cầu thanh toán...',
          'Hệ thống đang tải chứng từ và lưu dữ liệu'
        );

        try {
          const filesPayload = [];
          for (let i = 1; i <= 3; i++) {
            const slot = ps.fileSlots[i - 1];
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
            maYeuCauThanhToan: isEditing ? ps.editingItem.MaYeuCauThanhToan : '',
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