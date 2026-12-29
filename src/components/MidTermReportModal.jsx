import { useEffect, useState } from 'react';
import { API_BASE } from '../api';
import { previewReportCard } from '../api/reportCards';

const TERMS = ['I', 'II', 'III'];
const inp = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' };
const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const canon = (s) => {
  const k = norm(s);
  if (k === 'ssr' || k === 'sst' || k === 'srs' || k.startsWith('socialandreligious')) return 'srs';
  if (k === 'set' || k.startsWith('scienceandelementary')) return 'set';
  if (k.startsWith('physicaleducation') || k === 'pheducation' || k === 'pes') return 'physicaleducation';
  return k.replace(/s$/, '');
};
const displaySubj = (s) => ({ srs: 'SRS', set: 'SET', physicaleducation: 'Physical Education' }[canon(s)] || s);

export default function MidTermReportModal({ classId, token, student, onClose, onError }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [scores, setScores] = useState([]);
  const [form, setForm] = useState({ academic_year: '', term: 'I', subjects: [] });
  const [comment, setComment] = useState('');
  const [previewHtml, setPreviewHtml] = useState(null);
  const [hasTemplate, setHasTemplate] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [lockedTerms, setLockedTerms] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [res, tplRes] = await Promise.all([
          fetch(`${API_BASE}/catmarks/${classId}/midterm-report/prefill?student_id=${student.studentId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_BASE}/report-cards/templates`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to load');
        const tplData = await tplRes.json().catch(() => ({}));
        if (!alive) return;
        setHasTemplate((tplData.templates || []).some((t) => t.is_active && t.report_type === 'mid_term'));
        setLockedTerms(d.locked_terms || []);
        setScores(d.scores || []);
        setForm({ academic_year: d.academic_year || '', term: d.term || 'I', subjects: d.subjects || [] });
      } catch (e) {
        onError?.(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [classId, student.studentId, token]);

  const scoreFor = (name) => scores.find((s) => canon(s.name) === canon(name))?.score;
  const termLocked = lockedTerms.some((l) => l.report_type === 'mid_term' && String(l.term || '') === String(form.term || ''));

  // Preview + download render the HEAD TEACHER's uploaded card (Report Cards system)
  const previewParams = () => ({
    class_id: classId, student_id: student.studentId,
    report_type: 'mid_term', term: form.term, academic_year: form.academic_year,
    teacher_comment: comment,
  });

  const showPreview = async () => {
    setBusy(true);
    try {
      const { url } = await previewReportCard(previewParams(), token, { as: 'pdf' });
      setPreviewHtml(url);
    } catch (e) {
      onError?.(e.message || 'Could not generate the report.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDoc = async () => {
    setBusy(true);
    try {
      await previewReportCard(previewParams(), token, {
        download: `MidTerm-${form.term}-Report-${(student.studentName || 'student').replace(/[^\w]+/g, '-')}.docx`,
      });
    } catch (e) {
      onError?.(e.message || 'Could not download the report.');
    } finally {
      setBusy(false);
    }
  };

  // Send the whole class's reports to the Head Teacher's Reports inbox for review
  const sendToHT = async () => {
    setBusy(true); setSubmitted(false);
    try {
      const res = await fetch(`${API_BASE}/catmarks/${classId}/midterm-report/folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ teacher_comment: comment, term: form.term, academic_year: form.academic_year }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Failed (${res.status})`);
      setSubmitted(true);
    } catch (e) {
      onError?.(e.message || 'Could not send the reports.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: '#fff', borderRadius: 18, padding: 22, width: '100%', maxWidth: 620, maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 19 }}>📄 Mid-Term Report Card</h3>
        <p style={{ margin: '0 0 6px', fontSize: 13, color: '#64748b' }}>
          For <strong>{student.studentName}</strong> — marks come from the Marks tab automatically.
        </p>
        <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 600, color: hasTemplate ? '#166534' : '#92400e' }}>
          {hasTemplate
            ? '🏫 Preview and download use the report card uploaded by the Head Teacher'
            : '⚠️ No Mid-Term card uploaded yet — ask your Head Teacher to add it in Report Cards → Templates'}
        </p>
        {termLocked && (
          <p style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 600, color: '#991b1b' }}>
            🔒 Term {form.term} Mid-Term reports were approved by the Head Teacher — locked.
          </p>
        )}

        {loading ? <p style={{ color: '#64748b' }}>Loading…</p> : previewHtml ? (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', background: '#f8fafc' }}>
              <iframe
                title="Mid-term report preview"
                src={previewHtml}
                style={{ width: '100%', height: '62vh', border: 'none', background: '#fff' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setPreviewHtml(null)}>← Back</button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={downloadDoc}>
                  {busy ? '⏳ …' : '⬇️ Download Word'}
                </button>
                <button
                  type="button" className="btn btn-outline" disabled={busy || termLocked} onClick={sendToHT}
                  style={{ borderColor: '#075e54', color: '#075e54', fontWeight: 700 }}
                >
                  📤 Send reports to HT
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
              <div><label style={lbl}>Term</label>
                <select style={inp} value={form.term} onChange={(e) => setForm((f) => ({ ...f, term: e.target.value }))}>
                  {TERMS.map((t) => <option key={t} value={t}>Term {t}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label style={lbl}>Subjects on the report ({form.subjects.length}) — set by the Head Teacher's uploaded card</label>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                {form.subjects.map((s, i) => {
                  const sc = scoreFor(s);
                  return (
                    <div
                      key={`${s}-${i}`}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                        borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13,
                      }}
                    >
                      <span style={{ color: '#94a3b8', width: 20 }}>{i + 1}.</span>
                      <span style={{ flex: 1, fontWeight: 600 }}>{displaySubj(s)}</span>
                      <span style={{ color: sc == null ? '#cbd5e1' : '#166534', fontWeight: 600, minWidth: 54, textAlign: 'right' }}>{sc == null ? 'no marks' : `${sc}/100`}</span>
                    </div>
                  );
                })}
                {!form.subjects.length && <p style={{ margin: 0, padding: 12, fontSize: 13, color: '#94a3b8' }}>No subjects yet — record marks in the Marks tab.</p>}
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <label style={lbl}>Teacher's comment on the report</label>
              <textarea
                rows={3}
                placeholder="e.g., Steady improvement this mid-term. Encourage more practice in Mathematics."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                style={{ ...inp, resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy || !form.subjects.length} onClick={showPreview}>
                {busy ? '⏳ Generating…' : '👁 Preview report'}
              </button>
              <button
                type="button" className="btn btn-outline" disabled={busy || termLocked || !form.subjects.length} onClick={sendToHT}
                title="Build every student's report card and file the folder in the Head Teacher's Reports inbox"
                style={{ borderColor: '#075e54', color: '#075e54', fontWeight: 700 }}
              >
                {busy ? '⏳ …' : '📤 Send reports to HT'}
              </button>
            </div>
            {submitted && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: '#166534', fontWeight: 600 }}>
                ✅ Sent — the Head Teacher got a notification and the reports folder is now in their Reports inbox for review.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
