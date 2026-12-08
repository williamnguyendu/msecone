async function callAPI(action, payload = {}) {
  const bodyData = { action, ...payload };
  if (currentToken) {
    bodyData.token = currentToken;
  }

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyData)
  });

  const data = await res.json();

  if (data && data.code === 'UNAUTHORIZED') {
    showLoading(false);
    logout(true);
    showToast(data.message || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error');
  }

  return data;
}

function showLoading(show, title = 'Đang xử lý...', sub = 'Vui lòng đợi trong giây lát') {
  const overlay = document.getElementById('loading-overlay');
  const bar = document.getElementById('loading-bar');
  document.getElementById('loading-title').textContent = title;
  document.getElementById('loading-sub').textContent = sub;
  if (show) {
    bar.classList.remove('loading-bar-active');
    void bar.offsetWidth;
    bar.classList.add('loading-bar-active');
    overlay.classList.remove('hidden');
  } else {
    overlay.classList.add('hidden');
  }
}

function showToast(msg, type = 'success') {
  const colors = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
    info: 'bg-sky-600 text-white'
  };
  const el = document.createElement('div');
  el.className = `${colors[type] || colors.info} px-4 py-3 rounded-xl shadow-lg text-sm font-medium pointer-events-auto transition`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function togglePwd(id, btn) {
  const input = document.getElementById(id);
  const isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';
  btn.innerHTML = isPwd ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
}

function isValidPassword(pwd) {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(pwd);
}

function removeAccents(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

function formatCurrency(num) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(num) || 0);
}

function formatNumberWithDots(val) {
  const digits = String(val || '').replace(/\D/g, '');
  return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
}

function parseFormattedNumber(val) {
  return Number(String(val || '').replace(/\D/g, '')) || 0;
}

function getTodayVN() {
  const formatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric'
  });
  const parts = formatter.formatToParts(new Date()).reduce((acc, p) => (acc[p.type] = p.value, acc), {});
  return `${parts.day}/${parts.month}/${parts.year}`;
}

function getStatusBadge(status) {
  const map = {
    'Chờ xem xét': 'bg-amber-100 text-amber-700',
    'Yêu cầu điều chỉnh': 'bg-orange-100 text-orange-700',
    'Đang xử lý': 'bg-sky-100 text-sky-700',
    'Đã thanh toán': 'bg-emerald-100 text-emerald-700',
    'Đã huỷ': 'bg-slate-200 text-slate-600',
    'Không hợp lệ': 'bg-rose-100 text-rose-700'
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${cls}">${status}</span>`;
}

function readFileAsBase64(fileInput) {
  return new Promise((resolve) => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, mimeType: file.type, base64: reader.result.split(',')[1] });
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function startVNClock() {
  const update = () => {
    const formatter = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
    const parts = formatter.formatToParts(new Date()).reduce((acc, p) => (acc[p.type] = p.value, acc), {});
    document.getElementById('vn-clock').textContent = `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
  };
  update();
  setInterval(update, 10000);
}

function renderProgressLoader(message = 'Đang tải dữ liệu...') {
  return `
    <div class="py-8 px-4 flex flex-col items-center justify-center w-full">
      <div class="text-xs font-semibold text-sky-700 mb-2.5 flex items-center gap-2">
        <i class="fa-solid fa-circle-notch fa-spin text-sky-500"></i>
        <span>${message}</span>
      </div>
      <div class="w-full max-w-xs h-1.5 bg-sky-100 rounded-full overflow-hidden">
        <div class="inline-progress-bar h-full bg-gradient-to-r from-sky-400 via-blue-600 to-cyan-400 rounded-full"></div>
      </div>
    </div>
  `;
}