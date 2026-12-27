document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.Auth.requireAuth(['recruiter']);
  if (!user) return;

  window.UI.renderNavbar('dashboard');
  document.getElementById('sidebar-name').textContent = user.name;
  document.getElementById('sidebar-logout').addEventListener('click', () => window.Auth.logout());

  const { JOB_CATEGORIES, JOB_TYPES, APPLICATION_STATUSES } = window.CAREERCONNECT_CONFIG;

  // Populate category and jobType selects
  const catSel = document.getElementById('job-category');
  JOB_CATEGORIES.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    catSel.appendChild(opt);
  });

  const typeSel = document.getElementById('job-type');
  JOB_TYPES.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    typeSel.appendChild(opt);
  });

  // Set default deadline to +30 days
  const setDefaultDeadline = () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    document.getElementById('job-deadline').value = d.toISOString().split('T')[0];
  };
  setDefaultDeadline();

  let myJobs = [];
  let currentApplicants = [];

  const switchTab = (tabName) => {
    document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    window.history.replaceState({}, '', `#${tabName}`);

    if (tabName === 'overview') loadOverview();
    if (tabName === 'manage-jobs') loadMyJobs();
    if (tabName === 'applicants') loadApplicants();
    if (tabName === 'profile') loadProfile();
  };

  document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });

  // Modal controls
  const modal = document.getElementById('applicant-modal');
  const closeModal = () => modal.classList.remove('open');
  document.getElementById('close-applicant-modal').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  function resetJobForm() {
    document.getElementById('job-form').reset();
    document.getElementById('editing-job-id').value = '';
    document.getElementById('job-form-heading').textContent = 'Create Job or Internship Listing';
    document.getElementById('job-submit-btn').textContent = 'Publish Listing';
    document.getElementById('cancel-edit-btn').style.display = 'none';
    document.getElementById('job-form-alert').style.display = 'none';
    if (user.profile?.companyName) {
      document.getElementById('job-company').value = user.profile.companyName;
    }
    setDefaultDeadline();
  }

  document.getElementById('job-reset-btn').addEventListener('click', resetJobForm);
  document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    resetJobForm();
    switchTab('manage-jobs');
  });

  async function loadOverview() {
    try {
      const data = await window.API.get('/recruiters/dashboard');
      const s = data.stats;
      document.getElementById('stat-jobs').textContent = s.totalJobs;
      document.getElementById('stat-jobs-sub').textContent = `${s.openJobs} open · ${s.closedJobs} closed`;
      document.getElementById('stat-applicants').textContent = s.total;
      document.getElementById('stat-review').textContent = s['Under Review'];
      document.getElementById('stat-selected').textContent = s.Selected;

      const container = document.getElementById('recent-applicants-container');
      const apps = data.recentApplications || [];
      if (apps.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <h3>No applicants yet</h3>
            <p class="mt-1">Publish a job or internship listing to start receiving student applications.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Applied For</th>
                <th>Applied On</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${apps
                .map(
                  (app) => `
                  <tr>
                    <td>
                      <div class="fw-bold">${window.UI.escapeHtml(app.studentId?.name || 'Unknown')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.studentId?.email || '')}</div>
                    </td>
                    <td>${window.UI.escapeHtml(app.jobId?.title || '—')}</td>
                    <td>${window.UI.escapeHtml(window.UI.formatDate(app.appliedAt))}</td>
                    <td><span class="badge ${window.UI.getStatusBadgeClass(app.status)}">${window.UI.escapeHtml(app.status)}</span></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    }
  }

  async function loadMyJobs() {
    const container = document.getElementById('manage-jobs-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading listings...</div>';
    try {
      const data = await window.API.get('/recruiters/jobs');
      myJobs = data.jobs || [];

      // Populate job filter dropdown in applicants tab
      const filterJobSel = document.getElementById('filter-applicant-job');
      const previousVal = filterJobSel.value;
      filterJobSel.innerHTML =
        '<option value="">All My Listings</option>' +
        myJobs
          .map(
            (j) => `<option value="${window.UI.escapeHtml(j._id)}">${window.UI.escapeHtml(j.title)} (${j.applicantStats?.total || 0})</option>`
          )
          .join('');
      if (myJobs.some((j) => j._id === previousVal)) filterJobSel.value = previousVal;

      if (myJobs.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <h3>No listings published yet</h3>
            <p class="mt-1">Create your first job or internship listing to attract talented students.</p>
            <button type="button" class="btn btn-primary btn-sm mt-2" id="empty-create-job-btn">+ Create Opportunity</button>
          </div>
        `;
        document.getElementById('empty-create-job-btn').addEventListener('click', () => switchTab('create-job'));
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title &amp; Category</th>
                <th>Type / Location</th>
                <th>Deadline</th>
                <th>Applicants</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${myJobs
                .map(
                  (j) => `
                  <tr>
                    <td>
                      <a href="job-details.html?id=${encodeURIComponent(j._id)}" class="fw-bold" style="color:var(--navy-900);">${window.UI.escapeHtml(j.title)}</a>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(j.company)} · ${window.UI.escapeHtml(j.category)}</div>
                    </td>
                    <td>
                      <span class="badge badge-blue">${window.UI.escapeHtml(j.jobType)}</span>
                      <div class="text-sm text-muted mt-1">${window.UI.escapeHtml(j.location)}</div>
                    </td>
                    <td>${window.UI.escapeHtml(window.UI.formatDate(j.deadline))}</td>
                    <td>
                      <button type="button" class="btn btn-ghost btn-sm" data-view-job-apps="${window.UI.escapeHtml(j._id)}">
                        ${j.applicantStats?.total || 0} applicant${(j.applicantStats?.total || 0) === 1 ? '' : 's'}
                      </button>
                    </td>
                    <td><span class="badge ${window.UI.getStatusBadgeClass(j.status)}">${window.UI.escapeHtml(j.status)}</span></td>
                    <td>
                      <div class="flex gap-1">
                        <button type="button" class="btn btn-outline btn-sm" data-edit-job="${window.UI.escapeHtml(j._id)}">Edit</button>
                        <button type="button" class="btn btn-danger btn-sm" data-delete-job="${window.UI.escapeHtml(j._id)}">Delete</button>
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

      container.querySelectorAll('[data-view-job-apps]').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('filter-applicant-job').value = btn.dataset.viewJobApps;
          switchTab('applicants');
        });
      });

      container.querySelectorAll('[data-edit-job]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const job = myJobs.find((j) => j._id === btn.dataset.editJob);
          if (!job) return;
          document.getElementById('editing-job-id').value = job._id;
          document.getElementById('job-title').value = job.title;
          document.getElementById('job-company').value = job.company;
          document.getElementById('job-category').value = job.category;
          document.getElementById('job-type').value = job.jobType;
          document.getElementById('job-location').value = job.location;
          document.getElementById('job-salary').value = job.salary;
          document.getElementById('job-experience').value = job.experience || '';
          document.getElementById('job-deadline').value = job.deadline ? new Date(job.deadline).toISOString().split('T')[0] : '';
          document.getElementById('job-skills').value = (job.skills || []).join(', ');
          document.getElementById('job-status').value = job.status || 'open';
          document.getElementById('job-description').value = job.description;

          document.getElementById('job-form-heading').textContent = 'Edit Opportunity Listing';
          document.getElementById('job-submit-btn').textContent = 'Save Changes';
          document.getElementById('cancel-edit-btn').style.display = 'inline-flex';
          switchTab('create-job');
        });
      });

      container.querySelectorAll('[data-delete-job]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this job listing and all associated applications? This cannot be undone.')) return;
          try {
            await window.API.delete(`/jobs/${encodeURIComponent(btn.dataset.deleteJob)}`);
            window.UI.showToast('Job listing deleted.', 'success');
            loadMyJobs();
            loadOverview();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load listings</h3><p>${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  // Create / Edit Job Submit
  document.getElementById('job-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('job-form-alert');
    alertBox.style.display = 'none';

    const editingId = document.getElementById('editing-job-id').value;
    const submitBtn = document.getElementById('job-submit-btn');

    const payload = {
      title: document.getElementById('job-title').value.trim(),
      company: document.getElementById('job-company').value.trim(),
      category: document.getElementById('job-category').value,
      jobType: document.getElementById('job-type').value,
      location: document.getElementById('job-location').value.trim(),
      salary: document.getElementById('job-salary').value.trim(),
      experience: document.getElementById('job-experience').value.trim() || 'Fresher / Entry Level',
      deadline: document.getElementById('job-deadline').value,
      skills: document.getElementById('job-skills').value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status: document.getElementById('job-status').value,
      description: document.getElementById('job-description').value.trim(),
    };

    submitBtn.disabled = true;
    submitBtn.textContent = editingId ? 'Saving...' : 'Publishing...';

    try {
      if (editingId) {
        await window.API.put(`/jobs/${encodeURIComponent(editingId)}`, payload);
        window.UI.showToast('Listing updated successfully!', 'success');
      } else {
        await window.API.post('/jobs', payload);
        window.UI.showToast('Opportunity published successfully!', 'success');
      }
      resetJobForm();
      await loadMyJobs();
      loadOverview();
      switchTab('manage-jobs');
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = editingId ? 'Save Changes' : 'Publish Listing';
    }
  });

  // Applicants tab
  async function loadApplicants() {
    const jobId = document.getElementById('filter-applicant-job').value;
    const status = document.getElementById('filter-applicant-status').value;
    const container = document.getElementById('applicants-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading applicants...</div>';

    const params = new URLSearchParams();
    if (jobId) params.set('jobId', jobId);
    if (status) params.set('status', status);

    try {
      const data = await window.API.get(`/applications/recruiter${params.toString() ? `?${params.toString()}` : ''}`);
      currentApplicants = data.applications || [];

      if (currentApplicants.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <h3>No applicants match these filters</h3>
            <p class="mt-1">Try switching the job or status filter to view more applications.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Opportunity</th>
                <th>Applied On</th>
                <th>Resume &amp; Profile</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${currentApplicants
                .map(
                  (app) => `
                  <tr>
                    <td>
                      <div class="fw-bold">${window.UI.escapeHtml(app.studentId?.name || 'Unknown')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.studentId?.email || '')}</div>
                    </td>
                    <td>
                      <div class="fw-bold">${window.UI.escapeHtml(app.jobId?.title || '—')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.jobId?.jobType || '')}</div>
                    </td>
                    <td>${window.UI.escapeHtml(window.UI.formatDate(app.appliedAt))}</td>
                    <td>
                      <div class="flex gap-1">
                        <button type="button" class="btn btn-outline btn-sm" data-view-profile="${window.UI.escapeHtml(app._id)}">Profile</button>
                        <button type="button" class="btn btn-navy btn-sm" data-view-resume="${window.UI.escapeHtml(app._id)}" data-filename="${window.UI.escapeHtml(app.resume?.originalName || 'resume.pdf')}">Resume</button>
                      </div>
                    </td>
                    <td>
                      <select class="form-control" style="min-width: 145px; padding: 6px 10px;" data-status-select="${window.UI.escapeHtml(app._id)}">
                        ${APPLICATION_STATUSES.map(
                          (st) => `<option value="${st}" ${app.status === st ? 'selected' : ''}>${st}</option>`
                        ).join('')}
                      </select>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-view-resume]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.API.openAuthenticatedFile(
            `/applications/${encodeURIComponent(btn.dataset.viewResume)}/resume`,
            btn.dataset.filename
          ).catch((err) => window.UI.showToast(err.message, 'error'));
        });
      });

      container.querySelectorAll('[data-view-profile]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const app = currentApplicants.find((a) => a._id === btn.dataset.viewProfile);
          if (!app) return;
          openApplicantModal(app);
        });
      });

      container.querySelectorAll('[data-status-select]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const appId = sel.dataset.statusSelect;
          const newStatus = sel.value;
          try {
            await window.API.patch(`/applications/${encodeURIComponent(appId)}/status`, {
              status: newStatus,
            });
            window.UI.showToast(`Status updated to "${newStatus}".`, 'success');
            loadOverview();
          } catch (err) {
            window.UI.showToast(err.message, 'error');
            loadApplicants();
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load applicants</h3><p>${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  function openApplicantModal(app) {
    const s = app.studentId || {};
    const p = s.profile || {};
    const skillsHtml = (s.skills || []).length
      ? s.skills.map((sk) => `<span class="skill-tag">${window.UI.escapeHtml(sk)}</span>`).join('')
      : '<span class="text-sm text-muted">No skills listed</span>';

    const eduHtml = (s.education || []).length
      ? s.education
          .map(
            (e) => `<div class="list-item-card"><div><strong>${window.UI.escapeHtml(e.degree)}${e.fieldOfStudy ? ` – ${window.UI.escapeHtml(e.fieldOfStudy)}` : ''}</strong><div class="text-sm text-muted">${window.UI.escapeHtml(e.institution)} (${window.UI.escapeHtml(e.startYear || '')}–${window.UI.escapeHtml(e.endYear || '')}) ${e.grade ? `· ${window.UI.escapeHtml(e.grade)}` : ''}</div></div></div>`
          )
          .join('')
      : '<p class="text-sm text-muted">No education details provided.</p>';

    document.getElementById('applicant-modal-body').innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
        <div>
          <h3 style="font-size:1.25rem;">${window.UI.escapeHtml(s.name || 'Candidate')}</h3>
          <div class="text-sm text-muted">${window.UI.escapeHtml(p.headline || s.email || '')}</div>
          <div class="text-sm text-muted">${window.UI.escapeHtml(s.email || '')}${p.phone ? ` · ${window.UI.escapeHtml(p.phone)}` : ''}${p.location ? ` · ${window.UI.escapeHtml(p.location)}` : ''}</div>
        </div>
        <span class="badge ${window.UI.getStatusBadgeClass(app.status)}">${window.UI.escapeHtml(app.status)}</span>
      </div>

      ${p.bio ? `<p class="text-sm mb-2" style="color:var(--text-secondary);">${window.UI.escapeHtml(p.bio)}</p>` : ''}

      <div class="mb-2">
        <strong class="text-sm">Skills</strong>
        <div class="skill-tags mt-1">${skillsHtml}</div>
      </div>

      <div class="mb-2">
        <strong class="text-sm">Education</strong>
        <div class="mt-1">${eduHtml}</div>
      </div>

      ${
        app.coverLetter
          ? `<div class="mb-2"><strong class="text-sm">Cover Letter</strong><div class="card mt-1" style="padding:14px;background:var(--bg-page);font-size:0.9rem;white-space:pre-wrap;">${window.UI.escapeHtml(app.coverLetter)}</div></div>`
          : ''
      }

      <div class="flex gap-1 mt-3 flex-wrap">
        <button type="button" class="btn btn-primary btn-sm" id="modal-open-resume">Open Resume PDF</button>
        ${p.github ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(p.github))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">GitHub ↗</a>` : ''}
        ${p.linkedin ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(p.linkedin))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">LinkedIn ↗</a>` : ''}
      </div>
    `;

    document.getElementById('modal-open-resume').addEventListener('click', () => {
      window.API.openAuthenticatedFile(
        `/applications/${encodeURIComponent(app._id)}/resume`,
        app.resume?.originalName || 'resume.pdf'
      ).catch((err) => window.UI.showToast(err.message, 'error'));
    });

    modal.classList.add('open');
  }

  document.getElementById('filter-applicant-job').addEventListener('change', loadApplicants);
  document.getElementById('filter-applicant-status').addEventListener('change', loadApplicants);

  // Recruiter profile
  async function loadProfile() {
    try {
      const data = await window.API.get('/recruiters/profile');
      const u = data.user;
      const p = u.profile || {};
      document.getElementById('rec-name').value = u.name || '';
      document.getElementById('rec-designation').value = p.designation || '';
      document.getElementById('rec-phone').value = p.phone || '';
      document.getElementById('rec-location').value = p.location || '';
      document.getElementById('rec-linkedin').value = p.linkedin || '';
      document.getElementById('comp-name').value = p.companyName || '';
      document.getElementById('comp-website').value = p.companyWebsite || '';
      document.getElementById('comp-industry').value = p.companyIndustry || '';
      document.getElementById('comp-size').value = p.companySize || '';
      document.getElementById('comp-location').value = p.companyLocation || '';
      document.getElementById('comp-description').value = p.companyDescription || '';

      if (!document.getElementById('editing-job-id').value && p.companyName && !document.getElementById('job-company').value) {
        document.getElementById('job-company').value = p.companyName;
      }
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    }
  }

  document.getElementById('recruiter-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-rec-profile-btn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const data = await window.API.put('/recruiters/profile', {
        name: document.getElementById('rec-name').value.trim(),
        profile: {
          designation: document.getElementById('rec-designation').value.trim(),
          phone: document.getElementById('rec-phone').value.trim(),
          location: document.getElementById('rec-location').value.trim(),
          linkedin: document.getElementById('rec-linkedin').value.trim(),
          companyName: document.getElementById('comp-name').value.trim(),
          companyWebsite: document.getElementById('comp-website').value.trim(),
          companyIndustry: document.getElementById('comp-industry').value.trim(),
          companySize: document.getElementById('comp-size').value.trim(),
          companyLocation: document.getElementById('comp-location').value.trim(),
          companyDescription: document.getElementById('comp-description').value.trim(),
        },
      });
      window.Auth.setSession(window.Auth.getToken(), data.user);
      document.getElementById('sidebar-name').textContent = data.user.name;
      window.UI.renderNavbar('dashboard');
      window.UI.showToast('Company profile saved!', 'success');
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Company Profile';
    }
  });

  await Promise.all([loadOverview(), loadMyJobs(), loadApplicants(), loadProfile()]);

  const initialHash = window.location.hash.replace('#', '');
  if (['overview', 'create-job', 'manage-jobs', 'applicants', 'profile'].includes(initialHash)) {
    switchTab(initialHash);
  }
});
