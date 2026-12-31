import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import { reportCardsApi } from '../../api/reportCards';

const DONE = new Set(['approved', 'published']);
const BADGE = {
  pending: { label: 'Pending Review', cls: 'rc-qbadge--pending' },
  approved: { label: 'Approved & Published', cls: 'rc-qbadge--approved' },
  draft: { label: 'Draft / Not Submitted', cls: 'rc-qbadge--draft' },
};
const RANK = { pending: 0, approved: 1, draft: 2 };

const ordinal = (n) => {
  if (!n) return '—';
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const fmt = (v) => (v === null || v === undefined ? '—' : v);
const TYPE_LABELS = { mid_term: 'Mid-Term', end_term: 'End-of-Term', yearly: 'Yearly' };

function setStatusOf(reps, subs = []) {
  if (!reps.length && !subs.length) return 'draft';
  const repsDone = reps.every((r) => DONE.has(r.status));
  const subsDone = subs.every((s) => s.status === 'approved');
  return repsDone && subsDone ? 'approved' : 'pending';
}

/* The digital report card preview (NESA-style) rendered from data_snapshot */
function ReportPreview({ snap, reportStatus, classAvg, validation }) {
  if (!snap) return null;
  const subjects = Array.isArray(snap.subjects) ? snap.subjects : [];
  const revisionNote = (Array.isArray(validation) ? validation : []).find((v) => v.code === 'revision_requested');
  const catOut = subjects.find((s) => s.cat_out)?.cat_out;
  const examOut = subjects.find((s) => s.exam_out)?.exam_out;
  const totOut = subjects.find((s) => s.out_of)?.out_of || subjects.find((s) => s.maximum_marks)?.maximum_marks;

  return (
    <div className="rc-preview-card">
      {revisionNote && (
        <div className="rc-revision-flag">↩ Revision requested{revisionNote.message ? ` — ${revisionNote.message}` : ''}</div>
      )}
      <div className="rc-pv-min">REPUBLIC OF RWANDA · MINISTRY OF EDUCATION</div>
      <div className="rc-pv-school">{snap.school_name || 'School'}</div>
      <div className="rc-pv-sub">
        {[snap.school_district, snap.school_sector].filter(Boolean).join(' · ')}
        {snap.report_type ? ` — ${snap.report_type} Report Card` : ' Report Card'}
      </div>
      <div className="rc-pv-meta">
        {[snap.academic_year ? `Academic Year ${snap.academic_year}` : '', snap.term_name || snap.period_name, snap.class_name].filter(Boolean).join(' · ')}
      </div>

      <div className="rc-pv-sturow">
        <div><span className="rc-pv-lbl">Student Name</span><strong>{snap.student_name}</strong></div>
        <div><span className="rc-pv-lbl">ID</span><strong>BS-{snap.academic_year || ''}-{snap.student_id}</strong></div>
        <div><span className="rc-pv-lbl">Class Teacher</span><strong>{snap.class_teacher || '—'}</strong></div>
      </div>

      <table className="rc-pv-table">
        <thead>
          <tr>
            <th>Subject</th>
            <th>CAT{catOut ? ` (/${catOut})` : ''}</th>
            <th>Exam{examOut ? ` (/${examOut})` : ''}</th>
            <th>Total{totOut ? ` (/${totOut})` : ''}</th>
            <th>Grade</th>
            <th>Teacher's Remarks</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((s) => (
            <tr key={s.subject_order || s.subject_name}>
              <td className="rc-pv-subj">{s.subject_name}</td>
              <td>{fmt(s.marks_obtained)}</td>
              <td>{fmt(s.exam_marks)}</td>
              <td className="rc-pv-tot">{fmt(s.total_marks ?? s.percentage)}</td>
              <td><span className="rc-pv-grade">{s.grade || '—'}</span></td>
              <td className="rc-pv-rem">{s.teacher_comment || ''}</td>
            </tr>
          ))}
          {!subjects.length && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8' }}>No subjects on this report.</td></tr>}
        </tbody>
      </table>

      <div className="rc-pv-foot">
        <div className="rc-pv-footcell">
          <span className="rc-pv-lbl">Total Marks</span>
          <strong>{fmt(snap.total_marks)}{snap.maximum_marks ? ` / ${snap.maximum_marks}` : ''}</strong>
          <em>{snap.overall_average != null ? `${snap.overall_average}%` : ''}</em>
        </div>
        <div className="rc-pv-footcell">
          <span className="rc-pv-lbl">Position</span>
          <strong>{snap.class_position ? `${ordinal(snap.class_position)} out of ${snap.class_size || '—'}` : '—'}</strong>
        </div>
        <div className="rc-pv-footcell">
          <span className="rc-pv-lbl">Class Average</span>
          <strong>{classAvg != null ? `${classAvg}%` : '—'}</strong>
        </div>
        {snap.attendance_percent != null && (
          <div className="rc-pv-footcell">
            <span className="rc-pv-lbl">Attendance</span>
            <strong>{snap.attendance_present}/{snap.attendance_total} · {snap.attendance_percent}%</strong>
          </div>
        )}
      </div>

      {snap.class_teacher_comment && (
        <div className="rc-pv-remarks"><span>Class Teacher Remarks:</span> {snap.class_teacher_comment}</div>
      )}
      {snap.head_teacher_comment && (
        <div className="rc-pv-remarks"><span>Head Teacher:</span> {snap.head_teacher_comment}</div>
      )}
      <div className="rc-pv-approveby">
        {reportStatus === 'published' ? `✓ Published` : reportStatus === 'approved' ? '✓ Approved — not yet published' : ''}
        {snap.head_teacher ? ` Approved by: ${snap.head_teacher}` : ''}
      </div>
    </div>
  );
}

/* One-by-one browser for a submitted reports folder — the folder's own HTML
   page refuses to embed (frame-ancestors 'self'), so we walk its file list
   here inside the card. Files are Word/PDF reports: each opens in a new tab. */
function FolderFiles({ folderUrl }) {
  const [files, setFiles] = useState(null);
  const [idx, setIdx] = useState(0);
  const [jump, setJump] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    setFiles(null); setIdx(0); setErr('');
    fetch(`${folderUrl}/files`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('load'))))
      .then((d) => { if (alive) setFiles(d.files || []); })
      .catch(() => { if (alive) setErr('Could not load the report files.'); });
    return () => { alive = false; };
  }, [folderUrl]);

  if (err) return <div className="rc-errbox" style={{ marginTop: 10 }}>{err}</div>;
  if (files === null) return <p className="rc-muted" style={{ marginTop: 10 }}>Loading report files…</p>;
  if (!files.length) return <p className="rc-muted" style={{ marginTop: 10 }}>This folder has no report files.</p>;

  const cur = Math.min(idx, files.length - 1);
  const f = files[cur];
  const go = (n) => { setIdx(Math.max(0, Math.min(files.length - 1, n))); setJump(''); };

  return (
    <div className="rc-fileview">
      <div className="rc-fv-nav">
        <button type="button" className="rc-navbtn" disabled={cur <= 0} onClick={() => go(cur - 1)}>‹</button>
        <button type="button" className="rc-navbtn" disabled={cur >= files.length - 1} onClick={() => go(cur + 1)}>›</button>
        <span className="rc-fv-count">File {cur + 1} of {files.length}</span>
        <input
          className="rc-fv-jump"
          type="number" min={1} max={files.length}
          placeholder={`1–${files.length}`}
          value={jump}
          onChange={(e) => setJump(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && jump) go(Number(jump) - 1); }}
        />
      </div>
      <div className="rc-fv-file">
        <div className="rc-fv-doc"><span className="rc-fv-w">{/\.pdf$/i.test(f.name) ? 'PDF' : 'W'}</span></div>
        <div className="rc-fv-name" title={f.name}>{f.name}</div>
        <div className="rc-fv-size">{f.size_kb} KB · report file</div>
        <a className="rc-pubbtn rc-fv-open" href={f.url} target="_blank" rel="noreferrer">⬇ Open this report</a>
      </div>
      <div className="rc-fv-hint">‹ › steps through the reports one by one · type a file number and press Enter to jump straight to it.</div>
    </div>
  );
}

export default function ReviewPanel({ token, onGenerate, isAdmin = false }) {
  const [periods, setPeriods] = useState(null);
  const [periodId, setPeriodId] = useState('');
  const [classes, setClasses] = useState(null);
  const [reports, setReports] = useState(null);
  const [subs, setSubs] = useState([]);
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selClassId, setSelClassId] = useState(null);
  const [studentIdx, setStudentIdx] = useState(0);
  const [preview, setPreview] = useState(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [folderOpen, setFolderOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 4000); };

  useEffect(() => {
    reportCardsApi.periods(token)
      .then((d) => {
        const list = d.periods || [];
        setPeriods(list);
        const active = list.find((p) => p.is_active) || list[0];
        if (active) setPeriodId(String(active.id));
      })
      .catch((e) => setError(e.message));
    reportCardsApi.classes(token).then((d) => setClasses(d.classes || [])).catch(() => setClasses([]));
  }, [token]);

  // submitted report folders (HT inbox) — the sets teachers actually sent for review
  const loadSubs = () => {
    if (!isAdmin) return;
    api.get('/catmarks/reports-inbox', token).then((d) => setSubs(d.submissions || [])).catch(() => setSubs([]));
  };
  useEffect(() => { loadSubs(); }, [token, isAdmin]); // eslint-disable-line

  const loadReports = () => {
    if (!periodId) { setReports([]); return; }
    reportCardsApi.reports({ period_id: periodId }, token).then((d) => setReports(d.reports || [])).catch(() => setReports([]));
  };
  useEffect(() => {
    setReports(null); setSelClassId(null); setStudentIdx(0); setPreview(null);
    loadReports();
  }, [periodId]); // eslint-disable-line

  // per-class queue — generated reports for the selected period + submitted folders (any period)
  const queue = useMemo(() => (classes || []).map((c) => {
    const reps = (reports || []).filter((r) => r.class_id === c.id)
      .sort((a, b) => String(a.student_name).localeCompare(String(b.student_name)));
    const csubs = subs.filter((s) => s.class_id === c.id);
    const avgs = reps.map((r) => Number(r.overall_average)).filter((v) => v !== null && !Number.isNaN(v));
    return {
      ...c, reps, subs: csubs,
      status: setStatusOf(reps, csubs),
      avg: avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 10) / 10 : null,
    };
  }).sort((a, b) => (RANK[a.status] - RANK[b.status]) || String(a.name).localeCompare(String(b.name))), [classes, reports, subs]);

  const counts = useMemo(() => queue.reduce((acc, q) => { acc[q.status] += 1; return acc; }, { pending: 0, approved: 0, draft: 0 }), [queue]);

  const visibleQueue = queue.filter((q) =>
    (classFilter === 'all' || String(q.id) === String(classFilter)) &&
    (statusFilter === 'all' || q.status === statusFilter));

  const sel = queue.find((q) => q.id === selClassId) || null;
  const selReport = sel?.reps[Math.min(studentIdx, Math.max(0, (sel?.reps.length || 1) - 1))] || null;

  useEffect(() => {
    if (!selReport) { setPreview(null); return; }
    let alive = true;
    setPreview(null);
    reportCardsApi.reportData(selReport.id, token)
      .then((d) => { if (alive) setPreview(d); })
      .catch(() => { if (alive) setPreview(null); });
    return () => { alive = false; };
  }, [selReport?.id, token]); // eslint-disable-line

  const pickClass = (id) => { setSelClassId(id); setStudentIdx(0); setNoteOpen(false); setNote(''); setFolderOpen(null); };

  const actOnSub = async (id, action) => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/catmarks/reports-inbox/${id}/${action}`, {}, token);
      flash(action === 'approve' ? '✅ Report set approved & locked.' : '↩ Sent back to pending.');
      loadSubs();
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  const approveSet = async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      const d = await api.post('/report-cards/approve-class-set', { period_id: Number(periodId), class_id: sel.id }, token);
      flash(`✅ ${d.published || 0} report${d.published === 1 ? '' : 's'} approved & published for ${sel.name}.`);
      loadReports();
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  const sendRevision = async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      const d = await api.post('/report-cards/request-revision', { period_id: Number(periodId), class_id: sel.id, note: note.trim() || null }, token);
      flash(`↩ Revision requested — ${d.teacher ? `${d.teacher} was notified` : 'flagged'} (${d.flagged} reports).`);
      setNoteOpen(false); setNote('');
      loadReports();
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  if (periods === null) return <p className="rc-muted" style={{ padding: 14 }}>Loading…</p>;
  if (!periods.length) {
    return (
      <div className="rc-card" style={{ textAlign: 'center', padding: 30 }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>📋</div>
        <h3>No reporting period yet</h3>
        <p className="rc-muted">Create a period (academic year + term) in the <b>Periods</b> tab, then generate report cards.</p>
      </div>
    );
  }

  const period = periods.find((p) => String(p.id) === String(periodId));

  return (
    <div>
      {/* header filters + generate */}
      <div className="rc-approvals-head">
        <div className="rc-approvals-filters">
          <select className="rc-sel" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.name} • {p.academic_year}</option>
            ))}
          </select>
          <select className="rc-sel" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="all">All Classes</option>
            {(classes || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="rc-sel" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Status: All</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved &amp; Published</option>
            <option value="draft">Drafts / Not Submitted</option>
          </select>
        </div>
        <button type="button" className="rc-gen-btn" onClick={onGenerate}>+ Generate Report Cards</button>
      </div>

      {/* summary pills */}
      <div className="rc-status-strip">
        <button type="button" className={`rc-spill rc-spill--pending${statusFilter === 'pending' ? ' on' : ''}`} onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}>
          ⏳ {counts.pending} Pending Review
        </button>
        <button type="button" className={`rc-spill rc-spill--approved${statusFilter === 'approved' ? ' on' : ''}`} onClick={() => setStatusFilter(statusFilter === 'approved' ? 'all' : 'approved')}>
          ✅ {counts.approved} Approved &amp; Published
        </button>
        <button type="button" className={`rc-spill rc-spill--draft${statusFilter === 'draft' ? ' on' : ''}`} onClick={() => setStatusFilter(statusFilter === 'draft' ? 'all' : 'draft')}>
          📝 {counts.draft} Drafts / Not Submitted
        </button>
      </div>

      {error && <div className="rc-errbox">{error}</div>}
      {toast && <div className="rc-toastbox">{toast}</div>}

      <div className="rc-master-detail">
        {/* LEFT — class submission queue */}
        <div className="rc-queue">
          <div className="rc-qtitle">Class Submissions</div>
          {reports === null && <p className="rc-muted" style={{ padding: '8px 4px' }}>Loading submissions…</p>}
          {reports !== null && !visibleQueue.length && (
            <p className="rc-muted" style={{ padding: '8px 4px' }}>No classes match this filter.</p>
          )}
          {visibleQueue.map((q) => (
            <button
              key={q.id}
              type="button"
              className={`rc-qcard${selClassId === q.id ? ' rc-qcard--sel' : ''}`}
              onClick={() => pickClass(q.id)}
            >
              <div className="rc-qtop">
                <strong>{q.name}</strong>
                <span className={`rc-qbadge ${BADGE[q.status].cls}`}>{BADGE[q.status].label}</span>
              </div>
              <div className="rc-qmeta">
                {q.status === 'draft'
                  ? `No reports generated yet${q.teacher_name ? ` · ${q.teacher_name}` : ''}`
                  : `Submitted by ${q.teacher_name || 'teacher'}${q.reps.length ? ` · ${q.reps.length} report${q.reps.length === 1 ? '' : 's'}` : ''}${q.subs.length ? ` · ${q.subs.length} folder set${q.subs.length === 1 ? '' : 's'}` : ''}`}
              </div>
              <div className="rc-qmeta">
                {q.student_count} students{q.avg != null ? ` · Class Average ${q.avg}%` : ''}
              </div>
            </button>
          ))}
        </div>

        {/* RIGHT — preview + actions */}
        <div className="rc-detail">
          {!sel && (
            <div className="rc-detail-empty">
              <div style={{ fontSize: 34, marginBottom: 8 }}>📄</div>
              <p>Select a class on the left to review its report cards{period ? ` for ${period.name}` : ''}.</p>
            </div>
          )}
          {sel && sel.status === 'draft' && (
            <div className="rc-detail-empty">
              <div style={{ fontSize: 34, marginBottom: 8 }}>📝</div>
              <p><b>{sel.name}</b> has no generated reports for this period.</p>
              <button type="button" className="rc-gen-btn" onClick={onGenerate}>+ Generate for {sel.name}</button>
            </div>
          )}

          {/* submitted report folders — the sets teachers actually sent */}
          {sel && sel.subs.length > 0 && (
            <div className="rc-subfolders">
              <div className="rc-qtitle" style={{ marginBottom: 8 }}>📁 Submitted report folders</div>
              {sel.subs.map((s) => (
                <div key={s.id} className={`rc-subcard${s.status === 'approved' ? ' rc-subcard--ok' : ''}`}>
                  <div className="rc-subrow">
                    <div className="rc-subinfo">
                      <strong>{TYPE_LABELS[s.report_type] || 'Reports'}{s.term && s.term !== 'Year' ? ` · Term ${s.term}` : s.term === 'Year' ? ' · Yearly' : ''}</strong>
                      <span className="rc-qmeta">
                        {s.teacher_name || 'Teacher'} · {s.student_count || 0} students · {s.file_count || 0} files
                        {' · '}{new Date(s.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <span className={`rc-qbadge ${s.status === 'approved' ? 'rc-qbadge--approved' : 'rc-qbadge--pending'}`}>
                      {s.status === 'approved' ? '🔒 Approved' : '⏳ Pending review'}
                    </span>
                  </div>
                  <div className="rc-subactions">
                    <button type="button" className="rc-navbtn rc-navbtn--wide" onClick={() => setFolderOpen(folderOpen === s.id ? null : s.id)}>
                      📁 {folderOpen === s.id ? 'Hide reports' : 'View reports'}
                    </button>
                    <a href={s.folder_url} target="_blank" rel="noreferrer" className="rc-navbtn rc-navbtn--wide" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>↗ New tab</a>
                    {isAdmin && (s.status === 'approved' ? (
                      <button type="button" className="rc-revbtn" disabled={busy} onClick={() => actOnSub(s.id, 'reopen')}>↩ Reopen</button>
                    ) : (
                      <button type="button" className="rc-pubbtn" disabled={busy} onClick={() => actOnSub(s.id, 'approve')}>✅ Approve &amp; lock</button>
                    ))}
                  </div>
                  {folderOpen === s.id && (
                    <FolderFiles folderUrl={s.folder_url} />
                  )}
                </div>
              ))}
            </div>
          )}

          {sel && !sel.reps.length && sel.subs.length > 0 && (
            <div className="rc-detail-empty" style={{ padding: '20px 10px' }}>
              <p className="rc-muted" style={{ margin: 0 }}>No generated report cards for {period ? period.name : 'this period'} yet — the submitted folder above is what the teacher sent.</p>
            </div>
          )}

          {sel && sel.reps.length > 0 && (
            <>
              <div className="rc-detail-head">
                <div>
                  <div className="rc-qtitle">Report Card Preview</div>
                  <div className="rc-qmeta">
                    Student: {selReport?.student_name} ({Math.min(studentIdx + 1, sel.reps.length)} of {sel.reps.length})
                  </div>
                </div>
                <div className="rc-detail-nav">
                  <button type="button" className="rc-navbtn" disabled={studentIdx <= 0} onClick={() => setStudentIdx((i) => i - 1)}>‹</button>
                  <button type="button" className="rc-navbtn" disabled={studentIdx >= sel.reps.length - 1} onClick={() => setStudentIdx((i) => i + 1)}>›</button>
                  <button type="button" className="rc-revbtn" disabled={busy || sel.status === 'approved'} onClick={() => setNoteOpen((v) => !v)}>Request Revision</button>
                  <button type="button" className="rc-pubbtn" disabled={busy || sel.status === 'approved'} onClick={approveSet}>
                    {sel.status === 'approved' ? '✓ Published' : 'Approve & Publish Set'}
                  </button>
                </div>
              </div>

              {noteOpen && (
                <div className="rc-notebox">
                  <input
                    className="rc-noteinput"
                    placeholder="What should the teacher fix? (optional note)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendRevision()}
                  />
                  <button type="button" className="rc-revbtn rc-revbtn--solid" disabled={busy} onClick={sendRevision}>Send to teacher</button>
                </div>
              )}

              {preview === null
                ? <p className="rc-muted" style={{ padding: 20, textAlign: 'center' }}>Loading preview…</p>
                : <ReportPreview snap={preview.data} reportStatus={selReport?.status} classAvg={sel.avg} validation={preview.validation} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
