import { api } from '../api';

export const subscriptionApi = {
  // school subscription status (HT account, paywall card)
  status: (token) => api.get('/school/subscription', token),
  pay: (phone, token) => api.post('/school/subscription/pay', { phone }, token),
  payStatus: (referenceId, token) => api.get(`/school/subscription/pay-status/${referenceId}`, token),

  // admin
  schools: (token) => api.get('/admin/subscriptions/schools', token),
  setSchool: (schoolId, body, token) => api.put(`/admin/schools/${schoolId}/subscription`, body, token),
};

export function formatRwf(n) {
  return `RWF ${Number(n || 0).toLocaleString('en-US')}`;
}
