import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { attendanceApi } from '../api/attendance';

const CYCLE = ['present', 'late', 'absent', 'excused'];
const META = {
  present: { icon: '✓', label: 'Present', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  late: { icon: '◷', label: 'Late', color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  absent: { icon: '✗', label: 'Absent', color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
  excused: { icon: '◌', label: 'Excused', color: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },
  leave: { icon: '🏖️', label: 'On leave', color: '#7c3aed', bg: '#f5f3ff', border: '#c4b5fd' },
};
const LR_STATUS = {
  pending: { label: 'Pending', color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  approved: { label: 'Approved', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  rejected: { label: 'Rejected', color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
  explanation: { label: 'Waiting reply', color: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },
};
const LT_ICON = { sick: '🤒', wedding: '💍', family: '👨‍👩‍👧', emergency: '🚨', study: '📚', personal: '🧍', other: '✏️' };
const AI_STYLE = {
  approve: { color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  review: { color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  caution: { color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
};
const chip = (color, bg, border) => ({
  padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
  color, background: bg, border: `1px solid ${border}`,
});
const card = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16, marginBottom: 16 };

export default function HtAttendancePanel({ token, onError, onSuccess, basePath = '/teacher' }) {
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [view, setView] = useState('overview'); // overview | staff | leave
  const [overview, setOverview] = useState(null);
  const [staff, setStaff] = useState(null);
  const [marks, setMarks] = useState({});
  const [leave, setLeave] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState('term');
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [monthData, setMonthData] = useState(null);

  const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  const [noteFor, setNoteFor] = useState(null); // { id, action }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try { setOverview(await attendanceApi.overview(date, token)); } catch (e) { onError?.(e.message); }
  }, [date, token, onError]);
  const loadStaff = useCallback(async () => {
    try {
      const res = await attendanceApi.staffRoll(date, token);
      setStaff(res);
      const m = {};
      for (const s of res.staff) m[s.id] = s.on_leave ? 'leave' : (s.status || 'present');
      setMarks(m);
    } catch (e) { onError?.(e.message); }
  }, [date, token, onError]);
  const loadLeave = useCallback(async () => {
    try { setLeave(await attendanceApi.leaveInbox(token)); } catch (e) { onError?.(e.message); }
  }, [token, onError]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  const loadAnalytics = useCallback(async () => {
    try { setAnalytics(await attendanceApi.leaveAnalytics(analyticsPeriod, token)); } catch (e) { onError?.(e.message); }
  }, [analyticsPeriod, token, onError]);

  const loadMonth = useCallback(async () => {
    try { setMonthData(await attendanceApi.month(month, token)); } catch (e) { onError?.(e.message); }
  }, [month, token, onError]);

  useEffect(() => { if (view === 'staff') loadStaff(); if (view === 'leave') loadLeave(); if (view === 'analytics') loadAnalytics(); if (view === 'month') loadMonth(); }, [view, loadStaff, loadLeave, loadAnalytics, loadMonth]);
  useEffect(() => { if (view === 'analytics') loadAnalytics(); }, [analyticsPeriod]); // eslint-disable-line
  useEffect(() => { if (view === 'month') loadMonth(); }, [month]); // eslint-disable-line

  const cycle = (sid) => setMarks((m) => {
    const i = CYCLE.indexOf(m[sid] || 'present');
    return { ...m, [sid]: CYCLE[(i + 1) % CYCLE.length] };
  });
  const markAll = () => {
    const m = {};
    for (const s of staff?.staff || []) m[s.id] = s.on_leave ? 'leave' : 'present';
    setMarks(m);
  };
  const saveStaff = async () => {
    setBusy(true);
    try {
      const records = (staff?.staff || [])
        .filter((s) => marks[s.id] !== 'leave') // approved leave is derived, not marked
        .map((s) => ({ staff_id: s.id, status: marks[s.id] || 'present' }));
      await attendanceApi.saveStaffRoll({ date, records }, token);
      onSuccess?.(`Staff attendance saved for ${date}.`);
      loadStaff();
    } catch (e) { onError?.(e.message || 'Could not save.'); } finally { setBusy(false); }
  };

  const decide = async (r, action, noteText) => {
    setBusy(true);
    try {
      await attendanceApi.decideLeave(r.id, { action, note: noteText || '' }, token);
      onSuccess?.(`Leave request ${action === 'explanation' ? 'sent back for explanation' : action}.`);
      setNoteFor(null); setNote('');
      loadLeave(); if (view === 'staff') loadStaff();
    } catch (e) { onError?.(e.message || 'Could not decide.'); } finally { setBusy(false); }
  };

  const pendingCount = (leave?.requests || []).filter((r) => r.status === 'pending' || r.status === 'explanation').length;
  const tabBtn = (id, label, count = 0) => (
    <button key={id} type="button" onClick={() => setView(id)} className={`tab ${view === id ? 'active' : ''}`} style={{ padding: '8px 14px' }}>
      {label}{count > 0 ? ` (${count})` : ''}
    </button>
  );

  return (
    <div style={{ padding: '8px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ fontSize: 22, color: '#111827', margin: 0 }}>✅ Attendance & Leave</h2>
        <input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)}
          style={{ marginLeft: 'auto', padding: '8px 10px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14 }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: date === todayStr() ? '#16a34a' : '#d97706' }}>
          {dayLabel(date)}{date === todayStr() ? ' · today' : ' · past day'}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
        {tabBtn('overview', '🏫 School today')}
        {tabBtn('month', '📅 Month')}
        {tabBtn('staff', '👩‍🏫 Staff roll')}
        {tabBtn('leave', '🏖️ Leave requests', view === 'leave' ? 0 : pendingCount)}
        {tabBtn('analytics', '📊 Staff analytics')}
      </div>

      {view === 'overview' && (
        <>
          {!overview ? <p style={{ color: '#6b7280' }}>Loading…</p> : (() => {
            const withStudents = overview.classes.filter((c) => Number(c.students) > 0);
            const empty = overview.classes.filter((c) => !Number(c.students));
            const marked = withStudents.filter((c) => c.session_id);
            const pending = withStudents.filter((c) => !c.session_id);
            const totPresent = marked.reduce((n, c) => n + Number(c.present) + Number(c.late), 0);
            const totMarked = marked.reduce((n, c) => n + Number(c.present) + Number(c.late) + Number(c.absent) + Number(c.excused || 0), 0);
            const totAbsent = marked.reduce((n, c) => n + Number(c.absent), 0);
            const schoolPct = totMarked ? Math.round((totPresent / totMarked) * 100) : null;
            const pctOf = (c) => {
              const t = Number(c.present) + Number(c.late) + Number(c.absent) + Number(c.excused || 0);
              return t ? Math.round(((Number(c.present) + Number(c.late)) / t) * 100) : null;
            };
            const kpi = (label, value, color) => (
              <div style={{ ...card, marginBottom: 0, flex: '1 1 150px', padding: '12px 16px' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
                <div style={{ fontSize: 12, color: '#6b7280' }}>{label}</div>
              </div>
            );
            return (
              <>
                {(overview.at_risk || []).length > 0 && (
                  <div style={{ ...card, borderColor: '#fca5a5', background: '#fef2f2' }}>
                    <h3 style={{ margin: '0 0 8px', fontSize: 15, color: '#991b1b' }}>⚠ Possible dropouts — absent 3+ days in a row</h3>
                    {overview.at_risk.map((s) => (
                      <div key={`${s.student_id}-${s.class_id}`} style={{ fontSize: 13, padding: '4px 0', color: '#7f1d1d' }}>
                        <strong>{s.name}</strong> — {s.class_name} · {s.absent_streak} days in a row
                      </div>
                    ))}
                  </div>
                )}

                {/* morning headline */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                  {kpi('classes marked today', `${marked.length}/${withStudents.length}`, marked.length === withStudents.length && withStudents.length ? '#16a34a' : '#d97706')}
                  {kpi('present at school', schoolPct === null ? '—' : `${schoolPct}%`, schoolPct === null ? '#9ca3af' : schoolPct >= 80 ? '#16a34a' : '#d97706')}
                  {kpi('students absent', totAbsent, totAbsent ? '#dc2626' : '#16a34a')}
                  {kpi('possible dropouts', overview.at_risk.length, overview.at_risk.length ? '#dc2626' : '#16a34a')}
                </div>

                {marked.length > 0 && (
                  <>
                    <h3 style={{ margin: '0 0 8px', fontSize: 14, color: '#16a34a' }}>✓ Roll call done ({marked.length})</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10, marginBottom: 18 }}>
                      {marked.map((c) => {
                        const pct = pctOf(c);
                        return (
                          <Link key={c.id} to={`${basePath}/classes/${c.id}?tab=Attendance`} style={{ textDecoration: 'none' }}>
                            <div style={{ ...card, marginBottom: 0, cursor: 'pointer' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                <strong style={{ fontSize: 15, color: '#111827' }}>{c.name}</strong>
                                <strong style={{ fontSize: 17, color: pct >= 80 ? '#16a34a' : pct >= 60 ? '#d97706' : '#dc2626' }}>{pct === null ? '—' : `${pct}%`}</strong>
                              </div>
                              <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{c.teacher_name || '—'} · {c.students} students</div>
                              <div style={{ marginTop: 8, height: 6, borderRadius: 99, background: '#f3f4f6' }}>
                                <div style={{ width: `${pct || 0}%`, height: '100%', borderRadius: 99, background: pct >= 80 ? '#16a34a' : pct >= 60 ? '#d97706' : '#dc2626' }} />
                              </div>
                              <div style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
                                ✓ {c.present} present · ◷ {c.late} late{c.absent > 0 && <> · <strong style={{ color: '#dc2626' }}>✗ {c.absent} absent</strong></>}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}

                {pending.length > 0 && (
                  <>
                    <h3 style={{ margin: '0 0 8px', fontSize: 14, color: '#d97706' }}>◷ Waiting for roll call ({pending.length})</h3>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
                      {pending.map((c) => (
                        <Link key={c.id} to={`${basePath}/classes/${c.id}?tab=Attendance`} style={{ textDecoration: 'none' }}>
                          <span style={{ ...chip('#92400e', '#fffbeb', '#fcd34d'), padding: '8px 14px', fontSize: 13, display: 'inline-block' }}>
                            {c.name} <span style={{ fontWeight: 400 }}>· {c.teacher_name || '—'} · {c.students} students</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </>
                )}

                {empty.length > 0 && (
                  <div style={{ fontSize: 12, color: '#9ca3af' }}>
                    {empty.length} empty class{empty.length > 1 ? 'es' : ''} (no students): {empty.map((c) => c.name).join(', ')}
                  </div>
                )}
                {!overview.classes.length && <p style={{ color: '#6b7280' }}>No classes in the school yet.</p>}
              </>
            );
          })()}
        </>
      )}

      {view === 'staff' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={markAll}>✓ All present</button>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} disabled={busy} onClick={saveStaff}>
              {busy ? 'Saving…' : 'Save staff attendance'}
            </button>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: '#6b7280' }}>
            Everyone starts present — tap a teacher only if they are late, absent or excused. Teachers on approved leave show 🏖️ automatically.
          </p>
          {!staff ? <p style={{ color: '#6b7280' }}>Loading…</p> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
              {staff.staff.map((s) => {
                const st = marks[s.id] || 'present';
                const m = META[st] || META.present;
                const onLeave = !!s.on_leave;
                return (
                  <div key={s.id}
                    style={{
                      border: `1.5px solid ${m.border}`, background: m.bg, borderRadius: 12,
                      padding: '10px 12px', cursor: onLeave ? 'default' : 'pointer', userSelect: 'none',
                      display: 'flex', alignItems: 'center', gap: 10, opacity: onLeave ? 0.8 : 1,
                    }}
                    title={onLeave ? 'On approved leave' : 'Tap to change status'}
                    onClick={() => { if (!onLeave) cycle(s.id); }}
                  >
                    <span style={{ fontSize: 18, fontWeight: 800, color: m.color, width: 22, textAlign: 'center' }}>{m.icon}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.name} {s.role === 'head_teacher' && '· HT'}
                      </div>
                      <div style={{ fontSize: 11, color: m.color, fontWeight: 700 }}>{m.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {view === 'leave' && (
        <>
          {!leave ? <p style={{ color: '#6b7280' }}>Loading…</p> : leave.requests.length === 0 ? (
            <p style={{ color: '#6b7280', fontSize: 13 }}>No leave requests yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {leave.requests.map((r) => {
                const st = LR_STATUS[r.status];
                const deciding = noteFor?.id === r.id;
                const affected = Array.isArray(r.affected_classes) ? r.affected_classes : [];
                const ai = r.ai;
                const aiStyle = ai ? AI_STYLE[ai.verdict] : null;
                const reqDays = Math.round((new Date(r.to_date) - new Date(r.from_date)) / 86400000) + 1;
                return (
                  <div key={r.id} style={card}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>{r.teacher_name}</strong>
                      <span style={{ fontSize: 13 }}>
                        {LT_ICON[r.leave_type] || '✏️'} {r.from_date} → {r.to_date} · {reqDays} day{reqDays > 1 ? 's' : ''}
                      </span>
                      <span style={chip(st.color, st.bg, st.border)}>{st.label}</span>
                      {r.decided_by_name && <span style={{ fontSize: 12, color: '#9ca3af' }}>by {r.decided_by_name}</span>}
                    </div>
                    {affected.length > 0 && (
                      <div style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
                        📚 Will miss: {affected.map((c) => c.name).join(', ')}
                      </div>
                    )}

                    {/* AI analysis — explains itself with the factors it weighed */}
                    {ai && (
                      <div style={{ marginTop: 10, border: `1.5px solid ${aiStyle.border}`, background: aiStyle.bg, borderRadius: 12, padding: '10px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 20, fontWeight: 800, color: aiStyle.color }}>{ai.score}%</span>
                          <div style={{ flex: 1, minWidth: 140 }}>
                            <div style={{ height: 6, borderRadius: 99, background: '#fff' }}>
                              <div style={{ width: `${ai.score}%`, height: '100%', borderRadius: 99, background: aiStyle.color }} />
                            </div>
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: aiStyle.color }}>🤖 {ai.verdict_label}</span>
                        </div>
                        <div style={{ marginTop: 8, fontSize: 12, color: '#374151' }}>
                          {ai.factors.map((f, i) => (
                            <span key={i} style={{ display: 'inline-block', marginRight: 10 }}>
                              {f.delta > 0 ? '▲' : f.delta < 0 ? '▼' : '•'} {f.text}
                            </span>
                          ))}
                        </div>
                        <div style={{ marginTop: 8, fontSize: 13, fontStyle: 'italic', color: '#4b5563' }}>
                          💬 “{ai.suggested_comment}”
                          {(r.status === 'pending' || r.status === 'explanation') && (
                            <button
                              type="button"
                              style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: '#4338ca', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
                              onClick={() => { setNoteFor({ id: r.id, action: 'approved' }); setNote(ai.suggested_comment); }}
                            >
                              use as comment
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(r.messages || []).map((m, i) => (
                        <div key={i} style={{
                          alignSelf: m.by === 'head_teacher' ? 'flex-end' : 'flex-start',
                          background: m.by === 'head_teacher' ? '#f5f3ff' : '#f3f4f6',
                          borderRadius: 10, padding: '6px 12px', fontSize: 13, maxWidth: '85%',
                        }}>
                          <span style={{ fontWeight: 700, fontSize: 11, color: '#6b7280', display: 'block' }}>
                            {m.by === 'head_teacher' ? 'You' : r.teacher_name}
                          </span>
                          {m.text}
                        </div>
                      ))}
                    </div>
                    {deciding ? (
                      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          type="text" value={note} onChange={(e) => setNote(e.target.value)}
                          placeholder={noteFor.action === 'explanation' ? 'What should they explain?' : 'Note (optional)'}
                          style={{ flex: 1, minWidth: 200, padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14 }}
                        />
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(r, noteFor.action, note)}>Send</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setNoteFor(null); setNote(''); }}>Cancel</button>
                      </div>
                    ) : (
                      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {(r.status === 'pending' || r.status === 'explanation') && (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(r, 'approved')}>✓ Approve</button>
                            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setNoteFor({ id: r.id, action: 'rejected' })}>✗ Reject</button>
                            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setNoteFor({ id: r.id, action: 'explanation' })}>? Ask explanation</button>
                          </>
                        )}
                        {(r.status === 'approved' || r.status === 'rejected') && (
                          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => decide(r, 'explanation', '')}>Reopen</button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {view === 'month' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <button type="button" className="btn btn-secondary btn-sm"
              onClick={() => { const d = new Date(`${month}-01T00:00:00`); d.setMonth(d.getMonth() - 1); setMonth(d.toISOString().slice(0, 7)); }}>‹</button>
            <strong style={{ fontSize: 15 }}>
              {new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </strong>
            <button type="button" className="btn btn-secondary btn-sm"
              disabled={month >= todayStr().slice(0, 7)}
              onClick={() => { const d = new Date(`${month}-01T00:00:00`); d.setMonth(d.getMonth() + 1); setMonth(d.toISOString().slice(0, 7)); }}>›</button>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, fontSize: 11, color: '#6b7280', flexWrap: 'wrap' }}>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#16a34a', marginRight: 4 }} />90%+</span>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#d97706', marginRight: 4 }} />70–89%</span>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#dc2626', marginRight: 4 }} />&lt;70%</span>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#f3f4f6', border: '1px dashed #d1d5db', marginRight: 4 }} />no roll call</span>
            </div>
          </div>
          {!monthData ? <p style={{ color: '#6b7280' }}>Loading…</p> : (() => {
            const byDate = Object.fromEntries(monthData.days.map((d) => [String(d.date).slice(0, 10), d]));
            const first = new Date(`${month}-01T00:00:00`);
            const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
            const leadBlanks = (first.getDay() + 6) % 7; // Monday-first grid
            const todayD = todayStr();
            const cells = [];
            for (let i = 0; i < leadBlanks; i++) cells.push(<div key={`b${i}`} />);
            for (let day = 1; day <= daysInMonth; day++) {
              const ds = `${month}-${String(day).padStart(2, '0')}`;
              const info = byDate[ds];
              const dow = new Date(`${ds}T00:00:00`).getDay();
              const weekend = dow === 0 || dow === 6;
              const future = ds > todayD;
              let pct = null;
              if (info && info.marked) pct = Math.round(((Number(info.present) + Number(info.late)) / Number(info.marked)) * 100);
              const bg = info ? (pct >= 90 ? '#16a34a' : pct >= 70 ? '#d97706' : '#dc2626')
                : weekend || future ? '#fafafa'
                : '#f3f4f6';
              const fg = info ? '#fff' : weekend || future ? '#d1d5db' : '#9ca3af';
              cells.push(
                <button key={day} type="button"
                  onClick={() => { setDate(ds); setView('overview'); }}
                  title={info
                    ? `${dayLabel(ds)}\n${info.classes_marked}/${monthData.total_classes} classes marked · ${info.present}✓ ${info.late}◷ ${info.absent}✗`
                    : `${dayLabel(ds)}${weekend ? ' — weekend' : future ? ' — not yet' : ' — no roll call'}`}
                  style={{
                    aspectRatio: '1', borderRadius: 10, border: ds === todayD ? '2px solid #111827' : '1px solid #e5e7eb',
                    background: bg, color: fg, fontSize: 12, fontWeight: info ? 700 : 500, cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 2,
                  }}>
                  <span>{day}</span>
                  {info && <span style={{ fontSize: 9, fontWeight: 700 }}>{pct}%</span>}
                </button>
              );
            }
            return (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, maxWidth: 560 }}>
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                    <div key={i} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#9ca3af', padding: '4px 0' }}>{d}</div>
                  ))}
                  {cells}
                </div>
                <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 10 }}>
                  Tap a day to open its detail. Grey school days = no roll call was saved that day.
                </p>
              </>
            );
          })()}
        </>
      )}

      {view === 'analytics' && (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
            {[['month', 'This month'], ['term', 'This term'], ['year', 'This year']].map(([p, label]) => (
              <button key={p} type="button" onClick={() => setAnalyticsPeriod(p)}
                className={`tab ${analyticsPeriod === p ? 'active' : ''}`} style={{ padding: '6px 12px' }}>
                {label}
              </button>
            ))}
          </div>
          {!analytics ? <p style={{ color: '#6b7280' }}>Loading…</p> : (
            <>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                {analytics.most_leave && (
                  <div style={{ ...card, marginBottom: 0, flex: '1 1 240px' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Most leave asked</div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{analytics.most_leave.name}</div>
                    <div style={{ fontSize: 12, color: '#d97706' }}>{analytics.most_leave.leave_days} approved day{analytics.most_leave.leave_days === 1 ? '' : 's'} · {analytics.most_leave.requests} request{analytics.most_leave.requests === 1 ? '' : 's'}</div>
                  </div>
                )}
                <div style={{ ...card, marginBottom: 0, flex: '1 1 240px' }}>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Never asked for leave</div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    {analytics.never_asked.length ? analytics.never_asked.map((t) => t.name).join(', ') : '—'}
                  </div>
                  <div style={{ fontSize: 12, color: '#16a34a' }}>{analytics.never_asked.length} teacher{analytics.never_asked.length === 1 ? '' : 's'}</div>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>
                      <th style={{ padding: '8px 6px' }}>Teacher</th>
                      <th style={{ padding: '8px 6px' }}>Reliability</th>
                      <th style={{ padding: '8px 6px' }}>Class</th>
                      <th style={{ padding: '8px 6px' }}>Leave days</th>
                      <th style={{ padding: '8px 6px' }}>Requests</th>
                      <th style={{ padding: '8px 6px' }}>Attendance</th>
                      <th style={{ padding: '8px 6px' }}>Strongest side</th>
                      <th style={{ padding: '8px 6px' }}>Concerns</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.teachers.map((t) => {
                      const sc = t.score >= 70 ? '#16a34a' : t.score >= 50 ? '#d97706' : '#dc2626';
                      return (
                        <tr key={t.teacher_id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '8px 6px', fontWeight: 600 }}>{t.name}{t.role === 'head_teacher' ? ' · HT' : ''}</td>
                          <td style={{ padding: '8px 6px', minWidth: 120 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <div style={{ flex: 1, height: 6, borderRadius: 99, background: '#f3f4f6' }}>
                                <div style={{ width: `${t.score}%`, height: '100%', borderRadius: 99, background: sc }} />
                              </div>
                              <strong style={{ color: sc, fontSize: 12 }}>{t.score}%</strong>
                            </div>
                          </td>
                          <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>{t.classification.label}</td>
                          <td style={{ padding: '8px 6px' }}>{t.leave_days}</td>
                          <td style={{ padding: '8px 6px' }}>{t.requests}{t.rejected ? ` (${t.rejected} ✗)` : ''}</td>
                          <td style={{ padding: '8px 6px' }}>{t.attendance_pct === null ? '—' : `${t.attendance_pct}%`}</td>
                          <td style={{ padding: '8px 6px', color: '#16a34a' }}>{t.strongest}</td>
                          <td style={{ padding: '8px 6px', color: '#dc2626', fontSize: 12 }}>{t.concerns.join(' · ') || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 10 }}>
                Reliability weighs: leave days used, retroactive requests, vague reasons, leave hugging weekends, rejected requests, and marked attendance (staff roll). Sorted worst-first — the top rows are who to look at.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
