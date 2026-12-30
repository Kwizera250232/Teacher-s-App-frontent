import { Suspense, lazy, Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import TeacherDashboard from './pages/TeacherDashboard';
import PremiumStaffDashboard from './pages/PremiumStaffDashboard';
import HeadTeacherDashboard from './pages/HeadTeacherDashboard';
const ParentHub = lazy(() => import('./pages/ParentHub'));
const ParentDashboard = lazy(() => import('./pages/ParentDashboard'));
import StudentDashboard from './pages/StudentDashboard';
import ReportCardManager from './pages/reportcards/ReportCardManager';
import MyReportCards from './pages/reportcards/MyReportCards';
import { dashboardPath } from './utils/roles';
import { classMomentDetailPath, classMomentsFeedPath } from './utils/classMomentPaths';
const TeacherClassPage = lazy(() => import('./pages/TeacherClassPage'));
const RecordCatMarks = lazy(() => import('./pages/RecordCatMarks'));
const StudentClassPage = lazy(() => import('./pages/StudentClassPage'));
const TakeQuiz = lazy(() => import('./pages/TakeQuiz'));
const TakeGroupQuiz = lazy(() => import('./pages/TakeGroupQuiz'));
const StudentQuizReportsPage = lazy(() => import('./pages/StudentQuizReportsPage'));
const StudentTextbooks = lazy(() => import('./pages/StudentTextbooks'));
const TeacherConnect = lazy(() => import('./pages/TeacherConnect'));
const TeacherLibrary = lazy(() => import('./pages/TeacherLibrary'));
const TeacherPublicProfile = lazy(() => import('./pages/TeacherPublicProfile'));
const PublicTeacherProfile = lazy(() => import('./pages/PublicTeacherProfile'));
const StudentPremiumPage = lazy(() => import('./pages/StudentPremiumPage'));
import IncomingCallWatcher from './components/IncomingCallWatcher';
import FeedbackPopup from './components/FeedbackPopup';
const TextbookReader = lazy(() => import('./pages/TextbookReader'));
const SpeakingPractice = lazy(() => import('./pages/SpeakingPractice'));
const QuizResults = lazy(() => import('./pages/QuizResults'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
import JoinClass from './pages/JoinClass';
import StudentNotes from './pages/StudentNotes';
const ClassMomentsPage = lazy(() => import('./pages/ClassMomentsPage'));
const ShareMomentPage = lazy(() => import('./pages/ShareMomentPage'));
const QuizShareLanding = lazy(() => import('./pages/QuizShareLanding'));
const GuestDashboard = lazy(() => import('./pages/GuestDashboard'));
const Mbaza = lazy(() => import('./pages/Mbaza'));
const GuestClassPage = lazy(() => import('./pages/GuestClassPage'));
const GuestProfile = lazy(() => import('./pages/GuestProfile'));
import InviteSignup from './pages/InviteSignup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
const Profile = lazy(() => import('./pages/Profile'));
const Messages = lazy(() => import('./pages/Messages'));
import Footer from './components/Footer';
import OfflineBanner from './components/OfflineBanner';
import EmailConfirmBanner from './components/EmailConfirmBanner';
import EmailConfirmed from './pages/EmailConfirmed';
import { InstallProvider } from './components/InstallPrompt';
import { usePushNotifications } from './hooks/usePushNotifications';
import './components/Footer.css';
import './styles/WaAppShell.css';
import './styles/WaChatShell.css';
import './styles/AppFullscreen.css';

// ── Alumni Module (lazy loaded) ───────────────────────────────────────────────
const AlumniDashboard = lazy(() => import('./pages/alumni/AlumniDashboard'));
const AlumniProfile = lazy(() => import('./pages/alumni/AlumniProfile'));
const AlumniDirectory = lazy(() => import('./pages/alumni/AlumniDirectory'));
const AlumniCompose = lazy(() => import('./pages/alumni/AlumniCompose'));
const AlumniComposition = lazy(() => import('./pages/alumni/AlumniComposition'));
const AlumniWallet = lazy(() => import('./pages/alumni/AlumniWallet'));
const GraduationManager = lazy(() => import('./pages/alumni/GraduationManager'));
const AlumniGroups = lazy(() => import('./pages/alumni/AlumniGroups'));
const AlumniGroupChat = lazy(() => import('./pages/alumni/AlumniGroupChat'));
const AlumniFeed = lazy(() => import('./pages/alumni/AlumniFeed'));
const AlumniPostDetail = lazy(() => import('./pages/alumni/AlumniPostDetail'));
const AlumniPrimaryThings = lazy(() => import('./pages/alumni/AlumniPrimaryThings'));
const AlumniNotes = lazy(() => import('./pages/alumni/AlumniNotes'));
const AlumniQuizzes = lazy(() => import('./pages/alumni/AlumniQuizzes'));
const AlumniHomework = lazy(() => import('./pages/alumni/AlumniHomework'));
const AlumniLibrary = lazy(() => import('./pages/alumni/AlumniLibrary'));
const AlumniPastPapers = lazy(() => import('./pages/alumni/AlumniPastPapers'));
const AlumniColleagues = lazy(() => import('./pages/alumni/AlumniColleagues'));
const AlumniDirectChat = lazy(() => import('./pages/alumni/AlumniDirectChat'));
const AlumniDean = lazy(() => import('./pages/alumni/AlumniDean'));
const AlumniOpportunities = lazy(() => import('./pages/alumni/AlumniOpportunities'));
const AlumniAdmin = lazy(() => import('./pages/alumni/AlumniAdmin'));
const AlumniShare = lazy(() => import('./pages/alumni/AlumniShare'));
const AIRevision = lazy(() => import('./pages/AIRevision'));
const AIRevisionProgress = lazy(() => import('./pages/AIRevisionProgress'));
const AIRevisionShare = lazy(() => import('./pages/AIRevisionShare'));
const EducationHub = lazy(() => import('./pages/eduhub/EducationHub'));

// If a lazy page chunk fails after an app update (stale cached index.html),
// reload once so the fresh bundle is fetched instead of showing a white screen.
class AppErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch() {
    const last = Number(sessionStorage.getItem('app_reload_ts') || 0);
    if (Date.now() - last > 30000) {
      sessionStorage.setItem('app_reload_ts', String(Date.now()));
      try {
        if ('caches' in window) {
          caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).finally(() => window.location.reload());
          return;
        }
      } catch (e) {}
      window.location.reload();
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, textAlign: 'center' }}>
          <p style={{ color: '#475569', marginBottom: 12 }}>Something went wrong loading this page.</p>
          <button
            type="button"
            onClick={() => { sessionStorage.removeItem('app_reload_ts'); window.location.reload(); }}
            style={{ padding: '10px 18px', borderRadius: 8, border: 'none', background: '#0f766e', color: '#fff', fontWeight: 700 }}
          >
            Reload
          </button>
          <p style={{ marginTop: 18, fontSize: 11, color: '#94a3b8', maxWidth: 520, margin: '18px auto 0', wordBreak: 'break-word' }}>
            {String(this.state.error?.message || this.state.error || '').slice(0, 300)}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>Loading...</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  if (role && ![].concat(role).includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>Loading...</div>;
  if (!user) return <Navigate to="/welcome" replace />;
  return <Navigate to={dashboardPath(user.role)} replace />;
}

/** Redirect legacy /class-moments links (old notification payloads, push clicks) to the role-aware page. */
function MomentDeepLink() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  const role = ['parent', 'student', 'teacher', 'head_teacher'].includes(user.role) ? user.role : 'student';
  return <Navigate to={id ? classMomentDetailPath(role, id) : classMomentsFeedPath(role)} replace />;
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { token } = useAuth();
  usePushNotifications(token);
  const hideFooter = /\/messages(\/|$)|\/parent\/dashboard|\/guest\//.test(location.pathname);
  const chatFullscreen = /\/messages(\/|$)|\/guest\//.test(location.pathname);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const handler = (event) => {
      if (event.data?.type === 'OPEN_URL' && event.data.url) {
        navigate(event.data.url);
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, [navigate]);

  return (
    <div className={`app-wa-shell${chatFullscreen ? ' app-wa-shell--chat-fullscreen' : ''}`} style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <OfflineBanner />
      <EmailConfirmBanner />
      <IncomingCallWatcher />
      <FeedbackPopup />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <AppErrorBoundary>
        <Suspense fallback={<div className="app-route-loading" style={{padding:40,textAlign:'center'}}>Loading…</div>}>
        <Routes>
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/welcome" element={<Landing />} />
                <Route path="/join" element={<JoinClass />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/invite" element={<InviteSignup />} />
                <Route path="/share/moment/:token" element={<ShareMomentPage />} />
                <Route path="/quiz/share/:token" element={<QuizShareLanding />} />
                <Route path="/ai-revision/share/:token" element={<Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AIRevisionShare /></Suspense>} />
                <Route path="/alumni/share" element={<Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniShare /></Suspense>} />

                <Route path="/guest/dashboard" element={
                  <ProtectedRoute role="guest"><GuestDashboard /></ProtectedRoute>
                } />
                <Route path="/guest/profile" element={
                  <ProtectedRoute role="guest"><GuestProfile /></ProtectedRoute>
                } />
                <Route path="/guest/classes/:classId" element={
                  <ProtectedRoute role="guest"><GuestClassPage /></ProtectedRoute>
                } />
                <Route path="/guest/classes/:classId/quizzes/:quizId" element={
                  <ProtectedRoute role="guest"><TakeQuiz /></ProtectedRoute>
                } />

                <Route path="/admin" element={
                  <ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>
                } />

                <Route path="/head-teacher/dashboard" element={
                  <ProtectedRoute role="head_teacher"><HeadTeacherDashboard /></ProtectedRoute>
                } />
                <Route path="/head-teacher/classes" element={
                  <ProtectedRoute role="head_teacher"><HeadTeacherDashboard /></ProtectedRoute>
                } />
                <Route path="/head-teacher/classes/:id" element={
                  <ProtectedRoute role="head_teacher"><TeacherClassPage /></ProtectedRoute>
                } />
                <Route path="/head-teacher/classes/:id/record-marks" element={
                  <ProtectedRoute role="head_teacher"><RecordCatMarks /></ProtectedRoute>
                } />
                <Route path="/head-teacher/classes/:classId/quizzes/:quizId/results" element={
                  <ProtectedRoute role="head_teacher"><QuizResults /></ProtectedRoute>
                } />

                <Route path="/teacher/dashboard" element={
                  <ProtectedRoute role="teacher"><PremiumStaffDashboard /></ProtectedRoute>
                } />
                <Route path="/teacher/legacy" element={
                  <ProtectedRoute role="teacher"><TeacherDashboard /></ProtectedRoute>
                } />
                <Route path="/teacher/classes" element={
                  <ProtectedRoute role="teacher"><PremiumStaffDashboard /></ProtectedRoute>
                } />
                <Route path="/teacher/classes/:id" element={
                  <ProtectedRoute role="teacher"><TeacherClassPage /></ProtectedRoute>
                } />
                <Route path="/teacher/classes/:id/record-marks" element={
                  <ProtectedRoute role="teacher"><RecordCatMarks /></ProtectedRoute>
                } />
                <Route path="/teacher/classes/:classId/quizzes/:quizId/results" element={
                  <ProtectedRoute role="teacher"><QuizResults /></ProtectedRoute>
                } />
                <Route path="/teacher/report-cards" element={
                  <ProtectedRoute role="head_teacher"><ReportCardManager /></ProtectedRoute>
                } />
                <Route path="/head-teacher/report-cards" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><ReportCardManager /></ProtectedRoute>
                } />
                <Route path="/student/report-cards" element={
                  <ProtectedRoute role="student"><MyReportCards /></ProtectedRoute>
                } />
                <Route path="/parent/report-cards" element={
                  <ProtectedRoute role="parent"><MyReportCards /></ProtectedRoute>
                } />

                <Route path="/parent/dashboard" element={
                  <ProtectedRoute role="parent"><ParentHub /></ProtectedRoute>
                } />
                <Route path="/parent/legacy" element={
                  <ProtectedRoute role="parent"><ParentDashboard /></ProtectedRoute>
                } />
                {/* Legacy notification links (/class-moments/:id) redirect to the role-aware page */}
                <Route path="/class-moments" element={<MomentDeepLink />} />
                <Route path="/class-moments/:id" element={<MomentDeepLink />} />
                <Route path="/parent/class-moments" element={
                  <ProtectedRoute role="parent"><ClassMomentsPage backPath="/parent/dashboard" /></ProtectedRoute>
                } />
                <Route path="/parent/class-moments/:id" element={
                  <ProtectedRoute role="parent"><ClassMomentsPage backPath="/parent/dashboard" /></ProtectedRoute>
                } />

                <Route path="/student/dashboard" element={
                  <ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>
                } />
                <Route path="/student/classes/:id" element={
                  <ProtectedRoute role="student"><StudentClassPage /></ProtectedRoute>
                } />
                <Route path="/student/classes/:classId/quizzes/:quizId" element={
                  <ProtectedRoute role="student"><TakeQuiz /></ProtectedRoute>
                } />
                <Route path="/student/classes/:classId/group-quizzes/:assignmentId" element={
                  <ProtectedRoute role="student"><TakeGroupQuiz /></ProtectedRoute>
                } />
                <Route path="/student/notes" element={
                  <ProtectedRoute role="student"><StudentNotes /></ProtectedRoute>
                } />
                <Route path="/student/quiz-reports" element={
                  <ProtectedRoute role="student"><StudentQuizReportsPage /></ProtectedRoute>
                } />
                <Route path="/student/textbooks" element={
                  <ProtectedRoute role="student"><StudentTextbooks /></ProtectedRoute>
                } />
                <Route path="/student/textbooks/:id" element={
                  <ProtectedRoute role="student"><TextbookReader /></ProtectedRoute>
                } />
                <Route path="/student/speaking" element={
                  <ProtectedRoute role="student"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><SpeakingPractice /></Suspense></ProtectedRoute>
                } />
                <Route path="/mbaza" element={
                  <ProtectedRoute role="student"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><Mbaza /></Suspense></ProtectedRoute>
                } />
                <Route path="/teacher/:id" element={
                  <Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><PublicTeacherProfile /></Suspense>
                } />
                <Route path="/student/premium" element={
                  <ProtectedRoute role="student"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><StudentPremiumPage /></Suspense></ProtectedRoute>
                } />
                <Route path="/teacher-profile/:id" element={
                  <ProtectedRoute><TeacherPublicProfile /></ProtectedRoute>
                } />
                <Route path="/teacher/connect" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TeacherConnect /></ProtectedRoute>
                } />
                <Route path="/head-teacher/connect" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TeacherConnect /></ProtectedRoute>
                } />
                <Route path="/teacher/library" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TeacherLibrary /></ProtectedRoute>
                } />
                <Route path="/head-teacher/library" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TeacherLibrary /></ProtectedRoute>
                } />
                <Route path="/teacher/textbooks" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><StudentTextbooks /></ProtectedRoute>
                } />
                <Route path="/teacher/textbooks/:id" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TextbookReader /></ProtectedRoute>
                } />
                <Route path="/head-teacher/textbooks" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><StudentTextbooks /></ProtectedRoute>
                } />
                <Route path="/head-teacher/textbooks/:id" element={
                  <ProtectedRoute role={['teacher', 'head_teacher']}><TextbookReader /></ProtectedRoute>
                } />
                <Route path="/student/class-moments" element={
                  <ProtectedRoute role="student"><ClassMomentsPage backPath="/student/dashboard" /></ProtectedRoute>
                } />
                <Route path="/student/class-moments/:id" element={
                  <ProtectedRoute role="student"><ClassMomentsPage backPath="/student/dashboard" /></ProtectedRoute>
                } />

                <Route path="/teacher/class-moments" element={
                  <ProtectedRoute role="teacher"><ClassMomentsPage backPath="/teacher/dashboard" /></ProtectedRoute>
                } />
                <Route path="/teacher/class-moments/:id" element={
                  <ProtectedRoute role="teacher"><ClassMomentsPage backPath="/teacher/dashboard" /></ProtectedRoute>
                } />
                <Route path="/head-teacher/class-moments" element={
                  <ProtectedRoute role="head_teacher"><ClassMomentsPage backPath="/head-teacher/dashboard" /></ProtectedRoute>
                } />
                <Route path="/head-teacher/class-moments/:id" element={
                  <ProtectedRoute role="head_teacher"><ClassMomentsPage backPath="/head-teacher/dashboard" /></ProtectedRoute>
                } />

                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/email-confirmed" element={<EmailConfirmed />} />

                <Route path="/profile" element={
                  <ProtectedRoute><Profile /></ProtectedRoute>
                } />
                <Route path="/messages" element={
                  <ProtectedRoute><Messages /></ProtectedRoute>
                } />

                {/* ── Alumni Module Routes ───────────────────────── */}
                <Route path="/alumni/dashboard" element={
                  <ProtectedRoute role="alumni"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniDashboard /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/profile/:identifier" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniProfile /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/directory" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniDirectory /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/compose" element={
                  <ProtectedRoute role="alumni"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniCompose /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/compose/:id" element={
                  <ProtectedRoute role="alumni"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniCompose /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/composition/:slug" element={
                  <Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniComposition /></Suspense>
                } />
                <Route path="/alumni/wallet" element={
                  <ProtectedRoute role="alumni"><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniWallet /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/graduation" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><GraduationManager /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/groups" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniGroups /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/groups/:id" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniGroupChat /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/feed" element={
                  <Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniFeed /></Suspense>
                } />
                <Route path="/alumni/post/:postId" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniPostDetail /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/primary-things" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniPrimaryThings /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/notes" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniNotes /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/quizzes" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniQuizzes /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/homework" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniHomework /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/library" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniLibrary /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/past-papers" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniPastPapers /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/colleagues" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniColleagues /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/chat/:userId" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniDirectChat /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/dean" element={<Navigate to="/alumni/ai-revision" replace />} />
                <Route path="/alumni/opportunities" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniOpportunities /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/ai-revision" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AIRevision /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/ai-revision/progress" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AIRevisionProgress /></Suspense></ProtectedRoute>
                } />
                <Route path="/alumni/admin" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><AlumniAdmin /></Suspense></ProtectedRoute>
                } />
                <Route path="/education-hub" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><EducationHub /></Suspense></ProtectedRoute>
                } />
                <Route path="/education-hub/*" element={
                  <ProtectedRoute><Suspense fallback={<div style={{padding:40,textAlign:'center'}}>Loading...</div>}><EducationHub /></Suspense></ProtectedRoute>
                } />
        </Routes>
        </Suspense>
        </AppErrorBoundary>
      </div>
      {!hideFooter && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <InstallProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
          <AppShell />
        </BrowserRouter>
      </InstallProvider>
    </AuthProvider>
  );
}
