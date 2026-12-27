document.addEventListener('DOMContentLoaded', () => {
  window.UI.renderNavbar('');
  window.UI.renderFooter();

  if (window.Auth.isLoggedIn()) {
    const user = window.Auth.getUser();
    window.location.replace(window.Auth.getDashboardUrl(user.role));
    return;
  }

  const form = document.getElementById('login-form');
  const alertBox = document.getElementById('login-alert');
  const submitBtn = document.getElementById('login-submit');
  const params = new URLSearchParams(window.location.search);
  const nextPage = params.get('next');

  const showError = (msg) => {
    alertBox.textContent = msg;
    alertBox.style.display = 'block';
  };

  const isSafeLocalRedirect = (target) => {
    if (!target) return false;
    return /^[a-zA-Z0-9\-_]+\.html(\?[a-zA-Z0-9\-_=&%+]*)?$/.test(target);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.style.display = 'none';

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      return showError('Please enter both your email address and password.');
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const data = await window.API.post('/auth/login', { email, password });
      window.Auth.setSession(data.token, data.user);
      window.UI.showToast('Login successful! Redirecting...', 'success');

      const redirectUrl = isSafeLocalRedirect(nextPage)
        ? nextPage
        : window.Auth.getDashboardUrl(data.user.role);

      setTimeout(() => {
        window.location.href = redirectUrl;
      }, 350);
    } catch (err) {
      showError(err.message || 'Login failed. Please check your credentials.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
});
