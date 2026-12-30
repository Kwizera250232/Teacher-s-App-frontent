import { useEffect, useState } from 'react';
import { API_BASE } from '../api';
import { previewReportCard, reportCardsApi } from '../api/reportCards';

const inp = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' };
const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };

export default function YearlyReportModal({ classId, token, student, onClose, onError }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewHtml, setPreviewHtml] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [folderUrl, setFolderUrl] = useState('');
  const [card, setCard] = useState(null); // {template, subjects}
  const [sheets, setSheets] = useState([]);
  const [locked, setLocked] = useState(false);
  const [comment, setComment] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [res, cardData] = await Promise.all([
          fetch(`${API_BASE}/catmarks/${classId}/yearly-report/prefill`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          reportCardsApi.cardSubjects({ class_id: classId, student_id: student.studentId, report_type: 'yearly' }, token),
        ]);
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to load');
        if (!alive) return;
        setCard(cardData);
        setSheets(d.sheets || []);
        setLocked((d.locked_terms || []).some((l) => l.report_type === 'yearly'));
      } catch (e) {
        onError?.(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [classId, token]); // eslint-disable-line

  const post = async (path, body, asText) => {
    const res = await fetch(`${API_BASE}/catmarks/${classId}/yearly-report${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.error || `Failed (${res.status})`);
    }
    return asText ? res.text() : res;
  };

  // Preview + download render the HEAD TEACHER's uploaded card (Report Cards system)
  const previewParams = () => ({
    class_id: classId, student_id: student.studentId,
    report_type: 'yearly', teacher_comment: comment,
  });

  const showPreview = async () => {
    setBusy(true);
    try {
      const { url } = await previewReportCard(previewParams(), token, { as: 'pdf' });
      setPreviewHtml(url);
    } catch (e) {
      onError?.(e.message || 'Could not generate the yearly report.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDoc = async () => {
    setBusy(true);
    try {
      await previewReportCard(previewParams(), token, {
        download: `Yearly-Report-${(student.studentName || 'student').replace(/[^\w]+/g, '-')}.docx`,
      });
    } catch (e) {
      onError?.(e.message || 'Could not download the report.');
    } finally {
      setBusy(false);
    }
  };

  const buildFolder = async (submit) => {
    setBusy(true); setFolderUrl(''); setSubmitted(false);
    try {
      const res = await post(`/${submit ? 'submit' : 'folder'}`, { teacher_comment: comment });
      const d = await res.json().catch(() => ({}));
      setFolderUrl(d.folder_url || '');
      if (submit) setSubmitted(true);
      else if (d.folder_url) window.open(d.folder_url, '_blank');
    } catch (e) {
      onError?.(e.message || 'Could not build the yearly folder.');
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
        <h3 style={{ margin: '0 0 4px', fontSize: 19 }}>📅 Yearly Report Card</h3>
        <p style={{ margin: '0 0 6px', fontSize: 13, color: '#64748b' }}>
          Combines <strong>every term</strong> automatically — no marks to enter. Just generate.
        </p>
        <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 600, color: card?.template ? '#166534' : '#92400e' }}>
          {loading ? '' : card?.template
            ? `🏫 Head Teacher's report card: ${card.template.name}`
            : '⚠️ No yearly report card uploaded yet — ask your Head Teacher to add it in Report Cards → Templates'}
        </p>

        {loading ? <p style={{ color: '#64748b' }}>Loading…</p> : previewHtml ? (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', background: '#f8fafc' }}>
              <iframe title="Yearly report preview" src={previewHtml} style={{ width: '100%', height: '62vh', border: 'none', background: '#fff' }} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setPreviewHtml(null)}>← Back</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={downloadDoc}>
                {busy ? '⏳ …' : '⬇️ Download Word'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px', marginBottom: 14, background: '#f8fafc', fontSize: 13 }}>
              <strong>Terms combined:</strong>{' '}
              {sheets.length ? sheets.map((s) => s.name).join('  ·  ') : 'No marks sheets yet — record marks first.'}
              {sheets.length < 3 && sheets.length > 0 && (
                <span style={{ color: '#b45309' }}> (only {sheets.length} term{sheets.length > 1 ? 's' : ''} so far — the report uses what exists)</span>
              )}
            </div>

            {card?.subjects?.length > 0 && (
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', marginBottom: 14 }}>
                {card.subjects.map((s, i) => {
                  // the card's bottom rows shown with their live values
                  if (s.kind && s.kind !== 'subject') {
                    const meta = card?.summary || {};
                    const val = s.kind === 'position'
                      ? (meta.class_position != null ? `${meta.class_position} out of ${meta.class_size || '—'}` : '—')
                      : s.kind === 'comment'
                        ? (comment || meta.class_teacher_comment || '—')
                        : (meta.overall_average != null ? `${meta.overall_average}%` : '—');
                    return (
                      <div key={`${s.label}-${i}`} style={{ display: 'flex', gap: 8, padding: '6px 10px', borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13, background: '#f8fafc' }}>
                        <span style={{ flex: 1, fontWeight: 700, color: '#475569' }}>{s.label}</span>
                        <span style={{ fontSize: 12, color: '#0f172a', fontWeight: 600, fontStyle: s.kind === 'comment' ? 'italic' : 'normal', maxWidth: '55%', textAlign: 'right' }}>{val}</span>
                      </div>
                    );
                  }
                  return (
                    <div key={`${s.label}-${i}`} style={{ display: 'flex', gap: 8, padding: '6px 10px', borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13 }}>
                      <span style={{ flex: 1, fontWeight: 600 }}>{s.label}</span>
                      <span style={{ color: s.percentage == null ? '#cbd5e1' : '#166534', fontWeight: 600 }}>{s.percentage == null ? 'no marks' : `${s.percentage}%`}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {locked && (
              <p style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 600, color: '#991b1b' }}>
                🔒 The Head Teacher already approved the yearly reports — they are locked.
              </p>
            )}

            <div>
              <label style={lbl}>Class teacher's comment (optional — same on every card)</label>
              <textarea style={{ ...inp, minHeight: 60 }} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Leave empty — a comment is written automatically for each student from their own marks." />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" disabled={busy || !sheets.length || !card?.template} onClick={showPreview}>
                {busy ? '⏳ …' : `👁 Preview — ${student.studentName || 'student'}`}
              </button>
              <button type="button" className="btn btn-outline" disabled={busy || locked || !sheets.length || !card?.template} onClick={() => buildFolder(false)}
                title={locked ? 'Approved by the Head Teacher — locked. The HT can reopen it in their Reports inbox.' : (!sheets.length || !card?.template) ? 'Needs an active report card template and term sheets.' : 'Build every selected student\'s report card and open the folder to download them'}>
                📁 Class folder (all .docx)
              </button>
              <button
                type="button" className="btn btn-outline" disabled={busy || locked || !sheets.length || !card?.template}
                onClick={() => buildFolder(true)} style={{ borderColor: '#075e54', color: '#075e54', fontWeight: 700 }}
                title={locked ? 'Approved by the Head Teacher — locked. The HT can reopen it in their Reports inbox.' : (!sheets.length || !card?.template) ? 'Needs an active report card template and term sheets.' : 'Build every selected student\'s report card and file the folder in the Head Teacher\'s Reports inbox'}
              >
                📤 Send yearly reports to HT
              </button>
            </div>
            {submitted && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: '#166534', fontWeight: 600 }}>
                ✅ Sent — the Head Teacher got a notification and the yearly folder is in their Reports inbox.
              </p>
            )}
            {folderUrl && (
              <p style={{ margin: '6px 0 0', fontSize: 12 }}>
                <a href={folderUrl} target="_blank" rel="noreferrer" style={{ color: '#0b5cad', fontWeight: 700 }}>📁 Open the yearly reports folder</a>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
