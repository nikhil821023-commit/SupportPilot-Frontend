import * as mock from './mock.js';

const KEY = 'sp_auth';
const isDemo = () => sessionStorage.getItem('sp_demo') === '1';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const auth = {
  get() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  set(v) { localStorage.setItem(KEY, JSON.stringify(v)); },
  clear() {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem('sp_demo');
  },
  startDemo() { sessionStorage.setItem('sp_demo', '1'); },
  isLoggedIn() { return isDemo() || !!auth.get()?.accessToken; },
};

let refreshing = null;

async function refresh() {
  const a = auth.get();
  if (!a?.refreshToken) throw new Error('no refresh token');
  refreshing ??= fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: a.refreshToken }),
  })
    .then(async (r) => {
      if (!r.ok) throw new Error('refresh failed');
      const d = await r.json();
      auth.set({ accessToken: d.accessToken, refreshToken: d.refreshToken });
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function request(path, options = {}, retry = true) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const token = auth.get()?.accessToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });

  if (res.status === 401 && retry && auth.get()?.refreshToken && !path.startsWith('/api/auth/')) {
    try {
      await refresh();
      return request(path, options, false);
    } catch {
      auth.clear();
      window.dispatchEvent(new Event('sp-logout'));
      throw new ApiError(401, 'Session expired. Please sign in again.');
    }
  }
  if (!res.ok) {
    let msg = res.statusText || 'Request failed';
    try { msg = (await res.json()).error || msg; } catch { /* no body */ }
    throw new ApiError(res.status, msg);
  }
  return res.status === 204 ? null : res.json();
}

const real = {
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (body) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/api/me'),
  summary: (days) => request(`/api/dashboard/summary?days=${days}`),
  timeseries: (days) => request(`/api/dashboard/timeseries?days=${days}`),
  conversations: () => request('/api/conversations?size=5'),
  messages: (id) => request(`/api/conversations/${id}/messages`),
  documents: () => request('/api/documents'),
  usage: () => request('/api/usage/current'),
  openTickets: () => request('/api/tickets?status=OPEN&size=100'),
  upload: (file) => {
    const f = new FormData();
    f.append('file', file);
    return request('/api/documents', { method: 'POST', body: f });
  },


    documentChunks: (id, limit, offset) =>
    request(`/api/documents/${id}/chunks?limit=${limit}&offset=${offset}`),
  reprocessDocument: (id) => request(`/api/documents/${id}/reprocess`, { method: 'POST' }),
  deleteDocument: (id) => request(`/api/documents/${id}`, { method: 'DELETE' }),
  searchKnowledge: (q, limit = 5) =>
    request(`/api/knowledge/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  knowledgeConfig: () => request('/api/knowledge/config'),




  chat: (message, conversationId) =>
    request('/api/chat', { method: 'POST', body: JSON.stringify({ message, conversationId }) }),

    tickets: (status, mine) => {
    const q = new URLSearchParams({ size: '100' });
    if (status) q.set('status', status);
    if (mine) q.set('mine', 'true');
    return request(`/api/tickets?${q}`);
  },
  ticket: (id) => request(`/api/tickets/${id}`),
  assignTicket: (id, agentId) =>
    request(`/api/tickets/${id}/assign`, { method: 'POST', body: JSON.stringify(agentId ? { agentId } : {}) }),
  replyTicket: (id, message) =>
    request(`/api/tickets/${id}/reply`, { method: 'POST', body: JSON.stringify({ message }) }),
  resolveTicket: (id) => request(`/api/tickets/${id}/resolve`, { method: 'POST' }),
  users: () => request('/api/users'),
  createUser: (body) => request('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  siteKeys: () => request('/api/site-keys'),
  createSiteKey: (body) => request('/api/site-keys', { method: 'POST', body: JSON.stringify(body) }),
  updateSiteKey: (id, body) =>
    request(`/api/site-keys/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSiteKey: (id) => request(`/api/site-keys/${id}`, { method: 'DELETE' }),
};

// every call goes to the mock in demo mode, to the server otherwise
export const api = Object.fromEntries(
  Object.keys(real).map((k) => [k, (...args) => (isDemo() ? mock[k] : real[k])(...args)])
);