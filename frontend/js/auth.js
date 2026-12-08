function saveSession(user, token, expiresAt) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user, token, expiresAt }));
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.token || !data.user || Date.now() > data.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function logout(silent = false) {
  const tokenToRevoke = currentToken;
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
  currentToken = null;

  if (tokenToRevoke && !silent) {
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'logout', token: tokenToRevoke })
    }).catch(() => {});
  }

  document.getElementById('app-section').classList.add('hidden');
  document.getElementById('auth-section').classList.remove('hidden');
  switchAuthView('login');
  if (!silent) showToast('Đã đăng xuất khỏi hệ thống.', 'info');
}

function switchAuthView(view) {
  ['login', 'forgot', 'reset'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
}

async function loadLatestVersion() {
  try {
    const res = await callAPI('getLatestVersion');
    if (res.success && res.data) {
      document.getElementById('ver-date').textContent = res.data.NgayCapNhat;
      document.getElementById('ver-name').textContent = res.data.TenPhienBan;
      document.getElementById('ver-content').textContent = res.data.NoiDungCapNhat;
    } else {
      document.getElementById('ver-name').textContent = 'Chưa có thông tin phiên bản';
      document.getElementById('ver-content').textContent = '';
    }
  } catch {
    document.getElementById('ver-name').textContent = 'Không thể kết nối máy chủ phiên bản';
  }
}

function initAuthHandlers() {
  document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const remember = document.getElementById('login-remember').checked;

    showLoading(true, 'Đang đăng nhập hệ thống...', 'Đang kiểm tra thông tin tài khoản và phân quyền');
    try {
      const res = await callAPI('login', { email, password, remember });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      currentUser = res.user;
      currentToken = res.token;
      saveSession(currentUser, currentToken, res.expiresAt);
      showToast(`Chào mừng ${currentUser.HoTenNhanVien} quay trở lại!`, 'success');
      enterApp();
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối tới máy chủ API.', 'error');
    }
  });

  document.getElementById('form-forgot').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value.trim();
    showLoading(true, 'Đang gửi mã xác nhận...', 'Hệ thống đang tạo mã xác nhận và gửi qua email');
    try {
      const res = await callAPI('forgotPassword', { email });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      resetTargetEmail = email;
      document.getElementById('reset-email-label').textContent = email;
      showToast(res.message, 'success');
      switchAuthView('reset');
    } catch {
      showLoading(false);
      showToast('Không thể gửi yêu cầu khôi phục mật khẩu.', 'error');
    }
  });

  document.getElementById('form-reset').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('reset-code').value.trim();
    const newPassword = document.getElementById('reset-new-pwd').value;
    const confirmPassword = document.getElementById('reset-confirm-pwd').value;

    if (!isValidPassword(newPassword)) return showToast('Mật khẩu phải có ít nhất 8 ký tự, bao gồm cả chữ và số.', 'error');
    if (newPassword !== confirmPassword) return showToast('Xác nhận mật khẩu không trùng khớp.', 'error');

    showLoading(true, 'Đang cập nhật mật khẩu...', 'Mã hoá bảo mật và mở khoá tài khoản');
    try {
      const res = await callAPI('resetPassword', { email: resetTargetEmail, code, newPassword });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      document.getElementById('form-reset').reset();
      switchAuthView('login');
    } catch {
      showLoading(false);
      showToast('Lỗi cập nhật mật khẩu.', 'error');
    }
  });

  document.getElementById('form-change-pwd').addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = document.getElementById('cp-current').value;
    const newPassword = document.getElementById('cp-new').value;
    const confirmPassword = document.getElementById('cp-confirm').value;

    if (!isValidPassword(newPassword)) return showToast('Mật khẩu mới phải có ít nhất 8 ký tự, gồm cả chữ và số.', 'error');
    if (newPassword !== confirmPassword) return showToast('Nhập lại mật khẩu mới không trùng khớp.', 'error');

    showLoading(true, 'Đang đổi mật khẩu...', 'Lưu mật khẩu mới và chuẩn bị đăng xuất');
    try {
      const res = await callAPI('changePassword', { currentPassword, newPassword });
      showLoading(false);
      if (!res.success) return showToast(res.message, 'error');

      showToast(res.message, 'success');
      document.getElementById('form-change-pwd').reset();
      setTimeout(() => logout(), 1200);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối khi đổi mật khẩu.', 'error');
    }
  });
}