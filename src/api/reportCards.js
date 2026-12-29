import { api, API_BASE, uploadFile } from '../api';

const BASE = '/report-cards';

export const reportCardsApi = {
  // meta
  fields: (token) => api.get(`${BASE}/fields`, token),
  dashboard: (token) => api.get(`${BASE}/dashboard`, token),
  classes: (token) => api.get(`${BASE}/classes`, token),
  roster: (classId, token) => api.get(`${BASE}/classes/${classId}/roster`, token),

  // templates
  templates: (token) => api.get(`${BASE}/templates`, token),
  template: (id, token) => api.get(`${BASE}/templates/${id}`, token),
  uploadTemplate: (formData, token) => uploadFile(`${BASE}/templates`, formData, token),
  uploadVersion: (id, formData, token) => uploadFile(`${BASE}/templates/${id}/versions`, formData, token),
  updateTemplate: (id, body, token) => api.put(`${BASE}/templates/${id}`, body, token),
  deleteTemplate: (id, token) => api.delete(`${BASE}/templates/${id}`, token),
  activateVersion: (id, vid, token) => api.put(`${BASE}/templates/${id}/versions/${vid}/activate`, {}, token),
  analyzeVersion: (id, vid, token) => api.post(`${BASE}/templates/${id}/versions/${vid}/analyze`, {}, token),
  mappings: (id, versionId, token) => api.get(`${BASE}/templates/${id}/mappings${versionId ? `?version_id=${versionId}` : ''}`, token),
  saveMappings: (id, versionId, mappings, token) => api.put(`${BASE}/templates/${id}/mappings?version_id=${versionId}`, { version_id: versionId, mappings }, token),

  // per-class report completion for a period
  completion: (periodId, token) => api.get(`${BASE}/completion${periodId ? `?period_id=${periodId}` : ''}`, token),

  // school report details (HT sets once — school name, district, year, logo)
  schoolDetails: (token) => api.get(`${BASE}/school-details`, token),
  saveSchoolDetails: (body, token) => api.put(`${BASE}/school-details`, body, token),


  // subjects printed on the active uploaded card + the student's marks for them
  cardSubjects: (params, token) => api.get(`${BASE}/card-subjects?${new URLSearchParams(params)}`, token),

  // periods
  periods: (token) => api.get(`${BASE}/periods`, token),
  savePeriod: (body, token) => api.post(`${BASE}/periods`, body, token),
  updatePeriod: (id, body, token) => api.put(`${BASE}/periods/${id}`, body, token),
  deletePeriod: (id, token) => api.delete(`${BASE}/periods/${id}`, token),

  // comments
  comments: (classId, periodId, token) => api.get(`${BASE}/comments?class_id=${classId}&period_id=${periodId}`, token),
  saveComments: (classId, studentId, body, token) => api.put(`${BASE}/comments/${classId}/${studentId}`, body, token),

  // generation
  generate: (body, token) => api.post(`${BASE}/generate`, body, token),
  jobs: (token) => api.get(`${BASE}/jobs`, token),
  job: (id, token) => api.get(`${BASE}/jobs/${id}`, token),
  jobValidation: (id, token) => api.get(`${BASE}/jobs/${id}/validation`, token),
  approveAll: (id, token) => api.post(`${BASE}/jobs/${id}/approve-all`, {}, token),
  publishJob: (id, token) => api.post(`${BASE}/jobs/${id}/publish`, {}, token),

  // reports
  reports: (params, token) => {
    const q = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v)).toString();
    return api.get(`${BASE}/reports${q ? `?${q}` : ''}`, token);
  },
  reportData: (id, token) => api.get(`${BASE}/reports/${id}/data`, token),
  approve: (id, token) => api.post(`${BASE}/reports/${id}/approve`, {}, token),
  approveException: (id, reason, token) => api.post(`${BASE}/reports/${id}/approve-exception`, { reason }, token),
  publish: (id, token) => api.post(`${BASE}/reports/${id}/publish`, {}, token),
  unpublish: (id, token) => api.post(`${BASE}/reports/${id}/unpublish`, {}, token),
  regenerate: (id, token) => api.post(`${BASE}/reports/${id}/regenerate`, {}, token),

  // student / parent
  myReports: (token) => api.get(`${BASE}/my`, token),
  children: (token) => api.get(`${BASE}/children`, token),
  childReports: (studentId, token) => api.get(`${BASE}/children/${studentId}`, token),
};

/** Authenticated file download (reports are NOT served via public /uploads). */
export async function downloadReportFile(path, filename, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Preview the school's real card for a student (POST → docx download or {url} for pdf). */
export async function previewReportCard(params, token, { as = 'docx', download = 'report-card-preview.docx' } = {}) {
  const res = await fetch(`${API_BASE}/report-cards/preview${as === 'pdf' ? '?format=pdf' : ''}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Preview failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (as === 'pdf') return { url };
  const a = document.createElement('a');
  a.href = url;
  a.download = download;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { url };
}

/** Open a report file in a new tab (PDF previews inline in the browser). */
export async function viewReportFile(reportId, token) {
  const res = await fetch(`${API_BASE}/report-cards/reports/${reportId}/download?format=pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Could not open preview (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
