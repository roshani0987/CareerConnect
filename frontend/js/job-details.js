document.addEventListener('DOMContentLoaded', async () => {
  window.UI.renderNavbar('jobs');
  window.UI.renderFooter();

  const root = document.getElementById('job-details-root');
  const params = new URLSearchParams(window.location.search);
  const jobId = params.get('id');

  if (!jobId) {
    root.innerHTML = `
      <div class="empty-state mt-3 mb-3">
        <h3>Missing job identifier</h3>
        <p class="mt-1">Please select an opportunity from the jobs page.</p>
        <a href="jobs.html" class="btn btn-primary btn-sm mt-2">Browse Jobs</a>
      </div>
    `;
    return;
  }

  let currentJob = null;

  async function loadDetails() {
    try {
      const data = await window.API.get(`/jobs/${encodeURIComponent(jobId)}`);
      currentJob = data.job;
      renderDetails(currentJob);
    } catch (err) {
      root.innerHTML = `
        <div class="empty-state mt-3 mb-3">
          <h3>Opportunity not found</h3>
          <p class="mt-1">${window.UI.escapeHtml(err.message)}</p>
          <a href="jobs.html" class="btn btn-primary btn-sm mt-2">Browse Open Roles</a>
        </div>
      `;
    }
  }

  function renderApplyPanel(job) {
    const user = window.Auth.getUser();
    const loggedIn = window.Auth.isLoggedIn();
    const isExpired = new Date(job.deadline).setHours(23, 59, 59, 999) < Date.now();
    const isClosed = job.status !== 'open' || isExpired;

    if (!loggedIn) {
      return `
        <div class="card">
          <h3 class="card-title mb-1">Apply for this role</h3>
          <p class="text-sm text-muted mb-2">Log in or create a student account to submit your application and track status updates.</p>
          <a href="login.html?next=${encodeURIComponent(`job-details.html?id=${job._id}`)}" class="btn btn-primary btn-block mb-1">Log In to Apply</a>
          <a href="register.html?role=student" class="btn btn-outline btn-block">Create Student Account</a>
        </div>
      `;
    }

    if (user.role !== 'student') {
      return `
        <div class="card">
          <h3 class="card-title mb-1">Recruiter / Admin View</h3>
          <p class="text-sm text-muted mb-2">Only student accounts can submit job applications. Manage your listings or review applicants from your dashboard.</p>
          <a href="${window.Auth.getDashboardUrl(user.role)}" class="btn btn-navy btn-block">Open Dashboard</a>
        </div>
      `;
    }

    if (job.hasApplied && job.myApplication) {
      const app = job.myApplication;
      return `
        <div class="card" style="border-color: var(--success-border); background: #f0fdf4;">
          <div class="flex items-center justify-between mb-1">
            <h3 class="card-title" style="color: var(--success-text);">Application Submitted</h3>
            <span class="badge ${window.UI.getStatusBadgeClass(app.status)}">${window.UI.escapeHtml(app.status)}</span>
          </div>
          <p class="text-sm" style="color: #166534;">Applied on ${window.UI.escapeHtml(window.UI.formatDate(app.appliedAt))}.</p>
          <a href="student-dashboard.html#applications" class="btn btn-success btn-block mt-2">Track in My Applications</a>
        </div>
      `;
    }

    if (isClosed) {
      return `
        <div class="card">
          <h3 class="card-title mb-1">Applications Closed</h3>
          <p class="text-sm text-muted">
            ${isExpired ? 'The deadline for this opportunity has passed.' : 'This listing is currently closed by the recruiter.'}
          </p>
        </div>
      `;
    }

    const hasProfileResume = Boolean(user.resume && user.resume.filename);

    return `
      <div class="card">
        <h3 class="card-title mb-1">Apply Now</h3>
        <p class="text-sm text-muted mb-2">Submit your resume and a short note highlighting why you are a strong fit.</p>

        <div id="apply-alert" class="alert alert-error" style="display: none;"></div>

        <form id="apply-form">
          <div class="form-group">
            <label class="form-label" for="apply-resume">Resume (PDF, max 5 MB)</label>
            <input type="file" id="apply-resume" accept=".pdf,application/pdf" class="form-control" ${hasProfileResume ? '' : 'required'} />
            <span class="form-hint">
              ${
                hasProfileResume
                  ? `Optional: Leave blank to use your saved resume (<strong>${window.UI.escapeHtml(user.resume.originalName)}</strong>).`
                  : 'Please attach a PDF resume to apply.'
              }
            </span>
          </div>

          <div class="form-group">
            <label class="form-label" for="apply-cover">Cover Letter (Optional)</label>
            <textarea id="apply-cover" class="form-control" maxlength="3000" placeholder="Briefly introduce yourself, relevant projects, and interest in this role..."></textarea>
          </div>

          <button type="submit" id="apply-submit-btn" class="btn btn-primary btn-lg btn-block">
            Submit Application
          </button>
        </form>
      </div>
    `;
  }

  function renderDetails(job) {
    document.title = `${job.title} at ${job.company} – CareerConnect`;
    const isExpired = new Date(job.deadline).setHours(23, 59, 59, 999) < Date.now();
    const skillsHtml = (job.skills || []).length
      ? job.skills.map((s) => `<span class="skill-tag">${window.UI.escapeHtml(s)}</span>`).join('')
      : '<span class="text-sm text-muted">Not specified</span>';

    const recruiterProfile = job.recruiterId?.profile || {};

    root.innerHTML = `
      <div class="job-details-layout">
        <div style="display: flex; flex-direction: column; gap: 20px;">
          <div class="card">
            <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
              <div class="flex items-center gap-2">
                <div class="company-avatar" style="width:54px;height:54px;font-size:1.2rem;">${window.UI.escapeHtml(window.UI.getInitials(job.company))}</div>
                <div>
                  <h1 style="font-size: 1.7rem;">${window.UI.escapeHtml(job.title)}</h1>
                  <div class="text-muted fw-bold">${window.UI.escapeHtml(job.company)}</div>
                </div>
              </div>
              <div class="flex gap-1 flex-wrap">
                <span class="badge badge-blue">${window.UI.escapeHtml(job.jobType)}</span>
                <span class="badge ${job.status === 'open' && !isExpired ? 'badge-open' : 'badge-closed'}">
                  ${job.status === 'open' && !isExpired ? 'Open' : 'Closed'}
                </span>
              </div>
            </div>

            <div class="grid-4 mt-2" style="padding: 16px; border-radius: 12px; background: var(--bg-page); border: 1px solid var(--border);">
              <div>
                <div class="text-sm text-muted">Location</div>
                <strong>${window.UI.escapeHtml(job.location)}</strong>
              </div>
              <div>
                <div class="text-sm text-muted">Salary / Stipend</div>
                <strong>${window.UI.escapeHtml(job.salary)}</strong>
              </div>
              <div>
                <div class="text-sm text-muted">Experience</div>
                <strong>${window.UI.escapeHtml(job.experience || 'Entry Level')}</strong>
              </div>
              <div>
                <div class="text-sm text-muted">Deadline</div>
                <strong>${window.UI.escapeHtml(window.UI.formatDate(job.deadline))}</strong>
              </div>
            </div>

            <div class="mt-3">
              <h2 style="font-size: 1.15rem; margin-bottom: 10px;">Role Description</h2>
              <div class="job-description-body">${window.UI.escapeHtml(job.description)}</div>
            </div>

            <div class="mt-3">
              <h2 style="font-size: 1.15rem; margin-bottom: 10px;">Required Skills</h2>
              <div class="skill-tags">${skillsHtml}</div>
            </div>
          </div>

          <div class="card">
            <h2 style="font-size: 1.15rem; margin-bottom: 10px;">About ${window.UI.escapeHtml(job.company)}</h2>
            <p class="text-sm text-muted">
              ${window.UI.escapeHtml(recruiterProfile.companyDescription || 'Verified employer posting opportunities on CareerConnect.')}
            </p>
            <div class="job-meta-list mt-2">
              ${recruiterProfile.companyIndustry ? `<span>🏢 ${window.UI.escapeHtml(recruiterProfile.companyIndustry)}</span>` : ''}
              ${recruiterProfile.companySize ? `<span>👥 ${window.UI.escapeHtml(recruiterProfile.companySize)}</span>` : ''}
              ${recruiterProfile.companyLocation ? `<span>📍 ${window.UI.escapeHtml(recruiterProfile.companyLocation)}</span>` : ''}
              ${
                recruiterProfile.companyWebsite
                  ? `<a href="${window.UI.escapeHtml(window.UI.getSafeUrl(recruiterProfile.companyWebsite))}" target="_blank" rel="noopener noreferrer" style="color:var(--blue-600);font-weight:600;">Visit Website ↗</a>`
                  : ''
              }
            </div>
          </div>
        </div>

        <aside style="display: flex; flex-direction: column; gap: 16px;">
          ${renderApplyPanel(job)}

          <div class="card">
            <h3 class="card-title mb-2">Opportunity Summary</h3>
            <div style="display:flex;flex-direction:column;gap:10px;" class="text-sm">
              <div class="flex justify-between">
                <span class="text-muted">Category</span>
                <strong>${window.UI.escapeHtml(job.category)}</strong>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Posted</span>
                <strong>${window.UI.escapeHtml(window.UI.formatDate(job.createdAt))}</strong>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Applicants</span>
                <strong>${job.applicantCount || 0}</strong>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Hiring Contact</span>
                <strong>${window.UI.escapeHtml(job.recruiterId?.name || 'Hiring Team')}</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    const applyForm = document.getElementById('apply-form');
    if (applyForm) {
      applyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const alertBox = document.getElementById('apply-alert');
        const btn = document.getElementById('apply-submit-btn');
        alertBox.style.display = 'none';

        const fileInput = document.getElementById('apply-resume');
        const coverLetter = document.getElementById('apply-cover').value.trim();
        const file = fileInput.files[0];

        if (file) {
          if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            alertBox.textContent = 'Only PDF files (.pdf) are allowed.';
            alertBox.style.display = 'block';
            return;
          }
          if (file.size > 5 * 1024 * 1024) {
            alertBox.textContent = 'Resume file must be 5 MB or smaller.';
            alertBox.style.display = 'block';
            return;
          }
        }

        const formData = new FormData();
        formData.append('jobId', job._id);
        formData.append('coverLetter', coverLetter);
        if (file) {
          formData.append('resume', file);
        }

        btn.disabled = true;
        btn.textContent = 'Submitting...';

        try {
          await window.API.post('/applications', formData);
          window.UI.showToast('Application submitted successfully!', 'success');
          await loadDetails();
        } catch (err) {
          alertBox.textContent = err.message || 'Could not submit application.';
          alertBox.style.display = 'block';
          btn.disabled = false;
          btn.textContent = 'Submit Application';
        }
      });
    }
  }

  await loadDetails();
});
