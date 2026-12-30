import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './TeacherMobileMenu.css';

export default function TeacherMobileMenu({ user, roleLabel, hubTab, onTabChange, onLogout, basePath, unreadMsgs = 0, lockedTabs = [] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const isHeadTeacher = user?.role === 'head_teacher';
  // HT gets a school-management menu — clean, not the teacher's classroom tools.
  const tabItems = isHeadTeacher
    ? [
        { id: 'overview', icon: '📊', label: 'Overview' },
        { id: 'reports', icon: '📁', label: 'Reports' },
        { id: 'attendance', icon: '✅', label: 'Attendance' },
        { id: 'report-cards', icon: '📋', label: 'Report Cards', path: '/head-teacher/report-cards' },
        { id: 'class-now', icon: '📸', label: 'School Showcase' },
        { id: 'school', icon: '🏫', label: 'School' },
        { id: 'chats', icon: '💬', label: 'Chats' },
        { id: 'subscription', icon: '💳', label: 'Subscription' },
        { id: 'settings', icon: '⚙️', label: 'Settings' },
      ]
    : [
        { id: 'classes', icon: '📚', label: 'Classes' },
        { id: 'leave', icon: '🏖️', label: 'My Leave' },
        { id: 'chats', icon: '💬', label: 'Chats' },
        { id: 'connect', icon: '📞', label: 'Teacher Connect', path: `${basePath || '/teacher'}/connect` },
        { id: 'library', icon: '📚', label: "Colleagues' Library", path: `${basePath || '/teacher'}/library` },
        { id: 'class-now', icon: '📸', label: 'School Showcase' },
        { id: 'textbooks', icon: '📖', label: 'REB Textbooks', path: `${basePath || '/teacher'}/textbooks` },
        { id: 'quiz-reports', icon: '📊', label: 'Quiz Reports' },
        { id: 'ai-quiz', icon: '🤖', label: 'AI Quiz Gen' },
        { id: 'inyandiko', icon: '✍️', label: 'Inyandiko' },
        { id: 'coaching', icon: '🎓', label: 'Coaching' },
        { id: 'alumni', icon: '🎓', label: 'Alumni' },
        { id: 'lessonplan', icon: '📝', label: 'Lesson Plan' },
        { id: 'notes', icon: '📓', label: 'Teaching Notes' },
        { id: 'tools', icon: '⚡', label: 'Tools' },
        { id: 'settings', icon: '⚙️', label: 'Settings' },
      ];

  const handleTab = (id) => {
    onTabChange(id);
    setOpen(false);
  };

  return (
    <>
      <div className="teacher-menu-toggle">
        <button
          type="button"
          className="teacher-menu-toggle__btn"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <span className="teacher-menu-toggle__bar" />
          <span className="teacher-menu-toggle__bar" />
          <span className="teacher-menu-toggle__bar" />
        </button>
        <span style={{ color: '#fff', fontSize: 16, fontWeight: 700 }}>UClass</span>
        <button
          type="button"
          className="teacher-menu-toggle__logout"
          onClick={onLogout}
        >
          🚪 Logout
        </button>
      </div>

      {open && <div className="teacher-menu-overlay" onClick={() => setOpen(false)} />}

      <aside className={`teacher-menu-drawer${open ? ' teacher-menu-drawer--open' : ''}`}>
        <div className="teacher-menu-header">
          <div className="teacher-menu-user">
            <div className="teacher-menu-avatar">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="teacher-menu-userinfo">
              <strong>{user?.name}</strong>
              <span>{roleLabel}</span>
            </div>
          </div>
          <button
            type="button"
            className="teacher-menu-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="teacher-menu-nav">
          {tabItems.map((item) => (
            item.path ? (
              <Link
                key={item.id}
                to={item.path}
                className={`teacher-menu-item${hubTab === item.id ? ' teacher-menu-item--active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <span className="teacher-menu-item__icon">{item.icon}</span>
                <span>{item.label}</span>
                {lockedTabs.includes(item.id) && (
                  <span style={{ marginLeft: 'auto', fontSize: 12 }} title="Premium">🔒</span>
                )}
                {item.id === 'chats' && unreadMsgs > 0 && (
                  <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
                )}
              </Link>
            ) : (
            <button
              key={item.id}
              type="button"
              className={`teacher-menu-item${hubTab === item.id ? ' teacher-menu-item--active' : ''}`}
              onClick={() => handleTab(item.id)}
            >
              <span className="teacher-menu-item__icon">{item.icon}</span>
              <span>{item.label}</span>
              {lockedTabs.includes(item.id) && (
                <span style={{ marginLeft: 'auto', fontSize: 12 }} title="Premium">🔒</span>
              )}
              {item.id === 'chats' && unreadMsgs > 0 && (
                <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
              )}
            </button>
            )
          ))}
        </nav>

        <div className="teacher-menu-divider" />

        <div className="teacher-menu-links">
          <Link to="/messages" className="teacher-menu-link" onClick={() => setOpen(false)}>
            <span className="teacher-menu-item__icon">💬</span>
            <span>Messages</span>
            {unreadMsgs > 0 && (
              <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 20, textAlign: 'center' }}>{unreadMsgs > 99 ? '99+' : unreadMsgs}</span>
            )}
          </Link>
          <Link to="/profile" className="teacher-menu-link" onClick={() => setOpen(false)}>
            <span className="teacher-menu-item__icon">👤</span>
            <span>My Profile</span>
          </Link>
          <Link to="/alumni/admin" className="teacher-menu-link" onClick={() => setOpen(false)}>
            <span className="teacher-menu-item__icon">⚙️</span>
            <span>Alumni Admin</span>
          </Link>
        </div>

        <div className="teacher-menu-divider" />

        <div className="teacher-menu-footer">
          <button type="button" className="teacher-menu-logout" onClick={onLogout}>
            🚪 Logout
          </button>
        </div>
      </aside>
    </>
  );
}
