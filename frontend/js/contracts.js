let contractsList = [];

function getContractStatusBadge(status) {
  const map = {
    'Đang soạn thảo': 'bg-slate-100 text-slate-600',
    'Đang thực hiện ký': 'bg-amber-100 text-amber-700',
    'Đã ký': 'bg-emerald-100 text-emerald-700'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${status || '--'}</span>`;
}

async function loadContractsPage() {
  const timelineEl = document.getElementById('contracts-timeline');
  const tbody = document.getElementById('contracts-table-body');

  timelineEl.innerHTML = renderProgressLoader('Đang tải dòng thời gian hợp đồng...');
  tbody.innerHTML = `<tr><td colspan="5">${renderProgressLoader('Đang tải danh sách hợp đồng...')}</td></tr>`;

  try {
    const res = await callAPI('getContractsData', { maNhanVien: currentUser.MaNhanVien });
    if (!res.success) {
      showToast(res.message || 'Lỗi tải dữ liệu hợp đồng.', 'error');
      return;
    }

    loadedPages.contracts = true;
    contractsList = res.contracts || [];

    if (!contractsList.length) {
      timelineEl.innerHTML = '<div class="text-sm text-slate-400 py-6 text-center w-full">Bạn chưa có hợp đồng lao động nào trên hệ thống.</div>';
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Chưa có hợp đồng lao động nào.</td></tr>';
      return;
    }

    // 1. Render Dòng thời gian ngang (tăng dần theo ThoiHanTu)
    timelineEl.innerHTML = contractsList.map((c, idx) => {
      const isLast = idx === contractsList.length - 1;
      const hasRenewal = Boolean(c.NgayDuKienKyGiaHan);
      const endLabel = c.ThoiHanDen ? c.ThoiHanDen : 'Không xác định';

      return `
        <div class="flex items-start shrink-0">
          <!-- Khối Hợp đồng -->
          <div onclick="openContractDetailModal(${idx})"
            class="w-72 bg-white rounded-2xl border border-sky-200/80 shadow-sm hover:shadow-md hover:border-sky-400 p-4 cursor-pointer transition relative">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-xs font-extrabold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-100">
                <i class="fa-solid fa-file-signature mr-1"></i>${c.MaSoHopDong || c.MaHopDongLaoDong}
              </span>
              ${getContractStatusBadge(c.TrangThai)}
            </div>
            <div class="text-xs font-semibold text-slate-700 line-clamp-2 min-h-[32px] mb-3">${c.LoaiHopDong}</div>
            <div class="flex items-center justify-between bg-slate-50 rounded-xl p-2.5 border border-slate-100 text-xs">
              <div>
                <div class="text-[10px] uppercase font-bold text-slate-400">Thời hạn từ</div>
                <div class="font-bold text-slate-700 mt-0.5">${c.ThoiHanTu || '--'}</div>
              </div>
              <i class="fa-solid fa-arrow-right-long text-sky-400"></i>
              <div class="text-right">
                <div class="text-[10px] uppercase font-bold text-slate-400">Thời hạn đến</div>
                <div class="font-bold text-slate-700 mt-0.5">${endLabel}</div>
              </div>
            </div>
          </div>

          <!-- Đường nối & Mốc dự kiến ký gia hạn -->
          ${hasRenewal ? `
            <div class="flex items-center self-center mx-2">
              <div class="w-8 h-0.5 bg-sky-300"></div>
              <div class="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center shrink-0">
                <div class="text-[10px] font-bold uppercase text-amber-600"><i class="fa-regular fa-bell mr-1"></i>Dự kiến gia hạn</div>
                <div class="text-xs font-extrabold text-amber-800 mt-0.5">${c.NgayDuKienKyGiaHan}</div>
              </div>
              ${!isLast ? '<div class="w-8 h-0.5 bg-sky-300"></div>' : ''}
            </div>
          ` : (!isLast ? `
            <div class="flex items-center self-center mx-2">
              <div class="w-10 h-0.5 bg-sky-300"></div>
              <i class="fa-solid fa-chevron-right text-sky-400 text-xs -ml-1"></i>
            </div>
          ` : '')}
        </div>
      `;
    }).join('');

    // 2. Render Bảng danh sách hợp đồng (mới nhất lên đầu)
    const tableItems = [...contractsList].map((item, origIdx) => ({ ...item, _origIdx: origIdx })).reverse();
    tbody.innerHTML = tableItems.map(c => `
      <tr onclick="openContractDetailModal(${c._origIdx})" class="hover:bg-sky-50/60 cursor-pointer transition">
        <td class="py-3.5 px-4 font-semibold text-sky-700 whitespace-nowrap">${c.MaSoHopDong || c.MaHopDongLaoDong}</td>
        <td class="py-3.5 px-4 text-slate-700">${c.LoaiHopDong}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${c.ThoiHanTu || '--'}</td>
        <td class="py-3.5 px-4 text-slate-600 whitespace-nowrap">${c.ThoiHanDen || 'Không xác định'}</td>
        <td class="py-3.5 px-4">${getContractStatusBadge(c.TrangThai)}</td>
      </tr>
    `).join('');
  } catch {
    timelineEl.innerHTML = '<div class="text-sm text-rose-500 py-6 text-center w-full">Lỗi kết nối khi tải dữ liệu hợp đồng.</div>';
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-rose-500">Lỗi kết nối khi tải dữ liệu.</td></tr>';
  }
}

function openContractDetailModal(index) {
  const c = contractsList[index];
  if (!c) return;

  document.getElementById('ct-detail-code').textContent = c.MaSoHopDong || c.MaHopDongLaoDong;
  document.getElementById('ct-detail-type').textContent = c.LoaiHopDong || '--';
  document.getElementById('ct-detail-status').innerHTML = getContractStatusBadge(c.TrangThai);
  document.getElementById('ct-detail-from').textContent = c.ThoiHanTu || '--';
  document.getElementById('ct-detail-to').textContent = c.ThoiHanDen || 'Không xác định';
  document.getElementById('ct-detail-sign-date').textContent = c.NgayKy || 'Chưa ký';
  document.getElementById('ct-detail-renewal').textContent = c.NgayDuKienKyGiaHan || 'Không có';
  document.getElementById('ct-detail-note').textContent = c.GhiChu || 'Không có ghi chú.';

  const scanEl = document.getElementById('ct-detail-scan');
  if (c.FileScanHopDong) {
    scanEl.innerHTML = `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-50 border border-sky-100">
        <span class="text-sky-800 font-semibold truncate"><i class="fa-solid fa-file-pdf mr-2 text-rose-500"></i>Bản scan Hợp đồng (${c.MaSoHopDong || c.MaHopDongLaoDong})</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="openFilePreview('${c.FileScanHopDong.replace(/'/g, "\\'")}', 'File scan Hợp đồng ${c.MaSoHopDong || ''}')"
            class="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold transition">
            <i class="fa-regular fa-eye mr-1"></i>Xem trước
          </button>
          <a href="${c.FileScanHopDong}" target="_blank" rel="noopener"
            class="px-2 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 font-semibold transition" title="Mở tab mới">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
      </div>
    `;
  } else {
    scanEl.innerHTML = '<span class="text-slate-400">Chưa có file scan hợp đồng.</span>';
  }

  document.getElementById('contract-detail-modal').classList.remove('hidden');
}

function closeContractDetailModal() {
  document.getElementById('contract-detail-modal').classList.add('hidden');
}