import { useEffect, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

/** Per-school grading & calculation rules. */
export default function GradingConfig({ token }) {
  const [cfg, setCfg] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    reportCardsApi.gradingConfig(token).then((d) => setCfg(d.config)).catch((e) => setError(e.message));
  }, [token]);

  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v }));
  const num = (v) => (v === '' ? null : Number(v));

  const setGrade = (i, k, v) => setCfg((c) => ({
    ...c, grades: c.grades.map((g, j) => (j === i ? { ...g, [k]: k === 'min' ? Number(v) : v } : g)),
  }));

  const save = async () => {
    setBusy(true); setError(''); setMsg('');
    try {
      const d = await reportCardsApi.saveGradingConfig(cfg, token);
      setCfg(d.config); setMsg('Grading configuration saved.');
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  if (!cfg) return <div className="rc-card rc-muted">{error || 'Loading…'}</div>;

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-grid">
        <div className="rc-card">
          <h3>Marks & rounding</h3>
          <div className="rc-field"><label className="rc-lbl">Maximum marks (per subject)</label>
            <input className="rc-inp" type="number" value={cfg.max_marks} onChange={(e) => set('max_marks', num(e.target.value))} /></div>
          <div className="rc-field"><label className="rc-lbl">Pass mark (%)</label>
            <input className="rc-inp" type="number" value={cfg.pass_mark} onChange={(e) => set('pass_mark', num(e.target.value))} /></div>
          <div className="rc-field"><label className="rc-lbl">Decimals (rounding)</label>
            <input className="rc-inp" type="number" min="0" max="3" value={cfg.decimals} onChange={(e) => set('decimals', num(e.target.value))} /></div>
          <div className="rc-field"><label className="rc-lbl">Promotion: minimum annual average (%) — leave empty to disable</label>
            <input className="rc-inp" type="number" value={cfg.promotion_min_average ?? ''} onChange={(e) => set('promotion_min_average', e.target.value === '' ? null : num(e.target.value))} /></div>
          <label className="rc-checkline"><input type="checkbox" checked={Boolean(cfg.show_position)} onChange={(e) => set('show_position', e.target.checked)} />
            Show class position/rank on reports</label>
        </div>

        <div className="rc-card">
          <h3>End-of-term weighting</h3>
          <p className="rc-muted">Subject % = (CAT average × CAT weight + exam × exam weight) ÷ total weight.</p>
          <div className="rc-row">
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">CAT weight</label>
              <input className="rc-inp" type="number" min="0" value={cfg.cat_weight} onChange={(e) => set('cat_weight', num(e.target.value))} /></div>
            <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Exam weight</label>
              <input className="rc-inp" type="number" min="0" value={cfg.exam_weight} onChange={(e) => set('exam_weight', num(e.target.value))} /></div>
          </div>
        </div>

        <div className="rc-card">
          <h3>Annual calculation</h3>
          <div className="rc-field"><label className="rc-lbl">Terms per academic year</label>
            <input className="rc-inp" type="number" min="1" max="4" value={cfg.terms_per_year}
              onChange={(e) => {
                const n = Math.max(1, Math.min(4, num(e.target.value) || 3));
                const w = Array.from({ length: n }, (_, i) => cfg.term_weights?.[i] ?? 1);
                setCfg((c) => ({ ...c, terms_per_year: n, term_weights: w }));
              }} /></div>
          <label className="rc-lbl">Term weights (annual average = weighted mean of term averages)</label>
          <div className="rc-row">
            {(cfg.term_weights || []).map((w, i) => (
              <div className="rc-field" key={i} style={{ width: 90 }}>
                <label className="rc-lbl">Term {['I', 'II', 'III', 'IV'][i]}</label>
                <input className="rc-inp" type="number" min="0" value={w}
                  onChange={(e) => setCfg((c) => ({ ...c, term_weights: c.term_weights.map((x, j) => (j === i ? num(e.target.value) : x)) }))} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rc-card">
        <h3>Grade boundaries</h3>
        <table className="rc-table">
          <thead><tr><th>Grade</th><th>From %</th><th>Description</th><th /></tr></thead>
          <tbody>
            {(cfg.grades || []).map((g, i) => (
              <tr key={i}>
                <td><input className="rc-inp" style={{ width: 70 }} value={g.grade} onChange={(e) => setGrade(i, 'grade', e.target.value)} /></td>
                <td><input className="rc-inp" type="number" style={{ width: 90 }} value={g.min} onChange={(e) => setGrade(i, 'min', e.target.value)} /></td>
                <td><input className="rc-inp" value={g.label || ''} onChange={(e) => setGrade(i, 'label', e.target.value)} /></td>
                <td><button type="button" className="rc-btn sm danger" onClick={() => setCfg((c) => ({ ...c, grades: c.grades.filter((_, j) => j !== i) }))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="rc-btn sm ghost" style={{ marginTop: 8 }}
          onClick={() => setCfg((c) => ({ ...c, grades: [...c.grades, { grade: 'F', min: 0, label: '' }] }))}>+ Add grade</button>
      </div>

      <div className="rc-card">
        <h3>Competency levels</h3>
        <div className="rc-muted" style={{ marginBottom: 8 }}>Used for conduct / competency cells where the template asks for them.</div>
        {(cfg.competencies || []).map((c2, i) => (
          <div className="rc-row" key={i} style={{ marginBottom: 6 }}>
            <input className="rc-inp" type="number" style={{ width: 80 }} value={c2.level}
              onChange={(e) => setCfg((c) => ({ ...c, competencies: c.competencies.map((x, j) => (j === i ? { ...x, level: num(e.target.value) } : x)) }))} />
            <input className="rc-inp" style={{ flex: 1 }} value={c2.label}
              onChange={(e) => setCfg((c) => ({ ...c, competencies: c.competencies.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} />
            <button type="button" className="rc-btn sm danger" onClick={() => setCfg((c) => ({ ...c, competencies: c.competencies.filter((_, j) => j !== i) }))}>✕</button>
          </div>
        ))}
        <button type="button" className="rc-btn sm ghost" onClick={() => setCfg((c) => ({ ...c, competencies: [...(c.competencies || []), { level: 0, label: '' }] }))}>+ Add level</button>
      </div>

      <button type="button" className="rc-btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save configuration'}</button>
    </div>
  );
}
