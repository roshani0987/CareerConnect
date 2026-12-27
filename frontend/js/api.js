(function () {
  const { API_BASE_URL, TOKEN_KEY, USER_KEY } = window.CAREERCONNECT_CONFIG;

  const getToken = () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_err) {
      return '';
    }
  };

  const clearSession = () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (_err) {
      // ignore storage errors
    }
  };

  async function request(endpoint, options = {}) {
    const token = getToken();
    const isFormData = options.body instanceof FormData;
    const headers = { ...(options.headers || {}) };

    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchOptions = {
      method: options.method || 'GET',
      headers,
    };

    if (options.body !== undefined) {
      fetchOptions.body = isFormData ? options.body : JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);
    } catch (_networkErr) {
      const error = new Error(
        'Cannot reach the CareerConnect server. Ensure the backend is running on port 5000.'
      );
      error.status = 0;
      throw error;
    }

    const contentType = response.headers.get('content-type') || '';
    let data = {};
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { success: response.ok, message: text || response.statusText };
    }

    if (!response.ok) {
      if (response.status === 401 && !options.skipAuthRedirect && token) {
        clearSession();
      }
      const err = new Error(data.message || `Request failed (${response.status})`);
      err.status = response.status;
      err.errors = data.errors || null;
      throw err;
    }

    return data;
  }

  async function openAuthenticatedFile(endpoint, fallbackName = 'resume.pdf') {
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) {
      let msg = 'Unable to open document.';
      try {
        const errData = await response.json();
        msg = errData.message || msg;
      } catch (_err) {
        // ignore parse errors
      }
      throw new Error(msg);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      const link = document.createElement('a');
      link.href = url;
      link.download = fallbackName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  window.API = {
    request,
    get: (endpoint, opts) => request(endpoint, { ...opts, method: 'GET' }),
    post: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'POST', body }),
    put: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'PUT', body }),
    patch: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'PATCH', body }),
    delete: (endpoint, opts) => request(endpoint, { ...opts, method: 'DELETE' }),
    openAuthenticatedFile,
    getToken,
  };
})();
