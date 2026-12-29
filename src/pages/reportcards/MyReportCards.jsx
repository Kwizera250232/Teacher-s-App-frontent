import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { reportCardsApi, downloadReportFile, viewReportFile } from '../../api/reportCards';
import './ReportCards.css';

const typeLabel = (t) => ({ mid_term: 'Mid-Term', end_term: 'End-of-Term', yearly: 'Annual' }[t] || t);

function ReportRow({ r, token, onError }) {
  const dl = async (format) => {
    try { await downloadReportFile(`/report-cards/reports/${r.id}/download?format=${format}`, `report-${r.period_name}.${format}`, token); }
    catch (e) { onError(e.message); }
  };
  return (
    <tr>
      <td><b>{r.period_name}</b><div className="ctx" style={{ fontSize: 11, color: '#94a3b8' }}>{r.academic_year}{r.class_name ? ` · ${r.class_name}` : ''}</div></td>
      <td>{typeLabel(r.report_type)}</td>
      <td>{r.overall_average != null ? `${r.overall_average}%` : '—'}{r.overall_grade ? ` (${r.overall_grade})` : ''}</td>
      <td>{r.published_at ? new Date(r.published_at).toLocaleDateString() : '—'}</td>
      <td style={{ textAlign: 'right' }}>
        {r.has_pdf && <button type="button" className="rc-btn sm" onClick={() => viewReportFile(r.id, token).catch((e) => onError(e.message))}>View</button>}{' '}
        <button type="button" className="rc-btn sm ghost" onClick={() => dl('docx')}>DOCX</button>{' '}
        {r.has_pdf && <button type="button" className="rc-btn sm ghost" onClick={() => dl('pdf')}>PDF</button>}
      </td>
    </tr>
  );
}

function ReportsTable({ reports, token, onError }) {
  if (!reports.length) return <div className="rc-muted">No published report cards yet.</div>;
  return (
    <table className="rc-table">
      <thead><tr><th>Period</th><th>Type</th><th>Average</th><th>Published</th><th /></tr></thead>
      <tbody>
        {reports.map((r) => <ReportRow key={r.id} r={r} token={token} onError={onError} />)}
      </tbody>
    </table>
  );
}

/** Student's own published reports + parent's linked children reports. */
export default function MyReportCards() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [children, setChildren] = useState(null); // parent mode
  const [childReports, setChildReports] = useState({});
  const [openChild, setOpenChild] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'student') {
      reportCardsApi.myReports(token).then((d) => setReports(d.reports || [])).catch((e) => setError(e.message));
    } else if (user?.role === 'parent') {
      reportCardsApi.children(token).then((d) => setChildren(d.children || [])).catch((e) => setError(e.message));
    }
  }, [user, token]);

  const openChildReports = async (child) => {
    if (openChild === child.id) return setOpenChild(null);
    setOpenChild(child.id);
    if (!childReports[child.id]) {
      try {
        const d = await reportCardsApi.childReports(child.id, token);
        setChildReports((m) => ({ ...m, [child.id]: d.reports || [] }));
      } catch (e) { setError(e.message); }
    }
  };

  return (
    <div className="rc-wrap">
      <div className="rc-head">
        <button type="button" className="rc-back" onClick={() => navigate(-1)}>← Back</button>
        <h1>📋 My Report Cards</h1>
      </div>
      {error && <div className="rc-errbox">{error}</div>}

      {user?.role === 'student' && (
        <div className="rc-card">
          <h3>Published report cards</h3>
          <ReportsTable reports={reports} token={token} onError={setError} />
        </div>
      )}

      {user?.role === 'parent' && (
        <div className="rc-card">
          <h3>My children</h3>
          {children === null ? <div className="rc-muted">Loading…</div>
            : !children.length ? <div className="rc-muted">No linked children found.</div>
            : children.map((c) => (
              <div key={c.id} style={{ marginBottom: 8 }}>
                <div className="rc-map-row" style={{ cursor: 'pointer' }} onClick={() => openChildReports(c)}>
                  <div className="name">{c.name} <div className="ctx">{c.report_count != null ? `${c.report_count} report(s)` : ''}</div></div>
                  <span>{openChild === c.id ? '▾' : '▸'}</span>
                </div>
                {openChild === c.id && (
                  <div style={{ padding: '8px 4px' }}>
                    <ReportsTable reports={childReports[c.id] || []} token={token} onError={setError} />
                  </div>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
