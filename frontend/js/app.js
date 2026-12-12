async function loadHtmlPartials() {
  const placeholders = Array.from(document.querySelectorAll('[data-include]'));
  await Promise.all(
    placeholders.map(async (el) => {
      const url = el.getAttribute('data-include');
      try {
        const res = await fetch(url);
        if (res.ok) {
          el.outerHTML = await res.text();
        }
      } catch (err) {
        console.error('Lỗi tải giao diện:', url, err);
      }
    })
  );
}

(async function init() {
  await loadHtmlPartials();

  startVNClock();
  loadLatestVersion();
  if (typeof initLoginTheme === 'function') initLoginTheme();
  initAuthHandlers();
  initProfileDocsHandlers();
  initProjectDocsHandlers();
  initProjectProgressHandlers();
  initPaymentHandlers();
  initLeaveHandlers();
  initLeaveApprovalHandlers();

  const splash = document.getElementById('splash-screen');
  const authWrapper = document.getElementById('auth-card-wrapper');
  const session = loadSession();

  if (session) {
    if (splash) splash.remove();
    currentUser = session.user;
    currentToken = session.token;
    enterApp();
  } else if (splash) {
    setTimeout(() => {
      splash.classList.add('splash-fade-out');
      if (authWrapper) authWrapper.classList.add('auth-reveal-animate');
      setTimeout(() => splash.remove(), 580);
    }, 1300);
  }
})();