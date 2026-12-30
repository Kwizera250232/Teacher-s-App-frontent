import { useEffect, useState } from 'react';
import { API_BASE } from '../api';


export default function HtReportsPanel({ token, onError }) {
  const [busy, setBusy] = useState(false);
  const [subs, setSubs] = useState([]);
  const [progress, setProgress] = useState([]);
  const [schoolTerm, setSchoolTerm] = useState({ num: 1, label: 'I' });
  const [parents, setParents] = useState([]);
  const [openClass, setOpenClass] = useState(null);
  const [msg, setMsg] = useState({ scope: 'all', target: '', subject: '', text: '' });
  const [msgResult, setMsgResult] = useState('');

  const load = async () => {
    try {
      const h = { headers: { Authorization: `Bearer ${token}` } };
      const [i, pr, pa] = await Promise.all([
        fetch(`${API_BASE}/catmarks/reports-inbox`, h).then((r) => r.json()),
        fetch(`${API_BASE}/catmarks/reports-progress`, h).then((r) => r.json()),
        fetch(`${API_BASE}/catmarks/reports-parents`, h).then((r) => r.json()),
      ]);
      setSubs(i.submissions || []);
      setProgress(pr.classes || []);
      if (pr.school_term_num) setSchoolTerm({ num: pr.school_term_num, label: pr.school_term });
      setParents(pa.classes || []);
    } catch (e) {
      onError?.(e.message || 'Could not load reports.');
    }
  };
  useEffect(() => { load(); }, [token]); // eslint-disable-line

  const sendParentMsg = async () => {
    setBusy(true); setMsgResult('');
    try {
      const body = { scope: msg.scope, subject: msg.subject, message: msg.text };
      if (msg.scope === 'class') body.class_id = msg.target;
      if (msg.scope === 'student') body.student_id = msg.target;
      const res = await fetch(`${API_BASE}/catmarks/reports-parents/message`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Failed (${res.status})`);
      setMsgResult(`✅ Sent to ${d.students} student${d.students === 1 ? '' : 's'} — ${d.emailed} email${d.emailed === 1 ? '' : 's'}, ${d.notified} in-app notification${d.notified === 1 ? '' : 's'}${d.no_contact ? ` · ${d.no_contact} with no contact` : ''}.`);
      setMsg((m) => ({ ...m, text: '' }));
    } catch (e) {
      onError?.(e.message || 'Could not send the message.');
    } finally {
      setBusy(false);
    }
  };

  const allStudents = parents.flatMap((c) => c.students.map((s) => ({ ...s, class_name: c.class_name })));
  const withContact = allStudents.filter((s) => s.parent_email || (s.parents || []).length).length;


  const act = async (id, action) => {
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/catmarks/reports-inbox/${id}/${action}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Failed (${res.status})`);
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not update the report.');
    } finally {
      setBusy(false);
    }
  };

  const TYPE_META = { mid_term: '📄 Mid-Term', end_term: '📑 End-Term', yearly: '📅 Yearly' };

  // group submissions: term → type
  const grouped = {};
  for (const s of subs) {
    const t = s.term || '—';
    (grouped[t] ||= { mid_term: [], end_term: [], yearly: [] })[s.report_type]?.push(s);
  }
  const termOrder = (t) => ({ I: 0, II: 1, III: 2, Year: 3 }[t] ?? 4);
  const terms = Object.keys(grouped).sort((a, b) => termOrder(a) - termOrder(b));

  const card = { border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, marginBottom: 16, background: '#fff' };

  return (
    <div style={{ marginTop: 8 }}>
      {/* ── School report card template — managed in the Report Cards system ── */}
      <div style={card}>
        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>📋 School Report Cards</h3>
        <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#64748b' }}>
          The school's official report card (.docx) is uploaded and mapped in <strong>Report Cards → Templates</strong> —
          one per report type and level. Every teacher preview/download and every generated report uses that document exactly.
        </p>
        <a href="/head-teacher/report-cards" className="btn btn-primary" style={{ fontSize: 13, textDecoration: 'none', display: 'inline-block' }}>
          📋 Open Report Cards → Templates
        </a>
      </div>

      {/* ── Live marks progress — fills as teachers record CAT and EXAM marks ── */}
      {progress.length > 0 && (
        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>📊 Report Card Progress</h3>
            <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#475569' }}>
              School term:
              <select
                value={schoolTerm.num}
                disabled={busy}
                onChange={async (e) => {
                  const term = Number(e.target.value);
                  setBusy(true);
                  try {
                    await fetch(`${API_BASE}/catmarks/school-term`, {
                      method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ term }),
                    }).then((r) => r.json());
                    setSchoolTerm({ num: term, label: ['I', 'II', 'III', 'IV', 'V', 'VI'][term - 1] || String(term) });
                  } catch {} finally { setBusy(false); }
                }}
                style={{ padding: '4px 8px', borderRadius: 8, border: '1px solid #e2e8f0', fontWeight: 700 }}
              >
                {['I', 'II', 'III'].map((r, i) => <option key={r} value={i + 1}>Term {r}</option>)}
              </select>
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748b' }}>
            Live marks coverage per class — the bar fills as each teacher records test marks (CAT) and exam marks.
            Set the school term once; teachers on an older term get a one-click banner to catch up.
          </p>
          {progress.map((c) => (
            <div key={c.class_id} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 13 }}>{c.class_name}</strong>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>{c.teacher_name || ''} · {c.students} students</span>
                {c.active_term && c.active_term < schoolTerm.num && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#92400e', background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 99, padding: '2px 8px' }}>
                    still on Term {['I', 'II', 'III', 'IV', 'V', 'VI'][c.active_term - 1] || c.active_term}
                  </span>
                )}
                <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: c.yearly_pct >= 80 ? '#166534' : c.yearly_pct >= 40 ? '#92400e' : '#94a3b8' }}>
                  {c.yearly_pct}%
                </span>
              </div>
              {c.terms.length === 0 && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#cbd5e1' }}>No marks sheets yet.</p>}
              {c.terms.map((t) => (
                <div key={t.term} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5, fontSize: 11.5 }}>
                  <span style={{ width: 52, color: '#475569', fontWeight: 700 }}>Term {t.term}</span>
                  <span style={{ width: 34, color: '#64748b' }}>CAT</span>
                  <span style={{ flex: 1, height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden', display: 'block' }}>
                    <span style={{ display: 'block', height: '100%', width: `${t.cat_pct}%`, background: '#0ea5e9', borderRadius: 6 }} />
                  </span>
                  <span style={{ width: 34, textAlign: 'right', color: '#0369a1', fontWeight: 700 }}>{t.cat_pct}%</span>
                  <span style={{ width: 38, color: '#64748b' }}>EXAM</span>
                  <span style={{ flex: 1, height: 7, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden', display: 'block' }}>
                    <span style={{ display: 'block', height: '100%', width: `${t.exam_pct}%`, background: '#8b5cf6', borderRadius: 6 }} />
                  </span>
                  <span style={{ width: 34, textAlign: 'right', color: '#6d28d9', fontWeight: 700 }}>{t.exam_pct}%</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* ── Parents directory — every student's parent email teachers saved in Weekly
          Reports, grouped by class. Message the whole school, one class, or one parent. ── */}
      {parents.length > 0 && (
        <div style={card}>
          <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>👨‍👩‍👧 Parents — contacts &amp; announcements</h3>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748b' }}>
            {allStudents.length} students · {withContact} with a parent contact — emails teachers saved in <strong>Weekly Reports</strong> plus linked parent accounts.
            Use the box below for assembly notices, report-card days, fee reminders…
          </p>
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', marginBottom: 12 }}>
            {parents.map((c) => (
              <div key={c.class_id} style={{ borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => setOpenClass(openClass === c.class_id ? null : c.class_id)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: '#f8fafc', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, textAlign: 'left' }}
                >
                  <span>{openClass === c.class_id ? '▾' : '▸'}</span>
                  <span style={{ flex: 1 }}>{c.class_name}</span>
                  <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
                    {c.students.filter((s) => s.parent_email || (s.parents || []).length).length}/{c.students.length} contacts
                  </span>
                </button>
                {openClass === c.class_id && (
                  <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                    {c.students.map((s) => {
                      const contact = s.parent_email || (s.parents || [])[0]?.email || '';
                      return (
                        <div key={s.student_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px 5px 30px', fontSize: 12.5, borderTop: '1px solid #f8fafc' }}>
                          <span style={{ flex: 1, fontWeight: 600 }}>{s.name}</span>
                          <span style={{ color: contact ? '#0b5cad' : '#cbd5e1' }}>{contact || 'no parent contact'}</span>
                          <button
                            type="button" className="btn btn-outline btn-sm" style={{ fontSize: 11, padding: '1px 8px' }}
                            disabled={!contact && !(s.parents || []).length}
                            onClick={() => setMsg((m) => ({ ...m, scope: 'student', target: String(s.student_id) }))}
                            title="Message this student's parent"
                          >✉</button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Send to</label>
              <select
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 13, boxSizing: 'border-box' }}
                value={`${msg.scope}:${msg.target}`}
                onChange={(e) => {
                  const [scope, target] = e.target.value.split(':');
                  setMsg((m) => ({ ...m, scope, target: target || '' }));
                }}
              >
                <option value="all:">🏫 Whole school ({allStudents.length} students)</option>
                {parents.map((c) => <option key={c.class_id} value={`class:${c.class_id}`}>📚 {c.class_name} ({c.students.length})</option>)}
                {msg.scope === 'student' && (
                  <option value={`student:${msg.target}`}>👤 {allStudents.find((s) => String(s.student_id) === String(msg.target))?.name || 'Selected student'}</option>
                )}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Subject (optional)</label>
              <input
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 13, boxSizing: 'border-box' }}
                value={msg.subject} onChange={(e) => setMsg((m) => ({ ...m, subject: e.target.value }))}
                placeholder="e.g. General assembly — Friday 9:00"
              />
            </div>
          </div>
          <textarea
            style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 13, minHeight: 60, boxSizing: 'border-box', resize: 'vertical' }}
            value={msg.text} onChange={(e) => setMsg((m) => ({ ...m, text: e.target.value }))}
            placeholder="e.g. Dear parents, report cards will be given out on Friday at the general assembly…"
          />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
            <button
              type="button" className="btn btn-primary" disabled={busy || !msg.text.trim() || (msg.scope !== 'all' && !msg.target)}
              onClick={sendParentMsg}
            >
              {busy ? '⏳ …' : '📤 Send to parents'}
            </button>
            {msg.scope === 'student' && msg.target && (
              <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 12 }} onClick={() => setMsg((m) => ({ ...m, scope: 'all', target: '' }))}>↩ Back to whole school</button>
            )}
          </div>
          {msgResult && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#166534', fontWeight: 600 }}>{msgResult}</p>}
        </div>
      )}

      {/* ── Reports inbox ── */}
      <div style={card}>
        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>📁 Reports Inbox</h3>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748b' }}>
          Every reports folder your teachers generate lands here — Mid-Term, End-Term and Yearly, grouped by term. Open a folder to check each student's card, then <strong>Approve &amp; lock</strong> — approved reports can't be edited by teachers anymore.
        </p>
        {!subs.length && <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>No reports submitted yet — when a teacher builds a reports folder or sends reports to you, it appears here.</p>}
        {terms.map((t) => (
          <div key={t} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>🗓 {t === 'Year' ? 'Yearly' : `Term ${t}`}</div>
            {['mid_term', 'end_term', 'yearly'].map((type) => grouped[t][type].length ? (
              <div key={type} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>
                  {TYPE_META[type]} ({grouped[t][type].length})
                </div>
                {grouped[t][type].map((s) => (
                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: `1px solid ${s.status === 'approved' ? '#bbf7d0' : '#f1f5f9'}`, borderRadius: 10, padding: '8px 12px', marginBottom: 6, background: s.status === 'approved' ? '#f0fdf4' : '#fafbfc' }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <strong style={{ fontSize: 13 }}>{s.class_name || 'Class'}</strong>
                      <span style={{ fontSize: 12, color: '#64748b' }}> · {s.teacher_name || 'Teacher'} · {s.student_count || 0} reports · {new Date(s.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      <span style={{
                        marginLeft: 8, fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase',
                        background: s.status === 'approved' ? '#dcfce7' : '#fef3c7',
                        color: s.status === 'approved' ? '#166534' : '#92400e',
                      }}>
                        {s.status === 'approved' ? '🔒 Approved' : '⏳ Pending review'}
                      </span>
                    </div>
                    <a href={s.folder_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ fontSize: 12, textDecoration: 'none' }}>📁 View folder</a>
                    <a href={`${s.folder_url}/all`} className="btn btn-outline btn-sm" style={{ fontSize: 12, textDecoration: 'none' }}>⬇ All</a>
                    {s.status === 'approved' ? (
                      <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 12 }} disabled={busy} onClick={() => act(s.id, 'reopen')} title="Send back to pending — teachers may regenerate">
                        ↩ Reopen
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" style={{ fontSize: 12 }} disabled={busy} onClick={() => act(s.id, 'approve')} title="Approve — locks these reports for teachers">
                        ✅ Approve & lock
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : null)}
          </div>
        ))}
      </div>
    </div>
  );
}
