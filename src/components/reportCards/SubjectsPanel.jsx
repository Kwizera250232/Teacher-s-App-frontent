import { useEffect, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

const LEVELS = [{ v: 'nursery', l: 'Nursery' }, { v: 'primary', l: 'Primary' }, { v: 'secondary', l: 'Secondary' }];

export default function SubjectsPanel({ token, isAdmin }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ level: 'primary', subject_name: '', max_marks: 100 });
  const [editing, setEditing] = useState(null); // {id, subject_name, max_marks, sort_order}
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    reportCardsApi.levelSubjects(token)
      .then((d) => setRows(d.subjects || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [token]);

  const add = async () => {
    if (!form.subject_name.trim()) return setError('Subject name is required.');
    if (!(Number(form.max_marks) > 0)) return setError('Maximum marks must be a positive number.');
    setBusy(true); setError(''); setMsg('');
    try {
      await reportCardsApi.saveLevelSubject(
        { level: form.level, subject_name: form.subject_name.trim(), max_marks: Number(form.max_marks) },
        token
      );
      setMsg('Subject saved.');
      setForm({ ...form, subject_name: '' });
      load();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true); setError('');
    try {
      await reportCardsApi.updateLevelSubject(editing.id, {
        subject_name: editing.subject_name,
        max_marks: Number(editing.max_marks),
        sort_order: Number(editing.sort_order) || 0,
      }, token);
      setMsg('Subject updated.');
      setEditing(null); load();
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const remove = async (r) => {
    if (!window.confirm(`Remove "${r.subject_name}" from ${r.level}?`)) return;
    try { await reportCardsApi.deleteLevelSubject(r.id, token); load(); }
    catch (e) { setError(e.message); }
  };

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-card">
        <h3>Subjects &amp; maximum marks per level</h3>
        <p className="rc-muted">
          These subject lists apply to every class at that level. Marks show as raw scores
          (<span className="rc-code">obtained / max</span>); the percentage and grade use the configured maximum.
          Classes keep any extra subjects already recorded in marks.
        </p>
        {isAdmin && (
          <div className="rc-row">
            <div className="rc-field"><label className="rc-lbl">Level</label>
              <select className="rc-sel" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {LEVELS.map((l) => <option key={l.v} value={l.v}>{l.l}</option>)}
              </select></div>
            <div className="rc-field" style={{ flex: 2 }}><label className="rc-lbl">Subject</label>
              <input className="rc-inp" value={form.subject_name} onChange={(e) => setForm({ ...form, subject_name: e.target.value })} placeholder="e.g. Mathematics" /></div>
            <div className="rc-field"><label className="rc-lbl">Max marks</label>
              <input className="rc-inp" type="number" min="1" style={{ width: 90 }} value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: e.target.value })} /></div>
            <button type="button" className="rc-btn" disabled={busy} onClick={add}>{busy ? 'Saving…' : 'Add subject'}</button>
          </div>
        )}
      </div>

      {loading ? <div className="rc-muted">Loading…</div> : LEVELS.map((lvl) => {
        const list = rows.filter((r) => r.level === lvl.v);
        return (
          <div className="rc-card" key={lvl.v}>
            <h3>{lvl.l} <span className="rc-muted" style={{ fontWeight: 400 }}>({list.length} subjects)</span></h3>
            {!list.length ? (
              <div className="rc-muted">No subjects configured — {lvl.l} classes fall back to their recorded marks and per-class subject lists (default max 100).</div>
            ) : (
              <table className="rc-table">
                <thead><tr><th style={{ width: 60 }}>#</th><th>Subject</th><th style={{ width: 110 }}>Max marks</th><th /></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      {editing?.id === r.id ? (
                        <>
                          <td><input className="rc-inp" type="number" style={{ width: 54 }} value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: e.target.value })} /></td>
                          <td><input className="rc-inp" value={editing.subject_name} onChange={(e) => setEditing({ ...editing, subject_name: e.target.value })} /></td>
                          <td><input className="rc-inp" type="number" min="1" style={{ width: 80 }} value={editing.max_marks} onChange={(e) => setEditing({ ...editing, max_marks: e.target.value })} /></td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button type="button" className="rc-btn sm" disabled={busy} onClick={saveEdit}>Save</button>{' '}
                            <button type="button" className="rc-btn sm ghost" onClick={() => setEditing(null)}>Cancel</button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="rc-muted">{r.sort_order + 1}</td>
                          <td><b>{r.subject_name}</b></td>
                          <td>{r.max_marks}</td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {isAdmin && <>
                              <button type="button" className="rc-btn sm ghost" onClick={() => setEditing({ id: r.id, subject_name: r.subject_name, max_marks: r.max_marks, sort_order: r.sort_order })}>Edit</button>{' '}
                              <button type="button" className="rc-btn sm danger" onClick={() => remove(r)}>Delete</button>
                            </>}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </div>
  );
}
