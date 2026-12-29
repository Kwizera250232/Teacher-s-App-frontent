import { useEffect, useMemo, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

/** Select period + classes/students, edit remarks/attendance, then generate. */
export default function GeneratePanel({ token, onDone }) {
  const [periods, setPeriods] = useState([]);
  const [classes, setClasses] = useState([]);
  const [periodId, setPeriodId] = useState('');
  const [classSel, setClassSel] = useState(new Set());
  const [roster, setRoster] = useState([]);
  const [studentSel, setStudentSel] = useState(null); // null = whole class
  const [commentsClass, setCommentsClass] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([reportCardsApi.periods(token), reportCardsApi.classes(token)])
      .then(([p, c]) => {
        setPeriods((p.periods || []).filter((x) => x.is_active));
        setClasses(c.classes || []);
      }).catch((e) => setError(e.message));
  }, [token]);

  const period = useMemo(() => periods.find((p) => String(p.id) === String(periodId)), [periods, periodId]);

  const toggleClass = (id) => setClassSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleStudent = (id) => setStudentSel((s) => {
    const n = new Set(s || roster.map((r) => r.id));
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const loadRoster = async (classId) => {
    try {
      const d = await reportCardsApi.roster(classId, token);
      setRoster(d.students || []);
      setStudentSel(null);
    } catch (e) { setError(e.message); }
  };

  const generate = async (scope) => {
    setBusy(true); setError(''); setMsg('');
    try {
      const body = { period_id: Number(periodId), scope };
      if (scope === 'classes' || scope === 'students') body.class_ids = [...classSel];
      if (scope === 'students') body.student_ids = studentSel ? [...studentSel] : roster.map((r) => r.id);
      const d = await reportCardsApi.generate(body, token);
      setMsg(`Job #${d.job.id} queued for ${d.job.total} student(s). Track progress in "Reports & Jobs".`);
      onDone?.();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-card">
        <h3>1. Reporting period</h3>
        {!periods.length ? (
          <div className="rc-warnbox">No active reporting periods — create one in <b>Periods</b> first (head teacher).</div>
        ) : (
          <select className="rc-sel" value={periodId} onChange={(e) => { setPeriodId(e.target.value); setStudentSel(null); setRoster([]); }}>
            <option value="">— choose a period —</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.name} — {p.academic_year} ({p.report_type.replace('_', ' ')})</option>
            ))}
          </select>
        )}
      </div>

      <div className="rc-card">
        <h3>2. Classes</h3>
        {!classes.length ? <div className="rc-muted">No classes found.</div> : (<>
          <div className="rc-grid">
            {classes.map((c) => {
              const empty = !(c.student_count > 0);
              return (
              <div key={c.id} className="rc-map-row" style={{ cursor: 'pointer', opacity: empty ? 0.55 : 1 }} onClick={() => toggleClass(c.id)}>
                <input type="checkbox" checked={classSel.has(c.id)} readOnly />
                <div className="name">{c.name}
                  <div className="ctx">{c.teacher_name || '—'} · {c.student_count ?? 0} students{empty ? ' (empty)' : ''}</div>
                </div>
                <button type="button" className="rc-btn sm ghost"
                  onClick={(e) => { e.stopPropagation(); loadRoster(c.id); setClassSel(new Set([c.id])); }}>
                  Students
                </button>
              </div>
              );
            })}
          </div>
          <p className="rc-muted" style={{ marginTop: 8 }}>
            Classes shown are those assigned to teachers in your school; teachers see only their own classes.
          </p>
        </>)}
      </div>

      {roster.length > 0 && (
        <div className="rc-card">
          <h3>Students (select individuals, or leave all selected)</h3>
          <div className="rc-row" style={{ marginBottom: 8 }}>
            <button type="button" className="rc-btn sm ghost" onClick={() => setStudentSel(null)}>All</button>
            <button type="button" className="rc-btn sm ghost" onClick={() => setStudentSel(new Set())}>None</button>
            <span className="rc-muted">{studentSel ? studentSel.size : roster.length} of {roster.length} selected</span>
          </div>
          <div className="rc-grid">
            {roster.map((s) => {
              const checked = studentSel ? studentSel.has(s.id) : true;
              return (
                <label key={s.id} className="rc-map-row" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={checked} onChange={() => toggleStudent(s.id)} />
                  <span className="name">{s.name}</span>
                </label>
              );
            })}
          </div>
          <div className="rc-row" style={{ marginTop: 10 }}>
            <button type="button" className="rc-btn" disabled={busy || !periodId || (studentSel && !studentSel.size) || roster.length === 0}
              onClick={() => generate('students')}>
              {busy ? 'Queueing…' : `Generate for selected students`}
            </button>
          </div>
        </div>
      )}

      {classSel.size === 1 && (
        <CommentsEditor token={token} classId={[...classSel][0]} periodId={periodId} />
      )}

      <div className="rc-card">
        <h3>3. Generate</h3>
        <div className="rc-row">
          <button type="button" className="rc-btn" disabled={busy || !periodId || !classSel.size}
            onClick={() => generate('classes')}>
            Generate for {classSel.size || 0} selected class(es)
          </button>
          <button type="button" className="rc-btn warn" disabled={busy || !periodId}
            onClick={() => { if (window.confirm('Generate reports for the whole school?')) generate('school'); }}>
            Generate for whole school
          </button>
        </div>
        <p className="rc-muted" style={{ marginTop: 10 }}>
          The active {period ? `"${period.report_type.replace('_', ' ')}"` : 'report-type'} template will be used.
          Reports land in <b>Reports &amp; Jobs</b> for validation, approval and publishing.
        </p>
      </div>
    </div>
  );
}

/** Class-teacher remarks, head-teacher remarks, conduct & attendance per student. */
function CommentsEditor({ token, classId, periodId }) {
  const [open, setOpen] = useState(false);
  const [students, setStudents] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const load = () => {
    if (!periodId) return;
    reportCardsApi.comments(classId, periodId, token)
      .then((d) => setStudents(d.students || []))
      .catch((e) => setError(e.message));
  };
  useEffect(() => { if (open) load(); }, [open, classId, periodId]);

  const setC = (id, k, v) => setStudents((ss) => ss.map((s) => s.id === id
    ? { ...s, comments: { ...s.comments, overall: { ...s.comments.overall, [k]: v } } } : s));

  const save = async (s) => {
    const o = s.comments.overall || {};
    try {
      await reportCardsApi.saveComments(classId, s.id, {
        period_id: Number(periodId),
        class_teacher_comment: o.class_teacher_comment || '',
        head_teacher_comment: o.head_teacher_comment || '',
        conduct: o.conduct || '',
        attendance_present: o.attendance_present ?? '',
        attendance_total: o.attendance_total ?? '',
        subject_comments: s.comments.subjects || {},
      }, token);
      setSaved(s.id); setTimeout(() => setSaved(''), 2000);
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="rc-card">
      <h3 style={{ cursor: 'pointer' }} onClick={() => setOpen((o) => !o)}>
        Remarks &amp; attendance for selected class {open ? '▾' : '▸'}
      </h3>
      {open && !periodId && <div className="rc-warnbox">Pick a reporting period first.</div>}
      {open && error && <div className="rc-errbox">{error}</div>}
      {open && periodId && students.map((s) => (
        <div key={s.id} className="rc-card" style={{ background: '#f8fafc' }}>
          <div className="rc-row" style={{ marginBottom: 6 }}>
            <b>{s.name}</b>
            {saved === s.id && <span className="rc-badge ready">saved ✓</span>}
            <span style={{ flex: 1 }} />
            <button type="button" className="rc-btn sm" onClick={() => save(s)}>Save</button>
          </div>
          <div className="rc-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px,1fr))' }}>
            <div className="rc-field"><label className="rc-lbl">Class teacher remark</label>
              <textarea className="rc-ta" value={s.comments.overall?.class_teacher_comment || ''} onChange={(e) => setC(s.id, 'class_teacher_comment', e.target.value)} /></div>
            <div className="rc-field"><label className="rc-lbl">Head teacher remark</label>
              <textarea className="rc-ta" value={s.comments.overall?.head_teacher_comment || ''} onChange={(e) => setC(s.id, 'head_teacher_comment', e.target.value)} /></div>
            <div className="rc-field"><label className="rc-lbl">Conduct</label>
              <input className="rc-inp" value={s.comments.overall?.conduct || ''} onChange={(e) => setC(s.id, 'conduct', e.target.value)} /></div>
            <div className="rc-field"><label className="rc-lbl">Days present</label>
              <input className="rc-inp" type="number" value={s.comments.overall?.attendance_present ?? ''} onChange={(e) => setC(s.id, 'attendance_present', e.target.value)} /></div>
            <div className="rc-field"><label className="rc-lbl">Days total</label>
              <input className="rc-inp" type="number" value={s.comments.overall?.attendance_total ?? ''} onChange={(e) => setC(s.id, 'attendance_total', e.target.value)} /></div>
          </div>
          <SubjectComments s={s} setStudents={setStudents} />
        </div>
      ))}
    </div>
  );
}

function SubjectComments({ s, setStudents }) {
  const subjects = Object.keys(s.comments?.subjects || {});
  const [newSubj, setNewSubj] = useState('');
  if (!subjects.length && !newSubj) {
    return (
      <div className="rc-row">
        <input className="rc-inp" style={{ maxWidth: 220 }} placeholder="Subject name (e.g. English)" value={newSubj} onChange={(e) => setNewSubj(e.target.value)} />
      </div>
    );
  }
  return (
    <div style={{ marginTop: 8 }}>
      <label className="rc-lbl">Subject comments</label>
      {subjects.map((sub) => (
        <div className="rc-row" key={sub} style={{ marginBottom: 5 }}>
          <span style={{ width: 110, fontSize: 12, fontWeight: 700 }}>{sub}</span>
          <input className="rc-inp" style={{ flex: 1 }} value={s.comments.subjects[sub] || ''}
            onChange={(e) => setStudents((ss) => ss.map((x) => x.id === s.id
              ? { ...x, comments: { ...x.comments, subjects: { ...x.comments.subjects, [sub]: e.target.value } } } : x))} />
        </div>
      ))}
      <div className="rc-row">
        <input className="rc-inp" style={{ maxWidth: 220 }} placeholder="Add subject name" value={newSubj} onChange={(e) => setNewSubj(e.target.value)}
          onBlur={() => {
            if (newSubj.trim()) {
              setStudents((ss) => ss.map((x) => x.id === s.id
                ? { ...x, comments: { ...x.comments, subjects: { ...x.comments.subjects, [newSubj.trim()]: '' } } } : x));
              setNewSubj('');
            }
          }} />
      </div>
    </div>
  );
}
