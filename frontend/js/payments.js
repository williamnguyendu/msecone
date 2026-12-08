/* ---------- AUTOCOMPLETE NGÂN HÀNG ---------- */
async function loadBankList() {
  if (bankList.length > 0) return;
  try {
    const res = await fetch('./frontend/DS_nganhang.txt');
    const text = await res.text();
    bankList = text.split('\n').map(b => b.trim()).filter(Boolean);
  } catch {
    bankList = ['Vietcombank - Ngân hàng TMCP Ngoại thương Việt Nam'];
  }
}

function renderBankSuggestions(query = '') {
  const listEl = document.getElementById('bank-suggestions');
  const normQuery = removeAccents(query.trim());
  const matches = normQuery ? bankList.filter(b => removeAccents(b).includes(normQuery)) : bankList;

  if (!matches.length) {
    listEl.innerHTML = '<li class="px-3.5 py-2.5 text-slate-400 text-xs">Không tìm thấy ngân hàng phù hợp</li>';
  } else {
    listEl.innerHTML = matches.slice(0, 15).map(b => `
      <li onclick="selectBank('${b.replace(/'/g, "\\'")}')"
        class="px-3.5 py-2.5 hover:bg-sky-50 hover:text-sky-700 cursor-pointer transition text-slate-700">
        ${b}
      </li>
    `).join('');
  }
  listEl.classList.remove('hidden');
}

function selectBank(bankName) {
  document.getElementById('pay-bank').value = bankName;
  document.getElementById('bank-suggestions').classList.add('hidden');
}

/* ---------- PREVIEW & XOÁ FILE ĐÍNH KÈM ---------- */
function getDrivePreviewUrl(url) {
  const m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
}

function openFilePreview(url, title) {
  document.getElementById('preview-file-title').textContent = title || 'Xem trước tài liệu';
  document.getElementById('preview-open-tab').href = url;
  document.getElementById('preview-iframe').src = getDrivePreviewUrl(url);
  document.getElementById('file-preview-modal').classList.remove('hidden');
}

function closeFilePreview() {
  document.getElementById('preview-iframe').src = '';
  document.getElementById('file-preview-modal').classList.add('hidden');
}

function onFileInputChange(idx) {
  const input = document.getElementById(`pay-file-${idx}`);
  const hasFile = input.files && input.files.length > 0;
  document.getElementById(`btn-clear-file-${idx}`).classList.toggle('hidden', !hasFile);
  if (hasFile) deleteExistingFiles[idx] = false;
}

function clearSelectedFile(idx) {
  document.getElementById(`pay-file-${idx}`).value = '';
  document.getElementById(`btn-clear-file-${idx}`).classList.add('hidden');
}

function markDeleteExistingFile(idx) {
  deleteExistingFiles[idx] = true;
  document.getElementById(`exist-file-${idx}`).innerHTML =
    `<span class="text-rose-600 font-medium">Đã đánh dấu xoá khi lưu</span>`;
}

/* ---------- DANH SÁCH, TÌM KIẾM & PHÂN TRANG ---------- */
function clearPaymentSearch() {
  document.getElementById('payment-search-input').value = '';
  paymentState.searchQuery = '';
  document.getElementById('btn-clear-search').classList.add('hidden');
  loadPaymentsPage(1);
}

async function loadPaymentsPage(page = 1) {
  const tbody = document.getElementById('payments-table-body');
  tbody.innerHTML = `<tr><td colspan="6">${renderProgressLoader('Đang tải danh sách trang ' + page + '...')}</td></tr>`;

  try {
    const res = await callAPI('getPaymentData', {
      maNhanVien: currentUser.MaNhanVien,
      page: page,
      pageSize: paymentState.pageSize,
      search: paymentState.searchQuery
    });
    if (!res.success) return showToast(res.message || 'Lỗi tải dữ liệu.', 'error');

    loadedPages.payments = true;

    document.getElementById('stat-wait-count').textContent = res.stats['Chờ xem xét'].count;
    document.getElementById('stat-wait-total').textContent = formatCurrency(res.stats['Chờ xem xét'].total);
    document.getElementById('stat-adjust-count').textContent = res.stats['Yêu cầu điều chỉnh'].count;
    document.getElementById('stat-adjust-total').textContent = formatCurrency(res.stats['Yêu cầu điều chỉnh'].total);
    document.getElementById('stat-process-count').textContent = res.stats['Đang xử lý'].count;
    document.getElementById('stat-process-total').textContent = formatCurrency(res.stats['Đang xử lý'].total);

    paymentState.items = res.payments;
    paymentState.currentPage = res.pagination.currentPage;
    paymentState.totalPages = res.pagination.totalPages;

    document.getElementById('pagination-info').textContent =
      `Hiển thị trang ${res.pagination.currentPage} / ${res.pagination.totalPages} (Tổng ${res.pagination.totalItems} yêu cầu)`;
    document.getElementById('pagination-current').textContent = res.pagination.currentPage;
    document.getElementById('btn-prev-page').disabled = res.pagination.currentPage <= 1;
    document.getElementById('btn-next-page').disabled = res.pagination.currentPage >= res.pagination.totalPages;

    if (!res.payments.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-400">Không tìm thấy yêu cầu thanh toán nào.</td></tr>';
      return;
    }

    tbody.innerHTML = res.payments.map((p, idx) => `
      <tr onclick="openDetailModal(${idx})" class="hover:bg-sky-50/60 cursor-pointer transition">
        <td class="py-3.5 px-4 font-semibold text-sky-700 whitespace-nowrap">${p.MaYeuCauThanhToan}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${p.NgayYeuCau}</td>
        <td class="py-3.5 px-4 text-slate-700 max-w-xs truncate">${p.NoiDungYeuCau}</td>
        <td class="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">${formatCurrency(p.SoTienYeuCau)}</td>
        <td class="py-3.5 px-4 text-xs text-slate-600">
          <div class="font-semibold text-slate-700">${p.NganHang}</div>
          <div>${p.SoTaiKhoan} — ${p.ChuTaiKhoan}</div>
        </td>
        <td class="py-3.5 px-4">${getStatusBadge(p.TrangThaiYeuCau)}</td>
      </tr>
    `).join('');
  } catch {
    tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải dữ liệu.</td></tr>';
  }
}

function changePaymentPage(delta) {
  const next = paymentState.currentPage + delta;
  if (next >= 1 && next <= paymentState.totalPages) loadPaymentsPage(next);
}

/* ---------- POPUP CHI TIẾT & HUỶ YÊU CẦU ---------- */
function openDetailModal(index) {
  const item = paymentState.items[index];
  if (item) showDetailModalWithItem(item);
}

function showDetailModalWithItem(item) {
  paymentState.selectedItem = item;

  document.getElementById('detail-code').textContent = item.MaYeuCauThanhToan;
  document.getElementById('detail-amount').textContent = formatCurrency(item.SoTienYeuCau);
  document.getElementById('detail-status-badge').innerHTML = getStatusBadge(item.TrangThaiYeuCau);
  document.getElementById('detail-date').textContent = item.NgayYeuCau;
  document.getElementById('detail-user').textContent = item.HoTenNhanVienYeuCau || item.MaNhanVienYeuCau;
  document.getElementById('detail-content').textContent = item.NoiDungYeuCau;
  document.getElementById('detail-bank').textContent = item.NganHang;
  document.getElementById('detail-acc-num').textContent = item.SoTaiKhoan;
  document.getElementById('detail-acc-name').textContent = item.ChuTaiKhoan;

  const files = [
    { label: 'File đính kèm 1', url: item.FileDinhKem1 },
    { label: 'File đính kèm 2', url: item.FileDinhKem2 },
    { label: 'File đính kèm 3', url: item.FileDinhKem3 }
  ].filter(f => f.url);

  const filesEl = document.getElementById('detail-files');
  if (!files.length) {
    filesEl.innerHTML = '<span class="text-slate-400">Không có file đính kèm.</span>';
  } else {
    filesEl.innerHTML = files.map(f => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-50 border border-sky-100">
        <span class="text-sky-800 font-semibold truncate"><i class="fa-solid fa-paperclip mr-2"></i>${f.label}</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="openFilePreview('${f.url.replace(/'/g, "\\'")}', '${f.label}')"
            class="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold transition">
            <i class="fa-regular fa-eye mr-1"></i>Xem trước
          </button>
          <a href="${f.url}" target="_blank" rel="noopener"
            class="px-2 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 font-semibold transition" title="Mở tab mới">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
      </div>
    `).join('');
  }

  const canEdit = item.TrangThaiYeuCau === 'Chờ xem xét' || item.TrangThaiYeuCau === 'Yêu cầu điều chỉnh';
  const canCancel = item.TrangThaiYeuCau === 'Chờ xem xét';
  document.getElementById('btn-edit-payment').classList.toggle('hidden', !canEdit);
  document.getElementById('btn-cancel-payment').classList.toggle('hidden', !canCancel);
  document.getElementById('payment-detail-modal').classList.remove('hidden');
}

async function openPaymentDetailByCode(code) {
  showLoading(true, 'Đang mở chi tiết yêu cầu...', `Đang tải thông tin mã ${code}`);
  try {
    const res = await callAPI('getPaymentByCode', { maNhanVien: currentUser.MaNhanVien, maYeuCau: code });
    showLoading(false);
    if (!res.success) return showToast(res.message, 'error');
    showDetailModalWithItem(res.item);
  } catch {
    showLoading(false);
    showToast('Không thể tải chi tiết yêu cầu thanh toán.', 'error');
  }
}

function closeDetailModal() {
  document.getElementById('payment-detail-modal').classList.add('hidden');
}

function openCancelConfirmModal() {
  const item = paymentState.selectedItem;
  if (!item) return;
  document.getElementById('cancel-confirm-code').textContent = item.MaYeuCauThanhToan;
  document.getElementById('cancel-confirm-modal').classList.remove('hidden');
}

function closeCancelConfirmModal() {
  document.getElementById('cancel-confirm-modal').classList.add('hidden');
}

async function confirmCancelPayment() {
  const item = paymentState.selectedItem;
  if (!item) return;

  closeCancelConfirmModal();
  showLoading(true, 'Đang huỷ yêu cầu thanh toán...', 'Đang chuyển trạng thái và xoá các file đính kèm');

  try {
    const res = await callAPI('cancelPaymentRequest', {
      maNhanVien: currentUser.MaNhanVien,
      maYeuCau: item.MaYeuCauThanhToan
    });
    showLoading(false);
    if (!res.success) return showToast(res.message, 'error');

    showToast(res.message, 'success');
    closeDetailModal();
    loadedPages.dashboard = false;
    loadPaymentsPage(paymentState.currentPage);
  } catch {
    showLoading(false);
    showToast('Lỗi kết nối khi huỷ yêu cầu thanh toán.', 'error');
  }
}

/* ---------- MODAL TẠO MỚI / CHỈNH SỬA ---------- */
function openCreatePaymentModal() {
  paymentState.editMode = false;
  paymentState.selectedItem = null;
  deleteExistingFiles = { 1: false, 2: false, 3: false };

  document.getElementById('form-payment').reset();
  document.getElementById('payment-modal-title').textContent = 'Tạo yêu cầu thanh toán';
  document.getElementById('btn-submit-payment').textContent = 'Tạo yêu cầu';
  document.getElementById('pay-date').value = getTodayVN();

  [1, 2, 3].forEach(i => {
    document.getElementById(`exist-file-${i}`).innerHTML = '';
    document.getElementById(`btn-clear-file-${i}`).classList.add('hidden');
  });
  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function openEditFromDetail() {
  const item = paymentState.selectedItem;
  if (!item) return;
  closeDetailModal();

  paymentState.editMode = true;
  deleteExistingFiles = { 1: false, 2: false, 3: false };

  document.getElementById('form-payment').reset();
  document.getElementById('payment-modal-title').textContent = `Chỉnh sửa yêu cầu ${item.MaYeuCauThanhToan}`;
  document.getElementById('btn-submit-payment').textContent =
    item.TrangThaiYeuCau === 'Yêu cầu điều chỉnh' ? 'Gửi thông tin đã điều chỉnh' : 'Lưu thay đổi';

  document.getElementById('pay-date').value = item.NgayYeuCau;
  document.getElementById('pay-amount').value = formatNumberWithDots(item.SoTienYeuCau);
  document.getElementById('pay-content').value = item.NoiDungYeuCau;
  document.getElementById('pay-bank').value = item.NganHang;
  document.getElementById('pay-acc-num').value = item.SoTaiKhoan;
  document.getElementById('pay-acc-name').value = item.ChuTaiKhoan;

  [1, 2, 3].forEach(i => {
    document.getElementById(`btn-clear-file-${i}`).classList.add('hidden');
    const existingUrl = item['FileDinhKem' + i];
    const existEl = document.getElementById(`exist-file-${i}`);
    if (existingUrl) {
      existEl.innerHTML = `
        <button type="button" onclick="openFilePreview('${existingUrl.replace(/'/g, "\\'")}', 'File đính kèm ${i}')" class="text-sky-600 hover:underline font-medium mr-2">Xem file cũ</button>
        <button type="button" onclick="markDeleteExistingFile(${i})" class="text-rose-600 hover:underline font-medium"><i class="fa-solid fa-xmark mr-0.5"></i>Xoá file cũ</button>
      `;
    } else {
      existEl.innerHTML = '';
    }
  });

  document.getElementById('payment-form-modal').classList.remove('hidden');
}

function closePaymentFormModal() {
  document.getElementById('bank-suggestions').classList.add('hidden');
  document.getElementById('payment-form-modal').classList.add('hidden');
}

/* ---------- MODAL XEM QUY TRÌNH XỬ LÝ ---------- */
function openWorkflowModal() {
  document.getElementById('workflow-modal').classList.remove('hidden');
}

function closeWorkflowModal() {
  document.getElementById('workflow-modal').classList.add('hidden');
}

/* ---------- KHỞI TẠO SỰ KIỆN ---------- */
function initPaymentHandlers() {
  document.getElementById('pay-amount').addEventListener('input', (e) => {
    e.target.value = formatNumberWithDots(e.target.value);
  });

  const bankInputEl = document.getElementById('pay-bank');
  bankInputEl.addEventListener('focus', () => renderBankSuggestions(bankInputEl.value));
  bankInputEl.addEventListener('input', (e) => renderBankSuggestions(e.target.value));
  document.addEventListener('click', (e) => {
    const wrapper = document.getElementById('bank-autocomplete-wrapper');
    if (wrapper && !wrapper.contains(e.target)) {
      document.getElementById('bank-suggestions').classList.add('hidden');
    }
  });

  document.getElementById('form-search-payments').addEventListener('submit', (e) => {
    e.preventDefault();
    paymentState.searchQuery = document.getElementById('payment-search-input').value.trim();
    document.getElementById('btn-clear-search').classList.toggle('hidden', !paymentState.searchQuery);
    loadPaymentsPage(1);
  });

  document.getElementById('form-payment').addEventListener('submit', async (e) => {
    e.preventDefault();
    const soTien = parseFormattedNumber(document.getElementById('pay-amount').value);
    if (soTien <= 0) return showToast('Số tiền yêu cầu phải là số dương.', 'error');

    const bankVal = document.getElementById('pay-bank').value.trim();
    if (!bankVal) return showToast('Vui lòng chọn hoặc nhập tên ngân hàng.', 'error');

    showLoading(true,
      paymentState.editMode ? 'Đang lưu thay đổi...' : 'Đang tạo yêu cầu thanh toán...',
      'Đang tải file đính kèm và đồng bộ dữ liệu lên hệ thống'
    );

    try {
      const [file1, file2, file3] = await Promise.all([
        readFileAsBase64(document.getElementById('pay-file-1')),
        readFileAsBase64(document.getElementById('pay-file-2')),
        readFileAsBase64(document.getElementById('pay-file-3'))
      ]);

      const payload = {
        maNhanVien: currentUser.MaNhanVien,
        appUrl: window.location.origin + window.location.pathname,
        soTien: soTien,
        noiDung: document.getElementById('pay-content').value.trim(),
        nganHang: bankVal,
        soTaiKhoan: document.getElementById('pay-acc-num').value.trim(),
        chuTaiKhoan: document.getElementById('pay-acc-name').value.trim(),
        file1, file2, file3,
        deleteFile1: deleteExistingFiles[1],
        deleteFile2: deleteExistingFiles[2],
        deleteFile3: deleteExistingFiles[3]
      };

      let res;
      if (paymentState.editMode && paymentState.selectedItem) {
        payload.maYeuCau = paymentState.selectedItem.MaYeuCauThanhToan;
        res = await callAPI('updatePaymentRequest', payload);
      } else {
        res = await callAPI('createPaymentRequest', payload);
      }

      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      closePaymentFormModal();
      loadedPages.dashboard = false;
      loadPaymentsPage(paymentState.editMode ? paymentState.currentPage : 1);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi lưu yêu cầu thanh toán.', 'error');
    }
  });
}