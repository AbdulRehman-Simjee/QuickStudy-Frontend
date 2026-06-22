import { api, API_BASE_URL } from './api.js';

/** Turn relative upload paths into absolute URLs for <img src>. */
export function resolveAvatarUrl(url) {
  if (url == null || typeof url !== 'string') return '';
  const t = url.trim();
  if (!t) return '';
  if (t.startsWith('http://') || t.startsWith('https://') || t.startsWith('blob:')) return t;
  if (t.startsWith('/')) return `${API_BASE_URL}${t}`;
  return `${API_BASE_URL}/${t.replace(/^\//, '')}`;
}

function pickAvatarUrlFromPayload(data) {
  if (!data || typeof data !== 'object') return '';
  const raw =
    data.avatar_url ??
    data.profile_picture_url ??
    data.photo_url ??
    data.profile_photo_url ??
    data.user?.avatar_url ??
    data.user?.profile_picture_url ??
    '';
  return resolveAvatarUrl(raw);
}

function normalizeProfile(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const avatarRaw =
    raw.avatar_url ?? raw.profile_picture_url ?? raw.photo_url ?? raw.profile_photo_url ?? '';
  return {
    full_name: String(raw.full_name ?? raw.name ?? raw.fullName ?? '').trim(),
    email: String(raw.email ?? ''),
    role: String(raw.role ?? 'student').toLowerCase(),
    plan: String(raw.plan ?? raw.subscription_plan ?? 'free').toLowerCase(),
    pro_expires_at: raw.pro_expires_at ?? raw.proExpiresAt ?? null,
    member_since:
      raw.member_since ??
      raw.created_at ??
      raw.createdAt ??
      raw.registered_at ??
      null,
    avatar_url: resolveAvatarUrl(avatarRaw),
  };
}

export const settingsService = {
  /** GET /settings/profile */
  async getProfile() {
    const { data } = await api.get('/settings/profile');
    return normalizeProfile(data);
  },

  /** PATCH /settings/profile — body e.g. { full_name } */
  async patchProfile(payload) {
    const { data } = await api.patch('/settings/profile', payload);
    return normalizeProfile(data?.user ?? data);
  },

  /** PATCH /settings/profile-picture — multipart form file */
  async patchProfilePicture(file) {
    const fd = new FormData();
    fd.append('file', file);
    const { data } = await api.patch('/settings/profile-picture', fd);
    return pickAvatarUrlFromPayload(data?.user ?? data);
  },

  /** DELETE /settings/profile-picture */
  async deleteProfilePicture() {
    const { data } = await api.delete('/settings/profile-picture');
    const url = pickAvatarUrlFromPayload(data?.user ?? data);
    return url;
  },

  /** POST /settings/change-password */
  async changePassword({ current_password, new_password, confirm_password }) {
    const { data } = await api.post('/settings/change-password', {
      current_password,
      new_password,
      confirm_password,
    });
    return data;
  },

  /** DELETE /settings/account */
  async deleteAccount() {
    const { data } = await api.delete('/settings/account');
    return data;
  },

  normalizeProfile,
};
