import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { reportCardsApi } from '../../api/reportCards';
import { subscriptionApi } from '../../api/subscription';
import SubscriptionCard from '../../components/SubscriptionCard';
import TemplateManager from '../../components/reportCards/TemplateManager';
import PeriodsPanel from '../../components/reportCards/PeriodsPanel';
import SchoolDetailsPanel from '../../components/reportCards/SchoolDetailsPanel';
import GeneratePanel from '../../components/reportCards/GeneratePanel';
import JobsPanel from '../../components/reportCards/JobsPanel';
import ReviewPanel from '../../components/reportCards/ReviewPanel';
import './ReportCards.css';

const TYPE_LABELS = { mid_term: 'Mid-Term', end_term: 'End-of-Term', yearly: 'Annual' };

export default function ReportCardManager() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'head_teacher' || user?.role === 'admin';
  const [tab, setTab] = useState('approvals');
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [subscription, setSubscription] = useState(undefined);

  useEffect(() => {
    if (!token || user?.role === 'admin') return;
    subscriptionApi.status(token).then(setSubscription).catch(() => setSubscription(null));
  }, [token]);

  const loadStats = () => {
    reportCardsApi.dashboard(token).then(setStats).catch((e) => setError(e.message));
  };
  useEffect(() => { loadStats(); }, [token]);

  const tabs = useMemo(() => ([
    { id: 'approvals', label: 'Approvals' },
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'templates', label: 'Templates' },
    ...(isAdmin ? [{ id: 'details', label: 'School details' }, { id: 'periods', label: 'Periods' }] : []),
    { id: 'generate', label: 'Generate' },
    { id: 'jobs', label: 'Reports & Jobs' },
  ]), [isAdmin]);

  return (
    <div className="rc-wrap">
      <div className="rc-head">
        <button type="button" className="rc-back" onClick={() => navigate(-1)}>← Back</button>
        <h1>Report Cards &amp; Approvals</h1>
        <span className="rc-muted">Review, approve, and publish termly report cards across all classes</span>
      </div>

      {error && <div className="rc-errbox">{error}</div>}

      {subscription != null && subscription.active === false ? (
        <SubscriptionCard
          subscription={subscription}
          token={token}
          feature="Report Cards"
          onActivated={(sub) => setSubscription(sub)}
        />
      ) : (
      <>
      <div className="rc-tabs">
        {tabs.map((t) => (
          <button key={t.id} type="button" className={`rc-tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'approvals' && <ReviewPanel token={token} isAdmin={isAdmin} onGenerate={() => setTab('generate')} />}

      {tab === 'dashboard' && (
        <>
          <div className="rc-grid">
            <div className="rc-stat"><div className="n">{stats?.students ?? '—'}</div><div className="l">Students</div></div>
            <div className="rc-stat"><div className="n">{stats?.generated ?? '—'}</div><div className="l">Reports generated</div></div>
            <div className="rc-stat"><div className="n">{stats?.awaiting ?? '—'}</div><div className="l">Awaiting approval</div></div>
            <div className="rc-stat"><div className="n">{stats?.published ?? '—'}</div><div className="l">Published</div></div>
            <div className="rc-stat"><div className="n">{stats?.errors ?? '—'}</div><div className="l">With errors / missing data</div></div>
          </div>
          {stats && !stats.pdf_available && (
            <div className="rc-warnbox" style={{ marginTop: 14 }}>
              PDF conversion is not available on this server (LibreOffice not installed).
              Reports are generated as .docx — install <b>soffice</b> on the server to also produce PDFs.
            </div>
          )}
          <div className="rc-card" style={{ marginTop: 14 }}>
            <h3>How it works</h3>
            <div className="rc-muted" style={{ lineHeight: 1.7 }}>
              1. Head teacher uploads the school's own Word (.docx) report card in <b>Templates</b> — one per report type
              (Mid-Term / End-of-Term / Annual).<br />
              2. Check the auto-detected <b>field mappings</b> and confirm them.<br />
              3. Create a <b>Period</b> (academic year + term).<br />
              4. Teachers add remarks/attendance, then <b>Generate</b> reports for a class or the whole school.<br />
              5. Review flagged reports, approve, then <b>publish</b> — students & parents can then download them.
            </div>
          </div>
        </>
      )}

      {tab === 'templates' && <TemplateManager token={token} isAdmin={isAdmin} />}

      {tab === 'details' && isAdmin && <SchoolDetailsPanel token={token} />}
      {tab === 'periods' && isAdmin && <PeriodsPanel token={token} />}
      {tab === 'generate' && <GeneratePanel token={token} isAdmin={isAdmin} onDone={() => { setTab('jobs'); loadStats(); }} />}
      {tab === 'jobs' && <JobsPanel token={token} isAdmin={isAdmin} onChanged={loadStats} />}
      </>
      )}
    </div>
  );
}

export { TYPE_LABELS };
