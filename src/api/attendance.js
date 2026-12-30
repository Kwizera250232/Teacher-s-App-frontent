import { api } from '../api';

const BASE = '/attendance';

export const attendanceApi = {
  // teacher — student roll
  roll: (classId, date, token) =>
    api.get(`${BASE}/class/${classId}/roll${date ? `?date=${date}` : ''}`, token),
  saveRoll: (classId, body, token) => api.post(`${BASE}/class/${classId}/roll`, body, token),
  summary: (classId, token) => api.get(`${BASE}/class/${classId}/summary`, token),
  departed: (classId, token) => api.get(`${BASE}/class/${classId}/departed`, token),
  depart: (memberId, body, token) => api.post(`${BASE}/members/${memberId}/depart`, body, token),
  unDepart: (memberId, token) => api.post(`${BASE}/members/${memberId}/return`, {}, token),

  // HT — school
  overview: (date, token) => api.get(`${BASE}/school/overview${date ? `?date=${date}` : ''}`, token),
  month: (month, token) => api.get(`${BASE}/school/month${month ? `?month=${month}` : ''}`, token),
  staffRoll: (date, token) => api.get(`${BASE}/staff/roll${date ? `?date=${date}` : ''}`, token),
  saveStaffRoll: (body, token) => api.post(`${BASE}/staff/roll`, body, token),

  // leave
  createLeave: (body, token) => api.post(`${BASE}/leave`, body, token),
  leaveContext: (token) => api.get(`${BASE}/leave/context`, token),
  myLeave: (token) => api.get(`${BASE}/leave/mine`, token),
  leaveInbox: (token) => api.get(`${BASE}/leave/inbox`, token),
  leaveAnalytics: (period, token) => api.get(`${BASE}/leave/analytics${period ? `?period=${period}` : ''}`, token),
  decideLeave: (id, body, token) => api.post(`${BASE}/leave/${id}/decide`, body, token),
  replyLeave: (id, body, token) => api.post(`${BASE}/leave/${id}/reply`, body, token),
};
