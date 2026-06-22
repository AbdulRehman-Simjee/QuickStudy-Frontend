import { api, TOKEN_KEY } from './api.js';

/**
 * Adjust paths to match your FastAPI (or other) backend routes.
 */
export const authService = {
  async login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },

  /** Body: { full_name, email, password, role } */
  async signup(payload) {
    const { data } = await api.post('/auth/signup', payload);
    return data;
  },

  async getProfile(config) {
    const { data } = await api.get('/auth/me', config);
    return data;
  },

  persistSession(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem('quickstudy_user', JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('quickstudy_user');
  },

  getStoredUser() {
    try {
      const raw = localStorage.getItem('quickstudy_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};
