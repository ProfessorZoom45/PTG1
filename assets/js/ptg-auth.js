/**
 * PTG Auth + Nav Helper
 * Handles login-state-aware logo routing and session checks.
 * Include on every page: <script src="/assets/js/ptg-auth.js"></script>
 */
(function () {
  const SESSION_KEY = 'ptg_session';

  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
  }

  function setSession(data) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function getRole() {
    const s = getSession();
    return s ? (s.role || 'member') : null;
  }

  // Logo href based on login state
  function resolveLogoHref() {
    const role = getRole();
    if (!role)              return '/index.html';
    if (role === 'admin')   return '/admin/index.html';
    return '/members/index.html';
  }

  // Redirect if page requires login
  function requireLogin(redirectTo) {
    if (!getSession()) {
      window.location.href = '/members-login.html?next=' + encodeURIComponent(redirectTo || window.location.pathname);
    }
  }

  // Redirect if page requires admin
  function requireAdmin() {
    const role = getRole();
    if (!role)            { window.location.href = '/members-login.html'; return; }
    if (role !== 'admin') { window.location.href = '/members/index.html'; }
  }

  // Update logo href on DOM ready
  document.addEventListener('DOMContentLoaded', function () {
    const logo = document.querySelector('.ptg-logo');
    if (logo) logo.href = resolveLogoHref();

    // Show/hide logout button
    const logoutBtn = document.getElementById('ptg-logout-btn');
    if (logoutBtn) logoutBtn.style.display = getSession() ? 'inline-block' : 'none';

    // Footer user info
    const footerUser = document.getElementById('ptg-footer-user');
    const s = getSession();
    if (footerUser && s) {
      footerUser.textContent = s.username || s.email || 'Member';
      footerUser.style.display = 'inline';
    }
  });

  // Logout handler
  window.ptgLogout = function () {
    clearSession();
    window.location.href = '/logout.html';
  };

  // Expose API
  window.PTGAuth = { getSession, setSession, clearSession, getRole, requireLogin, requireAdmin };
})();
