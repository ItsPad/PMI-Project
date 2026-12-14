export const BACKEND_API_URL =
  import.meta.env.VITE_API_URL || 'https://pmi-project.onrender.com';

async function request(path, options = {}) {
  const res = await fetch(`${BACKEND_API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const err = new Error(data?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  checkHealth: () => fetch(`${BACKEND_API_URL}/`),

  // Profiles & Avatar
  getProfiles: () => request('/api/profiles'),
  getAvatarCatalog: () => request('/api/avatar-catalog'),
  updateProfile: (userId, payload) =>
    request(`/api/profiles/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Blood Pressure & Stats
  getStats: (userId) => request(`/api/stats/${userId}`),
  getPressures: (userId, limit = 15) => request(`/api/pressures/${userId}?limit=${limit}`),
  getSummary: (userId, days = 30) => request(`/api/summary/${userId}?days=${days}`),
  submitPressure: (payload) =>
    request('/api/submit-pressure', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePressure: (id) =>
    request(`/api/pressures/${id}`, {
      method: 'DELETE',
    }),

  // Family Board & Reactions
  getFamilyOverview: () => request('/api/family/overview'),
  reactToPressure: (entryId, payload) =>
    request(`/api/pressures/${entryId}/react`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Notifications & Web Push
  getUserNotifications: (userId) => request(`/api/notifications/user/${userId}`),
  markNotificationRead: (id, userId) =>
    request(`/api/notifications/${id}/read`, {
      method: 'PATCH',
      body: JSON.stringify({ userId }),
    }),
  markAllNotificationsRead: (userId) =>
    request(`/api/notifications/user/${userId}/read-all`, {
      method: 'PATCH',
    }),
  getVapidPublicKey: () => request('/api/push/vapid-public-key'),
  subscribePush: (userId, subscription) =>
    request('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ userId, subscription }),
    }),

  // Admin Backoffice
  adminLogin: (pin) =>
    request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  getAdminStatus: (token) =>
    request('/api/admin/status', {
      headers: { 'x-admin-token': token },
    }),
  adminSendNotification: (token, payload) =>
    request('/api/admin/notifications/send', {
      method: 'POST',
      headers: { 'x-admin-token': token },
      body: JSON.stringify(payload),
    }),
  adminGetLogs: (token) =>
    request('/api/admin/notifications/logs', {
      headers: { 'x-admin-token': token },
    }),
  adminRetryNotification: (token, id) =>
    request(`/api/admin/notifications/${id}/retry`, {
      method: 'POST',
      headers: { 'x-admin-token': token },
    }),
  adminGetSchedules: (token) =>
    request('/api/admin/schedules', {
      headers: { 'x-admin-token': token },
    }),
  adminCreateSchedule: (token, payload) =>
    request('/api/admin/schedules', {
      method: 'POST',
      headers: { 'x-admin-token': token },
      body: JSON.stringify(payload),
    }),
  adminUpdateSchedule: (token, id, payload) =>
    request(`/api/admin/schedules/${id}`, {
      method: 'PATCH',
      headers: { 'x-admin-token': token },
      body: JSON.stringify(payload),
    }),
  adminDeleteSchedule: (token, id) =>
    request(`/api/admin/schedules/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-token': token },
    }),
  adminRunSchedulesNow: (token, scheduleId = null) =>
    request('/api/admin/schedules/run-now', {
      method: 'POST',
      headers: { 'x-admin-token': token },
      body: JSON.stringify({ scheduleId }),
    }),
  adminGetUsers: (token) =>
    request('/api/admin/users', {
      headers: { 'x-admin-token': token },
    }),
  adminUpdateUser: (token, userId, payload) =>
    request(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'x-admin-token': token },
      body: JSON.stringify(payload),
    }),
};
