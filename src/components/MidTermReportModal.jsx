import { useEffect, useState } from 'react';
import { API_BASE } from '../api';
import { previewReportCard, reportCardsApi } from '../api/reportCards';

const TERMS = ['I', 'II', 'III'];
const inp = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' };
const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };

export default function MidTermReportModal({ classId, token, student, onClose, onError }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState(null); // {template, subjects, has_sheet} read from the uploaded card
  const [form, setForm] = useState({ academic_year: '', term: '' });
  const [comment, setComment] = useState('');
  const [previewHtml, setPreviewHtml] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [lockedTerms, setLockedTerms] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/catmarks/${classId}/midterm-report/prefill?student_id=${student.studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to load');
        if (!alive) return;
        setLockedTerms(d.locked_terms || []);
        setForm({ academic_year: d.academic_year || '', term: d.term || 'I' });
      } catch (e) {
        onError?.(e.message);
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [classId, student.studentId, token]); // eslint-disable-line

  useEffect(() => {
    if (!form.term) return undefined;
    let alive = true;
    reportCardsApi.cardSubjects({ class_id: classId, student_id: student.studentId, report_type: 'mid_term', term: form.term }, token)
      .then((d) => { if (alive) setCard(d); })
      .catch((e) => { if (alive) { setCard(null); onError?.(e.message); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [classId, student.studentId, token, form.term]); // eslint-disable-line

  const subjects = card?.subjects || [];
  const ready = Boolean(card?.template && card.has_sheet);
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
        <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 600, color: card?.template ? '#166534' : '#92400e' }}>
          {loading ? '' : card?.template
            ? `🏫 Head Teacher's report card: ${card.template.name}`
            : '⚠️ No Mid-Term card uploaded yet — ask your Head Teacher to add it in Report Cards → Templates'}
        </p>
        {card && !card.has_sheet && (
          <p style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 600, color: '#92400e' }}>
            ⚠️ Term {form.term} has no marks sheet yet — create it in the Marks tab first.
          </p>
        )}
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
              <label style={lbl}>Subjects on the uploaded report card ({subjects.length})</label>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                {subjects.map((s, i) => (
                    <div
                      key={`${s.label}-${i}`}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                        borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13,
                      }}
                    >
                      <span style={{ color: '#94a3b8', width: 20 }}>{i + 1}.</span>
                      <span style={{ flex: 1, fontWeight: 600 }}>{s.label}</span>
                      <span style={{ color: s.cat ? '#166534' : '#cbd5e1', fontWeight: 600, minWidth: 54, textAlign: 'right' }}>{s.cat ? `${s.cat.raw}/${s.cat.out_of}` : 'no marks'}</span>
                    </div>
                ))}
                {!subjects.length && <p style={{ margin: 0, padding: 12, fontSize: 13, color: '#94a3b8' }}>The subjects appear here once the Head Teacher uploads the report card.</p>}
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
              <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={showPreview}>
                {busy ? '⏳ Generating…' : '👁 Preview report'}
              </button>
              <button
                type="button" className="btn btn-outline" disabled={busy || termLocked || !ready} onClick={sendToHT}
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
