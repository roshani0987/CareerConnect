document.addEventListener('DOMContentLoaded', () => {
  window.UI.renderNavbar('');
  window.UI.renderFooter();

  if (window.Auth.isLoggedIn()) {
    const user = window.Auth.getUser();
    window.location.replace(window.Auth.getDashboardUrl(user.role));
    return;
  }

  const form = document.getElementById('register-form');
  const alertBox = document.getElementById('register-alert');
  const submitBtn = document.getElementById('register-submit');
  const companyField = document.getElementById('company-field');
  const roleOptions = document.querySelectorAll('.role-option');

  const setRoleUI = (role) => {
    const validRole = role === 'recruiter' ? 'recruiter' : 'student';
    roleOptions.forEach((opt) => {
      const radio = opt.querySelector('input[type="radio"]');
      const active = opt.dataset.role === validRole;
      opt.classList.toggle('selected', active);
      radio.checked = active;
    });
    companyField.style.display = validRole === 'recruiter' ? 'flex' : 'none';
  };

  roleOptions.forEach((opt) => {
    opt.addEventListener('click', () => setRoleUI(opt.dataset.role));
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get('role') === 'recruiter') {
    setRoleUI('recruiter');
  }

  const showError = (msg) => {
    alertBox.textContent = msg;
    alertBox.style.display = 'block';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.style.display = 'none';

    const role = form.querySelector('input[name="role"]:checked').value;
    const name = document.getElementById('name').value.trim();
    const companyName = document.getElementById('companyName').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (!name || name.length < 2) {
      return showError('Please enter your full name (at least 2 characters).');
    }
    if (!email) {
      return showError('Please enter a valid email address.');
    }
    if (password.length < 8 || !/(?=.*[A-Za-z])(?=.*\d)/.test(password)) {
      return showError('Password must be at least 8 characters and include a letter and a number.');
    }
    if (password !== confirmPassword) {
      return showError('Passwords do not match.');
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      const payload = { name, email, password, confirmPassword, role };
      if (role === 'recruiter' && companyName) {
        payload.companyName = companyName;
      }

      const data = await window.API.post('/auth/register', payload);
      window.Auth.setSession(data.token, data.user);
      window.UI.showToast('Account created successfully!', 'success');

      setTimeout(() => {
        window.location.href = window.Auth.getDashboardUrl(data.user.role);
      }, 350);
    } catch (err) {
      showError(err.message || 'Registration failed. Please try again.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
});
