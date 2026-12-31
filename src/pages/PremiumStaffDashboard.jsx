import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import PremiumSidebar from '../components/PremiumSidebar';
import PremiumClassCard from '../components/PremiumClassCard';
import CreateClassModal from '../components/CreateClassModal';
import AddStudentsModal from '../components/AddStudentsModal';
import AddSchoolModal from '../components/AddSchoolModal';
import MySchoolCard from '../components/MySchoolCard';
import ParentInvitesPickerModal from '../components/ParentInvitesPickerModal';
import QuizTeacherShareInbox from '../components/QuizTeacherShareInbox';
import NoteTeacherShareInbox from '../components/NoteTeacherShareInbox';
import StaffQuickActions from '../components/StaffQuickActions';
import GuestMarksPanel from '../components/GuestMarksPanel';
import CompositionStatusList from '../components/CompositionStatusList';
import AppNotificationsBell from '../components/AppNotificationsBell';
import StaffChatsPanel from '../components/staff/StaffChatsPanel';
import StaffClassNowPanel from '../components/staff/StaffClassNowPanel';
import StaffInyandikoDashboard from '../components/staff/StaffInyandikoDashboard';
import SchoolRequestsPanel from '../components/SchoolRequestsPanel';
import SubscriptionCard from '../components/SubscriptionCard';
import HtPaywallOverlay from '../components/HtPaywallOverlay';
import HtSubscriptionPanel from '../components/HtSubscriptionPanel';
import { subscriptionApi } from '../api/subscription';
import SchoolHubPanel from '../components/staff/SchoolHubPanel';
import HtReportsPanel from '../components/HtReportsPanel';
import HtOverviewPanel from '../components/HtOverviewPanel';
import HtAttendancePanel from '../components/HtAttendancePanel';
import LeavePanel from '../components/LeavePanel';
import AddTeacherModal from '../components/staff/AddTeacherModal';
import NotifyParentsModal from '../components/staff/NotifyParentsModal';
import WeeklyDigestModal from '../components/staff/WeeklyDigestModal';
import WeeklyQuizReport from '../components/staff/WeeklyQuizReport';
import AIQuizGenerator from '../components/staff/AIQuizGenerator';
import ClassMomentsDashboardBlock from '../components/classMoments/ClassMomentsDashboardBlock';
import OnlineNowStrip from '../components/classMoments/OnlineNowStrip';
import DonateButton from '../components/DonateButton';
import { usePresence } from '../hooks/usePresence';
import { usePushNotifications } from '../hooks/usePushNotifications';
import TeacherMobileMenu from '../components/TeacherMobileMenu';
import TeacherEarningsCard from '../components/TeacherEarningsCard';
import { LiveCoachingTeacherPanel } from '../components/LiveCoachingPanel';
import LessonPlanGenerator from '../components/LessonPlanGenerator';
import NoteGenerator from '../components/NoteGenerator';
import Mfasha from '../components/Mfasha';
import CoTeacherInviteBanner from '../components/CoTeacherInviteBanner';
import '../components/classMoments/ClassMoments.css';
import '../components/StudentNotifications.css';
import './PremiumDashboard.css';

export default function PremiumStaffDashboard({ roleLabel = 'Teacher', basePath = '/teacher' }) {
  const { user, token, logout, updateUser } = useAuth();
  const isHT = roleLabel === 'Head Teacher';
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || (isHT ? 'overview' : 'classes'));
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const showSuccess = (msg) => { setSuccess(msg); setTimeout(() => setSuccess(''), 3500); };
  const [momentPreview, setMomentPreview] = useState(null);
  const [mfOpen, setMfOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showAddStudents, setShowAddStudents] = useState(false);
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [showParentInvites, setShowParentInvites] = useState(false);
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [showNotifyParents, setShowNotifyParents] = useState(false);
  const [showWeeklyDigest, setShowWeeklyDigest] = useState(false);
  const [selectedReportClass, setSelectedReportClass] = useState(null);
  const { online } = usePresence(token);
  const isHeadTeacher = roleLabel === 'Head Teacher';
  const hasSchool = Boolean(user?.school_id);
  const [subscription, setSubscription] = useState(undefined);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  useEffect(() => {
    if (!token) return undefined;
    const load = () => api.get('/messages/unread-count', token).then((r) => setUnreadMsgs(r?.count || 0)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [token]);
  usePushNotifications(token);

  useEffect(() => {
    if (!token || !isHeadTeacher || !hasSchool) return;
    subscriptionApi.status(token).then(setSubscription).catch(() => setSubscription(null));
  }, [token, isHeadTeacher, hasSchool]);

  // HT header snapshot — join-request count + pending reviews power the header pill & alert bar
  const [htSnap, setHtSnap] = useState(null);
  useEffect(() => {
    if (!token || !isHeadTeacher || !hasSchool) return;
    api.get('/catmarks/school-overview', token).then(setHtSnap).catch(() => {});
  }, [token, isHeadTeacher, hasSchool]);

  // Premium tabs show the paywall card when the school's plan is inactive
  const premiumLocked = isHeadTeacher && subscription != null && subscription.active === false;
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [forcedPaywall, setForcedPaywall] = useState(false);

  // Hard paywall: ~2s after an HT signs in, an inactive plan covers the whole app
  useEffect(() => {
    if (!isHeadTeacher || subscription == null || subscription.active) {
      setForcedPaywall(false);
      return undefined;
    }
    const t = setTimeout(() => setForcedPaywall(true), 2000);
    return () => clearTimeout(t);
  }, [isHeadTeacher, subscription]);
  const PREMIUM_TAB_FEATURES = { reports: 'Reports & report cards', attendance: 'Attendance cockpit' };
  const premiumTabIds = Object.keys(PREMIUM_TAB_FEATURES);

  const loadClasses = async () => {
    try {
      const res = await api.get('/classes', token);
      const list = Array.isArray(res) ? res : [];
      setClasses(list);
      try { localStorage.setItem('cached_staff_classes', JSON.stringify(list)); } catch {}
    } catch (err) {
      if (!navigator.onLine) {
        try { setClasses(JSON.parse(localStorage.getItem('cached_staff_classes') || '[]')); } catch {}
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    loadClasses();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    api.get('/class-moments/preview', token).then(setMomentPreview).catch(() => {});
  }, [token]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  const getDayName = () => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[new Date().getDay()];
  };

  if (loading) {
    return (
      <div className="premium-dashboard">
        <div className="premium-main">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
            <div style={{ fontSize: '18px', color: '#6B7280' }}>Loading...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="premium-dashboard">
      <TeacherMobileMenu
        user={user}
        roleLabel={roleLabel}
        hubTab={activeTab}
        onTabChange={setActiveTab}
        onLogout={logout}
        basePath={basePath}
        lockedTabs={premiumLocked ? [...premiumTabIds, 'report-cards'] : []}
        unreadMsgs={unreadMsgs}
      />
      <PremiumSidebar
        user={user}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onLogout={logout}
        basePath={basePath}
        unreadMsgs={unreadMsgs}
        lockedTabs={premiumLocked ? [...premiumTabIds, 'report-cards'] : []}
        premiumActive={Boolean(subscription?.active)}
      />

      <main className={`premium-main${activeTab === 'class-now' ? ' premium-main--showcase' : ''}`}>
        <nav className="premium-top-nav">
          <div className="welcome-section">
            <h1>
              Welcome back,<br />
              <span className="greeting">{user?.name} 👋</span>
            </h1>
            {isHeadTeacher && (
              <div className="ht-role-badge">
                🏫 Head Teacher{user?.school_name ? ` • ${user.school_name}` : ''}
                {htSnap?.school && (htSnap.school.district || htSnap.school.sector)
                  ? ` (${[htSnap.school.district, htSnap.school.sector].filter(Boolean).join(' • ')})`
                  : ''}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isHeadTeacher && hasSchool && (
              <>
                <button
                  type="button"
                  className="ht-header-btn ht-header-btn--primary"
                  onClick={() => setShowAddTeacher(true)}
                >
                  + Invite Teacher
                </button>
                <button
                  type="button"
                  className="ht-header-btn"
                  onClick={() => setActiveTab('school')}
                  title="Teacher join requests waiting for your approval"
                >
                  👤 {htSnap?.join_requests || 0} Join Requests
                </button>
              </>
            )}
            {!isHeadTeacher && user?.school_name && (
              <div className="school-selector">🏫 {user.school_name}</div>
            )}
            <AppNotificationsBell basePath={basePath} />
          </div>
        </nav>

        {isHeadTeacher && (htSnap?.pending || 0) > 0 && (
          <div className="ht-alert-bar">
            <span>⏳ {htSnap.pending} report set{htSnap.pending > 1 ? 's' : ''} waiting for your review</span>
            <button type="button" className="ht-alert-btn" onClick={() => setActiveTab('reports')}>
              Review Now
            </button>
          </div>
        )}

        {error && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 16px', borderRadius: 10, marginBottom: 16 }}>
            {error}
          </div>
        )}
        {success && (
          <div style={{ background: '#f0fdf4', color: '#166534', padding: '10px 16px', borderRadius: 10, marginBottom: 16 }}>
            {success}
          </div>
        )}

        <CoTeacherInviteBanner token={token} onChanged={loadClasses} />

        {activeTab === 'classes' && (
          <>
            <TeacherEarningsCard token={token} />
            <div className="premium-actions-row">
              {!hasSchool && (
                <button type="button" className="premium-action-button premium-action-button--create" onClick={() => setShowAddSchool(true)}>
                  🏫 Add School
                </button>
              )}
              <button type="button" className="premium-action-button premium-action-button--create" onClick={() => setShowCreate(true)}>
                + Fungura Ishuri
              </button>
              <button
                type="button"
                className="premium-action-button premium-action-button--add"
                onClick={() => setShowAddStudents(true)}
              >
                👤 Add Students
              </button>
            </div>

            {hasSchool && (
              <>
                <QuizTeacherShareInbox token={token} classes={classes} onChange={loadClasses} />
                <NoteTeacherShareInbox token={token} classes={classes} onChange={loadClasses} />
              </>
            )}

            {classes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📚</div>
                <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 8 }}>Nta madarasa</h2>
                <p style={{ color: '#6B7280', marginBottom: 16 }}>Fungura ishuri ryawe rya mbere utangire</p>
                <button type="button" className="premium-action-button" onClick={() => setShowCreate(true)}>
                  Fungura Ishuri
                </button>
              </div>
            ) : (
              classes.map((cls) => (
                <PremiumClassCard
                  key={cls.id}
                  classData={cls}
                  basePath={basePath}
                />
              ))
            )}

            <footer className="premium-footer">
              <div className="footer-date">📅 {getDayName()}</div>
              <div className="footer-quote">
                "Education is the most powerful weapon which you can use to change the world."
              </div>
              <div className="footer-brand">❤️ Made for Teachers in Rwanda</div>
              <div style={{ marginTop: 10 }}><DonateButton /></div>
            </footer>
          </>
        )}

        {activeTab === 'overview' && isHeadTeacher && (
          <div style={{ padding: '8px 0' }}>
            {subscription != null && subscription.active && (
              <button
                type="button"
                className={`sub-status-strip ${subscription.days_left <= 30 ? 'sub-status-strip--warn' : ''}`}
                onClick={() => setPaywallOpen(true)}
              >
                💳 UCLASS Premium{subscription.days_left <= 30 ? ' expires' : ''} — {subscription.days_left} day{subscription.days_left === 1 ? '' : 's'} left · tap to renew or manage
              </button>
            )}
            {subscription != null && !subscription.active && (
              <SubscriptionCard
                subscription={subscription}
                token={token}
                onActivated={(sub) => setSubscription(sub)}
              />
            )}
            <HtOverviewPanel
              token={token}
              onError={(msg) => setError(msg)}
              onGoReports={() => setActiveTab('reports')}
              onGoSchool={() => setActiveTab('school')}
              onOverview={(d) => setHtSnap(d)}
            />
          </div>
        )}

        {activeTab === 'attendance' && isHeadTeacher && !premiumLocked && (
          <div style={{ padding: '8px 0' }}>
            {hasSchool ? (
              <HtAttendancePanel token={token} onError={(msg) => setError(msg)} onSuccess={(msg) => showSuccess(msg)} basePath={basePath} />
            ) : (
              <p style={{ color: '#6B7280', marginTop: 16 }}>Link a school to take staff attendance and manage leave.</p>
            )}
          </div>
        )}

        {activeTab === 'leave' && !isHeadTeacher && (
          <div style={{ padding: '8px 0' }}>
            <LeavePanel token={token} onError={(msg) => setError(msg)} onSuccess={(msg) => showSuccess(msg)} />
          </div>
        )}

        {activeTab === 'reports' && isHeadTeacher && !premiumLocked && (
          <div style={{ padding: '8px 0' }}>
            {hasSchool ? (
              <HtReportsPanel token={token} onError={(msg) => setError(msg)} />
            ) : (
              <p style={{ color: '#6B7280', marginTop: 16 }}>Link a school to receive report cards from your teachers.</p>
            )}
          </div>
        )}

        {activeTab === 'school' && isHeadTeacher && (
          <div style={{ padding: '8px 0' }}>
            <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 16 }}>🏫 School</h2>
            <SchoolRequestsPanel token={token} />
            {hasSchool ? (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                  <button type="button" className="premium-action-button" onClick={() => setShowAddTeacher(true)}>
                    👨‍🏫 Add teacher
                  </button>
                </div>
                <SchoolHubPanel token={token} isHeadTeacher />
                <section style={{ marginTop: 20, marginBottom: 16 }}>
                  <h2 style={{ fontSize: 17, color: '#111827', marginBottom: 10 }}>✍️ School — C. Status</h2>
                  <CompositionStatusList token={token} schoolWide />
                </section>
              </>
            ) : (
              <p style={{ color: '#6B7280', marginTop: 16 }}>Link a school to post announcements and manage teachers.</p>
            )}
          </div>
        )}

        {activeTab === 'subscription' && isHeadTeacher && (
          <HtSubscriptionPanel
            token={token}
            subscription={subscription}
            onActivated={(sub) => setSubscription(sub)}
          />
        )}

        {activeTab === 'chats' && (
          hasSchool
            ? <StaffChatsPanel token={token} />
            : <p style={{ color: '#6B7280', padding: '40px 20px', textAlign: 'center' }}>Link to a school to message parents.</p>
        )}

        {activeTab === 'class-now' && (
          <div className="cm-showcase-full">
            <OnlineNowStrip online={online} />
            <StaffClassNowPanel token={token} classes={classes} />
          </div>
        )}

        {activeTab === 'quiz-reports' && (
          <div style={{ padding: '8px 0' }}>
            <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 16 }}>📊 Weekly Quiz Reports</h2>
            {classes.length === 0 ? (
              <p style={{ color: '#6B7280', padding: '20px', textAlign: 'center' }}>Create a class first to use quiz reports.</p>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <select
                    value={selectedReportClass || ''}
                    onChange={e => setSelectedReportClass(parseInt(e.target.value, 10))}
                    style={{ padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8, fontSize: 14, minWidth: 240 }}
                  >
                    <option value="">— Select a class —</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}{c.subject ? ` (${c.subject})` : ''}</option>
                    ))}
                  </select>
                </div>
                {selectedReportClass && (
                  <WeeklyQuizReport token={token} classId={selectedReportClass} />
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'inyandiko' && (
          <StaffInyandikoDashboard token={token} basePath={basePath} />
        )}

        {activeTab === 'coaching' && (
          <div style={{ padding: '8px 0' }}>
            <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 16 }}>🎓 Live Coaching</h2>
            {classes.length === 0 ? (
              <p style={{ color: '#6B7280', padding: '20px', textAlign: 'center' }}>Create a class first to start coaching sessions.</p>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <select
                    value={selectedReportClass || ''}
                    onChange={e => setSelectedReportClass(parseInt(e.target.value, 10))}
                    style={{ padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8, fontSize: 14, minWidth: 240 }}
                  >
                    <option value="">— Select a class —</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}{c.subject ? ` (${c.subject})` : ''}</option>
                    ))}
                  </select>
                </div>
                {selectedReportClass && (
                  <LiveCoachingTeacherPanel
                    classId={selectedReportClass}
                    token={token}
                    user={user}
                    onError={(msg) => setError(msg)}
                    onSuccess={(msg) => setError('')}
                  />
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'ai-quiz' && (
          <AIQuizGenerator token={token} classId={selectedReportClass} classes={classes} />
        )}

        {activeTab === 'alumni' && (
          <div style={{ padding: '8px 0' }}>
            <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 16 }}>🎓 Alumni</h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/alumni/directory" className="premium-action-button">🔍 Alumni Directory</Link>
              <Link to="/alumni/graduation" className="premium-action-button">🎓 Graduate Students</Link>
              <Link to="/alumni/admin" className="premium-action-button">⚙️ Manage Alumni Content</Link>
            </div>
          </div>
        )}

        {activeTab === 'lessonplan' && (
          <LessonPlanGenerator user={user} token={token} />
        )}

        {activeTab === 'mfasha' && (
          <Mfasha user={user} token={token} onClose={() => setActiveTab('classes')} />
        )}

        {activeTab === 'notes' && (
          <NoteGenerator user={user} token={token} />
        )}

        {activeTab === 'tools' && (
          <div style={{ padding: '8px 0' }}>
            {!hasSchool && (
              <p style={{ color: '#6B7280', marginBottom: 16 }}>Some tools require linking to a school.</p>
            )}
            {hasSchool && (
              <ClassMomentsDashboardBlock
                token={token}
                userRole={user?.role}
                preview={momentPreview}
                feedPath={`${basePath}/class-moments`}
                showOpenAll
              />
            )}
            {hasSchool && (
              <section style={{ marginBottom: 20 }}>
                <h2 style={{ fontSize: 17, color: '#111827', marginBottom: 10 }}>✍️ C. Status (school)</h2>
                <CompositionStatusList token={token} schoolWide />
              </section>
            )}
            <StaffQuickActions
              token={token}
              onAddStudents={() => setShowAddStudents(true)}
              onParentInvites={() => setShowParentInvites(true)}
            />
            <section style={{ marginTop: 20, marginBottom: 16 }}>
              <h2 style={{ fontSize: 17, color: '#111827', marginBottom: 10 }}>👤 Guest marks (share links)</h2>
              <GuestMarksPanel token={token} />
            </section>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="premium-action-button" onClick={() => setShowNotifyParents(true)}>
                📢 Notify parents
              </button>
              {isHeadTeacher && (
                <button type="button" className="premium-action-button" onClick={() => setShowAddTeacher(true)}>
                  👨‍🏫 Add teacher
                </button>
              )}
              {classes[0]?.id && (
                <button type="button" className="premium-action-button" onClick={() => setShowWeeklyDigest(true)}>
                  📊 Weekly behavior digest
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div style={{ padding: '8px 0' }}>
            <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 16 }}>⚙ Settings</h2>
            <MySchoolCard />
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/profile" className="premium-action-button">👤 My Profile</Link>
              <Link to="/messages" className="premium-action-button">💬 Messages</Link>
            </div>
          </div>
        )}

        {activeTab === 'help' && (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <h2 style={{ fontSize: '24px', color: '#111827', marginBottom: '12px' }}>Help</h2>
            <p style={{ color: '#6B7280' }}>Watch the tutorial video to get started</p>
          </div>
        )}

        {/* Login paywall — covers everything ~2s after sign-in until the school pays */}
        {forcedPaywall && (
          <HtPaywallOverlay
            subscription={subscription}
            token={token}
            onActivated={(sub) => { setSubscription(sub); setForcedPaywall(false); }}
          />
        )}

        {/* Paywall — pops in front of everything when a locked Premium tab is pressed */}
        {!forcedPaywall && (paywallOpen || (premiumLocked && PREMIUM_TAB_FEATURES[activeTab])) && (
          <HtPaywallOverlay
            closable
            subscription={subscription}
            token={token}
            onClose={() => {
              setPaywallOpen(false);
              if (PREMIUM_TAB_FEATURES[activeTab]) setActiveTab('overview');
            }}
            onActivated={(sub) => { setSubscription(sub); setPaywallOpen(false); }}
          />
        )}
      </main>

      {showCreate && (
        <CreateClassModal
          token={token}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); loadClasses(); }}
        />
      )}
      {showAddSchool && (
        <AddSchoolModal
          token={token}
          role={user?.role}
          currentSchoolName={user?.school_name || ''}
          onClose={() => setShowAddSchool(false)}
          onDone={async (res) => {
            setShowAddSchool(false);
            if (res?.school_id) {
              updateUser({ ...user, school_id: res.school_id, school_name: res.school_name });
            } else {
              try { const me = await api.get('/auth/me', token); if (me?.user) updateUser(me.user); } catch {}
            }
          }}
        />
      )}
      {showAddStudents && (
        <AddStudentsModal
          token={token}
          onClose={() => { setShowAddStudents(false); loadClasses(); }}
          onNeedJoinSchool={() => { setShowAddStudents(false); setShowAddSchool(true); }}
        />
      )}
      {showParentInvites && (
        <ParentInvitesPickerModal token={token} onClose={() => setShowParentInvites(false)} />
      )}
      {showAddTeacher && (
        <AddTeacherModal
          token={token}
          onClose={() => setShowAddTeacher(false)}
          onCreated={() => setShowAddTeacher(false)}
        />
      )}
      {showNotifyParents && classes[0]?.id && (
        <NotifyParentsModal
          token={token}
          classId={parseInt(classes[0].id, 10)}
          onClose={() => setShowNotifyParents(false)}
        />
      )}
      {showWeeklyDigest && classes[0]?.id && (
        <WeeklyDigestModal
          token={token}
          classId={parseInt(classes[0].id, 10)}
          onClose={() => setShowWeeklyDigest(false)}
          onSent={() => setShowWeeklyDigest(false)}
        />
      )}

      {!isHeadTeacher && !mfOpen && activeTab !== 'mfasha' && (
        <button className="mfasha-fab" onClick={() => setMfOpen(true)} title="Ask Mfasha — your AI teaching assistant">
          <span className="mfasha-fab-ring"><span className="mfasha-fab-dot" /></span>
          <span className="mfasha-fab-label">Mfasha</span>
        </button>
      )}
      {!isHeadTeacher && mfOpen && activeTab !== 'mfasha' && (
        <Mfasha user={user} token={token} onClose={() => setMfOpen(false)} />
      )}
    </div>
  );
}
