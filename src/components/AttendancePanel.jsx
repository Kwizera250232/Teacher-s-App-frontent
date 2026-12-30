import { useState, useEffect, useCallback } from 'react';
import { attendanceApi } from '../api/attendance';

const CYCLE = ['present', 'late', 'absent', 'excused'];
const META = {
  present: { icon: '✓', label: 'Present', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  late: { icon: '◷', label: 'Late', color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  absent: { icon: '✗', label: 'Absent', color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
  excused: { icon: '◌', label: 'Excused', color: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },
};

const chip = (color, bg, border) => ({
  padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
  color, background: bg, border: `1px solid ${border}`,
});

export default function AttendancePanel({ classId, token, onError, onSuccess }) {
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [view, setView] = useState('roll'); // roll | summary | departures
  const [roll, setRoll] = useState(null); // { students, session }
  const [marks, setMarks] = useState({}); // student_id -> status
  const [summary, setSummary] = useState(null);
  const [departed, setDeparted] = useState(null);
  const [departFor, setDepartFor] = useState(null);
  const [departDest, setDepartDest] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadRoll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceApi.roll(classId, date, token);
      setRoll(res);
      const m = {};
      for (const s of res.students) m[s.student_id] = s.status || 'present';
      setMarks(m);
    } catch (e) {
      onError?.(e.message || 'Could not load attendance.');
    } finally {
      setLoading(false);
    }
  }, [classId, date, token, onError]);

  const loadSummary = useCallback(async () => {
    try { setSummary(await attendanceApi.summary(classId, token)); } catch {}
  }, [classId, token]);

  const loadDeparted = useCallback(async () => {
    try { setDeparted(await attendanceApi.departed(classId, token)); } catch {}
  }, [classId, token]);

  useEffect(() => { loadRoll(); }, [loadRoll]);
  useEffect(() => { if (view === 'summary') loadSummary(); if (view === 'departures') loadDeparted(); }, [view, loadSummary, loadDeparted]);

  const setStatus = (sid, status) => setMarks((m) => ({ ...m, [sid]: status }));
  const cycle = (sid) => setMarks((m) => {
    const i = CYCLE.indexOf(m[sid] || 'present');
    return { ...m, [sid]: CYCLE[(i + 1) % CYCLE.length] };
  });
  const markAll = (status) => {
    const m = {};
    for (const s of roll?.students || []) m[s.student_id] = status;
    setMarks(m);
  };

  const counts = CYCLE.reduce(
    (acc, s) => ({ ...acc, [s]: (roll?.students || []).filter((x) => (marks[x.student_id] || 'present') === s).length }),
    {}
  );

  const save = async () => {
    setBusy(true);
    try {
      const records = (roll?.students || []).map((s) => ({ student_id: s.student_id, status: marks[s.student_id] || 'present' }));
      await attendanceApi.saveRoll(classId, { date, records }, token);
      onSuccess?.(`Attendance saved for ${date}.`);
      loadRoll();
    } catch (e) {
      onError?.(e.message || 'Could not save attendance.');
    } finally {
      setBusy(false);
    }
  };

  const depart = async () => {
    if (!departFor) return;
    setBusy(true);
    try {
      await attendanceApi.depart(departFor.member_id, { destination: departDest }, token);
      onSuccess?.(`${departFor.name} marked as moved to another school.`);
      setDepartFor(null); setDepartDest('');
      loadRoll(); loadDeparted();
    } catch (e) {
      onError?.(e.message || 'Could not record the departure.');
    } finally {
      setBusy(false);
    }
  };

  const undoDepart = async (m) => {
    setBusy(true);
    try {
      await attendanceApi.unDepart(m.member_id, token);
      loadDeparted(); loadRoll();
    } catch (e) {
      onError?.(e.message || 'Could not undo.');
    } finally {
      setBusy(false);
    }
  };

  const tabBtn = (id, label) => (
    <button
      key={id} type="button" onClick={() => setView(id)}
      className={`tab ${view === id ? 'active' : ''}`}
      style={{ padding: '8px 14px' }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ padding: '1rem 0' }}>
      {/* sub-tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
        {tabBtn('roll', '📋 Roll call')}
        {tabBtn('summary', '📊 Summary')}
        {tabBtn('departures', '🚪 Departures')}
      </div>

      {view === 'roll' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14 }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: date === todayStr() ? '#16a34a' : '#d97706' }}>
              {new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}
              {date === todayStr() ? ' · today' : ' · past day'}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => markAll('present')}>✓ All present</button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {CYCLE.map((s) => (
                <span key={s} style={chip(META[s].color, META[s].bg, META[s].border)}>{META[s].icon} {counts[s]}</span>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} disabled={busy || loading} onClick={save}>
              {busy ? 'Saving…' : roll?.marked ? 'Update attendance' : 'Save attendance'}
            </button>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: '#6b7280' }}>
            Everyone starts present — tap a student only if they are late, absent or excused. Parents of absent students are notified.
          </p>

          {loading ? (
            <p style={{ color: '#6b7280' }}>Loading…</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
              {(roll?.students || []).map((s) => {
                const st = marks[s.student_id] || 'present';
                const m = META[st];
                return (
                  <div key={s.student_id}
                    style={{
                      border: `1.5px solid ${m.border}`, background: m.bg, borderRadius: 12,
                      padding: '10px 12px', cursor: 'pointer', userSelect: 'none',
                      display: 'flex', alignItems: 'center', gap: 10,
                    }}
                    title="Tap to change status"
                    onClick={() => cycle(s.student_id)}
                  >
                    <span style={{ fontSize: 18, fontWeight: 800, color: m.color, width: 22, textAlign: 'center' }}>{m.icon}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.name}
                      </div>
                      <div style={{ fontSize: 11, color: m.color, fontWeight: 700 }}>
                        {m.label}
                        {s.absent_streak >= 2 && st !== 'present' && (
                          <span style={{ marginLeft: 6, color: '#dc2626' }}>· absent {s.absent_streak}d in a row</span>
                        )}
                        {s.absent_streak >= 2 && st === 'present' && (
                          <span style={{ marginLeft: 6, color: '#d97706' }}>· was absent {s.absent_streak}d</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {!(roll?.students || []).length && <p style={{ color: '#6b7280' }}>No students in this class yet.</p>}
            </div>
          )}
        </>
      )}

      {view === 'summary' && (
        <>
          {!summary ? (
            <p style={{ color: '#6b7280' }}>Loading…</p>
          ) : (
            <>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#6b7280' }}>
                {summary.total_days} day{summary.total_days === 1 ? '' : 's'} marked so far.
              </p>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>
                      <th style={{ padding: '8px 6px' }}>Student</th>
                      <th style={{ padding: '8px 6px' }}>✓ Present</th>
                      <th style={{ padding: '8px 6px' }}>◷ Late</th>
                      <th style={{ padding: '8px 6px' }}>✗ Absent</th>
                      <th style={{ padding: '8px 6px' }}>Attended</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.students.map((s) => {
                      const attended = Number(s.present) + Number(s.late) + Number(s.excused);
                      const pct = s.marked > 0 ? Math.round((attended / s.marked) * 100) : null;
                      return (
                        <tr key={s.student_id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '8px 6px', fontWeight: 600 }}>
                            {s.name}
                            {s.absent_streak >= 3 && (
                              <span style={{ ...chip('#dc2626', '#fef2f2', '#fca5a5'), marginLeft: 8 }}>⚠ absent {s.absent_streak}d in a row</span>
                            )}
                          </td>
                          <td style={{ padding: '8px 6px' }}>{s.present}</td>
                          <td style={{ padding: '8px 6px' }}>{s.late}</td>
                          <td style={{ padding: '8px 6px' }}>{s.absent}</td>
                          <td style={{ padding: '8px 6px', fontWeight: 700, color: pct === null ? '#9ca3af' : pct >= 80 ? '#16a34a' : pct >= 60 ? '#d97706' : '#dc2626' }}>
                            {pct === null ? '—' : `${pct}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {view === 'departures' && (
        <>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: '#6b7280' }}>
            When a student moves to another school, mark them here — they leave the roll but their record stays.
          </p>
          <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Current students</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 18 }}>
            {(roll?.students || []).map((s) => (
              <div key={s.member_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #e5e7eb', borderRadius: 10 }}>
                <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{s.name}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDepartFor(s)}>🚪 Left the school</button>
              </div>
            ))}
          </div>
          <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Departed</h4>
          {!departed ? (
            <p style={{ color: '#6b7280' }}>Loading…</p>
          ) : departed.departed.length === 0 ? (
            <p style={{ color: '#6b7280', fontSize: 13 }}>No students have left this class.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {departed.departed.map((d) => (
                <div key={d.member_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #e5e7eb', borderRadius: 10, background: '#f9fafb' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{d.name}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      {d.departure_destination ? `→ ${d.departure_destination} · ` : ''}
                      {new Date(d.departed_at).toLocaleDateString()} by {d.marked_by_name || 'staff'}
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => undoDepart(d)}>Undo</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {departFor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: 20, width: 'min(420px, 92vw)' }}>
            <h3 style={{ margin: '0 0 8px' }}>🚪 {departFor.name} left the school?</h3>
            <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 12px' }}>
              They will disappear from the roll call and class counts. Their marks and history stay saved.
            </p>
            <input
              type="text" placeholder="Which school did they move to? (optional)"
              value={departDest} onChange={(e) => setDepartDest(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', marginBottom: 14, boxSizing: 'border-box' }}
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDepartFor(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={depart}>
                {busy ? 'Saving…' : 'Confirm departure'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
