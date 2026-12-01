import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import Whiteboard from './Whiteboard';
import LiveQuizBoard from './LiveQuizBoard';
import { useCoachingAudio } from '../hooks/useCoachingAudio';
import TakeQuiz from '../pages/TakeQuiz';

const POLL_MS = 3000;

// Shared button styles — explicit inline so CSS !important doesn't hide them
const btnPrimary = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: '#667eea', color: '#fff', border: 'none', borderRadius: 8,
  padding: '8px 16px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
  transition: 'background 0.2s', textDecoration: 'none',
};
const btnOutline = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: 'transparent', color: '#667eea', border: '2px solid #667eea',
  borderRadius: 8, padding: '6px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  transition: 'all 0.2s', textDecoration: 'none',
};
const btnSm = { padding: '5px 12px', fontSize: 13 };
const btnDanger = { ...btnPrimary, ...btnSm, background: '#ef4444' };

// ── Audio Controls (mic + volume) ────────────────────────────────────────────
function AudioControls({ micOn, volume, audioEnabled, onToggleMic, onVolume, onToggleAudio, canSpeak, label, cameraOn, onToggleCamera }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {canSpeak && (
        <button
          onClick={onToggleMic}
          style={{
            ...btnSm, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
            background: micOn ? '#10b981' : '#e2e8f0', color: micOn ? '#fff' : '#64748b',
            border: 'none', borderRadius: 6, fontWeight: 700,
          }}
          title={micOn ? 'Mic is ON' : 'Mic is OFF'}
        >
          {micOn ? '🎙 ON' : '🔇 OFF'}
        </button>
      )}
      {onToggleCamera && (
        <button
          onClick={onToggleCamera}
          style={{
            ...btnSm, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
            background: cameraOn ? '#8b5cf6' : '#e2e8f0', color: cameraOn ? '#fff' : '#64748b',
            border: 'none', borderRadius: 6, fontWeight: 700,
          }}
          title={cameraOn ? 'Camera is ON — tap to turn off' : 'Turn camera on'}
        >
          {cameraOn ? '📹 ON' : '📷'}
        </button>
      )}
      <button
        onClick={onToggleAudio}
        style={{
          ...btnSm, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
          background: audioEnabled ? '#3b82f6' : '#e2e8f0', color: audioEnabled ? '#fff' : '#64748b',
          border: 'none', borderRadius: 6, fontWeight: 700,
        }}
        title={audioEnabled ? 'Speaker ON' : 'Speaker OFF'}
      >
        {audioEnabled ? '🔊' : '🔈'}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <button onClick={() => onVolume(Math.max(0, volume - 0.1))} style={{ ...btnSm, padding: '2px 8px', fontSize: 14, border: '1px solid #e2e8f0', borderRadius: 4, background: '#fff', cursor: 'pointer' }}>−</button>
        <div style={{ width: 50, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ width: `${volume * 100}%`, height: '100%', background: '#3b82f6' }} />
        </div>
        <button onClick={() => onVolume(Math.min(1, volume + 0.1))} style={{ ...btnSm, padding: '2px 8px', fontSize: 14, border: '1px solid #e2e8f0', borderRadius: 4, background: '#fff', cursor: 'pointer' }}>+</button>
      </div>
    </div>
  );
}

// ── Sound Wave Visualizer ────────────────────────────────────────────────────
// Deterministic bar heights — NO Math.random() to avoid re-render loops.
const WAVE_BAR_HEIGHTS = [0.4, 0.7, 1.0, 0.85, 0.6, 0.95, 0.75, 0.5];
function SoundWave({ level, color = '#10b981', label, size = 'normal' }) {
  const bars = size === 'small' ? 5 : 8;
  const h = size === 'small' ? 16 : 28;
  const active = level > 0.02;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: h }}>
        {Array.from({ length: bars }).map((_, i) => {
          const barFactor = WAVE_BAR_HEIGHTS[i % WAVE_BAR_HEIGHTS.length];
          const baseHeight = 3;
          const activeHeight = active ? Math.max(baseHeight, level * h * barFactor) : baseHeight;
          return (
            <div
              key={i}
              style={{
                width: size === 'small' ? 2 : 3,
                height: activeHeight,
                background: color,
                borderRadius: 2,
                transition: 'height 0.1s ease',
                opacity: active ? 1 : 0.25,
              }}
            />
          );
        })}
      </div>
      {label && <span style={{ fontSize: 11, color, fontWeight: 600 }}>{label}</span>}
    </div>
  );
}

// ── Live video grid — local camera preview + remote participant cameras ──
function VideoTile({ stream, label, muted = true, isSelf = false }) {
  const ref = (el) => { if (el && el.srcObject !== stream) el.srcObject = stream; };
  return (
    <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', background: '#0f172a', aspectRatio: '4/3' }}>
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted}
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: isSelf ? 'scaleX(-1)' : 'none' }}
      />
      <span style={{
        position: 'absolute', bottom: 4, left: 6, fontSize: 10, fontWeight: 700,
        color: '#fff', background: 'rgba(15,23,42,0.65)', padding: '1px 6px', borderRadius: 4,
      }}>
        {label}
      </span>
    </div>
  );
}

function VideoGrid({ audio, user, participants, teacherId, teacherName }) {
  const remote = Object.entries(audio.remoteStreams || {})
    .filter(([, s]) => s && s.getVideoTracks().some(t => t.readyState === 'live'));
  if (!audio.localVideo && remote.length === 0) return null;
  const nameFor = (uid) => {
    if (String(uid) === String(teacherId)) return teacherName || 'Teacher';
    const p = (participants || []).find(x => String(x.student_id) === String(uid));
    return p?.name || `Student ${uid}`;
  };
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
      gap: 8, margin: '8px 0',
    }}>
      {audio.localVideo && (
        <VideoTile stream={audio.localVideo} label="You" isSelf />
      )}
      {remote.map(([uid, s]) => (
        <VideoTile key={uid} stream={s} label={nameFor(uid)} />
      ))}
    </div>
  );
}


function ParticipantAvatar({ p, size = 56, penHolder, speakPermission, handRaised, isSelf, onGivePen, onRevokePen, onGiveSpeak, onRevokeSpeak, isTeacher, compact }) {
  const hasPen = penHolder === p.student_id;
  const canSpeak = speakPermission === p.student_id;
  const raised = handRaised?.includes(p.student_id);
  return (
    <div style={{ textAlign: 'center', position: 'relative' }}>
      <div style={{
        width: size, height: size, borderRadius: '50%',
        background: `linear-gradient(135deg, #6366f1, #764ba2)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 700, fontSize: size > 40 ? 18 : 14, margin: '0 auto 4px',
        border: hasPen ? '3px solid #f59e0b' : canSpeak ? '3px solid #10b981' : '3px solid transparent',
        position: 'relative',
        boxShadow: canSpeak ? '0 0 8px rgba(16,185,129,0.5)' : 'none',
      }}>
        {p.name?.charAt(0)?.toUpperCase()}
        {hasPen && <span style={{ position: 'absolute', bottom: -2, right: -2, fontSize: size > 40 ? 14 : 10 }}>✍️</span>}
        {canSpeak && <span style={{ position: 'absolute', top: -2, left: -2, fontSize: size > 40 ? 14 : 10 }}>🎙️</span>}
        {raised && <span style={{ position: 'absolute', top: -4, right: -4, fontSize: size > 40 ? 16 : 12, animation: 'bounce 1s infinite' }}>✋</span>}
      </div>
      {!compact && (
        <>
          <div style={{ fontSize: 11, color: '#1e293b', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: size + 10 }}>
            {p.name?.split(' ')[0]}{isSelf && ' (You)'}
          </div>
          {isTeacher && (
            <div style={{ display: 'flex', gap: 2, justifyContent: 'center', marginTop: 2, flexWrap: 'wrap' }}>
              <button onClick={() => hasPen ? onRevokePen?.(p.student_id) : onGivePen?.(p.student_id)}
                style={{ fontSize: 9, padding: '1px 5px', border: '1px solid #e2e8f0', borderRadius: 4, background: hasPen ? '#fef3c7' : '#fff', cursor: 'pointer' }}>
                {hasPen ? 'Revoke Pen' : 'Give Pen'}
              </button>
              <button onClick={() => canSpeak ? onRevokeSpeak?.(p.student_id) : onGiveSpeak?.(p.student_id)}
                style={{ fontSize: 9, padding: '1px 5px', border: '1px solid #e2e8f0', borderRadius: 4, background: canSpeak ? '#d1fae5' : '#fff', cursor: 'pointer' }}>
                {canSpeak ? 'Mute' : 'Speak'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============ Teacher Panel: List + Create ============
export function LiveCoachingTeacherPanel({ classId, token, user, onError, onSuccess }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [students, setStudents] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/classes/${classId}/coaching-sessions`, token);
      setSessions(data || []);
    } catch (e) {
      // silent
    } finally {
      setLoading(false);
    }
  }, [classId, token]);

  useEffect(() => { load(); }, [load]);

  const loadCreateData = useCallback(async () => {
    try {
      const [qz, studs, myClasses] = await Promise.all([
        api.get(`/classes/${classId}/quizzes`, token),
        api.get(`/classes/${classId}/classroom`, token),
        api.get(`/classes/my`, token),
      ]);
      setQuizzes(qz || []);
      setStudents(studs?.students || []);
      setTeacherClasses((myClasses || []).filter(cl => String(cl.id) !== String(classId)));
    } catch (e) {
      onError?.(e.message || 'Could not load data.');
    }
  }, [classId, token]);

  useEffect(() => {
    if (showCreate) loadCreateData();
  }, [showCreate, loadCreateData]);

  if (activeSession) {
    return (
      <LiveCoachingWorkspace
        classId={classId}
        sessionId={activeSession}
        token={token}
        user={user}
        onExit={() => { setActiveSession(null); load(); }}
        onError={onError}
        onSuccess={onSuccess}
      />
    );
  }

  return (
    <div style={{ padding: '12px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 22, color: '#0f4c3a' }}>🎓 Live Coaching Session</h2>
        <button
          onClick={() => setShowCreate(true)}
          style={{ ...btnPrimary, fontSize: 14, padding: '8px 16px' }}
        >
          + New Session
        </button>
      </div>

      {loading && <p style={{ color: '#64748b' }}>Loading sessions…</p>}

      {!loading && sessions.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🎓</div>
          <p>No coaching sessions yet. Create one to start a live session with your class.</p>
        </div>
      )}

      {sessions.length > 0 && (() => {
        const liveSessions = sessions.filter(s => s.status === 'live');
        const upcoming = sessions.filter(s => s.status === 'scheduled');
        const completed = sessions.filter(s => s.status === 'completed');
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {liveSessions.length > 0 && (
              <div>
                <h3 style={{ fontSize: 15, color: '#ef4444', margin: '0 0 8px', fontWeight: 700 }}>🔴 Live Now ({liveSessions.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {liveSessions.map(s => <SessionCard key={s.id} session={s} classId={classId} token={token} onJoin={() => setActiveSession(s.id)} onError={onError} />)}
                </div>
              </div>
            )}
            {upcoming.length > 0 && (
              <div>
                <h3 style={{ fontSize: 15, color: '#3b82f6', margin: '0 0 8px', fontWeight: 700 }}>📅 Upcoming ({upcoming.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {upcoming.map(s => <SessionCard key={s.id} session={s} classId={classId} token={token} onJoin={() => setActiveSession(s.id)} onError={onError} />)}
                </div>
              </div>
            )}
            {completed.length > 0 && (
              <div>
                <h3 style={{ fontSize: 15, color: '#10b981', margin: '0 0 8px', fontWeight: 700 }}>✓ Completed ({completed.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {completed.map(s => <SessionCard key={s.id} session={s} classId={classId} token={token} onJoin={() => setActiveSession(s.id)} onError={onError} />)}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {showCreate && (
        <CreateSessionModal
          classId={classId}
          token={token}
          quizzes={quizzes}
          students={students}
          teacherClasses={teacherClasses}
          onClose={() => setShowCreate(false)}
          onCreated={(sid) => { setShowCreate(false); setActiveSession(sid); load(); }}
          onError={onError}
          onSuccess={onSuccess}
        />
      )}
    </div>
  );
}

function SessionCard({ session, classId, token, onJoin, onError }) {
  const [results, setResults] = useState(null);
  const statusColor = {
    scheduled: '#3b82f6',
    live: '#ef4444',
    completed: '#10b981',
  };
  const statusBg = {
    scheduled: '#eff6ff',
    live: '#fef2f2',
    completed: '#f0fdf4',
  };

  const loadResults = async () => {
    try {
      const r = await api.get(`/classes/${classId}/coaching-sessions/${session.id}/results`, token);
      setResults(r);
    } catch (e) {
      onError?.(e.message);
    }
  };

  return (
    <div style={{
      background: '#fff',
      borderRadius: 12,
      padding: 16,
      boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
      border: `2px solid ${statusColor[session.status] || '#e2e8f0'}`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 17, color: '#1e293b' }}>{session.title}</h3>
          {session.topic && <p style={{ margin: '0 0 4px', fontSize: 13, color: '#64748b' }}>Topic: {session.topic}</p>}
          {session.quiz_title && <p style={{ margin: '0 0 4px', fontSize: 13, color: '#6b21a8' }}>Quiz: {session.quiz_title}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <span style={{
              background: statusBg[session.status] || '#f1f5f9',
              color: statusColor[session.status] || '#64748b',
              padding: '3px 10px',
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 600,
            }}>
              {session.status === 'live' && '🔴 '}{session.status?.toUpperCase()}
            </span>
            <span style={{ fontSize: 12, color: '#64748b', padding: '3px 8px' }}>
              👥 {session.participant_count || 0} attended
            </span>
            {session.scheduled_at && (
              <span style={{ fontSize: 12, color: '#64748b', padding: '3px 8px' }}>
                📅 {new Date(session.scheduled_at).toLocaleString()}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {session.status === 'scheduled' && (
            <button onClick={onJoin} style={btnPrimary}>Start Session</button>
          )}
          {session.status === 'live' && (
            <button onClick={onJoin} style={{ ...btnPrimary, background: '#ef4444' }}>Enter Session</button>
          )}
          {session.status === 'completed' && (
            <button onClick={loadResults} style={btnOutline}>View Results</button>
          )}
        </div>
      </div>

      {results && (
        <SessionResults results={results} />
      )}
    </div>
  );
}

function SessionResults({ results }) {
  return (
    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#0f4c3a' }}>{results.attended_count}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Attended</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#3b82f6' }}>{results.total_questions}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Questions</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#10b981' }}>{results.class_average}%</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Class Average</div>
        </div>
      </div>
      <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f8fafc' }}>
            <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #e2e8f0' }}>Student</th>
            <th style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #e2e8f0' }}>Answered</th>
            <th style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #e2e8f0' }}>Correct</th>
            <th style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #e2e8f0' }}>Score</th>
            <th style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #e2e8f0' }}>%</th>
          </tr>
        </thead>
        <tbody>
          {results.students.map((s, i) => (
            <tr key={i}>
              <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', fontWeight: 600 }}>{s.name}</td>
              <td style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{s.total_answered}</td>
              <td style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{s.correct_count}</td>
              <td style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{s.total_marks}/{results.total_questions}</td>
              <td style={{ textAlign: 'center', padding: '6px 8px', borderBottom: '1px solid #f1f5f9', fontWeight: 700, color: s.percentage >= 80 ? '#10b981' : s.percentage >= 50 ? '#f59e0b' : '#ef4444' }}>{s.percentage}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CreateSessionModal({ classId, token, quizzes, students, teacherClasses = [], onClose, onCreated, onError, onSuccess }) {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [quizId, setQuizId] = useState('');
  const [selectedStudents, setSelectedStudents] = useState(new Set());
  const [countOfficial, setCountOfficial] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedClassIds, setSelectedClassIds] = useState(new Set());

  const toggleClass = (id) => {
    setSelectedClassIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  // AI question generation
  const [showAI, setShowAI] = useState(false);
  const [aiSubject, setAiSubject] = useState('');
  const [aiGrade, setAiGrade] = useState('');
  const [aiNumQuestions, setAiNumQuestions] = useState(5);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [aiApproved, setAiApproved] = useState(false);

  const toggleStudent = (id) => {
    setSelectedStudents(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Generate AI questions for preview
  const generateAIPreview = async () => {
    if (!aiSubject.trim() || !aiGrade.trim()) {
      onError?.('Please select subject and grade for AI generation.');
      return;
    }
    setAiLoading(true);
    setAiApproved(false);
    try {
      const r = await api.post(`/classes/${classId}/ai-quiz/preview`, {
        content: `Generate ${aiNumQuestions} ${aiSubject} questions for ${aiGrade} level. Topic: ${topic || title || 'general'}.`,
        grade_level: aiGrade,
        subject: aiSubject,
      }, token);
      setAiPreview(r.questions || []);
    } catch (e) {
      onError?.(e.message || 'AI generation failed. You can still pick an existing quiz.');
    } finally {
      setAiLoading(false);
    }
  };

  // Create quiz from approved AI questions and link to session
  const createQuizFromAI = async () => {
    if (!aiPreview || aiPreview.length === 0) return;
    setAiLoading(true);
    try {
      const r = await api.post(`/classes/${classId}/ai-quiz/generate`, {
        content: `Generate ${aiPreview.length} ${aiSubject} questions for ${aiGrade} level. Topic: ${topic || title}.`,
        title: `${title || 'Coaching'} — AI Questions`,
        description: `AI-generated for coaching session: ${topic || title}`,
        subject: aiSubject,
        grade_level: aiGrade,
      }, token);
      // Link the new quiz
      if (r.quiz?.id) {
        setQuizId(String(r.quiz.id));
        setAiApproved(true);
        onSuccess?.(`AI quiz created with ${r.questions?.length || aiPreview.length} questions. Review complete — linked to session.`);
      }
    } catch (e) {
      onError?.(e.message || 'Could not create AI quiz.');
    } finally {
      setAiLoading(false);
    }
  };

  const submit = async () => {
    if (!title.trim()) { onError?.('Please enter a session title.'); return; }
    setSaving(true);
    try {
      const result = await api.post(`/classes/${classId}/coaching-sessions`, {
        title: title.trim(),
        topic: topic.trim() || undefined,
        description: description.trim() || undefined,
        scheduled_at: scheduledAt || undefined,
        quiz_id: quizId ? parseInt(quizId) : undefined,
        invited_student_ids: selectedStudents.size > 0 ? [...selectedStudents] : undefined,
        count_toward_official: countOfficial,
        additional_class_ids: selectedClassIds.size > 0 ? [...selectedClassIds].map(id => parseInt(id)) : undefined,
      }, token);
      const extraMsg = selectedClassIds.size > 0 ? ` (+${selectedClassIds.size} other class${selectedClassIds.size > 1 ? 'es' : ''})` : '';
      onSuccess?.(`Session created. Students notified${extraMsg}.`);
      onCreated(result.id);
    } catch (e) {
      onError?.(e.message || 'Could not create session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={onClose}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 24, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 16px', color: '#0f4c3a' }}>Create Coaching Session</h2>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Session Title *</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Fractions Practice"
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '2px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Topic</label>
          <input
            type="text"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            placeholder="e.g. Mathematics – Fractions"
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '2px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Description (optional)</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="What will be covered?"
            rows={2}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '2px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Schedule (optional)</label>
          <input
            type="datetime-local"
            value={scheduledAt}
            onChange={e => setScheduledAt(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '2px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }}
          />
        </div>

        {/* Multi-class selector — invite students from other classes */}
        {teacherClasses.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              Also include other classes (optional)
            </label>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 6px' }}>
              Students from selected classes will be invited to this session too.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 140, overflowY: 'auto', border: '2px solid #e2e8f0', borderRadius: 8, padding: 8 }}>
              {teacherClasses.map(cl => (
                <label key={cl.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer', padding: '4px 6px', borderRadius: 6, background: selectedClassIds.has(String(cl.id)) ? '#eef2ff' : 'transparent' }}>
                  <input
                    type="checkbox"
                    checked={selectedClassIds.has(String(cl.id))}
                    onChange={() => toggleClass(String(cl.id))}
                    style={{ width: 16, height: 16, cursor: 'pointer' }}
                  />
                  <span style={{ fontWeight: 600 }}>{cl.name}</span>
                  {cl.subject && <span style={{ fontSize: 11, color: '#64748b' }}>— {cl.subject}</span>}
                </label>
              ))}
            </div>
            {selectedClassIds.size > 0 && (
              <p style={{ fontSize: 11, color: '#667eea', margin: '4px 0 0', fontWeight: 600 }}>
                ✓ {selectedClassIds.size} additional class{selectedClassIds.size > 1 ? 'es' : ''} selected
              </p>
            )}
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Quiz (optional)</label>
          <select
            value={quizId}
            onChange={e => setQuizId(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '2px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }}
          >
            <option value="">No exercise (audio only)</option>
            {quizzes.map(q => (
              <option key={q.id} value={q.id}>{q.title}</option>
            ))}
          </select>
          {quizId && (
            <p style={{ fontSize: 11, color: '#10b981', margin: '4px 0 0' }}>✓ Linked to existing quiz (original quiz won't be modified)</p>
          )}
        </div>

        {/* AI Question Generation */}
        <div style={{ marginBottom: 12, padding: 12, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
          <button
            onClick={() => setShowAI(!showAI)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #667eea', background: '#f0f2ff', color: '#667eea', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            🤖 Generate AI Questions {showAI ? '▲' : '▼'}
          </button>
          {showAI && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 8px' }}>
                AI generates questions → you review & approve → quiz is created and linked to this session.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                <select value={aiSubject} onChange={e => setAiSubject(e.target.value)} style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 13 }}>
                  <option value="">Subject…</option>
                  <option>Mathematics</option>
                  <option>English</option>
                  <option>Kinyarwanda</option>
                  <option>Science and Elementary Technology (SET)</option>
                  <option>Social and Religious Studies (SST)</option>
                  <option>Physics</option>
                  <option>Chemistry</option>
                  <option>Biology</option>
                  <option>Geography</option>
                  <option>History</option>
                </select>
                <select value={aiGrade} onChange={e => setAiGrade(e.target.value)} style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 13 }}>
                  <option value="">Grade…</option>
                  {['P1','P2','P3','P4','P5','P6','S1','S2','S3','S4','S5','S6'].map(g => <option key={g}>{g}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 12, color: '#64748b' }}>Questions:</label>
                <select value={aiNumQuestions} onChange={e => setAiNumQuestions(parseInt(e.target.value))} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 13 }}>
                  {[3, 5, 8, 10, 15].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <button onClick={generateAIPreview} disabled={aiLoading} style={{ ...btnPrimary, ...btnSm, marginLeft: 'auto' }}>
                  {aiLoading ? 'Generating…' : 'Preview Questions'}
                </button>
              </div>

              {/* AI Preview — teacher reviews before approving */}
              {aiPreview && aiPreview.length > 0 && (
                <div style={{ marginTop: 8, padding: 8, background: '#fff', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#0f4c3a', margin: '0 0 8px' }}>
                    📋 Review {aiPreview.length} AI-generated questions:
                  </p>
                  <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                    {aiPreview.map((q, i) => (
                      <div key={i} style={{ padding: '6px 0', borderBottom: i < aiPreview.length - 1 ? '1px solid #f1f5f9' : 'none', fontSize: 12 }}>
                        <strong>Q{i + 1}.</strong> {q.question}
                        {q.correct_answer && <span style={{ color: '#10b981', marginLeft: 8 }}>→ {q.correct_answer}</span>}
                      </div>
                    ))}
                  </div>
                  {!aiApproved ? (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button onClick={createQuizFromAI} disabled={aiLoading} style={{ ...btnPrimary, ...btnSm }}>
                        {aiLoading ? 'Creating…' : '✓ Approve & Create Quiz'}
                      </button>
                      <button onClick={() => setAiPreview(null)} style={{ ...btnOutline, ...btnSm }}>Discard</button>
                    </div>
                  ) : (
                    <p style={{ fontSize: 12, color: '#10b981', fontWeight: 600, margin: '8px 0 0' }}>
                      ✓ Approved! AI quiz created and linked to this session.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
            Invite Students (leave empty to invite whole class)
          </label>
          <div style={{ maxHeight: 150, overflowY: 'auto', border: '2px solid #e2e8f0', borderRadius: 8, padding: 8 }}>
            {students.map(s => (
              <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', cursor: 'pointer', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={selectedStudents.has(s.id)}
                  onChange={() => toggleStudent(s.id)}
                />
                {s.name}
              </label>
            ))}
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={countOfficial} onChange={e => setCountOfficial(e.target.checked)} />
          Count toward official assessment
        </label>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button style={btnOutline} onClick={onClose}>Cancel</button>
          <button style={btnPrimary} onClick={submit} disabled={saving}>
            {saving ? 'Creating…' : 'Create Session'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============ Teacher Live Session Workspace ============
function LiveCoachingWorkspace({ classId, sessionId, token, user, onExit, onError, onSuccess }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showWhiteboard, setShowWhiteboard] = useState(true);
  const [showExercises, setShowExercises] = useState(false);
  const canvasRef = useRef(null);
  const saveTimer = useRef(null);

  // Load session detail
  useEffect(() => {
    (async () => {
      try {
        const data = await api.get(`/classes/${classId}/coaching-sessions/${sessionId}`, token);
        setSession(data);
        if (data.status === 'scheduled') {
          await api.put(`/classes/${classId}/coaching-sessions/${sessionId}`, { status: 'live' }, token);
        }
      } catch (e) {
        onError?.(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [classId, sessionId, token]);

  // Poll state
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active) return;
      try {
        const s = await api.get(`/classes/${classId}/coaching-sessions/${sessionId}/state`, token);
        if (active) setState(s);
      } catch (e) { /* silent */ }
    };
    poll();
    const interval = setInterval(poll, POLL_MS);
    return () => { active = false; clearInterval(interval); };
  }, [classId, sessionId, token]);

  const participants = state?.participants || [];
  const canSpeak = true; // Teacher can always speak

  // WebRTC audio
  const audio = useCoachingAudio({
    classId, sessionId, token, user, canSpeak, participants, isTeacher: true,
  });

  const updateState = async (changes) => {
    try {
      await api.put(`/classes/${classId}/coaching-sessions/${sessionId}/state`, changes, token);
    } catch (e) {
      onError?.(e.message);
    }
  };

  // Debounced whiteboard save — students see it live via state polling
  const onWhiteboardChange = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (canvasRef.current) {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        await updateState({ whiteboard_data: dataUrl });
      }
    }, 500);
  }, [classId, sessionId, token]); // eslint-disable-line

  const finishSession = async () => {
    if (!confirm('Finish this coaching session? Results will be available.')) return;
    try {
      await api.post(`/classes/${classId}/coaching-sessions/${sessionId}/save-results`, {}, token);
      await api.put(`/classes/${classId}/coaching-sessions/${sessionId}`, { status: 'completed' }, token);
      onSuccess?.('Session completed and results saved.');
      onExit();
    } catch (e) {
      onError?.(e.message);
    }
  };

  const deleteSession = async () => {
    if (!confirm('DELETE this coaching session permanently? This cannot be undone.')) return;
    if (!confirm('Are you absolutely sure? All data will be lost.')) return;
    try {
      await api.delete(`/classes/${classId}/coaching-sessions/${sessionId}`, token);
      onSuccess?.('Session deleted.');
      onExit();
    } catch (e) {
      onError?.(e.message);
    }
  };

  // Hand raise management
  const handRaised = state?.hand_raised ? (typeof state.hand_raised === 'string' ? JSON.parse(state.hand_raised) : state.hand_raised) : [];

  const toggleExercises = () => {
    const next = !showExercises;
    setShowExercises(next);
    updateState({ show_exercises: next });
  };

  // Results state - must be before any early returns (React hooks rule)
  const [results, setResults] = useState(null);
  // Fetch results when session completes
  useEffect(() => {
    if (state?.status === 'completed' && !results) {
      api.get(`/classes/${classId}/coaching-sessions/${sessionId}/results`, token)
        .then(r => setResults(r))
        .catch(() => {});
    }
  }, [state?.status, classId, sessionId, token, results]);

  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Loading session…</div>;

  const questions = session?.questions || [];
  const isPaused = state?.is_paused;
  const speakPermission = state?.speak_permission_id;
  const penHolder = state?.pen_holder_id;
  const canDraw = !penHolder || penHolder === user.id;

  return (
    <div style={{ padding: '8px 0', minHeight: '60vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: '#0f4c3a' }}>🎓 {session?.title}</h2>
          {session?.topic && <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>{session.topic}</p>}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ background: isPaused ? '#fef3c7' : '#fef2f2', color: isPaused ? '#92400e' : '#ef4444', padding: '4px 12px', borderRadius: 12, fontSize: 12, fontWeight: 700 }}>
            {isPaused ? '⏸ PAUSED' : '🔴 LIVE'}
          </span>
          <span style={{ fontSize: 11, color: '#64748b' }}>👥 {participants.length}</span>
          {audio.connected && <span style={{ fontSize: 11, color: '#10b981' }}>🎙 {audio.peerCount}</span>}
        </div>
      </div>

      {/* Control bar */}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12, padding: 8, background: '#fff', borderRadius: 8, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
        <AudioControls
          micOn={audio.micOn} volume={audio.volume} audioEnabled={audio.audioEnabled}
          onToggleMic={audio.toggleMic} onVolume={audio.changeVolume} onToggleAudio={audio.toggleAudio}
          canSpeak={true} label="Teacher"
          cameraOn={audio.cameraOn} onToggleCamera={audio.toggleCamera}
        />
        {audio.needsTap && (
          <button
            onClick={audio.resumeAudio}
            style={{ padding: '6px 14px', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 8, background: '#ef4444', color: '#fff', cursor: 'pointer' }}
          >
            🔊 Tap to enable sound
          </button>
        )}
        <div style={{ width: 1, height: 24, background: '#e2e8f0' }} />
        <button style={{ ...btnOutline, ...btnSm }} onClick={() => setShowWhiteboard(!showWhiteboard)}>
          {showWhiteboard ? 'Hide Board' : 'Show Board'}
        </button>
        {questions.length > 0 && (
          <button style={{ ...btnSm, padding: '4px 10px', fontSize: 12, border: 'none', borderRadius: 6, cursor: 'pointer', background: showExercises ? '#667eea' : '#e2e8f0', color: showExercises ? '#fff' : '#64748b', fontWeight: 700 }} onClick={toggleExercises}>
            {showExercises ? '📋 Close Quiz' : '📋 Open Quiz'}
          </button>
        )}
        <button style={{ ...btnOutline, ...btnSm }} onClick={() => updateState({ is_paused: !isPaused })}>
          {isPaused ? '▶ Resume' : '⏸ Pause'}
        </button>
        <div style={{ width: 1, height: 24, background: '#e2e8f0' }} />
        <button style={btnDanger} onClick={finishSession}>Finish</button>
        <button style={{ ...btnOutline, ...btnSm }} onClick={onExit}>Exit</button>
        <button style={{ ...btnSm, padding: '4px 10px', fontSize: 11, border: '1px solid #ef4444', borderRadius: 6, background: '#fff', color: '#ef4444', cursor: 'pointer' }} onClick={deleteSession}>🗑 Delete</button>
      </div>

      {/* Live video — shown when any camera is on */}
      <VideoGrid audio={audio} user={user} participants={participants} teacherId={session?.teacher_id} teacherName="Teacher" />

      {/* Main area: whiteboard + quiz status + participants */}
      <div style={{ display: 'flex', gap: 12, flexDirection: 'column' }}>
        {showWhiteboard && (
          <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden', position: 'relative' }}>
            <Whiteboard
              live
              canDraw={canDraw}
              externalCanvasRef={canvasRef}
              onDataChange={onWhiteboardChange}
              initialData={state?.whiteboard_data}
              height={420}
            />
            {!canDraw && (
              <div style={{ padding: '6px 12px', background: '#fef3c7', fontSize: 12, color: '#92400e', textAlign: 'center' }}>
                ✍️ {state?.pen_holder_name} has the pen
              </div>
            )}
            {session?.quiz_id && (
              <LiveQuizBoard classId={classId} sessionId={sessionId} token={token} isTeacher />
            )}
          </div>
        )}
        {showExercises && session?.quiz_id && (
          <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', padding: 18 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 16, color: '#0f4c3a', textAlign: 'center' }}>📋 Quiz is open{session.quiz_title ? `: ${session.quiz_title}` : ''}</h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b', textAlign: 'center' }}>Students take it in the normal quiz view — marking and reports are the same as class quizzes.</p>
            {/* Read-only preview for the teacher — questions only, answers are never shown */}
            <div className="quiz-question" style={{ maxHeight: 420, overflowY: 'auto' }}>
              {questions.map((q, i) => {
                const qtype = q.question_type || 'multiple_choice';
                const letters = ['a', 'b', 'c', 'd'].filter(l => q[`option_${l}`]);
                return (
                  <div key={q.id} style={{ marginBottom: 18 }}>
                    {q.passage && (
                      <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, padding: '10px 14px', marginBottom: 8, fontSize: 13, color: '#1e293b', whiteSpace: 'pre-wrap' }}>
                        {q.passage}
                      </div>
                    )}
                    <h4 style={{ fontSize: 14, fontWeight: 600, margin: '0 0 8px' }}>Q{i + 1}: {q.question}</h4>
                    {qtype === 'fill_blank' ? (
                      <div style={{ fontSize: 13, color: '#64748b' }}>Fill in the blank</div>
                    ) : (
                      <div className="quiz-options">
                        {letters.map(opt => (
                          <div key={opt} className="quiz-option">
                            <span className="quiz-option-letter">{opt.toUpperCase()}.</span>
                            <span>{q[`option_${opt}`]}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Participants panel */}
        <div style={{
          padding: 8, background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textAlign: 'center', marginBottom: 8 }}>
            👥 Online ({participants.length})
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))',
            gap: 16,
          }}>
            {participants.length === 0 && (
              <p style={{ color: '#64748b', textAlign: 'center', fontSize: 12 }}>Waiting…</p>
            )}
            {participants.map(p => (
              <ParticipantAvatar
                key={p.student_id}
                p={p}
                size={64}
                penHolder={penHolder}
                speakPermission={speakPermission}
                handRaised={handRaised}
                isTeacher={true}
                onGivePen={(sid) => updateState({ pen_holder_id: sid })}
                onRevokePen={() => updateState({ pen_holder_id: null })}
                onGiveSpeak={(sid) => updateState({ speak_permission_id: sid })}
                onRevokeSpeak={() => updateState({ speak_permission_id: null })}
              />
            ))}
          </div>
          {/* Hand-raised queue */}
          {handRaised.length > 0 && (
            <div style={{ marginTop: 8, padding: 6, background: '#fef3c7', borderRadius: 6, fontSize: 11 }}>
              <div style={{ fontWeight: 700, color: '#92400e', marginBottom: 4 }}>✋ Raised hands:</div>
              {handRaised.map(sid => {
                const stu = participants.find(p => p.student_id === sid);
                return (
                  <div key={sid} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0' }}>
                    <span>{stu?.name?.split(' ')[0] || 'Student'}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => { updateState({ speak_permission_id: sid, hand_raised: handRaised.filter(id => id !== sid) }); }} style={{ fontSize: 9, padding: '1px 5px', border: '1px solid #10b981', borderRadius: 3, background: '#d1fae5', cursor: 'pointer' }}>Allow</button>
                      <button onClick={() => updateState({ hand_raised: handRaised.filter(id => id !== sid) })} style={{ fontSize: 9, padding: '1px 5px', border: '1px solid #e2e8f0', borderRadius: 3, background: '#fff', cursor: 'pointer' }}>Clear</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

// ============ Student Panel ============
export function LiveCoachingStudentPanel({ classId, token, user, onError, onSuccess, autoJoinSessionId }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/classes/${classId}/coaching-sessions`, token);
      setSessions(data || []);
    } catch (e) { /* silent */ }
    finally { setLoading(false); }
  }, [classId, token]);

  useEffect(() => { load(); }, [load]);

  // "JOIN Teacher" banner pressed — go straight into the live room
  useEffect(() => {
    if (autoJoinSessionId && !loading && !activeSession) setActiveSession(autoJoinSessionId);
  }, [autoJoinSessionId, loading]); // eslint-disable-line

  if (activeSession) {
    return (
      <LiveCoachingStudentView
        classId={classId}
        sessionId={activeSession}
        token={token}
        user={user}
        onExit={() => { setActiveSession(null); load(); }}
        onError={onError}
      />
    );
  }

  return (
    <div style={{ padding: '12px 0' }}>
      <h2 style={{ margin: '0 0 16px', fontSize: 22, color: '#0f4c3a' }}>🎓 Live Coaching Sessions</h2>

      {loading && <p style={{ color: '#64748b' }}>Loading…</p>}

      {!loading && sessions.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🎓</div>
          <p>No coaching sessions yet. When your teacher creates one, you'll see it here.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {sessions.map(s => (
          <StudentSessionCard key={s.id} session={s} onJoin={() => setActiveSession(s.id)} />
        ))}
      </div>
    </div>
  );
}

function StudentSessionCard({ session, onJoin }) {
  const statusColor = { scheduled: '#3b82f6', live: '#ef4444', completed: '#10b981' };
  const statusBg = { scheduled: '#eff6ff', live: '#fef2f2', completed: '#f0fdf4' };

  return (
    <div style={{
      background: '#fff', borderRadius: 12, padding: 16,
      boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
      border: `2px solid ${session.is_invited ? statusColor[session.status] || '#e2e8f0' : '#f1f5f9'}`,
      opacity: session.is_invited ? 1 : 0.6,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{session.title}</h3>
          {session.topic && <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{session.topic}</p>}
          <span style={{
            background: statusBg[session.status], color: statusColor[session.status],
            padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600, display: 'inline-block', marginTop: 6,
          }}>
            {session.status === 'live' && '🔴 '}{session.status?.toUpperCase()}
          </span>
        </div>
        <div>
          {session.status === 'live' && session.is_invited && (
            <button style={{ ...btnPrimary, background: '#ef4444' }} onClick={onJoin}>Join Now</button>
          )}
          {session.status === 'scheduled' && session.is_invited && (
            <span style={{ fontSize: 13, color: '#3b82f6' }}>📅 Invited</span>
          )}
          {session.status === 'completed' && (
            <span style={{ fontSize: 13, color: '#10b981' }}>✓ Completed</span>
          )}
        </div>
      </div>
    </div>
  );
}

function LiveCoachingStudentView({ classId, sessionId, token, user, onExit, onError }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stateLoading, setStateLoading] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const saveTimer = useRef(null);

  // Join session
  useEffect(() => {
    (async () => {
      try {
        await api.post(`/classes/${classId}/coaching-sessions/${sessionId}/join`, {}, token);
        const data = await api.get(`/classes/${classId}/coaching-sessions/${sessionId}`, token);
        setSession(data);
      } catch (e) {
        onError?.(e.message);
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      api.post(`/classes/${classId}/coaching-sessions/${sessionId}/leave`, {}, token).catch(() => {});
    };
  }, [classId, sessionId, token]);

  // Poll state
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active) return;
      try {
        const s = await api.get(`/classes/${classId}/coaching-sessions/${sessionId}/state`, token);
        if (active) {
          setState(s);
          setStateLoading(false);
        }
      } catch (e) { /* silent */ }
    };
    poll();
    const interval = setInterval(poll, POLL_MS);
    return () => { active = false; clearInterval(interval); };
  }, [classId, sessionId, token]);

  const participants = state?.participants || [];
  const handRaisedList = state?.hand_raised ? (typeof state.hand_raised === 'string' ? JSON.parse(state.hand_raised) : state.hand_raised) : [];

  // Include the teacher in the audio mesh — they're not in the participants
  // list (it's students-only), so without this the student can only wait for
  // the teacher's offer instead of also initiating a connection back.
  const audioParticipants = useMemo(() => {
    const list = [...participants];
    const tid = session?.teacher_id;
    if (tid && String(tid) !== String(user.id) && !list.some((p) => String(p.student_id) === String(tid))) {
      list.push({ student_id: tid, name: session?.teacher_name || 'Teacher' });
    }
    return list;
  }, [participants, session?.teacher_id, session?.teacher_name, user.id]);

  // WebRTC audio — mic is open for everyone; each person self-mutes when needed
  const audio = useCoachingAudio({
    classId, sessionId, token, user, canSpeak: true, participants: audioParticipants, isTeacher: false,
  });

  // Hand raise
  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    const currentList = handRaisedList.filter(id => id !== user.id);
    if (next) currentList.push(user.id);
    api.put(`/classes/${classId}/coaching-sessions/${sessionId}/state`, { hand_raised: currentList }, token).catch(() => {});
  };

  // Debounced whiteboard save — only students holding the pen can draw
  const onWhiteboardChange = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (canvasRef.current) {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        api.put(`/classes/${classId}/coaching-sessions/${sessionId}/state`, { whiteboard_data: dataUrl }, token).catch(() => {});
      }
    }, 500);
  }, [classId, sessionId, token]);

  // Results state - must be before any early returns (React hooks rule)
  const [results, setResults] = useState(null);
  // Fetch results when session completes
  useEffect(() => {
    if (state?.status === 'completed' && !results) {
      api.get(`/classes/${classId}/coaching-sessions/${sessionId}/results`, token)
        .then(r => setResults(r))
        .catch(() => {});
    }
  }, [state?.status, classId, sessionId, token, results]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 16 }}>Joining session…</div>;
  if (stateLoading) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 16 }}>Loading live session…</div>;

  const isLive = state?.status === 'live';
  const isPaused = state?.is_paused;
  const showExercises = state?.show_exercises;
  const speakPermission = state?.speak_permission_id;
  const penHolder = state?.pen_holder_id;
  const hasPen = penHolder === user.id;
  const canDraw = hasPen;



  if (!isLive && state?.status === 'completed' && results) {
    const myResult = results.students?.find(s => s.student_id === user.id);
    return (
      <div style={{ padding: 20, maxWidth: 600, margin: '0 auto' }}>
        <div style={{ background: 'white', borderRadius: 16, padding: 32, textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: 48 }}>{myResult ? (myResult.percentage >= 70 ? '🎉' : myResult.percentage >= 50 ? '👍' : '📚') : '🙏'}</div>
          <h2 style={{ margin: '8px 0', fontSize: 22 }}>Coaching Session Complete!</h2>
          {myResult && (
            <>
              <div style={{ fontSize: 42, fontWeight: 700, color: '#667eea', margin: '16px 0' }}>
                {myResult.total_marks}/{results.total_questions}
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: myResult.percentage >= 70 ? '#27ae60' : myResult.percentage >= 50 ? '#f59e0b' : '#e74c3c', marginBottom: 8 }}>
                {myResult.percentage}%
              </div>
              <div style={{ fontSize: 15, color: '#666', marginBottom: 20 }}>
                {myResult.correct_count} correct, {myResult.total_answered - myResult.correct_count - myResult.review_count} incorrect{myResult.review_count > 0 ? ', ' + myResult.review_count + ' pending review' : ''}
              </div>
            </>
          )}
          {!myResult && (
            <p style={{ color: '#666', fontSize: 15, margin: '16px 0 20px' }}>You did not answer any questions in this session.</p>
          )}
          <div style={{ background: '#f8fafc', borderRadius: 12, padding: 16, marginTop: 16, textAlign: 'left' }}>
            <strong style={{ fontSize: 14, color: '#0f4c3a' }}>Class Results</strong>
            <p style={{ fontSize: 13, color: '#666', margin: '4px 0' }}>
              {results.attended_count} student(s) attended, class average: {results.class_average}%
            </p>
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {results.students?.slice(0, 10).map((s, i) => (
                <div key={s.student_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: 8, background: s.student_id === user.id ? '#eef2ff' : '#fff', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, color: '#64748b', fontSize: 13 }}>#{i + 1}</span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{s.name}</span>
                    {s.student_id === user.id && <span style={{ fontSize: 11, color: '#667eea', fontWeight: 700 }}>(You)</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>{s.total_marks}/{results.total_questions}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: s.percentage >= 70 ? '#27ae60' : s.percentage >= 50 ? '#f59e0b' : '#e74c3c' }}>{s.percentage}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isLive) {
    return (
      <div style={{ padding: 20, textAlign: 'center' }}>
        <p style={{ fontSize: 18, color: '#64748b' }}>This session is not live.</p>
        <button style={{ ...btnOutline, marginTop: 12 }} onClick={onExit}>Back</button>
      </div>
    );
  }

  return (
    <div style={{ padding: '8px 0', minHeight: '60vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: '#0f4c3a' }}>🎓 {session?.title}</h2>
          <span style={{ background: isPaused ? '#fef3c7' : '#fef2f2', color: isPaused ? '#92400e' : '#ef4444', padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700 }}>
            {isPaused ? '⏸ PAUSED' : '🔴 LIVE'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#64748b' }}>👥 {participants.length} online</span>
          {audio.connected && <span style={{ fontSize: 11, color: '#10b981' }}>🎙 on</span>}
          <button style={{ ...btnSm, padding: '4px 10px', fontSize: 12, border: handRaised ? 'none' : '1px solid #f59e0b', borderRadius: 6, background: handRaised ? '#f59e0b' : '#fff', color: handRaised ? '#fff' : '#f59e0b', cursor: 'pointer', fontWeight: 700 }} onClick={toggleHandRaise}>
            {handRaised ? '✋ Lower' : '✋ Raise Hand'}
          </button>
          <button style={{ ...btnOutline, ...btnSm }} onClick={onExit}>Leave</button>
        </div>
      </div>

      {/* Audio controls + timer */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12, padding: 8, background: '#fff', borderRadius: 8, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
        <AudioControls
          micOn={audio.micOn} volume={audio.volume} audioEnabled={audio.audioEnabled}
          onToggleMic={audio.toggleMic} onVolume={audio.changeVolume} onToggleAudio={audio.toggleAudio}
          canSpeak={true}
          cameraOn={audio.cameraOn} onToggleCamera={audio.toggleCamera}
        />
        {audio.needsTap && (
          <button
            onClick={audio.resumeAudio}
            style={{ padding: '6px 14px', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 8, background: '#ef4444', color: '#fff', cursor: 'pointer' }}
          >
            🔊 Tap to hear the teacher
          </button>
        )}
        {audio.micOn && <SoundWave level={audio.speakingLevel} color="#10b981" label="You" />}
        {Object.entries(audio.remoteSpeaking || {}).filter(([_, lvl]) => lvl > 0.05).map(([uid, lvl]) => {
          const p = participants.find(pp => String(pp.student_id) === String(uid));
          const isTeacher = !p;
          return <SoundWave key={uid} level={lvl} color={isTeacher ? '#ef4444' : '#3b82f6'} label={isTeacher ? 'Teacher' : (p?.name?.split(' ')[0] || 'Student')} size="small" />;
        })}
        {!audio.micOn && <span style={{ fontSize: 12, color: '#f59e0b', fontWeight: 700 }}>🔇 Muted — tap 🎙 to speak</span>}
        {audio.micOn && <span style={{ fontSize: 12, color: '#10b981', fontWeight: 700 }}>🎙️ You are live — everyone can hear you</span>}
      </div>

      {/* Live video — shown when any camera is on */}
      <VideoGrid audio={audio} user={user} participants={participants} teacherId={session?.teacher_id} teacherName={session?.teacher_name || 'Teacher'} />

      {/* Paused indicator */}
      {isPaused && (
        <div style={{ textAlign: 'center', padding: 20, color: '#92400e', fontSize: 16, fontWeight: 600 }}>
          ⏸ Session paused by teacher. Please wait…
        </div>
      )}

      {/* Live whiteboard — teacher writes, students watch; pen holder can draw */}
      {!isPaused && (
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden', marginBottom: 16, position: 'relative' }}>
          <div style={{ padding: 8, borderBottom: '1px solid #e2e8f0', fontSize: 13, color: '#64748b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{hasPen ? '✍️ You have the pen!' : state?.pen_holder_name ? `${state.pen_holder_name} is writing…` : '🖊️ Class whiteboard'}</span>
          </div>
          <Whiteboard
            live
            canDraw={canDraw}
            externalCanvasRef={canvasRef}
            onDataChange={onWhiteboardChange}
            initialData={state?.whiteboard_data}
            height={420}
          />
          {session?.quiz_id && (
            <LiveQuizBoard classId={classId} sessionId={sessionId} token={token} isTeacher={false} />
          )}
        </div>
      )}

      {/* Live quiz — the quiz opens right here in the session, no navigation away */}
      {!isPaused && showExercises && session?.quiz_id && (
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginBottom: 16, padding: 18 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 16, color: '#0f4c3a', textAlign: 'center' }}>📋 Quiz is open{session.quiz_title ? `: ${session.quiz_title}` : ''}</h3>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b', textAlign: 'center' }}>Take it now — your marks are saved like a normal quiz and the class sees the live top 5.</p>
          <TakeQuiz classId={classId} quizId={session.quiz_id} embedded onExit={() => {}} />
        </div>
      )}

      {/* Online participants grid — students see each other */}
      {!isPaused && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginBottom: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, color: '#0f4c3a' }}>👥 Online ({participants.length})</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 12 }}>
            {participants.map(p => (
              <ParticipantAvatar
                key={p.student_id}
                p={p}
                size={48}
                penHolder={penHolder}
                speakPermission={speakPermission}
                handRaised={handRaisedList}
                isSelf={p.student_id === user.id}
                isTeacher={false}
              />
            ))}
          </div>
        </div>
      )}

      {/* Paused indicator */}
      {isPaused && (
        <div style={{ textAlign: 'center', padding: 20, color: '#92400e', fontSize: 16, fontWeight: 600 }}>
          ⏸ Session paused by teacher. Please wait…
        </div>
      )}

      {!showExercises && session?.quiz_id && !isPaused && (
        <div style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
          Waiting for the teacher to open the quiz…
        </div>
      )}
    </div>
  );
}
