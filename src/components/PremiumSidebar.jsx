import { Link } from 'react-router-dom';

export default function PremiumSidebar({ user, activeTab, onTabChange, onLogout, basePath = '/teacher', unreadMsgs = 0, lockedTabs = [], premiumActive = false }) {
  const isHeadTeacher = user?.role === 'head_teacher';

  // HT gets a grouped school-management menu — clean sections, not the teacher's classroom tools.
  const htGroups = [
    {
      label: 'Main',
      items: [
        { id: 'overview', icon: '📊', label: 'Overview' },
        { id: 'class-now', icon: '📸', label: 'School Showcase' },
      ],
    },
    {
      label: 'Academics',
      items: [
        { id: 'attendance', icon: '✅', label: 'Attendance' },
        { id: 'report-cards', icon: '📋', label: 'Report Cards', path: '/head-teacher/report-cards' },
        { id: 'reports', icon: '📁', label: 'Reports & Analytics' },
      ],
    },
    {
      label: 'Administration',
      items: [
        { id: 'school', icon: '🏫', label: 'School' },
        { id: 'chats', icon: '💬', label: 'Chats' },
      ],
    },
    {
      label: 'Account',
      items: [
        { id: 'subscription', icon: '💳', label: 'Subscription', badge: premiumActive ? 'Premium' : null },
        { id: 'settings', icon: '⚙', label: 'Settings' },
        { id: 'help', icon: '❓', label: 'Help' },
      ],
    },
  ];

  const teacherItems = [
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

  const bottomItems = isHeadTeacher
    ? [{ id: 'logout', icon: '🚪', label: 'Logout', action: onLogout }]
    : [
        { id: 'settings', icon: '⚙', label: 'Settings' },
        { id: 'help', icon: '❓', label: 'Help' },
        { id: 'logout', icon: '🚪', label: 'Logout', action: onLogout },
      ];

  const renderItem = (item) => {
    const inner = (
      <>
        <span className="sidebar-icon">{item.icon}</span>
        <span className="sidebar-label">{item.label}</span>
        {item.badge && <span className="sidebar-badge">{item.badge}</span>}
        {lockedTabs.includes(item.id) && (
          <span style={{ marginLeft: 'auto', fontSize: 11 }} title="Premium">🔒</span>
        )}
        {item.id === 'chats' && unreadMsgs > 0 && (
          <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
        )}
      </>
    );
    return item.path ? (
      <Link key={item.id} to={item.path} className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}>
        {inner}
      </Link>
    ) : (
      <button
        key={item.id}
        type="button"
        className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
        onClick={() => onTabChange(item.id)}
      >
        {inner}
      </button>
    );
  };

  return (
    <aside className="premium-sidebar">
      <div className="sidebar-header">
        <span className="sidebar-logo">UClass</span>
      </div>

      <nav className="sidebar-nav">
        {isHeadTeacher
          ? htGroups.map((g) => (
              <div key={g.label} className="sidebar-group">
                <div className="sidebar-group__label">{g.label}</div>
                {g.items.map(renderItem)}
              </div>
            ))
          : teacherItems.map(renderItem)}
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
