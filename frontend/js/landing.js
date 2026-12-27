document.addEventListener('DOMContentLoaded', async () => {
  window.UI.renderNavbar('home');
  window.UI.renderFooter();

  const searchForm = document.getElementById('hero-search-form');
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('hero-q').value.trim();
    const location = document.getElementById('hero-location').value.trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (location) params.set('location', location);
    window.location.href = `jobs.html${params.toString() ? `?${params.toString()}` : ''}`;
  });

  const featuredCategories = [
    { name: 'Software Engineering', icon: '💻', desc: 'Backend, systems & core dev' },
    { name: 'Web Development', icon: '🌐', desc: 'Full-stack & frontend roles' },
    { name: 'Data Science', icon: '📊', desc: 'Analytics, BI & modeling' },
    { name: 'AI & Machine Learning', icon: '🤖', desc: 'NLP, vision & ML pipelines' },
    { name: 'Cloud & DevOps', icon: '☁️', desc: 'AWS, Docker & CI/CD' },
    { name: 'Design & UI/UX', icon: '🎨', desc: 'Product design & systems' },
    { name: 'Product Management', icon: '🧭', desc: 'Strategy & execution' },
    { name: 'Cybersecurity', icon: '🛡️', desc: 'AppSec, SOC & cloud security' },
  ];

  const categoriesGrid = document.getElementById('categories-grid');
  categoriesGrid.innerHTML = featuredCategories
    .map(
      (cat) => `
      <a class="category-card" href="jobs.html?category=${encodeURIComponent(cat.name)}">
        <div class="category-icon">${cat.icon}</div>
        <strong>${window.UI.escapeHtml(cat.name)}</strong>
        <span class="text-sm text-muted">${window.UI.escapeHtml(cat.desc)}</span>
      </a>
    `
    )
    .join('');

  // Load real stats from API
  try {
    const data = await window.API.get('/jobs/stats/public');
    if (data && data.stats) {
      document.getElementById('stat-open-jobs').textContent = data.stats.openJobs;
      document.getElementById('stat-companies').textContent = data.stats.companies;
      document.getElementById('stat-students').textContent = data.stats.students;
      document.getElementById('stat-applications').textContent = data.stats.applications;
    }
  } catch (_err) {
    document.getElementById('stat-open-jobs').textContent = '0';
    document.getElementById('stat-companies').textContent = '0';
    document.getElementById('stat-students').textContent = '0';
    document.getElementById('stat-applications').textContent = '0';
  }

  // Load latest 6 jobs
  const jobsContainer = document.getElementById('latest-jobs-grid');
  try {
    const data = await window.API.get('/jobs?limit=6&sort=latest');
    const jobs = data.jobs || [];
    if (jobs.length === 0) {
      jobsContainer.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No open opportunities yet</h3>
          <p class="mt-1">Recruiters can register and publish the first job or internship listing.</p>
          <a href="register.html?role=recruiter" class="btn btn-primary btn-sm mt-2">Post a Listing</a>
        </div>
      `;
    } else {
      jobsContainer.innerHTML = jobs.map(window.UI.renderJobCard).join('');
    }
  } catch (err) {
    jobsContainer.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <h3>Unable to load listings</h3>
        <p class="mt-1">${window.UI.escapeHtml(err.message)}</p>
      </div>
    `;
  }
});
