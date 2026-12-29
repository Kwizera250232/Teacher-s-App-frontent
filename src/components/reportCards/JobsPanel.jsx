import { useEffect, useRef, useState } from 'react';
import { reportCardsApi, downloadReportFile, viewReportFile } from '../../api/reportCards';

const STATUS_ORDER = ['failed', 'invalid_marks', 'calculation_error', 'missing_marks', 'missing_comments', 'template_mapping_required', 'ready', 'ready_for_approval', 'approved', 'published'];

/** Generation jobs: progress, validation results, approval + publishing. */
export default function JobsPanel({ token, isAdmin, onChanged }) {
  const [jobs, setJobs] = useState([]);
  const [openJob, setOpenJob] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const timer = useRef(null);

  const load = () => reportCardsApi.jobs(token).then((d) => setJobs(d.jobs || [])).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    return () => clearInterval(timer.current);
  }, [token]);

  // poll while any job is queued/running
  useEffect(() => {
    const active = jobs.some((j) => j.status === 'queued' || j.status === 'running');
    clearInterval(timer.current);
    if (active) timer.current = setInterval(load, 3000);
  }, [jobs, token]);

  const act = async (fn, ok) => {
    try { await fn(); if (ok) setMsg(ok); load(); onChanged?.(); }
    catch (e) { setError(e.message); }
  };

  const download = async (path, name) => {
    try { await downloadReportFile(path, name, token); } catch (e) { setError(e.message); }
  };

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-card">
        <h3>Generation jobs</h3>
        {!jobs.length ? <div className="rc-muted">No jobs yet — generate reports first.</div> : (
          <table className="rc-table">
            <thead><tr><th>#</th><th>Period</th><th>Type</th><th>Progress</th><th>Status</th><th>By</th><th /></tr></thead>
            <tbody>
              {jobs.map((j) => {
                const pct = j.total ? Math.round((j.processed / j.total) * 100) : 0;
                return (
                  <tr key={j.id}>
                    <td><b>#{j.id}</b><div className="ctx" style={{ fontSize: 11, color: '#94a3b8' }}>{new Date(j.created_at).toLocaleString()}</div></td>
                    <td>{j.period_name}<div className="ctx" style={{ fontSize: 11, color: '#94a3b8' }}>{j.academic_year}</div></td>
                    <td>{String(j.report_type || '').replace('_', ' ')}</td>
                    <td style={{ minWidth: 130 }}>
                      <div className="rc-progress"><div style={{ width: `${pct}%` }} /></div>
                      <div className="ctx" style={{ fontSize: 11, color: '#64748b' }}>{j.processed}/{j.total} · {j.published || 0} published</div>
                    </td>
                    <td><span className={`rc-badge ${j.status}`}>{j.status}</span>
                      {j.error && <div style={{ fontSize: 11, color: '#991b1b', maxWidth: 180 }}>{j.error}</div>}</td>
                    <td>{j.requested_by_name || '—'}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button type="button" className="rc-btn sm ghost" onClick={() => setOpenJob(openJob === j.id ? null : j.id)}>
                        {openJob === j.id ? 'Hide' : 'Reports'}
                      </button>{' '}
                      <button type="button" className="rc-btn sm ghost" title="Download all DOCX as ZIP"
                        onClick={() => download(`/report-cards/jobs/${j.id}/download.zip`, `job-${j.id}-reports.zip`)}>ZIP</button>{' '}
                      <button type="button" className="rc-btn sm ghost" title="Combined PDF (needs LibreOffice)"
                        onClick={() => download(`/report-cards/jobs/${j.id}/download.pdf`, `job-${j.id}-combined.pdf`)}>PDF</button>{' '}
                      {isAdmin && <button type="button" className="rc-btn sm" onClick={() => act(() => reportCardsApi.approveAll(j.id, token), 'All valid reports approved.')}>Approve all</button>}{' '}
                      {isAdmin && <button type="button" className="rc-btn sm warn" onClick={() => { if (window.confirm(`Publish all approved reports in job #${j.id}? Students & parents will see them.`)) act(() => reportCardsApi.publishJob(j.id, token), 'Job published.'); }}>Publish</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {openJob && <JobReports token={token} isAdmin={isAdmin} jobId={openJob} onChanged={() => { load(); onChanged?.(); }} download={download} />}
    </div>
  );
}

function JobReports({ token, isAdmin, jobId, onChanged, download }) {
  const [reports, setReports] = useState([]);
  const [validation, setValidation] = useState(null);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);

  const load = () => {
    reportCardsApi.reports({ job_id: jobId }, token).then((d) => setReports(d.reports || [])).catch((e) => setError(e.message));
    reportCardsApi.jobValidation(jobId, token).then(setValidation).catch(() => {});
  };
  useEffect(() => { load(); }, [jobId, token]);

  const act = async (fn) => { try { await fn(); load(); onChanged?.(); } catch (e) { setError(e.message); } };

  const exception = (r) => {
    const reason = window.prompt(`Approve "${r.student_name}" despite problems (${r.status})? Enter a reason for the audit log:`);
    if (reason) act(() => reportCardsApi.approveException(r.id, reason, token));
  };

  return (
    <div className="rc-card">
      <h3>Reports in job #{jobId}</h3>
      {error && <div className="rc-errbox">{error}</div>}
      {validation && (
        <div className="rc-row" style={{ marginBottom: 10 }}>
          {STATUS_ORDER.filter((s) => validation[s]).map((s) => (
            <span key={s} className={`rc-badge ${s}`}>{s.replaceAll('_', ' ')}: {validation[s]}</span>
          ))}
        </div>
      )}
      {!reports.length ? <div className="rc-muted">No reports yet.</div> : (
        <table className="rc-table">
          <thead><tr><th>Student</th><th>Class</th><th>Status</th><th>Issues</th><th /></tr></thead>
          <tbody>
            {reports.map((r) => (
              <JobReportRow key={r.id} r={r} token={token} isAdmin={isAdmin} expanded={expanded} setExpanded={setExpanded} act={act} exception={exception} download={download} />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function JobReportRow({ r, token, isAdmin, expanded, setExpanded, act, exception, download }) {
  const issues = (r.validation?.issues || r.validation?.checks?.filter((c) => !c.ok) || []).slice(0, 3);
  return (
    <>
      <tr>
        <td><b>{r.student_name}</b></td>
        <td>{r.class_name || '—'}</td>
        <td><span className={`rc-badge ${r.status}`}>{r.status.replaceAll('_', ' ')}</span></td>
        <td style={{ fontSize: 12, color: '#92400e' }}>{issues.map((i) => i.message || i).join('; ')}</td>
        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
          <button type="button" className="rc-btn sm ghost" onClick={() => setExpanded(expanded === r.id ? null : r.id)}>Check</button>{' '}
          {r.has_pdf && <button type="button" className="rc-btn sm" onClick={() => viewReportFile(r.id, token).catch((e) => alert(e.message))}>View</button>}{' '}
          {r.has_docx && <button type="button" className="rc-btn sm ghost" onClick={() => download(`/report-cards/reports/${r.id}/download?format=docx`, `${r.student_name}-report.docx`)}>docx</button>}{' '}
          {r.has_pdf && <button type="button" className="rc-btn sm ghost" onClick={() => download(`/report-cards/reports/${r.id}/download?format=pdf`, `${r.student_name}-report.pdf`)}>pdf</button>}{' '}
          {isAdmin && !['approved', 'published'].includes(r.status) && (
            <button type="button" className="rc-btn sm" onClick={() => act(() => reportCardsApi.approve(r.id, token))}>Approve</button>
          )}{' '}
          {isAdmin && !['approved', 'published', 'ready'].includes(r.status) && (
            <button type="button" className="rc-btn sm warn" onClick={() => exception(r)}>Exception</button>
          )}{' '}
          {isAdmin && r.status === 'approved' && (
            <button type="button" className="rc-btn sm warn" onClick={() => act(() => reportCardsApi.publish(r.id, token))}>Publish</button>
          )}{' '}
          {isAdmin && r.status === 'published' && (
            <button type="button" className="rc-btn sm ghost" onClick={() => act(() => reportCardsApi.unpublish(r.id, token))}>Unpublish</button>
          )}{' '}
          <button type="button" className="rc-btn sm ghost" title="Regenerate after corrected marks"
            onClick={() => act(() => reportCardsApi.regenerate(r.id, token))}>↻</button>
        </td>
      </tr>
      {expanded === r.id && <ValidationRow r={r} token={token} />}
    </>
  );
}

function ValidationRow({ r, token }) {
  const [data, setData] = useState(null);
  useEffect(() => { reportCardsApi.reportData(r.id, token).then(setData).catch(() => {}); }, [r.id, token]);
  const v = data?.validation || r.validation || {};
  const checks = v.checks || [];
  return (
    <tr>
      <td colSpan={5} style={{ background: '#f8fafc' }}>
        {!checks.length ? <span className="rc-muted">{v.summary || 'No detail.'}</span> : checks.map((c, i) => (
          <div key={i} className="rc-checkline">
            <span>{c.ok ? '✅' : '❌'}</span>
            <span><b>{c.name || c.code}</b> {c.message ? `— ${c.message}` : ''}</span>
          </div>
        ))}
        {data?.data?.subjects?.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <label className="rc-lbl">Data snapshot</label>
            <table className="rc-table">
              <thead><tr><th>Subject</th><th>CAT</th><th>Exam</th><th>%</th><th>Grade</th></tr></thead>
              <tbody>
                {data.data.subjects.map((s) => (
                  <tr key={s.subject_name}>
                    <td>{s.subject_name}</td><td>{s.marks_obtained ?? '—'}</td><td>{s.exam_marks ?? '—'}</td>
                    <td>{s.percentage ?? '—'}</td><td>{s.grade ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </td>
    </tr>
  );
}
