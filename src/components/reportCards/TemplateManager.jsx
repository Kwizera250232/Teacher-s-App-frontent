import { useEffect, useRef, useState } from 'react';
import { reportCardsApi, downloadReportFile } from '../../api/reportCards';
import MappingEditor from './MappingEditor';

const TYPES = [{ v: 'all', l: 'All reports (mid-term, end-term, annual)' }, { v: 'mid_term', l: 'Mid-Term' }, { v: 'end_term', l: 'End-of-Term' }, { v: 'yearly', l: 'Annual' }];
const LEVELS = [{ v: 'nursery', l: 'Nursery' }, { v: 'primary', l: 'Primary' }, { v: 'secondary', l: 'Secondary' }];
const typeLabel = (t) => TYPES.find((x) => x.v === t)?.l || t;
const levelLabel = (v) => LEVELS.find((x) => x.v === String(v || '').toLowerCase())?.l || v;

export default function TemplateManager({ token, isAdmin }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [detail, setDetail] = useState(null);      // {template, versions}
  const [mapping, setMapping] = useState(null);    // {templateId, versionId}
  const [form, setForm] = useState({ name: '', report_type: 'mid_term', division: 'primary' });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const backFileRef = useRef(null);

  const load = () => {
    setLoading(true);
    reportCardsApi.templates(token)
      .then((d) => setTemplates(d.templates || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [token]);

  const openDetail = async (t) => {
    try {
      const d = await reportCardsApi.template(t.id, token);
      setDetail(d);
    } catch (e) { setError(e.message); }
  };

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return setError('Choose the front-page .docx file first.');
    if (!form.division) return setError('Choose the school level (Nursery / Primary / Secondary).');
    setBusy(true); setError(''); setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const back = backFileRef.current?.files?.[0];
      if (back) fd.append('file_back', back);
      fd.append('name', form.name || file.name.replace(/\.docx$/i, ''));
      fd.append('report_type', form.report_type);
      fd.append('division', form.division);
      const r = await reportCardsApi.uploadTemplate(fd, token);
      setMsg(`Template uploaded — ${r.analysis?.placeholders?.length || 0} placeholders, ${(r.analysis?.tables || []).length} table(s) detected.`);
      if (r.analysis?.warnings?.length) setMsg((m) => `${m} Warnings: ${r.analysis.warnings.join(' | ')}`);
      fileRef.current.value = '';
      if (backFileRef.current) backFileRef.current.value = '';
      setForm({ name: '', report_type: 'mid_term', division: 'primary' });
      load();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const uploadVersion = async (templateId, file) => {
    if (!file) return;
    setBusy(true); setError(''); setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      await reportCardsApi.uploadVersion(templateId, fd, token);
      setMsg('New version uploaded.');
      await openDetail(templates.find((t) => t.id === templateId));
      load();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const activate = async (templateId, versionId) => {
    try {
      await reportCardsApi.activateVersion(templateId, versionId, token);
      setMsg('Version activated.');
      await openDetail(detail?.template || { id: templateId });
      load();
    } catch (e) { setError(e.message); }
  };

  const toggleActive = async (t) => {
    try {
      await reportCardsApi.updateTemplate(t.id, { is_active: !t.is_active }, token);
      load();
    } catch (e) { setError(e.message); }
  };

  const useForAll = async (t) => {
    if (!window.confirm(`Use "${t.name}" for mid-term, end-term and annual reports?\n\nOther active ${t.division ? levelLabel(t.division) : ''} cards will be deactivated (not deleted).`)) return;
    setError(''); setMsg('');
    try {
      await reportCardsApi.updateTemplate(t.id, { report_type: 'all', is_active: true }, token);
      setMsg(`"${t.name}" is now used for all reports.`);
      load();
    } catch (e) { setError(e.message); }
  };

  const remove = async (t) => {
    if (!window.confirm(`Delete "${t.name}" (${typeLabel(t.report_type)}) and all its versions? This cannot be undone.`)) return;
    setError(''); setMsg('');
    try {
      await reportCardsApi.deleteTemplate(t.id, token);
      setMsg(`"${t.name}" was deleted.`);
      setDetail(null); load();
    } catch (e) { setError(e.message); }
  };

  const downloadVersion = async (t, v, part) => {
    try {
      const q = part ? `?part=${part}` : '';
      const names = String(v.file_name || `template-v${v.version}.docx`).split(' + ');
      const fname = part === 'back' && names[1] ? names[1] : names[0];
      await downloadReportFile(`/report-cards/templates/${t.id}/versions/${v.id}/download${q}`, fname, token);
    } catch (e) { setError(e.message); }
  };

  const reanalyze = async (t, v) => {
    try {
      const d = await reportCardsApi.analyzeVersion(t.id, v.id, token);
      setMsg(`Re-analysed: ${d.analysis?.placeholders?.length || 0} placeholders found.`);
      await openDetail(detail?.template || t);
    } catch (e) { setError(e.message); }
  };

  if (mapping) {
    return (
      <MappingEditor
        token={token}
        templateId={mapping.templateId}
        versionId={mapping.versionId}
        templateName={mapping.name}
        onClose={() => { setMapping(null); load(); }}
      />
    );
  }

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox" style={{ whiteSpace: 'pre-wrap' }}>{msg}</div>}

      {isAdmin && (
        <div className="rc-card">
          <h3>Upload a Word template (.docx)</h3>
          <p className="rc-muted">
            Use the school's existing report card. For best results add placeholders like
            <span className="rc-code">{'{{student_name}}'}</span>, <span className="rc-code">{'{{overall_average}}'}</span>,
            and a subjects loop <span className="rc-code">{'{{#subjects}}'}…{'{{/subjects}}'}</span> inside a table row.
          </p>
          <div className="rc-row">
            <div className="rc-field" style={{ flex: 2 }}><label className="rc-lbl">Template name</label>
              <input className="rc-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. P6 Mid-Term Card" /></div>
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Report type</label>
              <select className="rc-sel" value={form.report_type} onChange={(e) => setForm({ ...form, report_type: e.target.value })}>
                {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select></div>
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Level *</label>
              <select className="rc-sel" value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })}>
                {LEVELS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select></div>
          </div>
          <div className="rc-row">
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Front page (.docx) *</label>
              <input ref={fileRef} type="file" accept=".docx" className="rc-inp" /></div>
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Back page (.docx, optional)</label>
              <input ref={backFileRef} type="file" accept=".docx" className="rc-inp" /></div>
            <button type="button" className="rc-btn" disabled={busy} onClick={upload}>{busy ? 'Uploading…' : 'Upload'}</button>
          </div>
          <p className="rc-muted" style={{ marginTop: 6 }}>
            Classes pick the template matching their level (Nursery / Primary / Secondary) automatically.
            "All reports" uses this one card for every report and deactivates the level's other cards.
            A back page is appended after a page break — upload the same file in both slots if the card already contains both pages.
          </p>
        </div>
      )}

      <div className="rc-card">
        <h3>School templates</h3>
        {loading ? <div className="rc-muted">Loading…</div> : !templates.length ? (
          <div className="rc-muted">No templates yet{isAdmin ? ' — upload the first .docx above.' : ' — ask the head teacher to upload one.'}</div>
        ) : (
          <table className="rc-table">
            <thead><tr><th>Name</th><th>Type</th><th>Level</th><th>Active version</th><th>Status</th><th /></tr></thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id}>
                  <td><b>{t.name}</b></td>
                  <td>{typeLabel(t.report_type)}</td>
                  <td>{t.division ? levelLabel(t.division) : '—'}</td>
                  <td>{t.active_version ? `v${t.active_version} (${t.active_file || 'docx'})` : <span className="rc-muted">none</span>}</td>
                  <td><span className={`rc-badge ${t.is_active ? 'ready' : 'failed'}`}>{t.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="rc-btn sm ghost" onClick={() => openDetail(t)}>Versions</button>{' '}
                    {t.active_version_id && <button type="button" className="rc-btn sm ghost" onClick={() => setMapping({ templateId: t.id, versionId: t.active_version_id, name: t.name })}>Map fields</button>}{' '}
                    {isAdmin && <button type="button" className="rc-btn sm ghost" onClick={() => toggleActive(t)}>{t.is_active ? 'Deactivate' : 'Activate'}</button>}{' '}
                    {isAdmin && !(t.report_type === 'all' && t.is_active) && <button type="button" className="rc-btn sm" onClick={() => useForAll(t)}>Use for all reports</button>}{' '}
                    {isAdmin && <button type="button" className="rc-btn danger sm" onClick={() => remove(t)}>Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detail && (
        <div className="rc-card">
          <h3>Versions — {detail.template.name}</h3>
          <table className="rc-table">
            <thead><tr><th>v</th><th>File</th><th>Uploaded</th><th>Placeholders</th><th>Status</th><th /></tr></thead>
            <tbody>
              {detail.versions.map((v) => (
                <tr key={v.id}>
                  <td>v{v.version}</td>
                  <td>{v.file_name || '—'}</td>
                  <td>{new Date(v.created_at).toLocaleDateString()}</td>
                  <td>{v.analysis?.placeholders?.length ?? '—'}</td>
                  <td>{v.is_active ? <span className="rc-badge ready">Active</span> : <span className="rc-badge pending">v{v.version}</span>}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {!v.is_active && isAdmin && <button type="button" className="rc-btn sm" onClick={() => activate(detail.template.id, v.id)}>Activate</button>}{' '}
                    <button type="button" className="rc-btn sm ghost" onClick={() => setMapping({ templateId: detail.template.id, versionId: v.id, name: `${detail.template.name} v${v.version}` })}>Map</button>{' '}
                    <button type="button" className="rc-btn sm ghost" onClick={() => downloadVersion(detail.template, v)}>{v.has_back ? 'Front' : 'Download'}</button>{' '}
                    {v.has_back && <button type="button" className="rc-btn sm ghost" onClick={() => downloadVersion(detail.template, v, 'back')}>Back</button>}{' '}
                    {isAdmin && <button type="button" className="rc-btn sm ghost" onClick={() => reanalyze(detail.template, v)}>Re-analyse</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isAdmin && (
            <div className="rc-row" style={{ marginTop: 10 }}>
              <input type="file" accept=".docx" className="rc-inp" style={{ flex: 2 }} onChange={(e) => uploadVersion(detail.template.id, e.target.files?.[0])} />
              <button type="button" className="rc-btn danger sm" onClick={() => remove(detail.template)}>Delete template</button>
            </div>
          )}
          {detail.versions.map((v) => v.analysis?.warnings?.length ? (
            <div key={v.id} className="rc-warnbox" style={{ marginTop: 10 }}>v{v.version}: {v.analysis.warnings.join(' | ')}</div>
          ) : null)}
        </div>
      )}
    </div>
  );
}
