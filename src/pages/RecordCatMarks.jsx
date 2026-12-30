import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import '../pages/Dashboard.css';

const CAT_NUMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const SUBJECTS = [
  'English', 'Mathematics', 'Kinyarwanda', 'French', 'Science and Elementary Technology (SET)',
  'Social and Religious Studies (SST)', 'Creative Arts', 'Physical Education and Sports (PES)',
  'ICT', 'Entrepreneurship', 'Biology', 'Chemistry', 'Physics', 'Geography', 'History',
  'Economics', 'Accounting', 'Literature in English', 'Kinyarwanda Literature', 'Religious Education',
  'General Studies', 'Other',
];

export default function RecordCatMarks({ embeddedClassId, embeddedToken }) {
  const { id: routeClassId } = useParams();
  const auth = useAuth();
  const token = embeddedToken || auth?.token;
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState(routeClassId || embeddedClassId || '');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recordForm, setRecordForm] = useState({ test_number: 1, student_id: '', marks_obtained: '', total_marks: '' });
  const [quizzes, setQuizzes] = useState([]);
  const [migrateQuiz, setMigrateQuiz] = useState({ quiz_id: '', test_number: '' });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [showMigrate, setShowMigrate] = useState(false);
  const [showRecord, setShowRecord] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [editingCatTotal, setEditingCatTotal] = useState(null); // { num, value }
  const [showSendParents, setShowSendParents] = useState(false);
  const [alsoEmail, setAlsoEmail] = useState(false);
  const [sendingMarks, setSendingMarks] = useState(false);
  const [sendResult, setSendResult] = useState('');
  const [sheets, setSheets] = useState([]);
  const [schoolTerm, setSchoolTerm] = useState(1);
  const [activeSheetId, setActiveSheetId] = useState(null);
  const [viewSheetId, setViewSheetId] = useState(null);
  const [examData, setExamData] = useState({ exam: {}, exam_total: 100 });
  const [editingExam, setEditingExam] = useState(null); // { studentId, value }
  const [editingExamTotal, setEditingExamTotal] = useState(null);
  const isArchived = activeSheetId != null && viewSheetId != null && viewSheetId !== activeSheetId;
  const location = useLocation();
  const basePath = location.pathname.startsWith('/head-teacher') ? '/head-teacher' : '/teacher';
  const isEmbedded = Boolean(embeddedClassId);

  useEffect(() => {
    if (isEmbedded) return;
    api.get('/classes', token).then((list) => {
      setClasses(list);
      if (!classId && list.length > 0) setClassId(String(routeClassId || list[0].id));
    }).catch((e) => setError(e.message));
  }, [token, isEmbedded]);

  const loadSheets = async () => {
    if (!classId) return;
    try {
      const r = await api.get(`/catmarks/${classId}/sheets`, token);
      setSheets(r.sheets || []);
      setSchoolTerm(Number(r.school_term) || 1);
      setActiveSheetId(r.active_id || null);
      setViewSheetId((v) => (v ?? r.active_id ?? null));
    } catch { /* older API without sheets */ }
  };

  // Canonical subject key — must match the backend's canonSubj so exam marks line up.
  const canonSubj = (n) => {
    const k = String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (k === 'ssr' || k === 'sst' || k === 'srs' || k.startsWith('socialandreligious')) return 'srs';
    if (k === 'set' || k.startsWith('scienceandelementary')) return 'set';
    if (k.startsWith('physicaleducation') || k === 'pheducation' || k === 'pes') return 'physicaleducation';
    return k.replace(/s$/, '');
  };
  const currentSubject = () => selectedSubject || 'General';
  const viewedSheetName = () => sheets.find((s) => s.id === viewSheetId)?.name || '';
  const examMarkFor = (studentId) => examData.exam?.[studentId]?.[canonSubj(currentSubject())];

  const loadData = () => {
    if (!classId) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedSubject) params.set('subject', selectedSubject);
    if (viewSheetId) params.set('sheet_id', String(viewSheetId));
    const qs = params.toString();
    const overviewUrl = `/catmarks/${classId}/overview${qs ? `?${qs}` : ''}`;
    const examQ = viewedSheetName() ? `?term=${encodeURIComponent(viewedSheetName())}` : '';
    Promise.all([
      api.get(overviewUrl, token).then(setStats),
      api.get(`/classes/${classId}/quizzes`, token).then(setQuizzes),
      api.get(`/catmarks/${classId}/exam-marks${examQ}`, token)
        .then((r) => {
          const exam = {};
          for (const st of r.students || []) exam[st.id] = st.exam || {};
          setExamData({ exam, exam_total: r.exam_total || 100 });
        })
        .catch(() => setExamData({ exam: {}, exam_total: 100 })),
    ]).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };

  useEffect(() => { setViewSheetId(null); loadSheets(); }, [classId, token]);
  useEffect(() => { loadData(); }, [classId, token, selectedSubject, viewSheetId]);

  const startNamedSheet = async (name) => {
    try {
      const res = await api.post(`/catmarks/${classId}/sheets`, { name }, token);
      await loadSheets();
      setViewSheetId(res.sheet?.id ?? null);
      setStats(null);
      setError('');
    } catch (err) { setError(err.message); }
  };

  const addSheet = async () => {
    const n = sheets.length;
    const def = `Term ${['I', 'II', 'III', 'IV', 'V', 'VI'][n] || n + 1}`;
    const name = window.prompt(
      'Name the new marks sheet (e.g. "Term II").\n\nThe current sheet is archived immediately — its marks stay saved and viewable under Archived, but sending marks to parents and generating reports will only use the NEW active sheet.',
      def
    );
    if (name === null) return;
    try {
      const res = await api.post(`/catmarks/${classId}/sheets`, { name: name.trim() || def }, token);
      await loadSheets();
      setViewSheetId(res.sheet?.id ?? null);
      setStats(null);
      setError('');
    } catch (err) { setError(err.message); }
  };

  const handleClassChange = (nextId) => {
    setClassId(nextId);
    setRecordForm({ test_number: 1, student_id: '', marks_obtained: '' });
    if (!isEmbedded) navigate(`${basePath}/classes/${nextId}/record-marks`, { replace: true });
  };

  const saveCellMark = async (studentId, testNumber, marksRaw) => {
    if (marksRaw === '' || marksRaw === '—') {
      // Clearing a recorded mark deletes it
      const had = filteredRoster.find((r) => r.student_id === studentId)?.cat?.[testNumber] != null;
      setEditing(null);
      if (had) deleteMark(studentId, testNumber);
      return;
    }
    const marks = parseInt(marksRaw, 10);
    const catTotal = stats?.cat_totals?.[testNumber] || 100;
    if (Number.isNaN(marks) || marks < 0 || marks > catTotal) {
      setError(`Marks must be 0–${catTotal}.`);
      return;
    }
    setSaving(true);
    try {
      await api.post(`/catmarks/${classId}/entry`, {
        student_id: studentId,
        test_number: testNumber,
        marks_obtained: marks,
        total_marks: catTotal,
        subject: selectedSubject || 'General',
      }, token);
      setStats(prev => prev ? {
        ...prev,
        students: prev.students.map(st => st.student_id === studentId
          ? { ...st, cat: { ...(st.cat || {}), [testNumber]: marks } }
          : st),
      } : prev);
      setEditing(null);
      setError('');
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── EXAM marks — stored per subject on the viewed sheet, feeds End-Term reports ──
  const saveExamMark = async (studentId, marksRaw) => {
    setEditingExam(null);
    if (marksRaw === '' || marksRaw === '—') return;
    const total = examData.exam_total || 100;
    const marks = parseInt(marksRaw, 10);
    if (Number.isNaN(marks) || marks < 0 || marks > total) {
      setError(`Exam marks must be 0–${total}.`);
      return;
    }
    setSaving(true);
    try {
      await api.post(`/catmarks/${classId}/exam-marks`, {
        term: viewedSheetName() || undefined,
        total_marks: total,
        entries: [{ student_id: studentId, subject: currentSubject(), marks }],
      }, token);
      setExamData((prev) => ({
        ...prev,
        exam: {
          ...prev.exam,
          [studentId]: { ...(prev.exam?.[studentId] || {}), [canonSubj(currentSubject())]: marks },
        },
      }));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveExamTotal = async (totalRaw) => {
    const total = parseInt(totalRaw, 10);
    setEditingExamTotal(null);
    if (Number.isNaN(total) || total < 1 || total === examData.exam_total) return;
    setSaving(true);
    try {
      await api.post(`/catmarks/${classId}/exam-marks`, {
        term: viewedSheetName() || undefined,
        update_total_only: total,
        subject: currentSubject(),
      }, token);
      setExamData((prev) => ({ ...prev, exam_total: total }));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteMark = async (studentId, testNumber) => {
    if (!window.confirm(`Delete CAT ${testNumber} mark?`)) return;
    try {
      const subjParam = selectedSubject ? `?subject=${encodeURIComponent(selectedSubject)}` : '';
      await api.delete(`/catmarks/${classId}/entry/${studentId}/${testNumber}${subjParam}`, token);
      setStats(prev => prev ? {
        ...prev,
        students: prev.students.map(st => st.student_id === studentId
          ? { ...st, cat: { ...(st.cat || {}), [testNumber]: null } }
          : st),
      } : prev);
      setError('');
      loadData();
    } catch (err) { setError(err.message); }
  };

  const saveCatTotal = async (num, totalRaw) => {
    const total = parseInt(totalRaw, 10);
    if (Number.isNaN(total) || total < 1) { setEditingCatTotal(null); return; }
    setSaving(true);
    try {
      await api.put(`/catmarks/${classId}/cat-total`, {
        test_number: num,
        total_marks: total,
        subject: selectedSubject || 'General',
      }, token);
      setEditingCatTotal(null);
      setError('');
      loadData();
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };

  const roster = stats?.students || [];
  const filteredRoster = useMemo(() => {
    if (!search.trim()) return roster;
    const q = search.toLowerCase();
    return roster.filter(s => s.name?.toLowerCase().includes(q));
  }, [roster, search]);

  const n = roster.length || 1;
  const classTotals = roster.reduce(
    (acc, s) => {
      acc.totalMarks += s.total_marks || 0;
      acc.pctSum += s.percentage || 0;
      acc.avgSum += s.avg_percentage || 0;
      return acc;
    },
    { totalMarks: 0, pctSum: 0, avgSum: 0 }
  );

  const catAverages = useMemo(() => {
    const sums = {};
    const counts = {};
    for (const s of roster) {
      for (const num of CAT_NUMS) {
        const val = s.cat?.[num];
        if (val != null) {
          sums[num] = (sums[num] || 0) + val;
          counts[num] = (counts[num] || 0) + 1;
        }
      }
    }
    return CAT_NUMS.map(num => counts[num] ? Math.round((sums[num] / counts[num]) * 10) / 10 : null);
  }, [roster]);

  const exportCSV = () => {
    const headers = ['Student', ...CAT_NUMS.map(n => `CAT ${n}`), `Exam (/${examData.exam_total || 100})`, 'Total', '%', 'Avg %'];
    const rows = roster.map(s => [
      `"${s.name}"`,
      ...CAT_NUMS.map(n => s.cat?.[n] ?? ''),
      examMarkFor(s.student_id) ?? '',
      s.total_marks,
      s.percentage,
      s.avg_percentage,
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const subjSlug = selectedSubject ? `-${selectedSubject.replace(/[^a-zA-Z0-9]/g, '_')}` : '';
    a.download = `class-${classId}${subjSlug}-marks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const Wrapper = isEmbedded ? 'div' : 'section';
  const wrapperProps = isEmbedded ? {} : { className: 'class-page' };

  return (
    <Wrapper {...wrapperProps}>
      {!isEmbedded && (
        <header className="dash-header">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate(-1)}>Back</button>
          <span className="dash-brand">📊 Marks Sheet</span>
        </header>
      )}
      <main className={isEmbedded ? '' : 'class-main'}>
        {error && <p className="alert alert-error">{error}</p>}

        {/* School-term banner — the HT moved the school forward; catch up in one click */}
        {classId && sheets.length > 0 && (() => {
          const activeTermNum = sheets.findIndex((s) => s.id === activeSheetId) + 1;
          if (!activeTermNum || activeTermNum >= schoolTerm) return null;
          const nextName = `Term ${['I', 'II', 'III', 'IV', 'V', 'VI'][sheets.length] || sheets.length + 1}`;
          return (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10,
              background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 14px',
            }}>
              <span style={{ fontSize: 13, color: '#92400e' }}>
                🏫 The school is now in <strong>Term {['I', 'II', 'III', 'IV', 'V', 'VI'][schoolTerm - 1] || schoolTerm}</strong> —
                this class still records marks on <strong>{sheets.find((s) => s.id === activeSheetId)?.name}</strong>.
                New marks should go to the new term's sheet.
              </span>
              <button type="button" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}
                onClick={() => startNamedSheet(nextName)}>
                Start {nextName} sheet
              </button>
            </div>
          );
        })()}

        {/* Sheets bar — active sheet receives new marks; archived sheets are view-only */}
        {classId && sheets.length > 0 && (
          <section className="cat-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', letterSpacing: 0.8 }}>SHEETS</span>
              {sheets.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setViewSheetId(sh.id)}
                  title={sh.active ? 'Active — new marks are written here and used for reports/parent sends' : 'Archived — view only'}
                  style={{
                    padding: '5px 12px', borderRadius: 999, cursor: 'pointer', fontWeight: 700, fontSize: 12,
                    border: sh.id === viewSheetId ? '2px solid #7c3aed' : '1.5px solid #e2e8f0',
                    background: sh.id === viewSheetId ? '#f3e8ff' : '#fff',
                    color: sh.id === viewSheetId ? '#5b21b6' : '#334155',
                  }}
                >
                  {sh.active ? '📗' : '🗄'} {sh.name}{sh.active ? ' • Active' : ''}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={addSheet} title="Start a fresh marks sheet — the current one is archived">
              ＋ Add new sheet
            </button>
          </section>
        )}

        {isArchived && (
          <div style={{
            background: '#fff7ed', border: '1.5px solid #fdba74', borderRadius: 10,
            padding: '8px 14px', fontSize: 13, color: '#9a3412', fontWeight: 600, marginBottom: 12,
          }}>
            🗄 Archived sheet — view only. Reports and "Send to Parents" always use the active sheet.
          </div>
        )}

        {/* Action bar */}
        <section className="cat-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {!isEmbedded && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
                Class
                <select value={classId} onChange={(e) => handleClassChange(e.target.value)}>
                  <option value="">Select class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
            {/* Subject selector — pick subject before adding marks */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
              Subject
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                style={{ borderColor: selectedSubject ? '#7c3aed' : '#e8e8e8', color: selectedSubject ? '#5b21b6' : '#1e293b' }}
              >
                <option value="">All subjects (mixed)</option>
                {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                {stats?.subjects?.filter(s => !SUBJECTS.includes(s) && s !== 'General').map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <input
              type="text"
              placeholder="🔍 Search student..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ padding: '8px 12px', border: '2px solid #e8e8e8', borderRadius: 8, fontSize: 14, minWidth: 180 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!isArchived && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowRecord(v => !v)}>
                ✏️ Record Mark
              </button>
            )}
            {!isArchived && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowMigrate(v => !v)}>
                📋 From Quiz
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportCSV} disabled={roster.length === 0}>
              ⬇️ Export CSV
            </button>
            {!isArchived && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => { setShowSendParents(v => !v); setSendResult(''); }}
                disabled={roster.length === 0}
              >
                📧 Send to Parents
              </button>
            )}
          </div>
        </section>

        {/* Send Marks Sheet to parents */}
        {showSendParents && (
          <section className="cat-panel" style={{ borderLeft: '4px solid #7c3aed' }}>
            <h2 style={{ margin: '0 0 6px' }}>📧 Send Marks Sheet to parents{selectedSubject ? ` — ${selectedSubject}` : ' (all subjects)'}</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 10px' }}>
              Each parent receives <b>only their own child's</b> marks — the full CAT table + UClass quiz marks as a downloadable
              Word document (<b>REBA AMANOTA AMAZE KUGIRA MU MYITOZO YO MU ISHURI</b>), delivered in-app{alsoEmail ? ' and by email' : ''}.
            </p>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
              <input type="checkbox" checked={alsoEmail} onChange={(e) => setAlsoEmail(e.target.checked)} />
              Also send via Email (Word document attached)
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={sendingMarks}
                onClick={async () => {
                  setSendingMarks(true);
                  setSendResult('');
                  try {
                    const res = await api.post(`/catmarks/${classId}/notify-parents`, {
                      also_email: alsoEmail,
                      subject: selectedSubject || '',
                    }, token);
                    setSendResult(res.message || 'Sent.');
                  } catch (err) {
                    setSendResult(err.message || 'Failed to send.');
                  } finally {
                    setSendingMarks(false);
                  }
                }}
              >
                {sendingMarks ? 'Sending…' : '📤 Send Marks Sheet to ALL Parents'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowSendParents(false)}>Cancel</button>
            </div>
            {sendResult && <p style={{ marginTop: 10, fontSize: 13, color: '#166534' }}>{sendResult}</p>}
          </section>
        )}

        {/* Subject banner — shows which subject is active */}
        {selectedSubject && (
          <div style={{
            background: 'linear-gradient(135deg, #f3e8ff 0%, #e9d5ff 100%)',
            border: '1.5px solid #c4b5fd', borderRadius: 10,
            padding: '10px 16px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8,
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#5b21b6' }}>
              📚 Showing marks for: <span style={{ fontSize: 16 }}>{selectedSubject}</span>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ fontSize: 11, padding: '3px 10px', color: '#7c3aed', borderColor: '#c4b5fd' }}
              onClick={() => setSelectedSubject('')}
            >
              Show all subjects
            </button>
          </div>
        )}

        {/* Migrate quiz to CAT */}
        {showMigrate && (
          <section className="cat-panel">
            <h2>Migrate quiz scores to CAT{selectedSubject && <span style={{ color: '#7c3aed', fontSize: 14 }}> — {selectedSubject}</span>}</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 10px' }}>Quiz scores will be imported with their original total marks (e.g., 25/30).</p>
            <form className="cat-form-row" onSubmit={async (e) => {
              e.preventDefault();
              if (!migrateQuiz.quiz_id || !migrateQuiz.test_number) return setError('Select quiz and CAT number.');
              setSaving(true);
              try {
                const res = await api.post(`/catmarks/${classId}/fromquiz`, {
                  quiz_id: parseInt(migrateQuiz.quiz_id, 10),
                  test_number: parseInt(migrateQuiz.test_number, 10),
                  subject: selectedSubject || 'General',
                }, token);
                setMigrateQuiz({ quiz_id: '', test_number: '' });
                setShowMigrate(false);
                setError('');
                loadData();
                alert(`Migrated ${res.migrated} scores.`);
              } catch (err) { setError(err.message); } finally { setSaving(false); }
            }}>
              <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                <option value="">Select subject</option>
                {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={migrateQuiz.quiz_id} onChange={(e) => setMigrateQuiz({ ...migrateQuiz, quiz_id: e.target.value })}>
                <option value="">Select quiz</option>
                {quizzes.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
              </select>
              <input type="number" min="1" max="10" placeholder="CAT #" value={migrateQuiz.test_number} onChange={(e) => setMigrateQuiz({ ...migrateQuiz, test_number: e.target.value })} />
              <button type="submit" className="btn btn-primary" disabled={saving}>Migrate</button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowMigrate(false)}>Cancel</button>
            </form>
          </section>
        )}

        {/* Record mark form */}
        {showRecord && (
          <section className="cat-panel">
            <h2>Record mark{selectedSubject && <span style={{ color: '#7c3aed', fontSize: 14 }}> — {selectedSubject}</span>}</h2>
            <form className="cat-form-grid" onSubmit={async (e) => {
              e.preventDefault();
              if (!recordForm.student_id || recordForm.marks_obtained === '') return setError('Select student and marks.');
              const totalMarks = parseInt(recordForm.total_marks, 10) || stats?.cat_totals?.[parseInt(recordForm.test_number, 10)] || 100;
              setSaving(true);
              try {
                await api.post(`/catmarks/${classId}/entry`, {
                  student_id: parseInt(recordForm.student_id, 10),
                  test_number: parseInt(recordForm.test_number, 10),
                  marks_obtained: parseInt(recordForm.marks_obtained, 10),
                  total_marks: totalMarks,
                  subject: selectedSubject || 'General',
                }, token);
                setRecordForm({ ...recordForm, student_id: '', marks_obtained: '', total_marks: '' });
                setShowRecord(false);
                setError('');
                loadData();
              } catch (err) { setError(err.message); } finally { setSaving(false); }
            }}>
              <label>Student<select value={recordForm.student_id} onChange={(e) => setRecordForm({ ...recordForm, student_id: e.target.value })}>
                <option value="">Select student</option>
                {roster.map((s) => <option key={s.student_id} value={s.student_id}>{s.name}</option>)}
              </select></label>
              <label>Subject
                <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                  <option value="">Select subject</option>
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label>CAT #<input type="number" min="1" max="10" value={recordForm.test_number} onChange={(e) => setRecordForm({ ...recordForm, test_number: e.target.value })} /></label>
              <label>Out of (total)<input type="number" min="1" placeholder={stats?.cat_totals?.[parseInt(recordForm.test_number, 10)] || '100'} value={recordForm.total_marks} onChange={(e) => setRecordForm({ ...recordForm, total_marks: e.target.value })} /></label>
              <label>Marks<input type="number" min="0" max={parseInt(recordForm.total_marks, 10) || stats?.cat_totals?.[parseInt(recordForm.test_number, 10)] || 100} value={recordForm.marks_obtained} onChange={(e) => setRecordForm({ ...recordForm, marks_obtained: e.target.value })} /></label>
              <button type="submit" className="btn btn-primary" disabled={saving}>Record</button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowRecord(false)}>Cancel</button>
            </form>
          </section>
        )}

        {/* Marks table */}
        <section className="cat-panel cat-table-wrap">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0 }}>
              Marks Sheet (CAT 1–10 + EXAM)
              {selectedSubject && <span style={{ color: '#7c3aed', fontSize: 14, marginLeft: 8 }}>— {selectedSubject}</span>}
            </h2>
            {stats && (
              <span className="cat-class-avg" style={{ margin: 0 }}>
                <strong>Class average:</strong> {stats?.class_average ?? 0}%
              </span>
            )}
          </div>
          {loading && !stats ? (
            <p>Loading...</p>
          ) : roster.length === 0 ? (
            <p>No students in this class.</p>
          ) : filteredRoster.length === 0 ? (
            <p>No students match "{search}".</p>
          ) : (
            <table className="cat-marks-table">
              <thead>
                <tr>
                  <th>Student</th>
                  {CAT_NUMS.map((num) => {
                    const catTotal = stats?.cat_totals?.[num];
                    const isEditingTotal = editingCatTotal?.num === num;
                    return (
                      <th key={num} style={{ cursor: 'pointer' }} title="Click to set 'out of' for this CAT">
                        CAT {num}
                        {isEditingTotal ? (
                          <span style={{ display: 'block', marginTop: 2 }}>
                            <input
                              type="number"
                              min={1}
                              autoFocus
                              value={editingCatTotal.value}
                              style={{ width: 48, fontSize: 11, padding: '2px 4px', border: '1.5px solid #7c3aed', borderRadius: 4, textAlign: 'center' }}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingCatTotal({ num, value: e.target.value })}
                              onBlur={() => saveCatTotal(num, editingCatTotal.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveCatTotal(num, editingCatTotal.value);
                                if (e.key === 'Escape') setEditingCatTotal(null);
                              }}
                            />
                          </span>
                        ) : (
                          <span
                            style={{ fontSize: 10, color: '#7c3aed', display: 'block', fontWeight: 600, textDecoration: isArchived ? 'none' : 'underline dotted' }}
                            onClick={(e) => { e.stopPropagation(); if (!isArchived) setEditingCatTotal({ num, value: catTotal ? String(catTotal) : '' }); }}
                          >
                            {catTotal ? `/ ${catTotal}` : (isArchived ? '' : 'set total')}
                          </span>
                        )}
                      </th>
                    );
                  })}
                  <th style={{ background: '#fff7ed', color: '#9a3412', cursor: isArchived ? 'default' : 'pointer' }} title={isArchived ? 'Exam marks' : "Click to set 'exam out of'"}>
                    EXAM
                    {editingExamTotal != null ? (
                      <span style={{ display: 'block', marginTop: 2 }}>
                        <input
                          type="number"
                          min={1}
                          autoFocus
                          value={editingExamTotal}
                          style={{ width: 48, fontSize: 11, padding: '2px 4px', border: '1.5px solid #ea580c', borderRadius: 4, textAlign: 'center' }}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setEditingExamTotal(e.target.value)}
                          onBlur={() => saveExamTotal(editingExamTotal)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveExamTotal(editingExamTotal);
                            if (e.key === 'Escape') setEditingExamTotal(null);
                          }}
                        />
                      </span>
                    ) : (
                      <span
                        style={{ fontSize: 10, color: '#ea580c', display: 'block', fontWeight: 600, textDecoration: isArchived ? 'none' : 'underline dotted' }}
                        onClick={(e) => { e.stopPropagation(); if (!isArchived) setEditingExamTotal(String(examData.exam_total || 100)); }}
                      >
                        {`/ ${examData.exam_total || 100}`}
                      </span>
                    )}
                  </th>
                  <th>Total</th>
                  <th>%</th>
                  <th>Avg %</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoster.map((s) => (
                  <tr key={s.student_id}>
                    <td className="cat-name">{s.name}</td>
                    {CAT_NUMS.map((num) => {
                      const val = s.cat?.[num];
                      const isEdit = editing?.studentId === s.student_id && editing?.num === num;
                      return (
                        <td
                          key={num}
                          className={!isEdit && !isArchived ? 'cat-cell-clickable' : ''}
                          style={{ position: 'relative' }}
                          title={isArchived ? 'Archived — view only' : 'Click to edit · 🗑 to delete'}
                          onClick={() => !isArchived && !isEdit && setEditing({ studentId: s.student_id, num, value: val != null ? String(val) : '' })}
                          onContextMenu={(e) => { e.preventDefault(); if (!isArchived && val != null) deleteMark(s.student_id, num); }}
                        >
                          {isEdit ? (
                            <input
                              className="cat-cell-input"
                              type="number"
                              min={0}
                              max={stats?.cat_totals?.[num] || 100}
                              autoFocus
                              value={editing.value}
                              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                              onBlur={() => saveCellMark(s.student_id, num, editing.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveCellMark(s.student_id, num, editing.value);
                                if (e.key === 'Escape') setEditing(null);
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            val != null ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <strong>{val}</strong>
                                <span style={{ fontSize: 10, color: '#94a3b8' }}>/{stats?.cat_totals?.[num] || 100}</span>
                                {!isArchived && <button
                                  type="button"
                                  title="Delete this mark"
                                  aria-label={`Delete CAT ${num} mark for ${s.name}`}
                                  onClick={(e) => { e.stopPropagation(); deleteMark(s.student_id, num); }}
                                  style={{
                                    border: 'none', background: '#fee2e2', color: '#dc2626', borderRadius: 6,
                                    width: 22, height: 22, padding: 0, fontSize: 12, lineHeight: '22px',
                                    cursor: 'pointer', flexShrink: 0,
                                  }}
                                >🗑</button>}
                              </span>
                            ) : '—'
                          )}
                        </td>
                      );
                    })}
                    <td
                      style={{ background: '#fff7ed', position: 'relative' }}
                      className={!isArchived ? 'cat-cell-clickable' : ''}
                      title={isArchived ? 'Exam mark' : 'Click to enter exam mark'}
                      onClick={() => {
                        if (isArchived) return;
                        if (editingExam?.studentId === s.student_id) return;
                        const cur = examMarkFor(s.student_id);
                        setEditingExam({ studentId: s.student_id, value: cur != null ? String(cur) : '' });
                      }}
                    >
                      {editingExam?.studentId === s.student_id ? (
                        <input
                          className="cat-cell-input"
                          type="number"
                          min={0}
                          max={examData.exam_total || 100}
                          autoFocus
                          value={editingExam.value}
                          onChange={(e) => setEditingExam({ ...editingExam, value: e.target.value })}
                          onBlur={() => saveExamMark(s.student_id, editingExam.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveExamMark(s.student_id, editingExam.value);
                            if (e.key === 'Escape') setEditingExam(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        examMarkFor(s.student_id) != null ? (
                          <span>
                            <strong>{examMarkFor(s.student_id)}</strong>
                            <span style={{ fontSize: 10, color: '#9a3412' }}>/{examData.exam_total || 100}</span>
                          </span>
                        ) : '—'
                      )}
                    </td>
                    <td className="cat-total">{s.total_marks}{(() => {
                      // Calculate sum of all CAT totals for this student
                      let sumTotal = 0;
                      for (const n of CAT_NUMS) { if (s.cat?.[n] != null) sumTotal += (stats?.cat_totals?.[n] || 100); }
                      return sumTotal > 0 ? <span style={{ fontSize: 10, color: '#94a3b8' }}>/{sumTotal}</span> : null;
                    })()}</td>
                    <td className="cat-pct">{s.percentage}%</td>
                    <td>{s.avg_percentage}%</td>
                  </tr>
                ))}
                <tr className="cat-avg-row">
                  <td>Class average</td>
                  {catAverages.map((avg, i) => <td key={i}>{avg != null ? avg : '—'}</td>)}
                  <td style={{ background: '#fff7ed' }}>
                    {(() => {
                      const vals = filteredRoster.map((s) => examMarkFor(s.student_id)).filter((v) => v != null);
                      return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : '—';
                    })()}
                  </td>
                  <td>{Math.round(classTotals.totalMarks / n)}</td>
                  <td>{Math.round((classTotals.pctSum / n) * 10) / 10}%</td>
                  <td>{Math.round((classTotals.avgSum / n) * 10) / 10}%</td>
                </tr>
              </tbody>
            </table>
          )}
          {!loading && roster.length > 0 && (
            <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 10 }}>
              💡 Select a subject first to keep marks organized. Click a cell to edit. Right-click to delete. Use "From Quiz" to import quiz scores. The orange <b>EXAM</b> column feeds the End-Term report card — click it to add each student's exam mark.
            </p>
          )}
        </section>
      </main>
    </Wrapper>
  );
}
