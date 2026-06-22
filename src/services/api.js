import axios from 'axios';
import toast from 'react-hot-toast';

const TOKEN_KEY = 'quickstudy_token';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});
// Force rebuild - cache fix
let lastUpgradeToastAt = 0;

function shouldShowUpgradeToast() {
  const now = Date.now();
  if (now - lastUpgradeToastAt < 4000) return false;
  lastUpgradeToastAt = now;
  return true;
}

function showUpgradeToast() {
  if (!shouldShowUpgradeToast()) return;
  toast.error('Free plan limit reached! Upgrade to Pro', {
    duration: 5000,
    action: {
      label: 'Upgrade',
      onClick: () => {
        window.location.href = '/pricing';
      },
    },
  });
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
      } else {
        delete config.headers['Content-Type'];
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 403) {
      const detail = String(
        error.response?.data?.detail ?? error.response?.data?.message ?? error.message ?? ''
      ).toLowerCase();
      if (detail.includes('upgrade') || detail.includes('plan') || detail.includes('limit')) {
        showUpgradeToast();
      }
    }
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('quickstudy_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export { TOKEN_KEY };
