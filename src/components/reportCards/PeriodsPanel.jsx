import { useEffect, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

const TYPES = [{ v: 'mid_term', l: 'Mid-Term' }, { v: 'end_term', l: 'End-of-Term' }, { v: 'yearly', l: 'Annual' }];
const TERMS = [{ v: 1, l: 'Term I' }, { v: 2, l: 'Term II' }, { v: 3, l: 'Term III' }];
const typeLabel = (t) => TYPES.find((x) => x.v === t)?.l || t;

const EMPTY = { name: '', academic_year: '', term: 1, report_type: 'mid_term', ordinal: 1, is_active: true };

export default function PeriodsPanel({ token }) {
  const [periods, setPeriods] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => reportCardsApi.periods(token).then((d) => setPeriods(d.periods || [])).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [token]);

  const save = async () => {
    if (!form.name || !form.academic_year) return setError('Name and academic year are required.');
    setBusy(true); setError(''); setMsg('');
    try {
      if (editing) await reportCardsApi.updatePeriod(editing, form, token);
      else await reportCardsApi.savePeriod(form, token);
      setMsg(editing ? 'Period updated.' : 'Period created.');
      setForm(EMPTY); setEditing(null); load();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const toggle = async (p) => {
    try { await reportCardsApi.updatePeriod(p.id, { is_active: !p.is_active }, token); load(); }
    catch (e) { setError(e.message); }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete period "${p.name}"?`)) return;
    try { await reportCardsApi.deletePeriod(p.id, token); load(); }
    catch (e) { setError(e.message); }
  };

  const edit = (p) => {
    setEditing(p.id);
    setForm({ name: p.name, academic_year: p.academic_year, term: p.term, report_type: p.report_type, ordinal: p.ordinal || 1, is_active: p.is_active });
  };

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-card">
        <h3>{editing ? 'Edit reporting period' : 'New reporting period'}</h3>
        <div className="rc-row">
          <div className="rc-field" style={{ flex: 2 }}><label className="rc-lbl">Name</label>
            <input className="rc-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Term II End-of-Term 2026" /></div>
          <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Academic year</label>
            <input className="rc-inp" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} placeholder="2025-2026" /></div>
          <div className="rc-field"><label className="rc-lbl">Term</label>
            <select className="rc-sel" value={form.term} onChange={(e) => setForm({ ...form, term: Number(e.target.value) })}>
              {TERMS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
            </select></div>
          <div className="rc-field"><label className="rc-lbl">Report type</label>
            <select className="rc-sel" value={form.report_type} onChange={(e) => setForm({ ...form, report_type: e.target.value })}>
              {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
            </select></div>
          <div className="rc-field"><label className="rc-lbl">Order</label>
            <input className="rc-inp" type="number" style={{ width: 70 }} value={form.ordinal} onChange={(e) => setForm({ ...form, ordinal: Number(e.target.value) })} /></div>
        </div>
        <div className="rc-row">
          <button type="button" className="rc-btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : editing ? 'Update' : 'Create period'}</button>
          {editing && <button type="button" className="rc-btn ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancel</button>}
        </div>
      </div>

      <div className="rc-card">
        <h3>Reporting periods</h3>
        {!periods.length ? <div className="rc-muted">No periods yet. Periods tell the generator which term's marks to use.</div> : (
          <table className="rc-table">
            <thead><tr><th>Name</th><th>Year</th><th>Term</th><th>Type</th><th>Status</th><th /></tr></thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.name}</b></td>
                  <td>{p.academic_year}</td>
                  <td>{TERMS.find((t) => t.v === p.term)?.l || p.term}</td>
                  <td>{typeLabel(p.report_type)}</td>
                  <td><span className={`rc-badge ${p.is_active ? 'ready' : 'failed'}`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button type="button" className="rc-btn sm ghost" onClick={() => edit(p)}>Edit</button>{' '}
                    <button type="button" className="rc-btn sm ghost" onClick={() => toggle(p)}>{p.is_active ? 'Deactivate' : 'Activate'}</button>{' '}
                    <button type="button" className="rc-btn sm danger" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
