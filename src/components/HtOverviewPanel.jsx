import { useEffect, useState } from 'react';
import { API_BASE } from '../api';

const TYPE_META = { mid_term: 'MT', end_term: 'ET', yearly: 'YR' };
const TYPE_NAME = { mid_term: '📄 Mid-Term', end_term: '📑 End-Term', yearly: '📅 Yearly' };
const AV_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

const initials = (name) => String(name || '?').trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2);
const pctColor = (p) => (p >= 75 ? '#16a34a' : p >= 50 ? '#d97706' : '#dc2626');

function ReportChip({ r }) {
  const ok = r.status === 'approved';
  return (
    <span
      title={`${TYPE_NAME[r.report_type] || r.report_type} ${r.term && r.term !== 'Year' ? `Term ${r.term}` : 'Yearly'} — ${r.student_count || 0} reports — ${ok ? 'approved & locked' : 'pending review'}`}
      className={`ht-chip ${ok ? 'ht-chip--ok' : 'ht-chip--wait'}`}
    >
      {ok ? '✅' : '⏳'} {TYPE_META[r.report_type] || 'RP'}·{r.term || '—'}
    </span>
  );
}

function teacherStatus(t) {
  if (t.pending > 0) return 'pending';
  if (t.class_count > 0) return 'active';
  return 'unassigned';
}

function TeacherRow({ t, i, onReview }) {
  const [open, setOpen] = useState(false);
  const color = AV_COLORS[i % AV_COLORS.length];
  const status = teacherStatus(t);
  return (
    <>
      <tr className="ht-trow" onClick={() => setOpen((v) => !v)}>
        <td>
          <div className="ht-tcell-person">
            <span className="ht-tavatar" style={{ background: color }}>{initials(t.name)}</span>
            <span className="ht-tperson-text">
              <span className="ht-tname">{t.name}</span>
              <span className="ht-temail">{t.email || ''}</span>
            </span>
          </div>
        </td>
        <td className="ht-tnum">{t.class_count}</td>
        <td className="ht-tnum">{t.student_count}</td>
        <td>
          {status === 'pending' && <span className="ht-status ht-status--pending">Pending Review</span>}
          {status === 'active' && <span className="ht-status ht-status--active">Active</span>}
          {status === 'unassigned' && <span className="ht-status ht-status--muted">Unassigned</span>}
        </td>
        <td>
          {status === 'pending' ? (
            <button
              type="button"
              className="ht-review-btn"
              onClick={(e) => { e.stopPropagation(); onReview?.(); }}
            >
              Review
            </button>
          ) : (
            <span className="ht-tchev">{open ? '▲' : '▼'}</span>
          )}
        </td>
      </tr>
      {open && (
        <tr className="ht-trow-detail">
          <td colSpan={5}>
            {!t.classes.length && <p className="ht-tempty">No classes created yet.</p>}
            {t.classes.map((c) => (
              <div key={c.id} className="ht-tclass">
                <strong>{c.name}</strong>
                {c.subject && <span className="ht-tmeta">· {c.subject}</span>}
                {c.grade && <span className="ht-tmeta">· {c.grade}</span>}
                <span className="ht-tstudents">{c.students} 👥</span>
                <span className="ht-tchips">
                  {!c.reports.length && <span className="ht-tnone">no reports yet</span>}
                  {c.reports.slice(0, 8).map((r, ri) => <ReportChip key={ri} r={r} />)}
                  {c.reports.length > 8 && <span className="ht-tnone">+{c.reports.length - 8}</span>}
                </span>
              </div>
            ))}
          </td>
        </tr>
      )}
    </>
  );
}

/* Vertical bar chart — class averages, Top-3 leaderboard on the right (mockup layout) */
function StandingsCard({ classes, tops }) {
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
  const BAR_COLORS = ['#7c3aed', '#16a34a'];
  if (!classes.length && !tops.length) {
    return <p className="ht-analytics-empty">No marks yet — class standings appear once teachers enter CAT or exam marks.</p>;
  }
  return (
    <div className="ht-stand">
      <div className="ht-vbars">
        {classes.map((c, i) => (
          <div key={c.id} className="ht-vcol" title={`${c.name} — ${c.teacher_name || ''}${c.subject ? ` · ${c.subject}` : ''}`}>
            <span className="ht-vpct" style={{ color: pctColor(c.avg_pct) }}>{c.avg_pct}%</span>
            <div className="ht-vtrack">
              <div
                className="ht-vbar"
                style={{ height: `${Math.max(4, Math.min(100, c.avg_pct || 0))}%`, background: BAR_COLORS[i % 2] }}
              />
            </div>
            <span className="ht-vname">{medal(i)} {c.name}</span>
          </div>
        ))}
      </div>
      {tops.length > 0 && (
        <div className="ht-top3 ht-top3--side">
          <div className="ht-top3-title">Top 3 Students</div>
          {tops.slice(0, 3).map((s, i) => {
            const pct = s.avg_pct ?? s.pct ?? 0;
            return (
              <div key={s.id} className="ht-top3-row">
                <span className="ht-top3-medal">{medal(i)}</span>
                <span className="ht-top3-name">{s.name}</span>
                <span className="ht-top3-classes">{s.classes || ''}</span>
                <span className="ht-top3-pct" style={{ color: pctColor(pct) }}>{pct}%</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* SVG donut — report card submission progress */
function DonutCard({ approved, pending, notSubmitted }) {
  const total = approved + pending + notSubmitted;
  const R = 54;
  const C = 2 * Math.PI * R;
  const segs = [
    { n: approved, color: '#16a34a', label: 'Approved' },
    { n: pending, color: '#f59e0b', label: 'Pending Review' },
    { n: notSubmitted, color: '#cbd5e1', label: 'Not Submitted' },
  ];
  let offset = C * 0.25; // start at 12 o'clock
  return (
    <div className="ht-donut-wrap">
      <div className="ht-donut">
        <svg viewBox="0 0 140 140" width="150" height="150">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f5f9" strokeWidth="16" />
          {total > 0 && segs.map((s) => {
            const len = (s.n / total) * C;
            const el = (
              <circle
                key={s.label}
                cx="70" cy="70" r={R} fill="none"
                stroke={s.color} strokeWidth="16"
                strokeDasharray={`${Math.max(0, len - 2)} ${C - len + 2}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
              />
            );
            offset -= len;
            return el;
          })}
        </svg>
        <div className="ht-donut-center">
          <div className="ht-donut-num">{approved + pending}</div>
          <div className="ht-donut-sub">of {total} sent</div>
        </div>
      </div>
      <div className="ht-donut-legend">
        {segs.map((s) => (
          <div key={s.label} className="ht-legend-row">
            <span className="ht-legend-dot" style={{ background: s.color }} />
            <span className="ht-legend-label">{s.label}</span>
            <span className="ht-legend-n">{s.n}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HtOverviewPanel({ token, onError, onGoReports, onGoSchool, onOverview }) {
  const [data, setData] = useState(null);
  const [teachers, setTeachers] = useState(null);
  const [standings, setStandings] = useState(null);
  const [marksType, setMarksType] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [att, setAtt] = useState(null);
  const [tFilter, setTFilter] = useState('all');

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/catmarks/school-overview`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => { if (alive) { setData(d); onOverview?.(d); } })
      .catch((e) => onError?.(e.message || 'Could not load the school overview.'));
    fetch(`${API_BASE}/catmarks/school-teachers`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => { if (alive) setTeachers(d.teachers || []); })
      .catch(() => { if (alive) setTeachers([]); });
    fetch(`${API_BASE}/attendance/school/overview`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : { classes: [] })
      .then((d) => { if (alive) setAtt(d); })
      .catch(() => { if (alive) setAtt({ classes: [] }); });
    return () => { alive = false; };
  }, [token]); // eslint-disable-line

  // standings refetch when the marks-type dropdown changes
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/catmarks/school-standings?type=${marksType}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => { if (alive) setStandings(d); })
      .catch(() => { if (alive) setStandings({ classes: [], top_students: [] }); });
    return () => { alive = false; };
  }, [token, marksType]);

  if (!data) return <p style={{ color: '#64748b', padding: '20px 4px' }}>Loading school overview…</p>;
  if (!data.school) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 10 }}>🏫</div>
        <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>No school linked yet</h3>
        <p style={{ color: '#64748b', fontSize: 13, margin: 0 }}>Link your school to see teachers, reports and approvals here.</p>
      </div>
    );
  }

  // school-wide attendance % today
  let attPct = null;
  if (att?.classes?.length) {
    const marked = att.classes.reduce((a, c) => a + Number(c.present || 0) + Number(c.absent || 0) + Number(c.late || 0), 0);
    const present = att.classes.reduce((a, c) => a + Number(c.present || 0), 0);
    attPct = marked > 0 ? Math.round((present / marked) * 100) : null;
  }

  const kpis = [
    { n: data.students, l: 'Students', icon: '👥', c: '#0ea5e9' },
    { n: data.teachers, l: 'Teachers', icon: '👩‍🏫', c: '#6366f1' },
    { n: data.classes, l: 'Classes', icon: '🏫', c: '#7c3aed' },
    { n: attPct == null ? '—' : `${attPct}%`, l: 'Attendance', icon: '✅', c: '#16a34a' },
    { n: data.pending, l: 'Reports to Review', icon: '📄', c: '#d97706', alert: data.pending > 0 },
  ];

  const notSubmitted = Math.max(0, (data.classes || 0) - (data.pending || 0) - (data.approved || 0));

  const tlist = teachers || [];
  const counts = {
    all: tlist.length,
    pending: tlist.filter((t) => teacherStatus(t) === 'pending').length,
    active: tlist.filter((t) => teacherStatus(t) === 'active').length,
    unassigned: tlist.filter((t) => teacherStatus(t) === 'unassigned').length,
  };
  const filtered = tFilter === 'all' ? tlist : tlist.filter((t) => teacherStatus(t) === tFilter);
  const tabs = [
    { id: 'all', label: 'All', n: counts.all },
    { id: 'pending', label: 'Pending Review', n: counts.pending },
    { id: 'active', label: 'Active', n: counts.active },
    { id: 'unassigned', label: 'Unassigned', n: counts.unassigned },
  ];

  return (
    <div className="ht-ov">
      {/* KPI cards */}
      <div className="ht-kpis">
        {kpis.map((k) => (
          <div key={k.l} className={`ht-kpi${k.alert ? ' ht-kpi--alert' : ''}`}>
            <span className="ht-kpi-icon" style={{ background: `${k.c}14`, color: k.c }}>{k.icon}</span>
            <span className="ht-kpi-n">{k.n}</span>
            <span className="ht-kpi-l">{k.l}</span>
          </div>
        ))}
      </div>

      {/* Analytics grid */}
      <div className="ht-analytics">
        <div className="ht-card">
          <div className="ht-card-head">
            <div>
              <h3 className="ht-card-title">Class Standings — CAT &amp; Exam Marks</h3>
              <p className="ht-card-sub">Ranked by class average</p>
            </div>
            <div className="ht-card-filters">
              <select
                className="ht-select"
                value={marksType}
                onChange={(e) => setMarksType(e.target.value)}
                aria-label="Marks type"
              >
                <option value="all">CAT &amp; Exam</option>
                <option value="cat">CAT only</option>
                <option value="exam">Exam only</option>
              </select>
              <select
                className="ht-select"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter classes"
              >
                <option value="all">All Classes</option>
                {(standings?.classes || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          {standings === null
            ? <p className="ht-analytics-empty">Loading standings…</p>
            : (() => {
                const sClasses = standings.classes || [];
                const filtered = classFilter === 'all' ? sClasses : sClasses.filter((c) => String(c.id) === String(classFilter));
                const selClass = classFilter === 'all' ? null : filtered[0];
                // per-class top students carry `pct`; school-wide list carries `avg_pct` + `classes`
                const tops = selClass ? (selClass.top_students || []) : (standings.top_students || []);
                return <StandingsCard classes={filtered} tops={tops} />;
              })()}
        </div>
        <div className="ht-card">
          <h3 className="ht-card-title">Report Card Submission Progress</h3>
          <p className="ht-card-sub">Class report sets by status</p>
          <DonutCard approved={data.approved || 0} pending={data.pending || 0} notSubmitted={notSubmitted} />
        </div>
      </div>

      {/* Teachers table */}
      <div className="ht-card ht-table-card">
        <h3 className="ht-card-title">Teachers &amp; Their Classes</h3>
        <div className="ht-ftabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`ht-ftab${tFilter === t.id ? ' ht-ftab--on' : ''}`}
              onClick={() => setTFilter(t.id)}
            >
              {t.label} <span className="ht-ftab-n">{t.n}</span>
            </button>
          ))}
        </div>
        {teachers === null && <p className="ht-analytics-empty">Loading staff…</p>}
        {teachers !== null && !tlist.length && (
          <p className="ht-analytics-empty">No teachers in the school yet — approve join requests or add teachers from the School tab.</p>
        )}
        {filtered.length > 0 && (
          <div className="ht-table-scroll">
            <table className="ht-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Classes</th>
                  <th>Students</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t, i) => (
                  <TeacherRow key={t.id} t={t} i={i} onReview={onGoReports} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent submissions */}
      <div className="ht-card">
        <h3 className="ht-card-title">🕘 Latest report submissions</h3>
        {!(data.recent || []).length && (
          <p className="ht-analytics-empty">Nothing yet — when teachers send report cards, they appear here.</p>
        )}
        {(data.recent || []).map((s) => (
          <div key={s.id} className="ht-recent-row">
            <span>{TYPE_NAME[s.report_type] || 'Report'}</span>
            <strong>{s.class_name || 'Class'}</strong>
            <span className="ht-tmeta">{s.teacher_name}</span>
            {s.term && s.term !== 'Year' && <span className="ht-tmeta">· Term {s.term}</span>}
            <span className={`ht-status ${s.status === 'approved' ? 'ht-status--active' : 'ht-status--pending'}`} style={{ marginLeft: 'auto' }}>
              {s.status === 'approved' ? '🔒 Approved' : '⏳ Pending'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
