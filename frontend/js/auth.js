(function () {
  const { TOKEN_KEY, USER_KEY } = window.CAREERCONNECT_CONFIG;

  const getToken = () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_err) {
      return '';
    }
  };

  const getUser = () => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  };

  const setSession = (token, user) => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  };

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  };

  const getDashboardUrl = (role) => {
    if (role === 'student') return 'student-dashboard.html';
    if (role === 'recruiter') return 'recruiter-dashboard.html';
    if (role === 'admin') return 'admin-dashboard.html';
    return 'index.html';
  };

  const isLoggedIn = () => Boolean(getToken() && getUser());

  async function refreshUser() {
    if (!getToken()) return null;
    try {
      const data = await window.API.get('/auth/me', { skipAuthRedirect: true });
      if (data && data.user) {
        setSession(getToken(), data.user);
        return data.user;
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
      }
    }
    return null;
  }

  async function requireAuth(allowedRoles = []) {
    if (!getToken()) {
      const next = encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search);
      window.location.replace(`login.html?next=${next}`);
      return null;
    }

    const user = await refreshUser();
    if (!user) {
      window.location.replace('login.html');
      return null;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      window.UI?.showToast?.('You do not have permission to access that dashboard.', 'error');
      window.location.replace(getDashboardUrl(user.role));
      return null;
    }

    return user;
  }

  async function logout(redirectTo = 'index.html') {
    try {
      await window.API.post('/auth/logout', {}, { skipAuthRedirect: true });
    } catch (_err) {
      // Logout client-side even if server unreachable
    }
    clearSession();
    window.location.href = redirectTo;
  }

  window.Auth = {
    getToken,
    getUser,
    setSession,
    clearSession,
    getDashboardUrl,
    isLoggedIn,
    refreshUser,
    requireAuth,
    logout,
  };
})();
