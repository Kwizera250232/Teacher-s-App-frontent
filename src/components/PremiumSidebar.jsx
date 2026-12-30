import { Link } from 'react-router-dom';

export default function PremiumSidebar({ user, activeTab, onTabChange, onLogout, basePath = '/teacher', unreadMsgs = 0, lockedTabs = [] }) {
  const isHeadTeacher = user?.role === 'head_teacher';
  // HT gets a school-management menu — clean, not the teacher's classroom tools.
  const sidebarItems = isHeadTeacher
    ? [
        { id: 'overview', icon: '📊', label: 'Overview' },
        { id: 'reports', icon: '📁', label: 'Reports' },
        { id: 'attendance', icon: '✅', label: 'Attendance' },
        { id: 'report-cards', icon: '📋', label: 'Report Cards', path: '/head-teacher/report-cards' },
        { id: 'class-now', icon: '📸', label: 'School Showcase' },
        { id: 'school', icon: '🏫', label: 'School' },
        { id: 'chats', icon: '💬', label: 'Chats' },
        { id: 'subscription', icon: '💳', label: 'Subscription' },
      ]
    : [
        { id: 'classes', icon: '📚', label: 'Classes' },
        { id: 'leave', icon: '🏖️', label: 'My Leave' },
        { id: 'chats', icon: '💬', label: 'Chats' },
        { id: 'connect', icon: '📞', label: 'Teacher Connect', path: `${basePath}/connect` },
        { id: 'library', icon: '📚', label: "Colleagues' Library", path: `${basePath}/library` },
        { id: 'class-now', icon: '📸', label: 'School Showcase' },
        { id: 'textbooks', icon: '📖', label: 'REB Textbooks', path: `${basePath}/textbooks` },
        { id: 'quiz-reports', icon: '📊', label: 'Quiz Reports' },
        { id: 'ai-quiz', icon: '🤖', label: 'AI Quiz Gen' },
        { id: 'inyandiko', icon: '✍️', label: 'Inyandiko' },
        { id: 'coaching', icon: '🎓', label: 'Coaching' },
        { id: 'alumni', icon: '🎓', label: 'Alumni' },
        { id: 'lessonplan', icon: '📝', label: 'Lesson Plan' },
        { id: 'notes', icon: '📓', label: 'Teaching Notes' },
        { id: 'tools', icon: '⚡', label: 'Tools' },
      ];

  const bottomItems = [
    { id: 'settings', icon: '⚙', label: 'Settings' },
    { id: 'help', icon: '❓', label: 'Help' },
    { id: 'logout', icon: '🚪', label: 'Logout', action: onLogout },
  ];

  return (
    <aside className="premium-sidebar">
      <div className="sidebar-header">
        <span className="sidebar-logo">UClass</span>
      </div>

      <nav className="sidebar-nav">
        {sidebarItems.map((item) => (
          item.path ? (
            <Link
              key={item.id}
              to={item.path}
              className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
            >
              <span className="sidebar-icon">{item.icon}</span>
              <span className="sidebar-label">{item.label}</span>
              {lockedTabs.includes(item.id) && (
                <span style={{ marginLeft: 'auto', fontSize: 11 }} title="Premium">🔒</span>
              )}
              {item.id === 'chats' && unreadMsgs > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
              )}
            </Link>
          ) : (
            <button
              key={item.id}
              type="button"
              className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => onTabChange(item.id)}
            >
              <span className="sidebar-icon">{item.icon}</span>
              <span className="sidebar-label">{item.label}</span>
              {lockedTabs.includes(item.id) && (
                <span style={{ marginLeft: 'auto', fontSize: 11 }} title="Premium">🔒</span>
              )}
              {item.id === 'chats' && unreadMsgs > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
              )}
            </button>
          )
        ))}
      </nav>

      <div className="sidebar-bottom">
        <nav className="sidebar-nav sidebar-nav--bottom">
          {bottomItems.map((item) => (
            item.id === 'logout' ? (
              <button
                key={item.id}
                type="button"
                className="sidebar-item sidebar-item--logout"
                onClick={item.action}
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </button>
            ) : (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onTabChange(item.id)}
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </button>
            )
          ))}
        </nav>

        <div className="sidebar-help-card">
          <p className="help-card-title">Need help?</p>
          <button type="button" className="help-card-button">
            ▶ Watch Tutorial
          </button>
        </div>
      </div>
    </aside>
  );
}
