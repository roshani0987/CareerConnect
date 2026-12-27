(function () {
  const { protocol, hostname, port, origin } = window.location;
  const isLocalFile = protocol === 'file:';
  const isSeparateDevServer =
    (hostname === 'localhost' || hostname === '127.0.0.1') &&
    port &&
    port !== '5000';

  const API_BASE_URL =
    isLocalFile || isSeparateDevServer
      ? 'http://localhost:5000/api'
      : `${origin}/api`;

  window.CAREERCONNECT_CONFIG = {
    API_BASE_URL,
    TOKEN_KEY: 'careerconnect_token',
    USER_KEY: 'careerconnect_user',
    JOB_CATEGORIES: [
      'Software Engineering',
      'Web Development',
      'Mobile Development',
      'Data Science',
      'AI & Machine Learning',
      'Cloud & DevOps',
      'Cybersecurity',
      'Design & UI/UX',
      'Product Management',
      'Marketing',
      'Finance',
      'Operations',
      'Human Resources',
      'Sales',
      'Other',
    ],
    JOB_TYPES: ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote'],
    APPLICATION_STATUSES: ['Applied', 'Under Review', 'Selected', 'Rejected'],
  };
})();
