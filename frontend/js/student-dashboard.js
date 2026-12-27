document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.Auth.requireAuth(['student']);
  if (!user) return;

  window.UI.renderNavbar('dashboard');
  document.getElementById('sidebar-name').textContent = user.name;
  document.getElementById('welcome-name').textContent = user.name.split(' ')[0];
  document.getElementById('sidebar-logout').addEventListener('click', () => window.Auth.logout());

  // State
  let profileData = user;
  let skillsState = [];
  let educationState = [];
  let experienceState = [];

  // Tab navigation
  const switchTab = (tabName) => {
    document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    window.history.replaceState({}, '', `#${tabName}`);

    if (tabName === 'applications') loadApplications();
    if (tabName === 'profile') renderProfileOverview();
    if (tabName === 'overview') loadOverview();
  };

  document.querySelectorAll('.sidebar-link[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.goto));
  });

  const renderStatusStepper = (status) => {
    const isRejected = status === 'Rejected';
    const isSelected = status === 'Selected';
    const isReview = status === 'Under Review';

    return `
      <div class="status-stepper">
        <span class="step-dot done">Applied</span>
        <span class="step-dot ${isReview || isSelected || isRejected ? 'done' : ''}">Under Review</span>
        ${
          isRejected
            ? '<span class="step-dot current-rejected">Rejected</span>'
            : `<span class="step-dot ${isSelected ? 'current-selected' : ''}">Selected</span>`
        }
      </div>
    `;
  };

  async function loadOverview() {
    try {
      const data = await window.API.get('/students/dashboard');
      document.getElementById('stat-total').textContent = data.stats.total;
      document.getElementById('stat-review').textContent = data.stats['Under Review'];
      document.getElementById('stat-selected').textContent = data.stats.Selected;
      document.getElementById('stat-rejected').textContent = data.stats.Rejected;
      document.getElementById('completion-pct').textContent = `${data.profileCompletion}%`;
      document.getElementById('completion-bar').style.width = `${data.profileCompletion}%`;

      const container = document.getElementById('recent-apps-container');
      const apps = data.recentApplications || [];
      if (apps.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <h3>No applications yet</h3>
            <p class="mt-1">Start browsing open jobs and internships to submit your first application.</p>
            <a href="jobs.html" class="btn btn-primary btn-sm mt-2">Browse Opportunities</a>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Opportunity</th>
                <th>Company</th>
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
                      <a href="job-details.html?id=${encodeURIComponent(app.jobId?._id || '')}" class="fw-bold" style="color:var(--navy-900);">
                        ${window.UI.escapeHtml(app.jobId?.title || 'Listing Removed')}
                      </a>
                    </td>
                    <td>${window.UI.escapeHtml(app.jobId?.company || '—')}</td>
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

  async function loadProfile() {
    try {
      const data = await window.API.get('/students/profile');
      profileData = data.user;
      window.Auth.setSession(window.Auth.getToken(), profileData);
      document.getElementById('sidebar-name').textContent = profileData.name;
      document.getElementById('welcome-name').textContent = profileData.name.split(' ')[0];

      populateProfileEditor();
      renderProfileOverview();
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    }
  }

  function renderProfileOverview() {
    const u = profileData;
    const p = u.profile || {};
    const container = document.getElementById('profile-overview-container');

    const skillsHtml = (u.skills || []).length
      ? u.skills.map((s) => `<span class="skill-tag">${window.UI.escapeHtml(s)}</span>`).join('')
      : '<p class="text-sm text-muted">No skills added yet.</p>';

    const eduHtml = (u.education || []).length
      ? u.education
          .map(
            (e) => `
            <div class="list-item-card">
              <div>
                <strong>${window.UI.escapeHtml(e.degree)}${e.fieldOfStudy ? ` in ${window.UI.escapeHtml(e.fieldOfStudy)}` : ''}</strong>
                <div class="text-sm text-muted">${window.UI.escapeHtml(e.institution)}</div>
                <div class="text-sm text-muted">${window.UI.escapeHtml(e.startYear || '')}${e.endYear ? ` – ${window.UI.escapeHtml(e.endYear)}` : ''}${e.grade ? ` · ${window.UI.escapeHtml(e.grade)}` : ''}</div>
                ${e.description ? `<p class="text-sm mt-1">${window.UI.escapeHtml(e.description)}</p>` : ''}
              </div>
            </div>
          `
          )
          .join('')
      : '<p class="text-sm text-muted">No education details added yet.</p>';

    const expHtml = (p.experience || []).length
      ? p.experience
          .map(
            (ex) => `
            <div class="list-item-card">
              <div>
                <strong>${window.UI.escapeHtml(ex.title)}</strong>
                <div class="text-sm text-muted">${window.UI.escapeHtml(ex.company)}${ex.location ? ` · ${window.UI.escapeHtml(ex.location)}` : ''}</div>
                <div class="text-sm text-muted">${window.UI.escapeHtml(ex.startDate || '')}${ex.endDate ? ` – ${window.UI.escapeHtml(ex.endDate)}` : ''}</div>
                ${ex.description ? `<p class="text-sm mt-1">${window.UI.escapeHtml(ex.description)}</p>` : ''}
              </div>
            </div>
          `
          )
          .join('')
      : '<p class="text-sm text-muted">No experience added yet.</p>';

    container.innerHTML = `
      <div class="card mb-3">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="company-avatar" style="width:60px;height:60px;font-size:1.3rem;">${window.UI.escapeHtml(window.UI.getInitials(u.name))}</div>
          <div>
            <h2 style="font-size:1.35rem;">${window.UI.escapeHtml(u.name)}</h2>
            <p class="text-muted">${window.UI.escapeHtml(p.headline || 'Student Candidate')}</p>
            <div class="job-meta-list mt-1">
              <span>📧 ${window.UI.escapeHtml(u.email)}</span>
              ${p.phone ? `<span>📞 ${window.UI.escapeHtml(p.phone)}</span>` : ''}
              ${p.location ? `<span>📍 ${window.UI.escapeHtml(p.location)}</span>` : ''}
            </div>
          </div>
        </div>
        ${p.bio ? `<p class="mt-2 text-sm" style="color:var(--text-secondary);">${window.UI.escapeHtml(p.bio)}</p>` : ''}
        <div class="flex gap-2 flex-wrap mt-2">
          ${p.github ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(p.github))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">GitHub ↗</a>` : ''}
          ${p.linkedin ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(p.linkedin))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">LinkedIn ↗</a>` : ''}
          ${p.website ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(p.website))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Portfolio ↗</a>` : ''}
          ${u.resume?.filename ? `<button type="button" id="overview-view-resume-btn" class="btn btn-primary btn-sm">View Resume PDF</button>` : ''}
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title mb-2">Skills</h3>
          <div class="skill-tags">${skillsHtml}</div>
        </div>
        <div class="card">
          <h3 class="card-title mb-2">Resume Status</h3>
          ${
            u.resume?.filename
              ? `<p class="text-sm"><strong>${window.UI.escapeHtml(u.resume.originalName)}</strong></p>
                 <p class="text-sm text-muted mt-1">${window.UI.escapeHtml(window.UI.formatFileSize(u.resume.size))} · Uploaded ${window.UI.escapeHtml(window.UI.formatDate(u.resume.uploadedAt))}</p>`
              : '<p class="text-sm text-muted">No resume uploaded yet. Add one in Edit Profile.</p>'
          }
        </div>
      </div>

      <div class="card mt-3">
        <h3 class="card-title mb-2">Education</h3>
        ${eduHtml}
      </div>

      <div class="card mt-3">
        <h3 class="card-title mb-2">Experience</h3>
        ${expHtml}
      </div>
    `;

    const viewBtn = document.getElementById('overview-view-resume-btn');
    if (viewBtn) {
      viewBtn.addEventListener('click', () => {
        window.API.openAuthenticatedFile('/students/resume', u.resume.originalName).catch((err) =>
          window.UI.showToast(err.message, 'error')
        );
      });
    }
  }

  function renderSkillsEditor() {
    const el = document.getElementById('skills-editor-list');
    if (skillsState.length === 0) {
      el.innerHTML = '<span class="text-sm text-muted">No skills added yet.</span>';
      return;
    }
    el.innerHTML = skillsState
      .map(
        (skill, idx) => `
        <span class="skill-tag">
          ${window.UI.escapeHtml(skill)}
          <button type="button" data-remove-skill="${idx}" aria-label="Remove ${window.UI.escapeHtml(skill)}">×</button>
        </span>
      `
      )
      .join('');
    el.querySelectorAll('[data-remove-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        skillsState.splice(Number(btn.dataset.removeSkill), 1);
        renderSkillsEditor();
      });
    });
  }

  function renderEducationEditor() {
    const el = document.getElementById('edu-list-editor');
    if (educationState.length === 0) {
      el.innerHTML = '<p class="text-sm text-muted mb-2">No education entries added yet.</p>';
      return;
    }
    el.innerHTML = educationState
      .map(
        (e, idx) => `
        <div class="list-item-card">
          <div>
            <strong>${window.UI.escapeHtml(e.degree)}${e.fieldOfStudy ? ` – ${window.UI.escapeHtml(e.fieldOfStudy)}` : ''}</strong>
            <div class="text-sm text-muted">${window.UI.escapeHtml(e.institution)} (${window.UI.escapeHtml(e.startYear || '?')} - ${window.UI.escapeHtml(e.endYear || '?')}) ${e.grade ? `· ${window.UI.escapeHtml(e.grade)}` : ''}</div>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-remove-edu="${idx}">Remove</button>
        </div>
      `
      )
      .join('');
    el.querySelectorAll('[data-remove-edu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        educationState.splice(Number(btn.dataset.removeEdu), 1);
        renderEducationEditor();
      });
    });
  }

  function renderExperienceEditor() {
    const el = document.getElementById('exp-list-editor');
    if (experienceState.length === 0) {
      el.innerHTML = '<p class="text-sm text-muted mb-2">No experience entries added yet.</p>';
      return;
    }
    el.innerHTML = experienceState
      .map(
        (ex, idx) => `
        <div class="list-item-card">
          <div>
            <strong>${window.UI.escapeHtml(ex.title)}</strong>
            <div class="text-sm text-muted">${window.UI.escapeHtml(ex.company)} · ${window.UI.escapeHtml(ex.startDate || '')} - ${window.UI.escapeHtml(ex.endDate || '')}</div>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-remove-exp="${idx}">Remove</button>
        </div>
      `
      )
      .join('');
    el.querySelectorAll('[data-remove-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        experienceState.splice(Number(btn.dataset.removeExp), 1);
        renderExperienceEditor();
      });
    });
  }

  function populateProfileEditor() {
    const u = profileData;
    const p = u.profile || {};
    document.getElementById('prof-name').value = u.name || '';
    document.getElementById('prof-headline').value = p.headline || '';
    document.getElementById('prof-phone').value = p.phone || '';
    document.getElementById('prof-location').value = p.location || '';
    document.getElementById('prof-bio').value = p.bio || '';
    document.getElementById('prof-github').value = p.github || '';
    document.getElementById('prof-linkedin').value = p.linkedin || '';
    document.getElementById('prof-website').value = p.website || '';

    skillsState = [...(u.skills || [])];
    educationState = (u.education || []).map((e) => ({ ...e }));
    experienceState = (p.experience || []).map((ex) => ({ ...ex }));

    renderSkillsEditor();
    renderEducationEditor();
    renderExperienceEditor();

    const resumeBox = document.getElementById('resume-status-box');
    const resumeActions = document.getElementById('resume-current-actions');
    if (u.resume && u.resume.filename) {
      resumeBox.innerHTML = `Current resume: <strong>${window.UI.escapeHtml(u.resume.originalName)}</strong> (${window.UI.escapeHtml(window.UI.formatFileSize(u.resume.size))}) · Uploaded ${window.UI.escapeHtml(window.UI.formatDate(u.resume.uploadedAt))}`;
      resumeActions.innerHTML = `<button type="button" id="edit-view-resume-btn" class="btn btn-outline btn-sm">Preview Current PDF</button>`;
      document.getElementById('edit-view-resume-btn').addEventListener('click', () => {
        window.API.openAuthenticatedFile('/students/resume', u.resume.originalName).catch((err) =>
          window.UI.showToast(err.message, 'error')
        );
      });
    } else {
      resumeBox.textContent = 'No resume uploaded yet. Upload your PDF resume below to apply quickly.';
      resumeActions.innerHTML = '';
    }
  }

  // Skills controls
  const addSkill = () => {
    const input = document.getElementById('skill-input');
    const raw = input.value.trim();
    if (!raw) return;
    raw.split(',').forEach((part) => {
      const clean = part.trim();
      if (clean && !skillsState.some((s) => s.toLowerCase() === clean.toLowerCase())) {
        skillsState.push(clean);
      }
    });
    input.value = '';
    renderSkillsEditor();
  };
  document.getElementById('add-skill-btn').addEventListener('click', addSkill);
  document.getElementById('skill-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSkill();
    }
  });

  // Education controls
  const eduAddBox = document.getElementById('edu-add-box');
  document.getElementById('toggle-edu-form-btn').addEventListener('click', () => {
    eduAddBox.style.display = eduAddBox.style.display === 'none' ? 'block' : 'none';
  });
  document.getElementById('add-edu-cancel-btn').addEventListener('click', () => {
    eduAddBox.style.display = 'none';
  });
  document.getElementById('add-edu-confirm-btn').addEventListener('click', () => {
    const institution = document.getElementById('edu-institution').value.trim();
    const degree = document.getElementById('edu-degree').value.trim();
    if (!institution || !degree) {
      window.UI.showToast('Institution and degree are required.', 'error');
      return;
    }
    educationState.push({
      institution,
      degree,
      fieldOfStudy: document.getElementById('edu-field').value.trim(),
      startYear: document.getElementById('edu-start').value.trim(),
      endYear: document.getElementById('edu-end').value.trim(),
      grade: document.getElementById('edu-grade').value.trim(),
      description: document.getElementById('edu-desc').value.trim(),
    });
    ['edu-institution', 'edu-degree', 'edu-field', 'edu-start', 'edu-end', 'edu-grade', 'edu-desc'].forEach((id) => {
      document.getElementById(id).value = '';
    });
    eduAddBox.style.display = 'none';
    renderEducationEditor();
  });

  // Experience controls
  const expAddBox = document.getElementById('exp-add-box');
  document.getElementById('toggle-exp-form-btn').addEventListener('click', () => {
    expAddBox.style.display = expAddBox.style.display === 'none' ? 'block' : 'none';
  });
  document.getElementById('add-exp-cancel-btn').addEventListener('click', () => {
    expAddBox.style.display = 'none';
  });
  document.getElementById('add-exp-confirm-btn').addEventListener('click', () => {
    const title = document.getElementById('exp-title').value.trim();
    const company = document.getElementById('exp-company').value.trim();
    if (!title || !company) {
      window.UI.showToast('Role title and company are required.', 'error');
      return;
    }
    experienceState.push({
      title,
      company,
      location: document.getElementById('exp-location').value.trim(),
      startDate: document.getElementById('exp-start').value.trim(),
      endDate: document.getElementById('exp-end').value.trim(),
      description: document.getElementById('exp-desc').value.trim(),
    });
    ['exp-title', 'exp-company', 'exp-location', 'exp-start', 'exp-end', 'exp-desc'].forEach((id) => {
      document.getElementById(id).value = '';
    });
    expAddBox.style.display = 'none';
    renderExperienceEditor();
  });

  // Save profile
  document.getElementById('student-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-profile-btn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const payload = {
        name: document.getElementById('prof-name').value.trim(),
        profile: {
          headline: document.getElementById('prof-headline').value.trim(),
          phone: document.getElementById('prof-phone').value.trim(),
          location: document.getElementById('prof-location').value.trim(),
          bio: document.getElementById('prof-bio').value.trim(),
          github: document.getElementById('prof-github').value.trim(),
          linkedin: document.getElementById('prof-linkedin').value.trim(),
          website: document.getElementById('prof-website').value.trim(),
          experience: experienceState,
        },
        skills: skillsState,
        education: educationState,
      };

      const data = await window.API.put('/students/profile', payload);
      profileData = data.user;
      window.Auth.setSession(window.Auth.getToken(), profileData);
      window.UI.renderNavbar('dashboard');
      window.UI.showToast('Profile saved successfully!', 'success');
      document.getElementById('sidebar-name').textContent = profileData.name;
      document.getElementById('welcome-name').textContent = profileData.name.split(' ')[0];
      renderProfileOverview();
      loadOverview();
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Profile Changes';
    }
  });

  // Upload resume PDF
  document.getElementById('resume-upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('resume-file-input');
    const file = fileInput.files[0];
    if (!file) {
      window.UI.showToast('Please select a PDF file.', 'error');
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      window.UI.showToast('Only PDF files (.pdf) are allowed.', 'error');
      return;
    }

    const btn = document.getElementById('resume-upload-btn');
    btn.disabled = true;
    btn.textContent = 'Uploading...';

    try {
      const formData = new FormData();
      formData.append('resume', file);
      const data = await window.API.post('/students/resume', formData);
      profileData.resume = data.resume;
      window.Auth.setSession(window.Auth.getToken(), profileData);
      fileInput.value = '';
      window.UI.showToast('Resume uploaded successfully!', 'success');
      populateProfileEditor();
      renderProfileOverview();
      loadOverview();
    } catch (err) {
      window.UI.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Upload Resume PDF';
    }
  });

  // Load applications
  async function loadApplications() {
    const statusFilter = document.getElementById('apps-status-filter').value;
    const container = document.getElementById('all-apps-container');
    container.innerHTML = '<div class="loading-box"><div class="spinner"></div>Loading applications...</div>';

    try {
      const endpoint = statusFilter
        ? `/applications/my-applications?status=${encodeURIComponent(statusFilter)}`
        : '/applications/my-applications';
      const data = await window.API.get(endpoint);
      const apps = data.applications || [];

      if (apps.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <h3>No applications found</h3>
            <p class="mt-1">${statusFilter ? 'No applications match this status.' : 'You have not applied to any opportunities yet.'}</p>
            <a href="jobs.html" class="btn btn-primary btn-sm mt-2">Browse Jobs</a>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Opportunity</th>
                <th>Company &amp; Location</th>
                <th>Applied On</th>
                <th>Progress</th>
                <th>Resume</th>
              </tr>
            </thead>
            <tbody>
              ${apps
                .map(
                  (app) => `
                  <tr>
                    <td>
                      <a href="job-details.html?id=${encodeURIComponent(app.jobId?._id || '')}" class="fw-bold" style="color:var(--navy-900);">
                        ${window.UI.escapeHtml(app.jobId?.title || 'Listing Removed')}
                      </a>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.jobId?.jobType || '')} · ${window.UI.escapeHtml(app.jobId?.salary || '')}</div>
                    </td>
                    <td>
                      <div>${window.UI.escapeHtml(app.jobId?.company || '—')}</div>
                      <div class="text-sm text-muted">${window.UI.escapeHtml(app.jobId?.location || '')}</div>
                    </td>
                    <td>${window.UI.escapeHtml(window.UI.formatDate(app.appliedAt))}</td>
                    <td>
                      <div class="mb-1"><span class="badge ${window.UI.getStatusBadgeClass(app.status)}">${window.UI.escapeHtml(app.status)}</span></div>
                      ${renderStatusStepper(app.status)}
                    </td>
                    <td>
                      <button type="button" class="btn btn-outline btn-sm" data-view-app-resume="${window.UI.escapeHtml(app._id)}" data-filename="${window.UI.escapeHtml(app.resume?.originalName || 'resume.pdf')}">
                        View PDF
                      </button>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-view-app-resume]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.API.openAuthenticatedFile(
            `/applications/${encodeURIComponent(btn.dataset.viewAppResume)}/resume`,
            btn.dataset.filename
          ).catch((err) => window.UI.showToast(err.message, 'error'));
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><h3>Failed to load applications</h3><p class="mt-1">${window.UI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('apps-status-filter').addEventListener('change', loadApplications);

  // Initial load
  await Promise.all([loadOverview(), loadProfile(), loadApplications()]);

  const initialHash = window.location.hash.replace('#', '');
  if (['overview', 'profile', 'edit-profile', 'applications'].includes(initialHash)) {
    switchTab(initialHash);
  }
});
