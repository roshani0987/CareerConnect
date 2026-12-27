(function () {
  const escapeHtml = (value) => {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatRelativeDate = (dateValue) => {
    if (!dateValue) return '';
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '';
    const diffDays = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 30) return `${diffDays} days ago`;
    return formatDate(dateValue);
  };

  const formatFileSize = (bytes) => {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getInitials = (name) => {
    const clean = String(name || 'CC').trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const getSafeUrl = (raw) => {
    if (!raw) return '#';
    const trimmed = String(raw).trim();
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '#';
    } catch (_err) {
      return '#';
    }
  };

  const getStatusBadgeClass = (status) => {
    const map = {
      Applied: 'badge-applied',
      'Under Review': 'badge-under-review',
      Selected: 'badge-selected',
      Rejected: 'badge-rejected',
      open: 'badge-open',
      closed: 'badge-closed',
    };
    return map[status] || 'badge-gray';
  };

  const ensureToastContainer = () => {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  };

  const showToast = (message, type = 'info', duration = 3500) => {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, duration);
  };

  const renderNavbar = (activePage = '') => {
    const mount = document.getElementById('site-navbar');
    if (!mount) return;

    const user = window.Auth.getUser();
    const loggedIn = window.Auth.isLoggedIn();

    const navLink = (href, label, key) =>
      `<a href="${href}" class="${activePage === key ? 'active' : ''}">${label}</a>`;

    const actionsHtml = loggedIn
      ? `
        <a href="${window.Auth.getDashboardUrl(user.role)}" class="nav-user-pill" title="Go to Dashboard">
          <span class="nav-avatar">${escapeHtml(getInitials(user.name))}</span>
          <span>${escapeHtml(user.name.split(' ')[0])}</span>
        </a>
        <a href="${window.Auth.getDashboardUrl(user.role)}" class="btn btn-primary btn-sm">Dashboard</a>
        <button type="button" id="nav-logout-btn" class="btn btn-outline btn-sm">Logout</button>
      `
      : `
        <a href="login.html" class="btn btn-outline btn-sm">Log in</a>
        <a href="register.html" class="btn btn-primary btn-sm">Get Started</a>
      `;

    mount.innerHTML = `
      <header class="navbar" id="main-navbar">
        <div class="container nav-inner">
          <a href="index.html" class="brand">
            <img src="assets/logo.svg" alt="CareerConnect logo" />
            <span>Career<span class="accent">Connect</span></span>
          </a>
          <nav class="nav-links" aria-label="Primary Navigation">
            ${navLink('index.html', 'Home', 'home')}
            ${navLink('jobs.html', 'Browse Jobs', 'jobs')}
            ${navLink('jobs.html?jobType=Internship', 'Internships', 'internships')}
            ${loggedIn ? navLink(window.Auth.getDashboardUrl(user.role), 'My Portal', 'dashboard') : ''}
          </nav>
          <div class="nav-actions">
            ${actionsHtml}
          </div>
          <button type="button" class="nav-toggle" id="nav-mobile-toggle" aria-label="Toggle Menu">☰</button>
        </div>
      </header>
    `;

    const toggle = document.getElementById('nav-mobile-toggle');
    const navbarEl = document.getElementById('main-navbar');
    if (toggle && navbarEl) {
      toggle.addEventListener('click', () => {
        navbarEl.classList.toggle('menu-open');
      });
    }

    const logoutBtn = document.getElementById('nav-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => window.Auth.logout());
    }
  };

  const renderFooter = () => {
    const mount = document.getElementById('site-footer');
    if (!mount) return;

    mount.innerHTML = `
      <footer class="footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="brand" style="color: #fff; margin-bottom: 12px;">
                <img src="assets/logo.svg" alt="CareerConnect logo" />
                <span>Career<span style="color: #60a5fa;">Connect</span></span>
              </div>
              <p class="text-sm" style="color: #94a3b8; max-width: 300px;">
                Connecting ambitious students with verified jobs and internships from fast-growing companies.
              </p>
            </div>
            <div>
              <h4>For Students</h4>
              <ul class="footer-links">
                <li><a href="jobs.html">Browse Opportunities</a></li>
                <li><a href="jobs.html?jobType=Internship">Find Internships</a></li>
                <li><a href="register.html?role=student">Create Student Account</a></li>
                <li><a href="student-dashboard.html">Track Applications</a></li>
              </ul>
            </div>
            <div>
              <h4>For Recruiters</h4>
              <ul class="footer-links">
                <li><a href="register.html?role=recruiter">Hire Talent</a></li>
                <li><a href="recruiter-dashboard.html">Post a Job</a></li>
                <li><a href="recruiter-dashboard.html#applicants">Review Applicants</a></li>
              </ul>
            </div>
            <div>
              <h4>Platform</h4>
              <ul class="footer-links">
                <li><a href="login.html">Sign In</a></li>
                <li><a href="admin-dashboard.html">Admin Console</a></li>
                <li><a href="jobs.html?jobType=Remote">Remote Roles</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} CareerConnect. All rights reserved.</span>
            <span>Built with Node.js, Express, MongoDB &amp; Vanilla JS</span>
          </div>
        </div>
      </footer>
    `;
  };

  const renderJobCard = (job) => {
    const isExpired = new Date(job.deadline).setHours(23, 59, 59, 999) < Date.now();
    const skillsHtml = (job.skills || [])
      .slice(0, 4)
      .map((skill) => `<span class="skill-tag">${escapeHtml(skill)}</span>`)
      .join('');

    return `
      <article class="job-card">
        <div class="job-card-top">
          <div class="flex items-center gap-2" style="min-width: 0;">
            <div class="company-avatar">${escapeHtml(getInitials(job.company))}</div>
            <div style="min-width: 0;">
              <a href="job-details.html?id=${encodeURIComponent(job._id)}" class="job-card-title">${escapeHtml(job.title)}</a>
              <div class="job-card-company">${escapeHtml(job.company)}</div>
            </div>
          </div>
          <span class="badge badge-blue">${escapeHtml(job.jobType)}</span>
        </div>

        <div class="job-meta-list">
          <span>📍 ${escapeHtml(job.location)}</span>
          <span>🏷️ ${escapeHtml(job.category)}</span>
        </div>

        ${skillsHtml ? `<div class="skill-tags">${skillsHtml}</div>` : ''}

        <div class="job-card-footer">
          <div>
            <div class="job-salary">${escapeHtml(job.salary)}</div>
            <div class="job-dates">
              Posted ${escapeHtml(formatRelativeDate(job.createdAt))} · Deadline ${escapeHtml(formatDate(job.deadline))}
              ${isExpired ? ' · <strong style="color:#b91c1c;">Expired</strong>' : ''}
            </div>
          </div>
          <a href="job-details.html?id=${encodeURIComponent(job._id)}" class="btn ${job.hasApplied ? 'btn-success' : 'btn-primary'} btn-sm">
            ${job.hasApplied ? 'Applied ✓' : 'View Details'}
          </a>
        </div>
      </article>
    `;
  };

  window.UI = {
    escapeHtml,
    formatDate,
    formatRelativeDate,
    formatFileSize,
    getInitials,
    getSafeUrl,
    getStatusBadgeClass,
    showToast,
    renderNavbar,
    renderFooter,
    renderJobCard,
  };
})();
