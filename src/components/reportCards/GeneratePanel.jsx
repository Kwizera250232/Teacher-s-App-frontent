import { useEffect, useMemo, useState } from 'react';
import { reportCardsApi, downloadReportFile, viewReportFile, previewReportCard } from '../../api/reportCards';

/** Select period, watch each teacher/class completion, then generate. */
export default function GeneratePanel({ token, isAdmin, onDone }) {
  const [periods, setPeriods] = useState([]);
  const [classes, setClasses] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [periodId, setPeriodId] = useState('');
  const [classSel, setClassSel] = useState(new Set());
  const [completion, setCompletion] = useState(null);
  const [openClass, setOpenClass] = useState(null);
  const [roster, setRoster] = useState([]);
  const [studentSel, setStudentSel] = useState(null); // null = whole class
  const [commentsClass, setCommentsClass] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([reportCardsApi.periods(token), reportCardsApi.classes(token), reportCardsApi.templates(token)])
      .then(([p, c, t]) => {
        setPeriods((p.periods || []).filter((x) => x.is_active));
        setClasses(c.classes || []);
        setTemplates(t.templates || []);
      }).catch((e) => setError(e.message));
  }, [token]);

  const loadCompletion = () => {
    if (!periodId) { setCompletion(null); return; }
    reportCardsApi.completion(periodId, token)
      .then((d) => setCompletion(d.rows || []))
      .catch((e) => setError(e.message));
  };
  useEffect(() => { loadCompletion(); setOpenClass(null); }, [periodId, token]);

  const period = useMemo(() => periods.find((p) => String(p.id) === String(periodId)), [periods, periodId]);

  // does the school have an active card uploaded for this period's type?
  const hasCard = useMemo(
    () => !period || templates.some((t) => t.is_active && (t.report_type === period.report_type || t.report_type === 'all')),
    [templates, period]
  );

  // merge completion into the class list (classes without a row still show)
  const tableRows = useMemo(() => {
    const byId = {};
    for (const r of completion || []) byId[r.class_id] = r;
    return classes.map((c) => ({
      ...c,
      generated: byId[c.id]?.generated ?? 0,
      published: byId[c.id]?.published ?? 0,
      pct: byId[c.id]?.pct ?? 0,
      students_total: byId[c.id]?.students_total ?? c.student_count ?? 0,
    }));
  }, [classes, completion]);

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

      {period && !hasCard && (
        <div className="rc-warnbox">
          No {period.report_type.replace('_', ' ')} report card has been uploaded yet.{' '}
          {isAdmin
            ? <>Upload the school's card in <b>Templates</b> first — reports are generated inside that document.</>
            : <>Ask your head teacher to add the report card in <b>Report Cards → Templates</b> — until then, preview and generation cannot produce the school's card.</>}
        </div>
      )}

      <div className="rc-card">
        <h3>2. Classes &amp; completion{period ? ` — ${period.name}` : ''}</h3>
        {!classes.length ? <div className="rc-muted">No classes found.</div> : (<>
          <table className="rc-table">
            <thead>
              <tr><th style={{ width: 28 }} /><th>Teacher</th><th>Class</th><th>Students</th><th>Reports</th><th>Completion</th><th /></tr>
            </thead>
            <tbody>
              {tableRows.map((c) => {
                const done = c.students_total > 0 && c.generated >= c.students_total;
                return (
                  <FragmentRow
                    key={c.id}
                    c={c}
                    done={done}
                    selected={classSel.has(c.id)}
                    onToggle={() => toggleClass(c.id)}
                    open={openClass === c.id}
                    onView={() => {
                      const next = openClass === c.id ? null : c.id;
                      setOpenClass(next);
                      if (next) { loadRoster(next); setClassSel(new Set([next])); }
                    }}
                    token={token}
                    periodId={periodId}
                    roster={openClass === c.id ? roster : []}
                    studentSel={studentSel}
                    toggleStudent={toggleStudent}
                    setStudentSel={setStudentSel}
                    onGenerateStudents={() => generate('students')}
                    busy={busy}
                  />
                );
              })}
            </tbody>
          </table>
          {!periodId && <p className="rc-muted" style={{ marginTop: 8 }}>Choose a period to see completion.</p>}
          <p className="rc-muted" style={{ marginTop: 8 }}>
            Classes shown are those assigned to teachers in your school; teachers see only their own classes.
          </p>
        </>)}
      </div>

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

/** One class row + expandable student list with per-report downloads. */
function FragmentRow({ c, done, selected, onToggle, open, onView, token, periodId, roster, studentSel, toggleStudent, setStudentSel, onGenerateStudents, busy }) {
  return (
    <>
      <tr className={done ? '' : ''}>
        <td><input type="checkbox" checked={!!selected} onChange={onToggle} /></td>
        <td>{c.teacher_name || '—'}</td>
        <td><b>{c.name}</b></td>
        <td>{c.students_total}{c.students_total ? '' : ' (empty)'}</td>
        <td>{c.generated}/{c.students_total}{c.published ? ` · ${c.published} published` : ''}</td>
        <td>
          {done
            ? <span className="rc-badge ready">Completed 100%</span>
            : <span className={`rc-badge ${c.generated ? 'pending' : 'failed'}`}>{c.pct}%</span>}
        </td>
        <td style={{ textAlign: 'right' }}>
          <button type="button" className="rc-btn sm" onClick={onView}>{open ? 'Close' : 'View'}</button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} style={{ background: '#f8fafc', padding: '10px 14px' }}>
            <ClassStudentsView token={token} classId={c.id} periodId={periodId} className={c.name}
              roster={roster} studentSel={studentSel} toggleStudent={toggleStudent} setStudentSel={setStudentSel}
              onGenerateStudents={onGenerateStudents} busy={busy} />
          </td>
        </tr>
      )}
    </>
  );
}

/** Students of a class: report status + View/download + Download all ZIP. */
function ClassStudentsView({ token, classId, periodId, className, roster, studentSel, toggleStudent, setStudentSel, onGenerateStudents, busy }) {
  const [reports, setReports] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!periodId) return;
    reportCardsApi.reports({ class_id: classId, period_id: periodId }, token)
      .then((d) => setReports(d.reports || []))
      .catch((e) => setErr(e.message));
  }, [classId, periodId, token]);

  const byStudent = useMemo(() => {
    const m = {};
    for (const r of reports || []) m[r.student_id] = r;
    return m;
  }, [reports]);

  if (!periodId) return <div className="rc-muted">Choose a reporting period first.</div>;
  if (err) return <div className="rc-errbox">{err}</div>;
  if (!reports) return <div className="rc-muted">Loading…</div>;

  const download = (path, name) => downloadReportFile(path, name, token).catch((e) => alert(e.message));

  return (
    <div>
      <div className="rc-row" style={{ marginBottom: 8 }}>
        <button type="button" className="rc-btn sm"
          onClick={() => download(`/report-cards/reports/download.zip?class_id=${classId}&period_id=${periodId}`, `${className}-reports.zip`)}>
          Download all (ZIP)
        </button>
        <button type="button" className="rc-btn sm ghost"
          onClick={() => download(`/report-cards/reports/download.zip?class_id=${classId}&period_id=${periodId}&format=pdf`, `${className}-reports-pdf.zip`)}>
          PDF ZIP
        </button>
        <span style={{ flex: 1 }} />
        <button type="button" className="rc-btn sm ghost" onClick={() => setStudentSel(null)}>All</button>
        <button type="button" className="rc-btn sm ghost" onClick={() => setStudentSel(new Set())}>None</button>
      </div>
      {!roster.length ? <div className="rc-muted">No students in this class.</div> : (
        <table className="rc-table">
          <thead><tr><th style={{ width: 28 }} /><th>Student</th><th>Report</th><th style={{ textAlign: 'right' }}>Download</th></tr></thead>
          <tbody>
            {roster.map((s) => {
              const r = byStudent[s.id];
              const checked = studentSel ? studentSel.has(s.id) : true;
              return (
                <tr key={s.id}>
                  <td><input type="checkbox" checked={checked} onChange={() => toggleStudent(s.id)} /></td>
                  <td>{s.name}</td>
                  <td>{r
                    ? <span className={`rc-badge ${r.status === 'published' ? 'ready' : 'pending'}`}>{r.status || 'generated'}</span>
                    : <span className="rc-badge failed">not generated</span>}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {r?.has_pdf && <button type="button" className="rc-btn sm" onClick={() => viewReportFile(r.id, token).catch((e) => alert(e.message))}>View</button>}{' '}
                    {r?.has_docx && <button type="button" className="rc-btn sm ghost" onClick={() => download(`/report-cards/reports/${r.id}/download?format=docx`, `${s.name}-report.docx`)}>docx</button>}{' '}
                    {r?.has_pdf && <button type="button" className="rc-btn sm ghost" onClick={() => download(`/report-cards/reports/${r.id}/download?format=pdf`, `${s.name}-report.pdf`)}>pdf</button>}
                    {!r && <button type="button" className="rc-btn sm ghost"
                      onClick={() => previewReportCard({ class_id: classId, student_id: s.id, period_id: periodId }, token).catch((e) => alert(e.message))}>
                      Preview
                    </button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="rc-row" style={{ marginTop: 10 }}>
        <span className="rc-muted">{studentSel ? studentSel.size : roster.length} of {roster.length} selected</span>
        <button type="button" className="rc-btn" disabled={busy || !periodId || (studentSel && !studentSel.size) || !roster.length}
          onClick={onGenerateStudents}>
          {busy ? 'Queueing…' : 'Generate for selected students'}
        </button>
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
