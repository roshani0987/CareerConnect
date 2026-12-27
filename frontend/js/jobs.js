document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const activeKey = params.get('jobType') === 'Internship' ? 'internships' : 'jobs';
  window.UI.renderNavbar(activeKey);
  window.UI.renderFooter();

  const form = document.getElementById('jobs-filter-form');
  const qInput = document.getElementById('filter-q');
  const categorySelect = document.getElementById('filter-category');
  const locationInput = document.getElementById('filter-location');
  const jobTypeSelect = document.getElementById('filter-jobType');
  const sortSelect = document.getElementById('filter-sort');
  const resetBtn = document.getElementById('reset-filters-btn');
  const jobsGrid = document.getElementById('jobs-grid');
  const summaryEl = document.getElementById('results-summary');
  const paginationEl = document.getElementById('pagination-bar');

  const { JOB_CATEGORIES, JOB_TYPES } = window.CAREERCONNECT_CONFIG;

  JOB_CATEGORIES.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    categorySelect.appendChild(opt);
  });

  JOB_TYPES.forEach((type) => {
    const opt = document.createElement('option');
    opt.value = type;
    opt.textContent = type;
    jobTypeSelect.appendChild(opt);
  });

  // Hydrate filters from URL
  let currentPage = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  qInput.value = params.get('q') || params.get('company') || '';
  categorySelect.value = params.get('category') || '';
  locationInput.value = params.get('location') || '';
  jobTypeSelect.value = params.get('jobType') || '';
  sortSelect.value = params.get('sort') || 'latest';

  const buildQueryParams = (page) => {
    const next = new URLSearchParams();
    if (qInput.value.trim()) next.set('q', qInput.value.trim());
    if (categorySelect.value) next.set('category', categorySelect.value);
    if (locationInput.value.trim()) next.set('location', locationInput.value.trim());
    if (jobTypeSelect.value) next.set('jobType', jobTypeSelect.value);
    if (sortSelect.value && sortSelect.value !== 'latest') next.set('sort', sortSelect.value);
    if (page > 1) next.set('page', String(page));
    return next;
  };

  const renderPagination = (pagination) => {
    if (!pagination || pagination.totalPages <= 1) {
      paginationEl.innerHTML = '';
      return;
    }

    const buttons = [];
    buttons.push(
      `<button type="button" class="page-btn" data-page="${pagination.page - 1}" ${pagination.hasPrevPage ? '' : 'disabled'}>← Prev</button>`
    );

    for (let i = 1; i <= pagination.totalPages; i += 1) {
      if (
        i === 1 ||
        i === pagination.totalPages ||
        Math.abs(i - pagination.page) <= 2
      ) {
        buttons.push(
          `<button type="button" class="page-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`
        );
      } else if (Math.abs(i - pagination.page) === 3) {
        buttons.push('<span class="text-muted">…</span>');
      }
    }

    buttons.push(
      `<button type="button" class="page-btn" data-page="${pagination.page + 1}" ${pagination.hasNextPage ? '' : 'disabled'}>Next →</button>`
    );

    paginationEl.innerHTML = buttons.join('');
    paginationEl.querySelectorAll('.page-btn[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetPage = Number.parseInt(btn.dataset.page, 10);
        if (!Number.isNaN(targetPage) && targetPage >= 1 && targetPage !== currentPage) {
          currentPage = targetPage;
          loadJobs();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  };

  async function loadJobs() {
    const query = buildQueryParams(currentPage);
    query.set('limit', '9');

    const urlQuery = buildQueryParams(currentPage);
    window.history.replaceState({}, '', `${window.location.pathname}${urlQuery.toString() ? `?${urlQuery.toString()}` : ''}`);

    jobsGrid.innerHTML = `
      <div class="loading-box" style="grid-column: 1 / -1;">
        <div class="spinner"></div>
        Searching opportunities...
      </div>
    `;

    try {
      const data = await window.API.get(`/jobs?${query.toString()}`);
      const jobs = data.jobs || [];
      const pagination = data.pagination;

      summaryEl.textContent = `Showing ${jobs.length} of ${pagination.total} opportunit${pagination.total === 1 ? 'y' : 'ies'} (Page ${pagination.page} of ${pagination.totalPages})`;

      if (jobs.length === 0) {
        jobsGrid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3>No matching opportunities found</h3>
            <p class="mt-1">Try broadening your search keywords or clearing one of the filters.</p>
          </div>
        `;
      } else {
        jobsGrid.innerHTML = jobs.map(window.UI.renderJobCard).join('');
      }

      renderPagination(pagination);
    } catch (err) {
      summaryEl.textContent = 'Error loading jobs.';
      jobsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>Could not load listings</h3>
          <p class="mt-1">${window.UI.escapeHtml(err.message)}</p>
        </div>
      `;
      paginationEl.innerHTML = '';
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    currentPage = 1;
    loadJobs();
  });

  [categorySelect, jobTypeSelect, sortSelect].forEach((sel) => {
    sel.addEventListener('change', () => {
      currentPage = 1;
      loadJobs();
    });
  });

  resetBtn.addEventListener('click', () => {
    qInput.value = '';
    categorySelect.value = '';
    locationInput.value = '';
    jobTypeSelect.value = '';
    sortSelect.value = 'latest';
    currentPage = 1;
    loadJobs();
  });

  loadJobs();
});
