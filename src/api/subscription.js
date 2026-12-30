import { api } from '../api';

export const subscriptionApi = {
  // school subscription status (HT account, paywall card) — served under
  // /api/admin because nginx routes /api/school to a different service
  status: (token) => api.get('/admin/subscription', token),
  pay: (phone, token, planTier) => api.post('/admin/subscription/pay', { phone, plan_tier: planTier }, token),
  payStatus: (referenceId, token) => api.get(`/admin/subscription/pay-status/${referenceId}`, token),
  history: (token) => api.get('/admin/subscription/history', token),

  // admin
  schools: (token) => api.get('/admin/subscriptions/schools', token),
  setSchool: (schoolId, body, token) => api.put(`/admin/schools/${schoolId}/subscription`, body, token),
};

export function formatRwf(n) {
  return `RWF ${Number(n || 0).toLocaleString('en-US')}`;
}
