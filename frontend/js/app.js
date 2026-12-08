(function init() {
  startVNClock();
  loadLatestVersion();
  initAuthHandlers();
  initPaymentHandlers();
  initLeaveHandlers();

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