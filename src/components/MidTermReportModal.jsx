import { useEffect, useState } from 'react';
import { API_BASE } from '../api';
import { previewReportCard } from '../api/reportCards';

const TERMS = ['I', 'II', 'III'];
const inp = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' };
const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };

export default function MidTermReportModal({ classId, token, student, onClose, onError }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [defaults, setDefaults] = useState({});
  const [scores, setScores] = useState([]);
  const [form, setForm] = useState({ school_name: '', district: '', level: 'Primary', academic_year: '', term: 'I', subjects: [], logo: null, authority_email: '' });
  const [comment, setComment] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [dragIdx, setDragIdx] = useState(null);
  const [previewHtml, setPreviewHtml] = useState(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailDone, setEmailDone] = useState('');
  const [folderUrl, setFolderUrl] = useState('');
  const [roster, setRoster] = useState([]);
  const [selectedIds, setSelectedIds] = useState(null); // null = all
  const [showStudents, setShowStudents] = useState(false);
  const [emails, setEmails] = useState([]); // multiple report recipients
  const [emailDraft, setEmailDraft] = useState('');

  const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const addEmail = () => {
    const v = emailDraft.trim().toLowerCase();
    if (!v) return;
    if (!EMAIL_RX.test(v)) { onError?.('Type a valid email, then press Enter to add it.'); return; }
    setEmails((l) => (l.includes(v) ? l : [...l, v]));
    setEmailDraft('');
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/catmarks/${classId}/midterm-report/prefill?student_id=${student.studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to load');
        if (!alive) return;
        setDefaults(d.defaults || {});
        setScores(d.scores || []);
        setRoster(d.roster || []);
        setForm({
          school_name: d.school_name || '', district: d.district || '', level: d.level || 'Primary',
          academic_year: d.academic_year || '', term: d.term || 'I', subjects: d.subjects || [], logo: d.logo || null,
          authority_email: d.authority_email || '',
        });
        setEmails(String(d.authority_email || '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => EMAIL_RX.test(e)));
      } catch (e) {
        onError?.(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [classId, student.studentId, token]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  // canonical subject key — mirrors backend: variants map to the report's short name
  const canon = (s) => {
    const k = norm(s);
    if (k === 'ssr' || k === 'sst' || k === 'srs' || k.startsWith('socialandreligious')) return 'srs';
    if (k === 'set' || k.startsWith('scienceandelementary')) return 'set';
    if (k.startsWith('physicaleducation') || k === 'pheducation' || k === 'pes') return 'physicaleducation';
    return k.replace(/s$/, '');
  };
  const displaySubj = (s) => ({ srs: 'SRS', set: 'SET', physicaleducation: 'Physical Education' }[canon(s)] || s);
  const scoreFor = (name) => scores.find((s) => canon(s.name) === canon(name))?.score;
  const unlisted = scores.filter((s) => !form.subjects.some((n) => canon(n) === canon(s.name)));

  const onLevel = (lvl) => {
    setForm((f) => ({ ...f, level: lvl, subjects: defaults[lvl] || f.subjects }));
  };
  const removeSubject = (i) => set('subjects', form.subjects.filter((_, idx) => idx !== i));
  const moveSubject = (from, to) => {
    if (from === to || to < 0 || to >= form.subjects.length) return;
    const next = [...form.subjects];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    set('subjects', next);
  };
  const addSubject = (name) => {
    const n = String(name || '').trim();
    if (!n || form.subjects.some((s) => canon(s) === canon(n))) return;
    set('subjects', [...form.subjects, n]);
    setNewSubject('');
  };
  const onLogo = (file) => {
    if (!file) return;
    if (file.size > 400 * 1024) { onError?.('Logo must be under 400 KB.'); return; }
    const r = new FileReader();
    r.onload = () => set('logo', r.result);
    r.readAsDataURL(file);
  };

  // Save the school info the teacher typed (school name, district, level, year,
  // term, logo) — the card engine fills its placeholders from these settings.
  const saveDetails = async () => {
    try {
      await fetch(`${API_BASE}/catmarks/${classId}/midterm-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ student_id: student.studentId, settings_only: true, ...form }),
      });
    } catch { /* non-fatal — preview still renders with saved defaults */ }
  };

  // Preview + download render the HEAD TEACHER's uploaded card (Report Cards system)
  const previewParams = () => ({
    class_id: classId, student_id: student.studentId,
    report_type: 'mid_term', term: form.term, academic_year: form.academic_year,
    teacher_comment: comment,
  });

  const showPreview = async () => {
    setBusy(true);
    try {
      await saveDetails();
      const { url } = await previewReportCard(previewParams(), token, { as: 'pdf' });
      setPreviewHtml(url);
    } catch (e) {
      onError?.(e.message || 'Could not generate the report.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDoc = async () => {
    setBusy(true);
    try {
      await saveDetails();
      await previewReportCard(previewParams(), token, {
        download: `MidTerm-${form.term}-Report-${(student.studentName || 'student').replace(/[^\w]+/g, '-')}.docx`,
      });
    } catch (e) {
      onError?.(e.message || 'Could not download the report.');
    } finally {
      setBusy(false);
    }
  };

  const emailAll = async () => {
    if (!emails.length) { onError?.('Add at least one email — type it and press Enter.'); return; }
    setEmailBusy(true); setEmailDone(''); setFolderUrl('');
    try {
      const res = await fetch(`${API_BASE}/catmarks/${classId}/midterm-report/send-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          teacher_comment: comment, ...form,
          authority_email: emails.join(', '),
          authority_emails: emails,
          student_ids: selectedIds,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Failed (${res.status})`);
      setFolderUrl(d.folder_url || '');
      setEmailDone(`✅ Sent — each recipient got ONE 📁 folder holding all ${d.sent} report card${d.sent > 1 ? 's' : ''} + the class proclamation → ${d.to}`);
    } catch (e) {
      onError?.(e.message || 'Could not email the reports.');
    } finally {
      setEmailBusy(false);
    }
  };

  const openFolder = async () => {
    setEmailBusy(true); setFolderUrl('');
    try {
      const res = await fetch(`${API_BASE}/catmarks/${classId}/midterm-report/folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ teacher_comment: comment, ...form, student_ids: selectedIds }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `Failed (${res.status})`);
      setFolderUrl(d.folder_url || '');
      if (d.folder_url) window.open(d.folder_url, '_blank');
    } catch (e) {
      onError?.(e.message || 'Could not build the reports folder.');
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: '#fff', borderRadius: 18, padding: 22, width: '100%', maxWidth: 620, maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 19 }}>📄 Mid-Term Report Card</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b' }}>
          For <strong>{student.studentName}</strong> — marks come only from the Marks tab (teacher-recorded). School details are remembered for this class.
        </p>

        {loading ? <p style={{ color: '#64748b' }}>Loading…</p> : previewHtml ? (
          <>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', background: '#f8fafc' }}>
              <iframe
                title="Mid-term report preview"
                src={previewHtml}
                style={{ width: '100%', height: '62vh', border: 'none', background: '#fff' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setPreviewHtml(null)}>← Edit details</button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-outline" disabled={emailBusy} onClick={emailAll}>
                  {emailBusy ? '⏳ Emailing…' : `📧 Email ${selectedIds ? selectedIds.length : roster.length || 'All'} Reports (.doc)`}
                </button>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={downloadDoc}>
                  {busy ? '⏳ …' : '⬇️ Download Word'}
                </button>
              </div>
            </div>
            {emailDone && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#166534', fontWeight: 600 }}>{emailDone}</p>}
            {folderUrl && (
              <p style={{ margin: '6px 0 0', fontSize: 12 }}>
                <a href={folderUrl} target="_blank" rel="noreferrer" style={{ color: '#0b5cad', fontWeight: 700 }}>📁 Open the reports folder</a>
                <span style={{ color: '#94a3b8' }}> — same folder the recipients get; press a file inside to download it as .doc</span>
              </p>
            )}
          </>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div><label style={lbl}>School name</label><input style={inp} value={form.school_name} onChange={(e) => set('school_name', e.target.value)} placeholder="BRIGHT SCHOOL" /></div>
              <div><label style={lbl}>District</label><input style={inp} value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="MUHANGA" /></div>
              <div><label style={lbl}>Level</label>
                <select style={inp} value={form.level} onChange={(e) => onLevel(e.target.value)}>
                  <option>Primary</option><option>Secondary</option>
                </select>
              </div>
              <div><label style={lbl}>Academic year</label><input style={inp} value={form.academic_year} onChange={(e) => set('academic_year', e.target.value)} placeholder="2025-2026" /></div>
              <div><label style={lbl}>Term</label>
                <select style={inp} value={form.term} onChange={(e) => set('term', e.target.value)}>
                  {TERMS.map((t) => <option key={t} value={t}>Term {t}</option>)}
                </select>
              </div>
              <div><label style={lbl}>School logo (optional)</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {form.logo && <img src={form.logo} alt="logo" style={{ width: 38, height: 38, objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: 6 }} />}
                  <input type="file" accept="image/*" style={{ fontSize: 12, flex: 1 }} onChange={(e) => onLogo(e.target.files?.[0])} />
                  {form.logo && <button type="button" className="btn btn-outline btn-sm" onClick={() => set('logo', null)}>✕</button>}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}><label style={lbl}>Send reports to — each email gets ONE 📁 folder holding all Word reports + the class proclamation (type email → press Enter / , / space to add more)</label>
                <div style={{ ...inp, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', cursor: 'text' }} onClick={(e) => e.currentTarget.querySelector('input')?.focus()}>
                  {emails.map((em) => (
                    <span key={em} style={{
                      background: '#f3e8ff', color: '#5b21b6', borderRadius: 999, padding: '3px 6px 3px 10px',
                      fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4,
                    }}>
                      {em}
                      <button
                        type="button"
                        title="Remove"
                        onClick={() => setEmails((l) => l.filter((x) => x !== em))}
                        style={{ border: 'none', background: 'transparent', color: '#7c3aed', cursor: 'pointer', fontSize: 13, padding: '0 2px', lineHeight: 1 }}
                      >✕</button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={emailDraft}
                    onChange={(e) => setEmailDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',' || e.key === ' ') { e.preventDefault(); addEmail(); }
                      else if (e.key === 'Backspace' && !emailDraft) setEmails((l) => l.slice(0, -1));
                    }}
                    onBlur={addEmail}
                    placeholder={emails.length ? 'add another email…' : 'headteacher@school.rw'}
                    style={{ flex: 1, minWidth: 170, border: 'none', outline: 'none', fontSize: 14, padding: '4px 2px', background: 'transparent' }}
                  />
                </div>
                {emails.length > 0 && (
                  <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>{emails.length} recipient{emails.length > 1 ? 's' : ''} — each gets the same reports folder.</p>
                )}
              </div>
              {roster.length > 0 && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 12 }} onClick={() => setShowStudents((v) => !v)}>
                    👥 {showStudents ? 'Hide students' : `Choose students to email (${selectedIds ? selectedIds.length : roster.length}/${roster.length})`}
                  </button>
                  {showStudents && (
                    <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, marginTop: 8 }}>
                      <div style={{ display: 'flex', gap: 8, padding: '6px 10px', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                        <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 11, padding: '1px 8px' }} onClick={() => setSelectedIds(null)}>All</button>
                        <button type="button" className="btn btn-outline btn-sm" style={{ fontSize: 11, padding: '1px 8px' }} onClick={() => setSelectedIds([])}>None</button>
                        <span style={{ marginLeft: 'auto', color: '#64748b', alignSelf: 'center' }}>{selectedIds ? selectedIds.length : roster.length} selected</span>
                      </div>
                      <div style={{ maxHeight: 160, overflowY: 'auto' }}>
                        {roster.map((s) => {
                          const checked = selectedIds === null || selectedIds.includes(s.id);
                          return (
                            <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px', fontSize: 13, borderTop: '1px solid #f8fafc', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const cur = selectedIds === null ? roster.map((r) => r.id) : [...selectedIds];
                                  const next = checked ? cur.filter((x) => x !== s.id) : [...cur, s.id];
                                  setSelectedIds(next.length === roster.length ? null : next);
                                }}
                              />
                              {s.name}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              <label style={lbl}>Subjects on the report ({form.subjects.length}) — drag ⋮⋮ or use ▲▼ to reorder; ✕ removes</label>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                {form.subjects.map((s, i) => {
                  const sc = scoreFor(s);
                  return (
                    <div
                      key={`${s}-${i}`}
                      draggable
                      onDragStart={() => setDragIdx(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => { moveSubject(dragIdx, i); setDragIdx(null); }}
                      onDragEnd={() => setDragIdx(null)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                        borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13,
                        background: dragIdx === i ? '#eef2ff' : 'transparent',
                        cursor: 'grab',
                      }}
                    >
                      <span title="Drag to reorder" style={{ color: '#94a3b8', cursor: 'grab', userSelect: 'none', fontSize: 14, letterSpacing: 1 }}>⋮⋮</span>
                      <span style={{ color: '#94a3b8', width: 20 }}>{i + 1}.</span>
                      <span style={{ flex: 1, fontWeight: 600 }}>{displaySubj(s)}</span>
                      <span style={{ color: sc == null ? '#cbd5e1' : '#166534', fontWeight: 600, minWidth: 54, textAlign: 'right' }}>{sc == null ? 'no marks' : `${sc}/100`}</span>
                      <button type="button" onClick={() => moveSubject(i, i - 1)} disabled={i === 0} title="Move up" style={{ border: 'none', background: 'transparent', color: i === 0 ? '#cbd5e1' : '#475569', cursor: i === 0 ? 'default' : 'pointer', fontSize: 13, padding: '0 2px' }}>▲</button>
                      <button type="button" onClick={() => moveSubject(i, i + 1)} disabled={i === form.subjects.length - 1} title="Move down" style={{ border: 'none', background: 'transparent', color: i === form.subjects.length - 1 ? '#cbd5e1' : '#475569', cursor: i === form.subjects.length - 1 ? 'default' : 'pointer', fontSize: 13, padding: '0 2px' }}>▼</button>
                      <button type="button" onClick={() => removeSubject(i)} title="Remove" style={{ border: 'none', background: 'transparent', color: '#b91c1c', cursor: 'pointer', fontSize: 15 }}>✕</button>
                    </div>
                  );
                })}
                {!form.subjects.length && <p style={{ margin: 0, padding: 12, fontSize: 13, color: '#94a3b8' }}>No subjects — add some below.</p>}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input style={{ ...inp, flex: 1 }} placeholder="Add a subject (e.g. Religion)" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSubject(newSubject))} />
                <button type="button" className="btn btn-outline" onClick={() => addSubject(newSubject)}>+ Add</button>
              </div>
              {unlisted.length > 0 && (
                <div style={{ marginTop: 8, fontSize: 12, color: '#475569' }}>
                  Marks recorded but not on report:{' '}
                  {unlisted.map((s) => (
                    <button key={s.name} type="button" onClick={() => addSubject(s.name)} style={{ margin: '2px 4px 2px 0', padding: '2px 8px', borderRadius: 999, border: '1px solid #c7d2fe', background: '#eef2ff', color: '#3730a3', cursor: 'pointer', fontSize: 12 }}>
                      + {s.name} ({s.score})
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8, fontSize: 11 }} onClick={() => set('subjects', defaults[form.level] || [])}>
                ↺ Reset to default {form.level} subjects
              </button>
            </div>

            <div style={{ marginTop: 16 }}>
              <label style={lbl}>Teacher's comment on the report</label>
              <textarea
                rows={3}
                placeholder="e.g., Steady improvement this mid-term. Encourage more practice in Mathematics."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                style={{ ...inp, resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={emailBusy || !form.subjects.length}
                title="Email ONE folder holding the selected students' report cards + class proclamation to the listed addresses"
                onClick={emailAll}
              >
                {emailBusy ? '⏳ Emailing…' : `📧 Email ${selectedIds ? selectedIds.length : roster.length || 'All'} Report${(selectedIds ? selectedIds.length : roster.length) === 1 ? '' : 's'} (.doc)`}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={emailBusy || !form.subjects.length}
                title="Build the reports folder and open it — press Download all inside to save every Word report to this device"
                onClick={openFolder}
              >
                📁 Reports folder
              </button>
              <button type="button" className="btn btn-primary" disabled={busy || !form.subjects.length} onClick={showPreview}>
                {busy ? '⏳ Generating…' : '👁 Generate Report'}
              </button>
            </div>
            {emailDone && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#166534', fontWeight: 600 }}>{emailDone}</p>}
            {folderUrl && (
              <p style={{ margin: '6px 0 0', fontSize: 12 }}>
                <a href={folderUrl} target="_blank" rel="noreferrer" style={{ color: '#0b5cad', fontWeight: 700 }}>📁 Open the reports folder</a>
                <span style={{ color: '#94a3b8' }}> — same folder the recipients get; press a file inside to download it as .doc</span>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
