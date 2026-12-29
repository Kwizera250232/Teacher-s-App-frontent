import { useState, useEffect } from 'react';
import Mbaza from './Mbaza';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, UPLOADS_BASE } from '../api';
import { useAuth } from '../context/AuthContext';
import JoinClassModal from '../components/JoinClassModal';
import DonateButton from '../components/DonateButton';
import ParentInviteModal from '../components/ParentInviteModal';
import CompositionStatusPanel from '../components/CompositionStatusPanel';
import ClassMomentsFold from '../components/classMoments/ClassMomentsFold';
import QuizTeacherCommentPopup from '../components/quizReflection/QuizTeacherCommentPopup';
import { LiveCoachingStudentPanel } from '../components/LiveCoachingPanel';
import RecordedLessons from '../components/RecordedLessons';
import StudentPremiumCard from '../components/StudentPremiumCard';
import AlumniWelcome from '../pages/alumni/AlumniWelcome';
import { useClassMomentAlerts } from '../hooks/useClassMomentAlerts';
import { classMomentDetailPath } from '../utils/classMomentPaths';
import '../components/classMoments/ClassMoments.css';
import './Dashboard.css';
import './MobileDashboard.css';
import './PremiumStudentTheme.css';
import './AdminDashboard.css';

const DEFAULT_AVATAR = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"%3E%3Crect fill="%23e8eaf6" width="80" height="80"/%3E%3Ctext x="40" y="45" font-size="32" text-anchor="middle" fill="%23667eea"%3E👤%3C/text%3E%3C/svg%3E';

const TABS = [
  { id: 'classes', icon: '📚', label: 'My Classes' },
  { id: 'classnow', icon: '📸', label: 'Class Now' },
  { id: 'coaching', icon: '🎓', label: 'Coaching' },
  { id: 'tools', icon: '⚡', label: 'Tools' },
  { id: 'profile', icon: '👤', label: 'Profile' },
];

export default function StudentDashboard() {
  const { user, token, logout, isImpersonating, stopImpersonation } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [showMbaza, setShowMbaza] = useState(false);
  const [momentPreview, setMomentPreview] = useState(null);
  const [classes, setClasses] = useState([]);
  const [showJoin, setShowJoin] = useState(false);
  const [error, setError] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [dismissed, setDismissed] = useState(() => JSON.parse(localStorage.getItem('dismissed_announcements') || '[]'));
  const [quickNote, setQuickNote] = useState(null);
  const [showParentInvite, setShowParentInvite] = useState(false);
  const [showCompositionStatus, setShowCompositionStatus] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('classes');
  const [classesView, setClassesView] = useState('menu');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [coachingClassId, setCoachingClassId] = useState(null);
  const [coachingLessons, setCoachingLessons] = useState([]); // recorded lessons across all my classes
  const [coachingLessonsLoaded, setCoachingLessonsLoaded] = useState(false);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [liveSessions, setLiveSessions] = useState([]);
  const [autoJoinSession, setAutoJoinSession] = useState(null);

  const openStatus = () => {
    setStatusPickerOpen(false);
    setShowCompositionStatus(true);
  };

  const loadClasses = () => {
    // Show last-known classes instantly — network latency shouldn't block the UI.
    try { const c = JSON.parse(localStorage.getItem('cached_classes') || '[]'); if (c.length) setClasses(c); } catch {}
    api.get('/classes/my', token).then(data => {
      setClasses(data);
      try { localStorage.setItem('cached_classes', JSON.stringify(data)); } catch {}
    }).catch(e => {
      if (!navigator.onLine) {
        try { const c = JSON.parse(localStorage.getItem('cached_classes') || '[]'); setClasses(c); } catch {}
      } else {
        setError(e.message);
      }
    });
  };

  const dismissAnnouncement = (id) => {
    const updated = [...dismissed, id];
    setDismissed(updated);
    localStorage.setItem('dismissed_announcements', JSON.stringify(updated));
  };

  useClassMomentAlerts(token, user?.role);

  useEffect(() => { loadClasses(); }, []);
  useEffect(() => {
    if (!token) return undefined;
    const load = () => api.get('/messages/unread-count', token).then(r => setUnreadMsgs(r?.count || 0)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [token]);
  useEffect(() => { setClassesView('menu'); }, [activeTab]);
  // Poll for live coaching sessions — the "JOIN Teacher" banner
  useEffect(() => {
    if (!token || !user?.id) return undefined;
    const load = () => api.get(`/classes/coaching-sessions/student/${user.id}`, token)
      .then((rows) => setLiveSessions((Array.isArray(rows) ? rows : []).filter((s) => s.status === 'live')))
      .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [token, user?.id]);
  useEffect(() => {
    if (activeTab !== 'coaching') return;
    api.get('/classes/lessons/mine', token)
      .then(rows => { setCoachingLessons(Array.isArray(rows) ? rows : []); setCoachingLessonsLoaded(true); })
      .catch(() => setCoachingLessonsLoaded(true));
  }, [activeTab, token]);

  useEffect(() => {
    api.get('/admin/user-announcements', token).then(setAnnouncements).catch(() => {});
  }, []);
  useEffect(() => {
    api.get('/class-moments/preview', token).then(setMomentPreview).catch(() => {});
  }, [token]);
  useEffect(() => {
    if (user?.is_alumni && !localStorage.getItem('alumni_welcomed')) {
      setShowOnboarding(true);
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') === '1') {
      setShowCompositionStatus(true);
      setStatusPickerOpen(true);
      window.history.replaceState({}, '', '/student/dashboard');
    }
  }, [user]);
  useEffect(() => {
    const momentId = searchParams.get('moment');
    if (momentId) {
      navigate(classMomentDetailPath('student', momentId), { replace: true });
    }
  }, [searchParams, navigate]);

  const saveQuickNote = async () => {
    if (!quickNote?.text?.trim()) return;
    setQuickNote(q => ({ ...q, saving: true }));
    try {
      await api.post('/student/notes', {
        title: quickNote.text.trim().slice(0, 60) || 'Note',
        content: quickNote.text.trim(),
        color: '#fff9c4',
      }, token);
      setQuickNote(null);
    } catch {
      setQuickNote(q => ({ ...q, saving: false }));
    }
  };

  return (
    <div className="admin-layout student-mobile-menu">
      <QuizTeacherCommentPopup token={token} />
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="admin-sidebar-brand">
          <span className="admin-logo">🎓</span>
          {sidebarOpen && <span className="admin-brand-text">UClass Student</span>}
        </div>
        <nav className="admin-nav">
          {TABS.map(t => (
            <button
              key={t.id}
              type="button"
              className={`admin-nav-item ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(t.id);
                if (window.matchMedia('(max-width: 980px)').matches) setSidebarOpen(false);
              }}
            >
              <span className="admin-nav-icon">{t.icon}</span>
              {sidebarOpen && <span className="admin-nav-label">{t.label}</span>}
            </button>
          ))}
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => navigate('/messages')}
            style={{ position: 'relative' }}
          >
            <span className="admin-nav-icon">💬</span>
            {sidebarOpen && <span className="admin-nav-label">Messages</span>}
            {unreadMsgs > 0 && (
              <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
            )}
          </button>
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => navigate('/student/textbooks')}
          >
            <span className="admin-nav-icon">📖</span>
            {sidebarOpen && <span className="admin-nav-label">REB Textbooks</span>}
          </button>
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => navigate('/alumni/past-papers')}
          >
            <span className="admin-nav-icon">📄</span>
            {sidebarOpen && <span className="admin-nav-label">Past Papers</span>}
          </button>
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => navigate('/student/speaking')}
          >
            <span className="admin-nav-icon">🗣️</span>
            {sidebarOpen && <span className="admin-nav-label">Speaking Practice</span>}
          </button>
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => setShowParentInvite(true)}
          >
            <span className="admin-nav-icon">👪</span>
            {sidebarOpen && <span className="admin-nav-label">Invite Parent</span>}
          </button>
          <button
            type="button"
            className="admin-nav-item"
            onClick={logout}
            style={{ marginTop: 'auto', color: '#f87171' }}
          >
            <span className="admin-nav-icon">🚪</span>
            {sidebarOpen && <span className="admin-nav-label">Logout</span>}
          </button>
        </nav>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-toggle" onClick={() => setSidebarOpen(o => !o)}>☰</button>
          <h1 className="admin-page-title">UClass Student</h1>
          <div className="admin-user-info">
            <span>👋 {user?.name}</span>
            <DonateButton />
            <button type="button" className="btn btn-sm btn-logout" onClick={logout}>Logout</button>
          </div>
        </header>

        <div className="admin-content student-dashboard-classic">
          {liveSessions.length > 0 && activeTab !== 'coaching' && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              background: 'linear-gradient(120deg, #dc2626, #ef4444)', color: '#fff',
              borderRadius: 14, padding: '12px 16px', marginBottom: 16,
              boxShadow: '0 8px 24px rgba(220,38,38,0.35)',
            }}>
              <span style={{
                width: 10, height: 10, borderRadius: '50%', background: '#fff',
                animation: 'pulse 1.2s infinite', flexShrink: 0,
              }} />
              <div style={{ flex: 1, minWidth: 160 }}>
                <strong style={{ fontSize: 15 }}>
                  🔴 {liveSessions[0].teacher_name || 'Your teacher'} is LIVE
                </strong>
                <div style={{ fontSize: 12.5, opacity: 0.92 }}>
                  {liveSessions[0].title} · {liveSessions[0].class_name}
                  {liveSessions.length > 1 ? ` +${liveSessions.length - 1} more` : ''} — join to listen and learn
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCoachingClassId(liveSessions[0].class_id);
                  setAutoJoinSession(liveSessions[0].id);
                  setActiveTab('coaching');
                }}
                style={{
                  padding: '9px 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
                  background: '#fff', color: '#dc2626', fontWeight: 800, fontSize: 14,
                }}
              >
                ▶ JOIN Teacher
              </button>
            </div>
          )}
          {activeTab === 'classes' && (
            <>
              {classesView === 'menu' && (
                <>
                  <div className="dash-top">
                    <div>
                      <h1>Student</h1>
                      <p className="dash-sub">Choose a feature</p>
                    </div>
                  </div>

                  {error && <div className="alert alert-error">{error}</div>}

                  <div className="student-tools-grid">
                    <button type="button" className="student-tool-card" onClick={() => setClassesView('list')}>
                      <span className="student-tool-icon">📚</span>
                      <span className="student-tool-label">My Classes</span>
                    </button>
                    <button type="button" className="student-tool-card" onClick={() => setShowJoin(true)}>
                      <span className="student-tool-icon">➕</span>
                      <span className="student-tool-label">Join Class</span>
                    </button>
                    <button type="button" className="student-tool-card" onClick={() => setShowParentInvite(true)}>
                      <span className="student-tool-icon">👪</span>
                      <span className="student-tool-label">Invite Parent</span>
                    </button>
                  </div>
                </>
              )}

              {classesView === 'list' && (
                <>
                  <div className="dash-top dash-top-actions-desktop">
                    <div>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setClassesView('menu')}>← Back</button>
                      <h1 style={{ marginTop: 12 }}>My Classes</h1>
                      <p className="dash-sub">Open a class for homework, quizzes, notes, and more</p>
                    </div>
                    <div className="student-dash-actions">
                      <button type="button" className="btn btn-primary" onClick={() => setShowJoin(true)}>+ Join class</button>
                    </div>
                  </div>

                  {error && <div className="alert alert-error">{error}</div>}

                  {announcements.filter(a => !dismissed.includes(a.id)).map(a => (
                    <div key={a.id} className="student-announcement">
                      <div>
                        <strong>📢 {a.title}</strong>
                        <p>{a.message}</p>
                      </div>
                      <button type="button" onClick={() => dismissAnnouncement(a.id)} aria-label="Dismiss">✕</button>
                    </div>
                  ))}

                  <section className="student-classes-section" aria-labelledby="student-classes-heading">
                    <h2 id="student-classes-heading" className="student-classes-heading">My Classes</h2>
                    {classes.length === 0 ? (
                      <div className="empty-state">
                        <div className="empty-icon">🎒</div>
                        <h3>No classes yet</h3>
                        <p>Join a class with the code from your teacher</p>
                        <button type="button" className="btn btn-primary" onClick={() => setShowJoin(true)}>Join class</button>
                      </div>
                    ) : (
                      <div className="classes-grid classes-grid--square">
                        {classes.map(cls => (
                          <div key={cls.id} className="class-card-wrap class-card-wrap--square">
                            <Link
                              to={`/student/classes/${cls.id}`}
                              className="class-card class-card--square"
                            >
                              <div className="class-card-icon">{(cls.name || 'C').slice(0, 1)}</div>
                              <div className="class-card-header">
                                <h3>{cls.name}</h3>
                                {cls.subject && <span className="subject-tag">{cls.subject}</span>}
                              </div>
                              {cls.class_code && (
                                <div className="class-code-display">
                                  <span className="code-label">Code</span>
                                  <span className="code-value">{cls.class_code}</span>
                                </div>
                              )}
                              <p className="class-teacher">👨‍🏫 {cls.teacher_name || 'Teacher'}</p>
                              <div className="class-card-footer">
                                <span>Open class</span>
                                <span className="arrow">→</span>
                              </div>
                            </Link>

                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <StudentPremiumCard token={token} />

                  <div className="student-parent-invite-banner">
                    <div>
                      <strong>👪 Invite your parent</strong>
                      <p>Share a link so they can see your quizzes, marks, and class work.</p>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowParentInvite(true)}>Get invite link</button>
                  </div>
                </>
              )}
            </>
          )}

          {activeTab === 'classnow' && (
            <section className="student-classnow-section">
              <h2 className="student-classes-heading">📸 Class Now</h2>
              <ClassMomentsFold
                preview={momentPreview}
                feedPath="/student/class-moments"
                defaultOpen
                token={token}
                userRole={user?.role || 'student'}
              />
            </section>
          )}

          {activeTab === 'coaching' && (
            <section className="student-tools-section">
              <h2 className="student-classes-heading">🎓 Coaching</h2>

              {/* Recorded lessons posted by teachers in any of the student's classes */}
              <div style={{ marginBottom: 24 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b', marginBottom: 10 }}>🎙 Recorded lessons</div>
                {!coachingLessonsLoaded ? (
                  <p style={{ color: '#888', padding: '8px 0' }}>Loading recorded lessons…</p>
                ) : (
                  <RecordedLessons
                    lessons={coachingClassId ? coachingLessons.filter(l => l.class_id === coachingClassId) : coachingLessons}
                    showClassName
                    emptyText="No recorded lessons yet — when a teacher adds a recording in a class's Coaching tab, it appears here."
                  />
                )}
              </div>

              <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b', marginBottom: 10 }}>📡 Live coaching</div>
              {classes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🎓</div>
                  <h3>No classes yet</h3>
                  <p>Join a class to participate in coaching sessions.</p>
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: 16 }}>
                    <select
                      value={coachingClassId || ''}
                      onChange={e => setCoachingClassId(e.target.value ? parseInt(e.target.value, 10) : null)}
                      style={{ padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8, fontSize: 14, minWidth: 240 }}
                    >
                      <option value="">— All my classes —</option>
                      {classes.map(c => (
                        <option key={c.id} value={c.id}>{c.name}{c.subject ? ` (${c.subject})` : ''}</option>
                      ))}
                    </select>
                  </div>
                  {coachingClassId && (
                    <LiveCoachingStudentPanel
                      classId={coachingClassId}
                      token={token}
                      user={user}
                      autoJoinSessionId={autoJoinSession}
                      onError={(msg) => setError(msg)}
                      onSuccess={(msg) => setError('')}
                    />
                  )}
                </>
              )}
            </section>
          )}

          {activeTab === 'tools' && (
            <section className="student-tools-section">
              <h2 className="student-classes-heading">⚡ Quick Tools</h2>
              <div className="student-tools-grid">
                <Link to="/student/notes" className="student-tool-card">
                  <span className="student-tool-icon">📝</span>
                  <span className="student-tool-label">My Notes</span>
                </Link>
                <Link to="/student/textbooks" className="student-tool-card">
                  <span className="student-tool-icon">📖</span>
                  <span className="student-tool-label">REB Textbooks</span>
                </Link>
                <Link to="/student/speaking" className="student-tool-card">
                  <span className="student-tool-icon">🗣️</span>
                  <span className="student-tool-label">Speaking Practice</span>
                </Link>
                <Link to="/student/quiz-reports" className="student-tool-card">
                  <span className="student-tool-icon">📋</span>
                  <span className="student-tool-label">Quiz Reports</span>
                </Link>
                <Link to="/student/report-cards" className="student-tool-card">
                  <span className="student-tool-icon">📄</span>
                  <span className="student-tool-label">Report Cards</span>
                </Link>
                
                <button type="button" onClick={()=>setShowMbaza(true)} className="student-tool-card" style={{background:"linear-gradient(135deg,#00A1DE,#20603D)",color:"#fff",border:"none",cursor:"pointer"}}><span className="student-tool-icon">🎓</span><span className="student-tool-label">MBAZA · talk to me</span></button>
                <Link to="/messages" className="student-tool-card">
                  <span className="student-tool-icon">💬</span>
                  <span className="student-tool-label">Messages</span>
                  {unreadMsgs > 0 && (
                    <span style={{ position: 'absolute', top: 8, right: 10, background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
                  )}
                </Link>
              </div>
            </section>
          )}

          {activeTab === 'profile' && (
            <section className="student-profile-tab">
              <h2 className="student-classes-heading">👤 My Profile</h2>
              <div className="student-profile-card">
                <div className="student-profile-avatar-wrap">
                  <img
                    src={user?.avatar_path ? `${UPLOADS_BASE}${user.avatar_path}` : DEFAULT_AVATAR}
                    alt="avatar"
                    className="student-profile-avatar"
                    onError={(e) => { e.target.src = DEFAULT_AVATAR; }}
                  />
                </div>
                <div className="student-profile-info">
                  <h3>{user?.name}</h3>
                  <span className="student-profile-role">Student</span>
                  <p className="student-profile-email">✉️ {user?.email}</p>
                </div>
                <Link to="/profile" className="btn btn-primary btn-sm student-profile-edit-btn">✏️ Edit Profile</Link>
              </div>
              <div className="student-tools-grid" style={{ marginTop: 16 }}>
                <Link to="/profile" className="student-tool-card">
                  <span className="student-tool-icon">📋</span>
                  <span className="student-tool-label">Full Profile</span>
                </Link>
              </div>
            </section>
          )}

        </div>
      </div>

      {showJoin && (
        <JoinClassModal token={token} onClose={() => setShowJoin(false)} onJoined={() => { setShowJoin(false); loadClasses(); }} />
      )}
      {showParentInvite && user?.name && (
        <ParentInviteModal token={token} selfStudentId={user.id} studentName={user.name} onClose={() => setShowParentInvite(false)} />
      )}
      {showOnboarding && (
        <AlumniWelcome onComplete={() => { setShowOnboarding(false); localStorage.setItem('alumni_welcomed', '1'); }} />
      )}
      {showCompositionStatus && (
        <CompositionStatusPanel token={token} openPickerInitially={statusPickerOpen} onClose={() => setShowCompositionStatus(false)} />
      )}
      {quickNote?.open && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setQuickNote(null)}>
          <div className="modal" style={{ maxWidth: 420 }}>
            <h3 style={{ marginBottom: 4, fontSize: 18 }}>📝 Quick note</h3>
            <textarea
              autoFocus
              rows={5}
              style={{ width: '100%', padding: '10px 14px', border: '2px solid #e0e0e0', borderRadius: 10, fontSize: 14, resize: 'vertical', boxSizing: 'border-box' }}
              placeholder="What did you learn today?"
              value={quickNote.text}
              onChange={e => setQuickNote(q => ({ ...q, text: e.target.value }))}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-outline" onClick={() => setQuickNote(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={quickNote.saving || !quickNote.text.trim()} onClick={saveQuickNote}>
                {quickNote.saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
      <button type="button" onClick={() => setShowMbaza(true)} title="MBAZA" style={{ position:"fixed", right:18, bottom:18, zIndex:999, border:"none", borderRadius:999, padding:"12px 18px", fontWeight:900, fontSize:15, color:"#fff", background:"linear-gradient(135deg,#00A1DE,#20603D)", boxShadow:"0 6px 18px rgba(0,0,0,.35)", cursor:"pointer" }}>🎓 MBAZA</button>
      {showMbaza && (
        <div style={{position:"fixed",inset:0,zIndex:9999,background:"rgba(2,6,23,.65)",display:"flex",justifyContent:"center",alignItems:"center",padding:10}} onClick={e => { if (e.target === e.currentTarget) setShowMbaza(false); }}>
          <div style={{background:"#fff",borderRadius:18,width:"min(700px,96vw)",maxHeight:"92vh",overflow:"auto",position:"relative"}}>
            <button onClick={() => setShowMbaza(false)} style={{position:"sticky",top:8,float:"right",marginRight:10,zIndex:9,border:"none",background:"#0b2447",color:"#fff",borderRadius:999,width:30,height:30,cursor:"pointer"}}>✕</button>
            <Mbaza onClose={() => setShowMbaza(false)} />
          </div>
        </div>
      )}
    </div>
  );
}