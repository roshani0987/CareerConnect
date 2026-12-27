document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.Auth.requireAuth(['admin']);
  if (!user) return;

  window.UI.renderNavbar('dashboard');
  document.getElementById('sidebar-name').textContent = user.name;
  document.getElementById('sidebar-logout').addEventListener('click', () => window.Auth.logout());

  const switchTab = (tabName) => {
    document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    window.history.replaceState({}, '', `#${tabName}`);

    if (tabName === 'overview') loadStats();
    if (tabName === 'users') loadUsers();
    if (tabName === 'listings') loadListings();
    if (tabName === 'applications') loadApplications();
  };

  document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });

  document.getElementById('refresh-admin-btn').addEventListener('click', () => {
    loadStats();
    window.UI.showToast('Statistics refreshed.', 'info');
  });

  async function loadStats() {
    try {
      const data = await window.API.get('/admin/stats');
      const s = data.stats;

      document.getElementById('stat-students').textContent = s.totalStudents;
      document.getElementById('stat-recruiters').textContent = s.totalRecruiters;
      document.getElementById('stat-jobs').textContent = s.totalJobs;
      document.getElementById('stat-jobs-sub').textContent = `${s.openJobs} open · ${s.closedJobs} closed`;
      document.getElementById('stat-applications').textContent = s.totalApplications;
      document.getElementById('stat-apps-sub').textContent = `${s.appliedApplications} applied · ${s.underReviewApplications} under review`;
      document.getElementById('stat-selected').textContent = s.selectedApplications;
      document.getElementById('stat-rejected').textContent = s.rejectedApplications;

      const usersContainer = document.getElementById('recent-users-container');
      const recentUsers = data.recentActivity?.users || [];
      usersContainer.innerHTML = recentUsers.length
        ? `<div class="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Joined</th></tr></thead><tbody>${recentUsers
            .map(
              (u) => `<tr><td><div class="fw-bold">${window.UI.escapeHtml(u.name)}</div><div class="text-sm text-muted">${window.UI.escapeHtml(u.email)}</div></td><td><span class="badge ${u.role === 'admin' ? 'badge-navy' : u.role === 'recruiter' ? 'badge-blue' : 'badge-gray'}">${window.UI.escapeHtml(u.role)}</span></td><td>${window.UI.escapeHtml(window.UI.formatDate(u.createdAt))}</td></tr>`
            )
            .join('')}</tbody></table></div>`
        : '<p class="text-sm text-muted">No users registered yet.</p>';

      const jobsContainer = document.getElementById('recent-jobs-container');
      const recentJobs = data.recentActivity?.jobs || [];
      jobsContainer.innerHTML = recentJobs.length
        ? `<div class="table-wrap"><table><thead><tr><th>Opportunity</th><th>Type</th><th>Status</th></tr></thead><tbody>${recentJobs
            .map(
              (j) => `<tr><td><div class="fw-bold">${window.UI.escapeHtml(j.title)}</div><div class="text-sm text-muted">${window.UI.escapeHtml(j.company)}</div></td><td><span class="badge badge-blue">${window.UI.escapeHtml(j.jobType)}</span></td><td><span class="badge ${window.UI.getStatusBadgeClass(j.status)}">${window.UI.escapeHtml(j.status)}</span></td></tr>`
            )
            .join('')}</tbody></table></div>`
        : '<p class="text-sm text-muted">No job listings yet.</p>';
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    }
  }

  async function loadUsers() {
    const search = document.getElementById('user-search').value.trim();
    const role = document.getElementById('user-role-filter').value;
    const container = document.getElementById('admin-users-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading users...</div>';

    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (role) params.set('role', role);

    try {
      const data = await window.API.get(`/admin/users${params.toString() ? `?${params.toString()}` : ''}`);
      const users = data.users || [];
      if (users.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>No users found</h3></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name &amp; Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${users
                .map((u) => {
                  const isSelf = u._id === user._id;
                  return `
                    <tr>
                      <td>
                        <div class="fw-bold">${window.UI.escapeHtml(u.name)}</div>
                        <div class="text-sm text-muted">${window.UI.escapeHtml(u.email)}</div>
                      </td>
                      <td><span class="badge ${u.role === 'admin' ? 'badge-navy' : u.role === 'recruiter' ? 'badge-blue' : 'badge-gray'}">${window.UI.escapeHtml(u.role)}</span></td>
                      <td>${window.UI.escapeHtml(window.UI.formatDate(u.createdAt))}</td>
                      <td><span class="badge ${u.isActive ? 'badge-active' : 'badge-inactive'}">${u.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>
                        ${
                          isSelf
                            ? '<span class="text-sm text-muted">Current Admin</span>'
                            : `<div class="flex gap-1">
                                <button type="button" class="btn btn-outline btn-sm" data-toggle-user="${window.UI.escapeHtml(u._id)}" data-active="${u.isActive}">
                                  ${u.isActive ? 'Deactivate' : 'Activate'}
                                </button>
                                <button type="button" class="btn btn-danger btn-sm" data-delete-user="${window.UI.escapeHtml(u._id)}">Delete</button>
                              </div>`
                        }
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-toggle-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const isCurrentlyActive = btn.dataset.active === 'true';
          try {
            await window.API.patch(`/admin/users/${encodeURIComponent(btn.dataset.toggleUser)}/status`, {
              isActive: !isCurrentlyActive,
            });
            window.UI.showToast(`User ${!isCurrentlyActive ? 'activated' : 'deactivated'}.`, 'success');
            loadUsers();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('[data-delete-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this user and all associated listings/applications? This cannot be undone.')) return;
          try {
            await window.API.delete(`/admin/users/${encodeURIComponent(btn.dataset.deleteUser)}`);
            window.UI.showToast('User deleted successfully.', 'success');
            loadUsers();
            loadStats();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load users</h3><p>${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('user-filter-btn').addEventListener('click', loadUsers);
  document.getElementById('user-role-filter').addEventListener('change', loadUsers);
  document.getElementById('user-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadUsers();
  });

  async function loadListings() {
    const search = document.getElementById('listing-search').value.trim();
    const status = document.getElementById('listing-status-filter').value;
    const container = document.getElementById('admin-listings-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading listings...</div>';

    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status) params.set('status', status);

    try {
      const data = await window.API.get(`/admin/jobs${params.toString() ? `?${params.toString()}` : ''}`);
      const jobs = data.jobs || [];
      if (jobs.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>No listings found</h3></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Opportunity</th>
                <th>Recruiter</th>
                <th>Type / Location</th>
                <th>Applicants</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${jobs
                .map(
                  (j) => `
                  <tr>
                    <td>
                      <a href="job-details.html?id=${encodeURIComponent(j._id)}" class="fw-bold" style="color:var(--navy-900);">${window.UI.escapeHtml(j.title)}</a>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(j.company)} · ${window.UI.escapeHtml(j.category)}</div>
                    </td>
                    <td>
                      <div>${window.UI.escapeHtml(j.recruiterId?.name || 'Unknown')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(j.recruiterId?.email || '')}</div>
                    </td>
                    <td>
                      <span class="badge badge-blue">${window.UI.escapeHtml(j.jobType)}</span>
                      <div class="text-sm text-muted mt-1">${window.UI.escapeHtml(j.location)}</div>
                    </td>
                    <td>${j.applicantCount || 0}</td>
                    <td><span class="badge ${window.UI.getStatusBadgeClass(j.status)}">${window.UI.escapeHtml(j.status)}</span></td>
                    <td>
                      <div class="flex gap-1">
                        <button type="button" class="btn btn-outline btn-sm" data-toggle-job="${window.UI.escapeHtml(j._id)}" data-status="${window.UI.escapeHtml(j.status)}">
                          ${j.status === 'open' ? 'Close' : 'Reopen'}
                        </button>
                        <button type="button" class="btn btn-danger btn-sm" data-remove-job="${window.UI.escapeHtml(j._id)}">Remove</button>
                      </div>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-toggle-job]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const nextStatus = btn.dataset.status === 'open' ? 'closed' : 'open';
          try {
            await window.API.put(`/jobs/${encodeURIComponent(btn.dataset.toggleJob)}`, { status: nextStatus });
            window.UI.showToast(`Listing marked as ${nextStatus}.`, 'success');
            loadListings();
            loadStats();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('[data-remove-job]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Remove this listing and all associated applications?')) return;
          try {
            await window.API.delete(`/jobs/${encodeURIComponent(btn.dataset.removeJob)}`);
            window.UI.showToast('Listing removed successfully.', 'success');
            loadListings();
            loadStats();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load listings</h3><p>${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('listing-filter-btn').addEventListener('click', loadListings);
  document.getElementById('listing-status-filter').addEventListener('change', loadListings);
  document.getElementById('listing-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadListings();
  });

  async function loadApplications() {
    const status = document.getElementById('admin-app-status-filter').value;
    const container = document.getElementById('admin-apps-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading applications...</div>';

    try {
      const endpoint = status
        ? `/admin/applications?status=${encodeURIComponent(status)}`
        : '/admin/applications';
      const data = await window.API.get(endpoint);
      const apps = data.applications || [];

      if (apps.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>No applications found</h3></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Opportunity</th>
                <th>Applied On</th>
                <th>Status</th>
                <th>Resume</th>
              </tr>
            </thead>
            <tbody>
              ${apps
                .map(
                  (app) => `
                  <tr>
                    <td>
                      <div class="fw-bold">${window.UI.escapeHtml(app.studentId?.name || 'Deleted User')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.studentId?.email || '')}</div>
                    </td>
                    <td>
                      <div class="fw-bold">${window.UI.escapeHtml(app.jobId?.title || 'Deleted Job')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.jobId?.company || '')}</div>
                    </td>
                    <td>${window.UI.escapeHtml(window.UI.formatDate(app.appliedAt))}</td>
                    <td><span class="badge ${window.UI.getStatusBadgeClass(app.status)}">${window.UI.escapeHtml(app.status)}</span></td>
                    <td>
                      <button type="button" class="btn btn-outline btn-sm" data-admin-resume="${window.UI.escapeHtml(app._id)}" data-filename="${window.UI.escapeHtml(app.resume?.originalName || 'resume.pdf')}">View PDF</button>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-admin-resume]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.API.openAuthenticatedFile(
            `/applications/${encodeURIComponent(btn.dataset.adminResume)}/resume`,
            btn.dataset.filename
          ).catch((err) => window.UI.showToast(err.message, 'error'));
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load applications</h3><p>${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('admin-app-status-filter').addEventListener('change', loadApplications);

  await Promise.all([loadStats(), loadUsers(), loadListings(), loadApplications()]);

  const initialHash = window.location.hash.replace('#', '');
  if (['overview', 'users', 'listings', 'applications'].includes(initialHash)) {
    switchTab(initialHash);
  }
});
