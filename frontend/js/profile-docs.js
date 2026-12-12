const PROFILE_DOC_TYPES = [
  'Lý lịch cá nhân',
  'Đăng ký tạm trú',
  'Bằng cấp/Chứng chỉ',
  'Khác'
];

const profileDocsState = {
  cccd: null,
  otherDocs: [],
  cropper: null,
  cropSide: 1,
  editingDoc: null,
  deletingDoc: null
};

function getDriveThumbnailUrl(url) {
  if (!url) return '';
  const s = String(url);
  const m = s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800` : sanitizeImageUrl(s);
}

function vnDateToInputISO(vnStr) {
  if (!vnStr) return '';
  const m = String(vnStr).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return '';
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function getDocExpiryInfo(vnDateStr) {
  if (!vnDateStr) {
    return {
      state: 'none',
      badgeHtml: '<span class="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">Không thời hạn</span>',
      cardClass: ''
    };
  }

  const iso = vnDateToInputISO(vnDateStr);
  if (!iso) return { state: 'none', badgeHtml: '', cardClass: '' };

  const [y, m, d] = iso.split('-').map(Number);
  const expDate = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / 86400000);
  const safeDateText = escapeHTML(vnDateStr);

  if (diffDays < 0) {
    return {
      state: 'expired',
      badgeHtml: `<span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-600 text-white animate-pulse"><i class="fa-solid fa-circle-exclamation mr-1"></i>Đã hết hạn (${safeDateText})</span>`,
      cardClass: 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200'
    };
  }
  if (diffDays <= 30) {
    return {
      state: 'expiring',
      badgeHtml: `<span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 animate-pulse"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Sắp hết hạn - còn ${diffDays} ngày (${safeDateText})</span>`,
      cardClass: 'border-rose-300 bg-rose-50/30 ring-2 ring-rose-100'
    };
  }
  return {
    state: 'valid',
    badgeHtml: `<span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">HSD: ${safeDateText}</span>`,
    cardClass: ''
  };
}

function getDocStatusBadge(status) {
  const map = {
    'Chờ cập nhật': 'bg-amber-100 text-amber-800',
    'Chờ phê duyệt': 'bg-sky-100 text-sky-700',
    'Đã phê duyệt': 'bg-emerald-100 text-emerald-700',
    'Cần cập nhật lại': 'bg-rose-100 text-rose-700'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="text-xs font-bold px-2.5 py-1 rounded-full ${cls}">${escapeHTML(status || 'Chờ cập nhật')}</span>`;
}

function getDocTypeMeta(loai) {
  const map = {
    'Căn cước công dân': { icon: 'fa-solid fa-id-card', badge: 'text-sky-600 bg-sky-100' },
    'Lý lịch cá nhân': { icon: 'fa-solid fa-address-card', badge: 'text-indigo-600 bg-indigo-100' },
    'Đăng ký tạm trú': { icon: 'fa-solid fa-house-user', badge: 'text-teal-600 bg-teal-100' },
    'Bằng cấp/Chứng chỉ': { icon: 'fa-solid fa-graduation-cap', badge: 'text-amber-600 bg-amber-100' },
    'Khác': { icon: 'fa-solid fa-file-lines', badge: 'text-slate-600 bg-slate-100' }
  };
  return map[loai] || { icon: 'fa-solid fa-file-lines', badge: 'text-slate-600 bg-slate-100' };
}

/* ---------- TẢI DỮ LIỆU HỒ SƠ CÁ NHÂN ---------- */
async function loadPersonalDocsTab() {
  const otherList = document.getElementById('other-docs-list');
  otherList.innerHTML = `<div class="col-span-full">${renderProgressLoader('Đang tải hồ sơ giấy tờ cá nhân...')}</div>`;

  try {
    const res = await callAPI('getPersonalDocs');
    if (!res.success) {
      otherList.innerHTML = `<div class="col-span-full py-8 text-center text-sm text-rose-500">${escapeHTML(res.message || 'Không thể tải dữ liệu.')}</div>`;
      return;
    }

    loadedPages.profileDocs = true;
    profileDocsState.cccd = res.cccd;
    profileDocsState.otherDocs = res.otherDocs || [];

    renderCccdBox();
    renderOtherDocsList();
  } catch {
    otherList.innerHTML = '<div class="col-span-full py-8 text-center text-sm text-rose-500">Lỗi kết nối khi tải hồ sơ cá nhân.</div>';
  }
}

/* ---------- RENDER BOX CĂN CƯỚC CÔNG DÂN ---------- */
function renderCccdBox() {
  const cccd = profileDocsState.cccd;
  const status = cccd ? (cccd.TrangThai || 'Chờ cập nhật') : 'Chờ cập nhật';
  const isApproved = status === 'Đã phê duyệt';
  const canEdit = !isApproved;

  const boxEl = document.getElementById('cccd-card-box');
  const expInfo = getDocExpiryInfo(cccd ? cccd.NgayHetHan : '');

  boxEl.className = `bg-white rounded-2xl border shadow-sm p-6 space-y-5 transition ${expInfo.cardClass || 'border-slate-200/80'}`;

  const approverNote = cccd && cccd.HoTen_NguoiPheDuyet ? ` • Người duyệt: ${cccd.HoTen_NguoiPheDuyet}` : '';
  document.getElementById('cccd-updated-at').textContent = cccd && cccd.NgayCapNhat
    ? `Cập nhật lần cuối: ${cccd.NgayCapNhat}${approverNote}`
    : 'Chưa có thông tin trên hệ thống';

  document.getElementById('cccd-status-badges').innerHTML =
    getDocStatusBadge(status) + (cccd && cccd.NgayHetHan ? expInfo.badgeHtml : '');

  const banner = document.getElementById('cccd-alert-banner');
  const bannerText = document.getElementById('cccd-alert-text');
  if (status === 'Chờ cập nhật') {
    bannerText.textContent = 'Bạn cần cập nhật Căn cước công dân.';
    banner.classList.remove('hidden');
  } else if (status === 'Cần cập nhật lại') {
    bannerText.textContent = `Cần cập nhật lại Căn cước công dân${cccd.GhiChu ? ': ' + cccd.GhiChu : '.'}`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  [1, 2].forEach(side => {
    const fileUrl = cccd ? (side === 1 ? cccd.FileSo1 : cccd.FileSo2) : '';
    const emptyEl = document.getElementById(`cccd-empty-${side}`);
    const imgEl = document.getElementById(`cccd-preview-${side}`);
    const changeBtn = document.getElementById(`btn-change-cccd-${side}`);
    const dropzone = document.getElementById(`cccd-dropzone-${side}`);

    if (fileUrl) {
      emptyEl.classList.add('hidden');
      imgEl.src = sanitizeImageUrl(getDriveThumbnailUrl(fileUrl));
      imgEl.classList.remove('hidden');
      changeBtn.classList.toggle('hidden', !canEdit);
    } else {
      emptyEl.classList.remove('hidden');
      imgEl.src = '';
      imgEl.classList.add('hidden');
      changeBtn.classList.add('hidden');
    }

    dropzone.classList.toggle('pointer-events-none', !canEdit && !fileUrl);
  });

  const expiryInput = document.getElementById('cccd-expiry-date');
  const noExpiryChk = document.getElementById('cccd-no-expiry');
  const isoVal = cccd ? vnDateToInputISO(cccd.NgayHetHan) : '';

  if (cccd && !cccd.NgayHetHan && (cccd.FileSo1 || cccd.FileSo2)) {
    noExpiryChk.checked = true;
    expiryInput.value = '';
    expiryInput.disabled = true;
  } else {
    noExpiryChk.checked = false;
    expiryInput.value = isoVal;
    expiryInput.disabled = !canEdit;
  }
  noExpiryChk.disabled = !canEdit;

  const hasBothSides = Boolean(cccd && cccd.FileSo1 && cccd.FileSo2);
  const submitBtn = document.getElementById('btn-submit-cccd');
  submitBtn.disabled = !(hasBothSides && canEdit);
}

function onCccdNoExpiryChange() {
  const noExp = document.getElementById('cccd-no-expiry').checked;
  const expiryInput = document.getElementById('cccd-expiry-date');
  if (noExp) expiryInput.value = '';
  expiryInput.disabled = noExp;
}

function triggerCccdPicker(side, useCamera = false) {
  const cccd = profileDocsState.cccd;
  if (cccd && cccd.TrangThai === 'Đã phê duyệt') return;

  const input = document.getElementById(`cccd-input-${side}`);
  input.value = '';
  if (useCamera) input.setAttribute('capture', 'environment');
  else input.removeAttribute('capture');
  input.click();
}

function onCccdDragOver(event, side) {
  event.preventDefault();
  const cccd = profileDocsState.cccd;
  if (cccd && cccd.TrangThai === 'Đã phê duyệt') return;
  document.getElementById(`cccd-dropzone-${side}`).classList.add('border-sky-500', 'bg-sky-50');
}

function onCccdDragLeave(side) {
  document.getElementById(`cccd-dropzone-${side}`).classList.remove('border-sky-500', 'bg-sky-50');
}

function onCccdDrop(event, side) {
  event.preventDefault();
  onCccdDragLeave(side);
  const cccd = profileDocsState.cccd;
  if (cccd && cccd.TrangThai === 'Đã phê duyệt') return;

  const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
  if (file) openCccdCropModalWithFile(file, side);
}

function onCccdFileSelected(event, side) {
  const file = event.target.files && event.target.files[0];
  if (file) openCccdCropModalWithFile(file, side);
}

function openCccdCropModalWithFile(file, side) {
  if (!file.type.startsWith('image/')) {
    return showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
  }
  if (file.size > 10 * 1024 * 1024) {
    return showToast('Kích thước ảnh tối đa là 10MB.', 'error');
  }

  profileDocsState.cropSide = side;
  document.getElementById('cccd-crop-title').textContent = `Căn chỉnh ảnh CCCD - Mặt ${side === 1 ? 'trước' : 'sau'}`;

  const reader = new FileReader();
  reader.onload = (e) => {
    const imgEl = document.getElementById('cccd-crop-image');
    imgEl.src = e.target.result;
    document.getElementById('cccd-crop-modal').classList.remove('hidden');

    if (profileDocsState.cropper) {
      profileDocsState.cropper.destroy();
      profileDocsState.cropper = null;
    }

    profileDocsState.cropper = new Cropper(imgEl, {
      viewMode: 1,
      dragMode: 'move',
      autoCropArea: 0.9,
      responsive: true,
      background: false
    });
  };
  reader.readAsDataURL(file);
}

function zoomCccdCrop(ratio) {
  if (profileDocsState.cropper) profileDocsState.cropper.zoom(ratio);
}

function rotateCccdCrop(deg) {
  if (profileDocsState.cropper) profileDocsState.cropper.rotate(deg);
}

function closeCccdCropModal() {
  if (profileDocsState.cropper) {
    profileDocsState.cropper.destroy();
    profileDocsState.cropper = null;
  }
  document.getElementById('cccd-crop-modal').classList.add('hidden');
}

async function confirmCccdCropUpload() {
  if (!profileDocsState.cropper) return;
  const side = profileDocsState.cropSide;

  await runWithActionLock(`upload-cccd:${side}`, null, async () => {
    const canvas = profileDocsState.cropper.getCroppedCanvas({
      maxWidth: 1600,
      maxHeight: 1600,
      imageSmoothingQuality: 'high'
    });
    if (!canvas) return showToast('Không thể xử lý ảnh.', 'error');

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const base64 = dataUrl.split(',')[1];

    const noExp = document.getElementById('cccd-no-expiry').checked;
    const isoExpiry = noExp ? '' : document.getElementById('cccd-expiry-date').value;
    const vnExpiry = isoExpiry ? formatVNFromISO(isoExpiry) : '';

    closeCccdCropModal();
    showLoading(true, `Đang tải lên ảnh CCCD mặt ${side === 1 ? 'trước' : 'sau'}...`, 'Hệ thống đang lưu ảnh lên Google Drive');

    try {
      const res = await callAPI('uploadCccdSide', {
        side,
        ngayHetHan: vnExpiry,
        file: {
          name: `CCCD_Mat${side === 1 ? 'Truoc' : 'Sau'}.jpg`,
          mimeType: 'image/jpeg',
          base64
        }
      });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      loadPersonalDocsTab();
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi tải ảnh CCCD.', 'error');
    }
  });
}

function previewCccdImage(side) {
  const cccd = profileDocsState.cccd;
  if (!cccd) return;
  const url = side === 1 ? cccd.FileSo1 : cccd.FileSo2;
  if (url) openFilePreview(url, `Căn cước công dân - Mặt ${side === 1 ? 'trước' : 'sau'}`);
}

async function submitCccdForApproval() {
  const cccd = profileDocsState.cccd;
  if (!cccd || !cccd.FileSo1 || !cccd.FileSo2) {
    return showToast('Vui lòng tải lên đầy đủ cả Mặt trước và Mặt sau Căn cước công dân.', 'error');
  }

  const submitBtn = document.getElementById('btn-submit-cccd');
  await runWithActionLock('submit-cccd', submitBtn, async () => {
    const noExp = document.getElementById('cccd-no-expiry').checked;
    const isoExpiry = noExp ? '' : document.getElementById('cccd-expiry-date').value;
    const vnExpiry = isoExpiry ? formatVNFromISO(isoExpiry) : '';

    showLoading(true, 'Đang gửi yêu cầu phê duyệt...', 'Cập nhật thông tin Căn cước công dân');
    try {
      const res = await callAPI('submitCccdApproval', { ngayHetHan: vnExpiry });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      loadPersonalDocsTab();
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi gửi yêu cầu phê duyệt.', 'error');
    }
  });
}

/* ---------- RENDER DANH SÁCH GIẤY TỜ CÁ NHÂN KHÁC ---------- */
function renderOtherDocsList() {
  const listEl = document.getElementById('other-docs-list');
  const docs = profileDocsState.otherDocs;

  if (!docs.length) {
    listEl.innerHTML = '<div class="col-span-full py-10 text-center text-sm text-slate-400">Bạn chưa tải lên giấy tờ cá nhân nào khác.</div>';
    return;
  }

  listEl.innerHTML = docs.map((doc, idx) => {
    const meta = getDocTypeMeta(doc.LoaiGiayTo);
    const expInfo = getDocExpiryInfo(doc.NgayHetHan);
    const isNotCccd = String(doc.LoaiGiayTo || '').trim().toLowerCase() !== 'căn cước công dân';
    const canEdit = ['Chờ phê duyệt', 'Chờ cập nhật', 'Cần cập nhật lại'].includes(doc.TrangThai);
    const canDelete = isNotCccd && (doc.TrangThai === 'Chờ phê duyệt' || doc.TrangThai === 'Chờ cập nhật');
    const safeFileUrl = sanitizeUrl(doc.FileSo1);

    return `
      <div class="p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${expInfo.cardClass || 'border-slate-200/80 bg-slate-50/40 hover:bg-white'}">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-lg ${meta.badge}">
              <i class="${meta.icon}"></i>
            </div>
            <div class="min-w-0">
              <div class="font-bold text-slate-800 text-sm truncate">${escapeHTML(doc.LoaiGiayTo)}</div>
              <div class="text-xs text-slate-500 mt-0.5 line-clamp-2">${escapeHTML(doc.MoTa || 'Không có mô tả chi tiết')}</div>
            </div>
          </div>
          <div class="shrink-0">${getDocStatusBadge(doc.TrangThai)}</div>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          ${expInfo.badgeHtml}
          <span class="text-[11px] text-slate-400"><i class="fa-regular fa-clock mr-1"></i>${escapeHTML(doc.NgayCapNhat || '--')}</span>
          ${doc.HoTen_NguoiPheDuyet ? `<span class="text-[11px] text-slate-500"><i class="fa-solid fa-user-check mr-1 text-emerald-600"></i>${escapeHTML(doc.HoTen_NguoiPheDuyet)}</span>` : ''}
        </div>

        ${doc.GhiChu ? `<div class="text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-lg border border-rose-100"><i class="fa-solid fa-comment-dots mr-1"></i>${escapeHTML(doc.GhiChu)}</div>` : ''}

        <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          ${doc.FileSo1 && safeFileUrl !== '#' ? `
            <button type="button" data-url="${escapeAttr(safeFileUrl)}" data-title="${escapeAttr(doc.LoaiGiayTo)}"
              onclick="openFilePreview(this.dataset.url, this.dataset.title)"
              class="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold transition">
              <i class="fa-regular fa-eye mr-1"></i>Xem file
            </button>
          ` : '<span class="text-xs text-slate-400 italic">Chưa có file đính kèm</span>'}
          <div class="flex items-center gap-1.5 ml-auto">
            ${canEdit ? `
              <button type="button" onclick="openOtherDocModal(${idx})"
                class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:text-sky-700 text-slate-600 text-xs font-semibold transition">
                <i class="fa-solid fa-pen-to-square mr-1"></i>Chỉnh sửa
              </button>
            ` : ''}
            ${canDelete ? `
              <button type="button" onclick="openDeleteDocConfirmModal(${idx})"
                class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition" title="Xoá giấy tờ">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

/* ---------- MODAL THÊM / SỬA GIẤY TỜ CÁ NHÂN ---------- */
function renderDocTypeSuggestions(query = '') {
  const listEl = document.getElementById('doc-type-suggestions');
  const norm = removeAccents(query.trim());
  const matches = norm
    ? PROFILE_DOC_TYPES.filter(t => removeAccents(t).includes(norm))
    : PROFILE_DOC_TYPES;

  if (!matches.length) {
    listEl.innerHTML = '<li class="px-3.5 py-2.5 text-xs text-slate-400">Không tìm thấy loại giấy tờ phù hợp</li>';
  } else {
    listEl.innerHTML = matches.map(t => {
      const meta = getDocTypeMeta(t);
      return `
        <li data-type="${escapeAttr(t)}" onclick="selectOtherDocType(this.dataset.type)"
          class="px-3.5 py-2.5 hover:bg-sky-50 cursor-pointer flex items-center gap-2.5 transition">
          <i class="${meta.icon} text-sky-600 w-4 text-center"></i>
          <span class="font-semibold text-slate-700">${escapeHTML(t)}</span>
        </li>
      `;
    }).join('');
  }
  listEl.classList.remove('hidden');
}

function selectOtherDocType(val) {
  document.getElementById('doc-type-input').value = val;
  document.getElementById('doc-type-suggestions').classList.add('hidden');
}

function openOtherDocModal(idx = null) {
  const form = document.getElementById('form-other-doc');
  form.reset();
  clearOtherDocFile();

  const doc = idx !== null ? profileDocsState.otherDocs[idx] : null;
  profileDocsState.editingDoc = doc;

  document.getElementById('other-doc-modal-title').textContent = doc ? 'Cập nhật giấy tờ cá nhân' : 'Thêm giấy tờ cá nhân';
  document.getElementById('doc-type-input').value = doc ? doc.LoaiGiayTo : '';
  document.getElementById('doc-desc-input').value = doc ? doc.MoTa : '';

  const expInput = document.getElementById('doc-expiry-input');
  const noExpChk = document.getElementById('doc-no-expiry-checkbox');
  if (doc && !doc.NgayHetHan) {
    noExpChk.checked = true;
    expInput.value = '';
    expInput.disabled = true;
  } else {
    noExpChk.checked = false;
    expInput.value = doc ? vnDateToInputISO(doc.NgayHetHan) : '';
    expInput.disabled = false;
  }

  const safeExistingUrl = doc && doc.FileSo1 ? sanitizeUrl(doc.FileSo1) : '#';
  const hasExistingFile = safeExistingUrl !== '#';
  document.getElementById('doc-file-req-mark').classList.toggle('hidden', hasExistingFile);
  document.getElementById('doc-existing-file-badge').innerHTML = hasExistingFile
    ? `<button type="button" data-url="${escapeAttr(safeExistingUrl)}" data-title="${escapeAttr(doc.LoaiGiayTo)}"
        onclick="openFilePreview(this.dataset.url, this.dataset.title)"
        class="text-sky-600 font-semibold hover:underline"><i class="fa-regular fa-eye mr-1"></i>Xem file hiện tại</button>`
    : '';

  document.getElementById('other-doc-modal').classList.remove('hidden');
}

function closeOtherDocModal() {
  document.getElementById('doc-type-suggestions').classList.add('hidden');
  document.getElementById('other-doc-modal').classList.add('hidden');
}

function onOtherDocNoExpiryChange() {
  const noExp = document.getElementById('doc-no-expiry-checkbox').checked;
  const expInput = document.getElementById('doc-expiry-input');
  if (noExp) expInput.value = '';
  expInput.disabled = noExp;
}

function onOtherDocFileChange() {
  const input = document.getElementById('doc-file-input');
  const file = input.files && input.files[0];
  if (file && file.size > 10 * 1024 * 1024) {
    input.value = '';
    document.getElementById('btn-clear-doc-file').classList.add('hidden');
    return showToast('Kích thước file đính kèm không được vượt quá 10MB.', 'error');
  }
  document.getElementById('btn-clear-doc-file').classList.toggle('hidden', !file);
}

function clearOtherDocFile() {
  document.getElementById('doc-file-input').value = '';
  document.getElementById('btn-clear-doc-file').classList.add('hidden');
}

function openDeleteDocConfirmModal(idx) {
  const doc = profileDocsState.otherDocs[idx];
  if (!doc) return;
  profileDocsState.deletingDoc = doc;
  const descPart = doc.MoTa ? ` - ${doc.MoTa}` : '';
  document.getElementById('delete-doc-name').textContent = `${doc.LoaiGiayTo}${descPart} (${doc.MaGiayTo})`;
  document.getElementById('delete-doc-confirm-modal').classList.remove('hidden');
}

function closeDeleteDocConfirmModal() {
  document.getElementById('delete-doc-confirm-modal').classList.add('hidden');
}

async function confirmDeletePersonalDoc() {
  const doc = profileDocsState.deletingDoc;
  if (!doc) return;

  await runWithActionLock(`delete-doc:${doc.MaGiayTo}`, null, async () => {
    closeDeleteDocConfirmModal();
    showLoading(true, 'Đang xoá giấy tờ...', 'Đang xoá dữ liệu và file đính kèm trên Google Drive');
    try {
      const res = await callAPI('deletePersonalDoc', { maGiayTo: doc.MaGiayTo });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      loadPersonalDocsTab();
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi xoá giấy tờ.', 'error');
    }
  });
}

function initProfileDocsHandlers() {
  const typeInput = document.getElementById('doc-type-input');
  if (typeInput) {
    typeInput.addEventListener('focus', () => renderDocTypeSuggestions(typeInput.value));
    typeInput.addEventListener('input', (e) => renderDocTypeSuggestions(e.target.value));
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('doc-type-autocomplete-wrap');
      if (wrap && !wrap.contains(e.target)) {
        document.getElementById('doc-type-suggestions').classList.add('hidden');
      }
    });
  }

  const form = document.getElementById('form-other-doc');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      await runWithActionLock('save-other-doc', form, async () => {
        const loaiGiayTo = document.getElementById('doc-type-input').value.trim();
        if (!PROFILE_DOC_TYPES.includes(loaiGiayTo)) {
          return showToast('Vui lòng chọn Loại giấy tờ từ danh sách gợi ý.', 'error');
        }

        const fileInput = document.getElementById('doc-file-input');
        const hasNewFile = fileInput.files && fileInput.files.length > 0;
        const hasExistingFile = Boolean(profileDocsState.editingDoc && profileDocsState.editingDoc.FileSo1);

        if (!hasExistingFile && !hasNewFile) {
          return showToast('Vui lòng đính kèm file giấy tờ (tối đa 10MB).', 'error');
        }

        if (hasNewFile && fileInput.files[0].size > 10 * 1024 * 1024) {
          return showToast('Kích thước file đính kèm không được vượt quá 10MB.', 'error');
        }

        const noExp = document.getElementById('doc-no-expiry-checkbox').checked;
        const isoExp = noExp ? '' : document.getElementById('doc-expiry-input').value;
        const vnExp = isoExp ? formatVNFromISO(isoExp) : '';

        showLoading(true, 'Đang lưu thông tin giấy tờ...', 'Đang tải file lên và gửi yêu cầu phê duyệt');
        try {
          const fileObj = hasNewFile ? await readFileAsBase64(fileInput) : null;
          const res = await callAPI('savePersonalDoc', {
            maGiayTo: profileDocsState.editingDoc ? profileDocsState.editingDoc.MaGiayTo : '',
            loaiGiayTo,
            moTa: document.getElementById('doc-desc-input').value.trim(),
            ngayHetHan: vnExp,
            file: fileObj
          });
          showLoading(false);
          if (!res.success) return showToast(res.message, 'error');

          showToast(res.message, 'success');
          closeOtherDocModal();
          loadPersonalDocsTab();
        } catch {
          showLoading(false);
          showToast('Lỗi kết nối khi lưu giấy tờ cá nhân.', 'error');
        }
      });
    });
  }
}