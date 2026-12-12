const OTP_COOLDOWN_KEY = 'msec_otp_cooldown_until';
let otpCooldownInterval = null;

const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 1 giờ không thao tác
const LAST_ACTIVITY_KEY = 'msec_last_activity';
let lastActivityWrite = 0;
let idleCheckInterval = null;

/* ---------- THEO DÕI KHÔNG THAO TÁC (AUTO LOGOUT 1 GIỜ) ---------- */
function recordUserActivity(force = false) {
  if (!currentToken && !force) return;
  const now = Date.now();
  if (force || now - lastActivityWrite > 5000) {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    lastActivityWrite = now;
  }
}

function checkIdleTimeout() {
  if (!currentToken) return;
  const last = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
  if (last && Date.now() - last >= IDLE_TIMEOUT_MS) {
    logout(true);
    showToast('Hệ thống đã tự động đăng xuất do quá 1 giờ không thao tác.', 'info');
  }
}

function initIdleWatcher() {
  const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
  events.forEach(evt => {
    window.addEventListener(evt, () => recordUserActivity(false), { passive: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkIdleTimeout();
  });

  if (!idleCheckInterval) {
    idleCheckInterval = setInterval(checkIdleTimeout, 30 * 1000);
  }
}

/* ---------- QUẢN LÝ PHIÊN ĐĂNG NHẬP ---------- */
function saveSession(user, token, expiresAt) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user, token, expiresAt }));
  recordUserActivity(true);
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    const isIdleExpired = lastActivity && (Date.now() - lastActivity >= IDLE_TIMEOUT_MS);

    if (!data.token || !data.user || Date.now() > data.expiresAt || isIdleExpired) {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      return null;
    }
    recordUserActivity(true);
    return data;
  } catch {
    return null;
  }
}

function logout(silent = false) {
  const tokenToRevoke = currentToken;
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  try {
    sessionStorage.removeItem('msec_active_page');
    sessionStorage.removeItem('msec_active_profile_tab');
  } catch {}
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
  const authEl = document.getElementById('auth-section');
  authEl.classList.remove('hidden', 'fixed', 'inset-0', 'z-50', 'auth-exit-animate');
  switchAuthView('login');
  if (!silent) showToast('Đã đăng xuất khỏi hệ thống.', 'info');
}

function switchAuthView(view) {
  ['login', 'forgot', 'reset'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
  if (view === 'forgot' || view === 'reset') {
    syncOtpCooldownUI();
  }
}

/* ---------- BỘ ĐẾM NGƯỢC 3 PHÚT GỬI LẠI MÃ OTP ---------- */
function setOtpCooldown(seconds = 180) {
  const until = Date.now() + Number(seconds) * 1000;
  localStorage.setItem(OTP_COOLDOWN_KEY, String(until));
  syncOtpCooldownUI();
}

function getOtpCooldownRemaining() {
  const until = Number(localStorage.getItem(OTP_COOLDOWN_KEY) || 0);
  if (!until) return 0;
  const remain = Math.ceil((until - Date.now()) / 1000);
  if (remain <= 0) {
    localStorage.removeItem(OTP_COOLDOWN_KEY);
    return 0;
  }
  return remain;
}

function formatCountdownMMSS(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function syncOtpCooldownUI() {
  const updateButtons = () => {
    const remain = getOtpCooldownRemaining();
    const btnForgot = document.getElementById('btn-forgot-submit');
    const btnResend = document.getElementById('btn-resend-otp');

    if (remain > 0) {
      const timeStr = formatCountdownMMSS(remain);
      if (btnForgot) {
        btnForgot.disabled = true;
        btnForgot.innerHTML = `<i class="fa-regular fa-clock mr-2"></i>Gửi lại mã sau ${timeStr}`;
      }
      if (btnResend) {
        btnResend.disabled = true;
        btnResend.innerHTML = `<i class="fa-regular fa-clock mr-1"></i>Gửi lại mã sau ${timeStr}`;
      }
    } else {
      if (btnForgot) {
        btnForgot.disabled = false;
        btnForgot.innerHTML = `<i class="fa-regular fa-paper-plane mr-2"></i>Gửi mã xác nhận`;
      }
      if (btnResend) {
        btnResend.disabled = false;
        btnResend.innerHTML = `<i class="fa-solid fa-rotate-right mr-1"></i>Gửi lại mã xác nhận`;
      }
      if (otpCooldownInterval) {
        clearInterval(otpCooldownInterval);
        otpCooldownInterval = null;
      }
    }
  };

  updateButtons();
  if (getOtpCooldownRemaining() > 0 && !otpCooldownInterval) {
    otpCooldownInterval = setInterval(updateButtons, 1000);
  }
}

async function resendForgotOtp() {
  if (!resetTargetEmail) return switchAuthView('forgot');
  if (getOtpCooldownRemaining() > 0) return;

  showLoading(true, 'Đang gửi lại mã xác nhận...', 'Hệ thống đang tạo mã 6 chữ số mới và gửi qua email');
  try {
    const res = await callAPI('forgotPassword', { email: resetTargetEmail });
    showLoading(false);
    if (!res.success) {
      if (res.cooldownRemaining) setOtpCooldown(res.cooldownRemaining);
      return showToast(res.message, 'error');
    }

    setOtpCooldown(res.cooldownSeconds || 180);
    showToast(res.message, 'success');
  } catch {
    showLoading(false);
    showToast('Không thể gửi lại mã xác nhận.', 'error');
  }
}

/* ---------- PHIÊN BẢN MỚI NHẤT ---------- */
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

/* ---------- KHỞI TẠO SỰ KIỆN AUTH ---------- */
function initAuthHandlers() {
  syncOtpCooldownUI();
  initIdleWatcher();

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
      enterApp(true);
    } catch {
      showLoading(false);
      showToast('Lỗi kết nối tới máy chủ API.', 'error');
    }
  });

  document.getElementById('form-forgot').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (getOtpCooldownRemaining() > 0) return;

    const email = document.getElementById('forgot-email').value.trim();
    showLoading(true, 'Đang gửi mã xác nhận...', 'Hệ thống đang tạo mã xác nhận 6 chữ số và gửi qua email');
    try {
      const res = await callAPI('forgotPassword', { email });
      showLoading(false);
      if (!res.success) {
        if (res.cooldownRemaining) setOtpCooldown(res.cooldownRemaining);
        return showToast(res.message, 'error');
      }

      resetTargetEmail = email;
      document.getElementById('reset-email-label').textContent = email;
      setOtpCooldown(res.cooldownSeconds || 180);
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

    if (!/^\d{6}$/.test(code)) return showToast('Vui lòng nhập đúng mã xác nhận gồm 6 chữ số.', 'error');
    if (!isValidPassword(newPassword)) return showToast('Mật khẩu phải có ít nhất 8 ký tự, bao gồm cả chữ và số.', 'error');
    if (newPassword !== confirmPassword) return showToast('Xác nhận mật khẩu không trùng khớp.', 'error');

    showLoading(true, 'Đang cập nhật mật khẩu...', 'Mã hoá bảo mật và mở khoá tài khoản');
    try {
      const res = await callAPI('resetPassword', { email: resetTargetEmail, code, newPassword });
      showLoading(false);
      if (!res.success) {
        if (res.maxAttemptsExceeded) {
          document.getElementById('reset-code').value = '';
        }
        return showToast(res.message, 'error');
      }

      localStorage.removeItem(OTP_COOLDOWN_KEY);
      syncOtpCooldownUI();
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