export const BACKEND_API_URL =
  import.meta.env.VITE_API_URL || 'https://pmi-project.onrender.com';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${BACKEND_API_URL}${url}`;
}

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

  // Chat (Group & 1-on-1 DM)
  getChatStreamUrl: (userId) =>
    `${BACKEND_API_URL}/api/chat/stream?userId=${encodeURIComponent(userId)}`,
  getChatRooms: (userId) => request(`/api/chat/rooms/${encodeURIComponent(userId)}`),
  getChatMessages: (roomId, userId, limit = 40) =>
    request(
      `/api/chat/messages?roomId=${encodeURIComponent(roomId)}&userId=${encodeURIComponent(userId)}&limit=${limit}`
    ),
  sendChatMessage: (payload) =>
    request('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reactToChatMessage: (messageId, payload) =>
    request(`/api/chat/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteChatMessage: (messageId, roomId, userId) =>
    request(
      `/api/chat/messages/${messageId}?roomId=${encodeURIComponent(roomId)}&userId=${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    ),

  // Media & Photo Album
  uploadAlbumPhoto: (payload) =>
    request('/api/media/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAlbum: () => request('/api/album'),

  // Free Gifts & Real-Life Coupons
  getGiftCatalog: () => request('/api/gifts/catalog'),
  getGifts: (userId) => request(`/api/gifts?userId=${encodeURIComponent(userId)}`),
  sendGift: (payload) =>
    request('/api/gifts/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  redeemGift: (giftId, userId) =>
    request(`/api/gifts/${giftId}/redeem`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  // Family Moments (Daily Prompt, Events, Miss-You Poke)
  getDailyPrompt: () => request('/api/moments/daily-prompt'),
  answerDailyPrompt: (payload) =>
    request('/api/moments/daily-prompt/answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getEvents: () => request('/api/moments/events'),
  createEvent: (payload) =>
    request('/api/moments/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteEvent: (id) =>
    request(`/api/moments/events/${id}`, {
      method: 'DELETE',
    }),
  sendPoke: (fromUserId, toUserId) =>
    request('/api/moments/poke', {
      method: 'POST',
      body: JSON.stringify({ fromUserId, toUserId }),
    }),
  getCheckins: () => request('/api/moments/checkins'),
  createCheckin: (payload) =>
    request('/api/moments/checkins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reactToCheckin: (checkinId, payload) =>
    request(`/api/moments/checkins/${checkinId}/react`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Weather & PM2.5 Dust at Current Location
  getWeatherCurrent: (lat, lon) =>
    request(`/api/weather/current?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`),
  searchWeatherByPlace: (q) =>
    request(`/api/weather/search?q=${encodeURIComponent(q)}`),

  // Secondary Feature: Blood Pressure & Stats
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
