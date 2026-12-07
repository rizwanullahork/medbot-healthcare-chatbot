function getGuestId() {
  let id = localStorage.getItem('medbot_guest_id');
  if (!id) {
    id = `guest_${Math.random().toString(36).slice(2, 11)}`;
    localStorage.setItem('medbot_guest_id', id);
  }
  return id;
}

export function getStoredToken() {
  return localStorage.getItem('medbot_token');
}

export function setStoredToken(token) {
  if (token) localStorage.setItem('medbot_token', token);
  else localStorage.removeItem('medbot_token');
}

const API_BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`;

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    'x-guest-id': getGuestId(),
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (options.rawResponse) {
    if (!res.ok) throw new Error('Request failed');
    return res;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
  savePreferences: (payload) => request('/auth/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),

  listConversations: () => request('/chat/conversations'),
  createConversation: (title) => request('/chat/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  getConversation: (id) => request(`/chat/conversations/${id}`),
  deleteConversation: (id) => request(`/chat/conversations/${id}`, { method: 'DELETE' }),
  clearConversation: (id) => request(`/chat/conversations/${id}/clear`, { method: 'POST' }),
  exportConversationText: async (id) => {
    const res = await request(`/chat/conversations/${id}/export`, { rawResponse: true });
    return res.text();
  },
  sendMessage: (payload) => request('/chat/message', { method: 'POST', body: JSON.stringify(payload) }),

  listIntents: () => request('/intents'),
  createIntent: (payload) => request('/intents', { method: 'POST', body: JSON.stringify(payload) }),
  deleteIntent: (id) => request(`/intents/${id}`, { method: 'DELETE' }),
  retrainIntents: () => request('/intents/retrain', { method: 'POST' }),

  getHeartStats: () => request('/heart/stats'),
  getHeartHistory: () => request('/heart/history'),
  predictHeartRisk: (payload) => request('/heart/predict', { method: 'POST', body: JSON.stringify(payload) })
};
