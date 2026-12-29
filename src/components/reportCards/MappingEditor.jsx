import { useEffect, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

const ctxLabel = (m) => {
  if (m.context === 'loop') return 'section loop';
  if ((m.context || '').startsWith('loop_field:')) return `inside ${m.context.slice(11)} loop`;
  if ((m.context || '').startsWith('table:')) return 'table column';
  if (m.context === 'paragraph') return 'label field';
  return 'placeholder';
};

/** Two-column template mapping: left = document fields, right = UCLASS fields. */
export default function MappingEditor({ token, templateId, versionId, templateName, onClose }) {
  const [mappings, setMappings] = useState([]);
  const [fields, setFields] = useState({ scalars: [], subjects: [], terms: [] });
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([
      reportCardsApi.mappings(templateId, versionId, token),
      reportCardsApi.fields(token),
    ]).then(([m, f]) => {
      setMappings(m.mappings || []);
      setAnalysis(m.analysis || null);
      setFields(f);
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [templateId, versionId, token]);

  const allFields = [
    { group: 'Report fields', items: fields.scalars },
    { group: 'Subject row fields (inside {{#subjects}} loop or marks table)', items: fields.subjects },
    { group: 'Term columns (annual)', items: fields.terms },
    { group: 'Loops', items: [{ key: 'subjects', label: 'Subjects (repeat rows)' }, { key: 'terms', label: 'Terms (repeat rows)' }] },
  ];

  const set = (i, patch) => setMappings((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  const save = async () => {
    setBusy(true); setError(''); setMsg('');
    try {
      await reportCardsApi.saveMappings(templateId, versionId, mappings.map((m) => ({
        doc_field: m.doc_field, uclass_field: m.uclass_field, context: m.context,
        confirmed: Boolean(m.confirmed && m.uclass_field), column_index: m.column_index,
      })), token);
      setMsg('Mappings saved.');
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const unconfirmed = mappings.filter((m) => !m.confirmed && m.uclass_field).length;
  const unmapped = mappings.filter((m) => !m.uclass_field).length;

  return (
    <div>
      <div className="rc-head">
        <button type="button" className="rc-back" onClick={onClose}>← Templates</button>
        <h3 style={{ margin: 0 }}>Field mapping — {templateName}</h3>
      </div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      {analysis?.warnings?.length > 0 && (
        <div className="rc-warnbox">{analysis.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}</div>
      )}

      {loading ? <div className="rc-muted">Loading…</div> : (
        <>
          <div className="rc-row" style={{ marginBottom: 12 }}>
            <span className="rc-muted">
              {mappings.length} detected — {unconfirmed} suggested (confirm to use), {unmapped} unmapped.
            </span>
            <span style={{ flex: 1 }} />
            <button type="button" className="rc-btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save mappings'}</button>
          </div>

          <div className="rc-map-grid">
            <div className="rc-card">
              <h3>Document fields (detected)</h3>
              <div className="rc-muted" style={{ marginBottom: 8 }}>
                {'{{placeholder}}'} names, label fields and table columns found in the uploaded Word file.
              </div>
              {mappings.map((m, i) => (
                <div key={m.doc_field} className="rc-map-row">
                  <div className="name">
                    {m.context === 'loop' || (m.context || '').startsWith('table') ? m.doc_field : `{{${m.doc_field}}}`}
                    <div className="ctx">{ctxLabel(m)}{m.confidence ? ` · ${(m.confidence * 100) | 0}% sure` : ''}</div>
                  </div>
                  <span className={`rc-conf ${m.confirmed ? 'ok' : m.uclass_field ? 'maybe' : 'none'}`}>
                    {m.confirmed ? 'confirmed' : m.uclass_field ? 'suggested' : 'unmapped'}
                  </span>
                </div>
              ))}
              {!mappings.length && <div className="rc-muted">Nothing detected in this template.</div>}
            </div>

            <div className="rc-card">
              <h3>UCLASS data fields</h3>
              <div className="rc-muted" style={{ marginBottom: 8 }}>Choose what each document field is filled with, then tick ✓ to confirm.</div>
              {mappings.map((m, i) => (
                <div key={`f-${m.doc_field}`} className="rc-map-row">
                  <select className="rc-sel" value={m.uclass_field || ''}
                    onChange={(e) => set(i, { uclass_field: e.target.value || null, confirmed: false })}>
                    <option value="">— not mapped —</option>
                    {allFields.map((g) => (
                      <optgroup key={g.group} label={g.group}>
                        {g.items.map((f) => <option key={f.key} value={f.key}>{f.label} ({f.key})</option>)}
                      </optgroup>
                    ))}
                  </select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#166534', whiteSpace: 'nowrap' }}>
                    <input type="checkbox" checked={Boolean(m.confirmed && m.uclass_field)} disabled={!m.uclass_field}
                      onChange={(e) => set(i, { confirmed: e.target.checked })} /> ✓
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="rc-card">
            <h3>Placeholder cheat sheet</h3>
            <div className="rc-muted" style={{ lineHeight: 1.8 }}>
              Scalars: <span className="rc-code">{'{{student_name}}'}</span> <span className="rc-code">{'{{class_name}}'}</span> <span className="rc-code">{'{{academic_year}}'}</span> <span className="rc-code">{'{{term_name}}'}</span> <span className="rc-code">{'{{overall_average}}'}</span> <span className="rc-code">{'{{overall_grade}}'}</span> <span className="rc-code">{'{{class_teacher_comment}}'}</span> <span className="rc-code">{'{{head_teacher_comment}}'}</span><br />
              Subjects loop (in a table row): <span className="rc-code">{'{{#subjects}} {{subject_name}} | {{marks_obtained}} | {{exam_marks}} | {{percentage}} | {{grade}} {{/subjects}}'}</span><br />
              Optional section: <span className="rc-code">{'{{#has_position}}Position: {{class_position}} of {{class_size}}{{/has_position}}'}</span><br />
              Both <span className="rc-code">{'{{#subjects}}'}</span> and <span className="rc-code">{'{{#each subjects}}'}</span> work.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
