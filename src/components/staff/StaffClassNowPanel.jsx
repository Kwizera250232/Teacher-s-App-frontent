import { useCallback, useState, useEffect, useRef } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import ClassMomentCard from '../classMoments/ClassMomentCard';
import AddClassMomentModal from '../classMoments/AddClassMomentModal';
import MomentAvatar from '../classMoments/MomentAvatar';
import { momentIdNum } from '../../utils/momentReactions';
import '../classMoments/ClassMoments.css';

function isStalePending(m) {
  if (!m?._pending) return false;
  const t = new Date(m.published_at || 0).getTime();
  return !t || Date.now() - t > 4 * 60 * 1000;
}

export default function StaffClassNowPanel({ token, classes }) {
  const { user } = useAuth();
  const isHeadTeacher = ['head_teacher', 'admin'].includes(user?.role);
  const [moments, setMoments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [feedTab, setFeedTab] = useState('moments');
  const [composerText, setComposerText] = useState('');
  const [pinnedAnns, setPinnedAnns] = useState([]);
  const [classStatus, setClassStatus] = useState(null);
  const [meAvatar, setMeAvatar] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const loadFeedRef = useRef(null);

  const loadFeed = useCallback(() => {
    setLoading(true);
    return api
      .get('/class-moments/feed', token)
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setMoments(list.filter((m) => !String(m.id || '').startsWith('pending')));
      })
      .catch(() => setMoments([]))
      .finally(() => setLoading(false));
  }, [token]);

  loadFeedRef.current = loadFeed;

  useEffect(() => {
    loadFeed();
    api.get('/auth/me', token)
      .then((d) => setMeAvatar(d?.user?.avatar_url || d?.user?.avatar_path || ''))
      .catch(() => {});
    api.get('/parent/school/announcements', token)
      .then((rows) => setPinnedAnns((Array.isArray(rows) ? rows : []).filter((a) => a.is_pinned).slice(0, 3)))
      .catch(() => {});
    if (isHeadTeacher) {
      api.get('/attendance/school/overview', token)
        .then((d) => setClassStatus(d))
        .catch(() => {});
    }
  }, [loadFeed, token, isHeadTeacher]);

  useEffect(() => {
    const hasPending = moments.some((m) => m._pending);
    if (!hasPending) return undefined;
    const id = setInterval(() => {
      setMoments((prev) => {
        const next = prev.filter((m) => !isStalePending(m));
        if (next.length !== prev.length) {
          loadFeedRef.current?.();
        }
        return next;
      });
    }, 15000);
    return () => clearInterval(id);
  }, [moments]);

  const onDelete = async (momentId) => {
    const id = momentIdNum(momentId);
    if (!id) return;
    if (!window.confirm('Remove this class moment? Parents and students will no longer see it.')) return;
    setDeletingId(id);
    try {
      await api.delete(`/class-moments/${id}`, token);
      setMoments((prev) => prev.filter((m) => momentIdNum(m.id) !== id));
    } catch (err) {
      alert(err.message || 'Could not delete.');
    } finally {
      setDeletingId(null);
    }
  };

  const canDelete = (m) => {
    const id = momentIdNum(m.id);
    return id && (user?.role === 'admin' || m.teacher_id === user?.id || (isHeadTeacher && m.school_wide));
  };

  const patchReactions = (momentId, reactions) => {
    setMoments((prev) =>
      prev.map((m) => (momentIdNum(m.id) === momentId ? { ...m, reactions } : m))
    );
  };

  const canPost = Boolean(classes?.length) || isHeadTeacher;
  const scopeName = isHeadTeacher ? (user?.school_name || 'the school') : (classes?.[0]?.name || 'your class');

  const TABS = [
    { id: 'moments', icon: '🅰️', label: 'Moments' },
    { id: 'shoutouts', icon: '✨', label: 'Shoutouts' },
    { id: 'announcements', icon: '📢', label: 'Announcements' },
    { id: 'polls', icon: '📊', label: 'Polls' },
  ];

  return (
    <section className="cm-staff-panel cm-wa-panel">
      <div className="cm-staff-panel-head">
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#075e54' }}>
            🏫 School Showcase
          </h2>
          <p className="phub-muted" style={{ margin: '6px 0 0', fontSize: 14 }}>
            {isHeadTeacher
              ? 'Share school moments with every parent — sports day, assemblies, big news.'
              : 'Show colleagues the amazing things happening in your class so they learn from you — parents and students see it too.'}
          </p>
        </div>
        <span className="cm-scope-pill">🏫 {scopeName} ▾</span>
      </div>

      <div className="cm-feed-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={feedTab === t.id}
            className={`cm-feed-tab${feedTab === t.id ? ' active' : ''}`}
            onClick={() => setFeedTab(t.id)}
          >
            <span aria-hidden>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {canPost && (
        <div className="cm-composer">
          <div className="cm-composer__input">
            <MomentAvatar name={user?.name} avatarPath={meAvatar || user?.avatar_url || user?.avatar_path} size={38} />
            <input
              type="text"
              placeholder={`Share a classroom moment with ${scopeName}…`}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onFocus={() => setShowAdd(true)}
            />
          </div>
          <div className="cm-composer__actions">
            <button type="button" className="cm-composer-chip" onClick={() => setShowAdd(true)}>📷 Photo/Video</button>
            <button type="button" className="cm-composer-chip" onClick={() => setShowAdd(true)}>😊 Shoutout</button>
            <button type="button" className="cm-composer-chip" onClick={() => setShowAdd(true)}>📊 Quick Poll</button>
            <span className="cm-composer__audience">👥 {isHeadTeacher ? 'Students & Parents' : 'Class'}</span>
            <button type="button" className="cm-composer__post" onClick={() => setShowAdd(true)}>Post</button>
          </div>
        </div>
      )}

      {!canPost ? (
        <p className="phub-muted">Create or open a class first, then share a moment.</p>
      ) : (
      <div className="cm-showcase-layout">
        <div className="cm-showcase-main">
        {feedTab !== 'moments' ? (
        <div className="cm-empty-state">
          <span className="cm-empty-icon">{TABS.find((t) => t.id === feedTab)?.icon}</span>
          <p>No {TABS.find((t) => t.id === feedTab)?.label.toLowerCase()} yet — they&apos;re coming to the showcase soon.</p>
        </div>
      ) : loading ? (
        <p className="cm-wa-empty">Loading moments…</p>
      ) : !moments.length ? (
        <div className="cm-empty-state">
          <span className="cm-empty-icon">📷</span>
          <p>No moments yet. Tap &quot;Add Class Moment&quot; to share photos from today&apos;s lesson.</p>
        </div>
      ) : (
        <div className="cm-soc-feed-wrap">
          <div className="cm-soc-feed">
            {moments.map((m, i) => (
              <div key={m.id} className="cm-staff-card-wrap">
                <ClassMomentCard
                  moment={m}
                  token={token}
                  style={{ animationDelay: `${i * 0.05}s` }}
                  onReactionsChange={patchReactions}
                />
                {canDelete(m) && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm cm-delete-btn"
                    disabled={deletingId === momentIdNum(m.id)}
                    onClick={() => onDelete(m.id)}
                  >
                    {deletingId === momentIdNum(m.id) ? 'Removing…' : 'Remove post'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
        </div>

        <aside className="cm-showcase-rail">
          <div className="cm-rail-card">
            <div className="cm-rail-card__title">📌 Pinned Announcements</div>
            {pinnedAnns.length === 0 ? (
              <p className="cm-rail-empty">No pinned announcements.</p>
            ) : pinnedAnns.map((a) => (
              <div key={a.id} className="cm-rail-ann">
                <strong>{a.title}</strong>
                <p>{String(a.body || '').slice(0, 90)}{String(a.body || '').length > 90 ? '…' : ''}</p>
              </div>
            ))}
          </div>

          <div className="cm-rail-card">
            <div className="cm-rail-card__title">🏆 Recent Student Shoutouts</div>
            <p className="cm-rail-empty">No shoutouts yet — celebrate a student's great work and it shows up here.</p>
          </div>

          <div className="cm-rail-card">
            <div className="cm-rail-card__title">📊 Class Status</div>
            {!classStatus ? (
              <p className="cm-rail-empty">Today's attendance summary appears here.</p>
            ) : (
              (() => {
                const total = classStatus.classes.reduce((a, c) => a + Number(c.students || 0), 0);
                const present = classStatus.classes.reduce((a, c) => a + Number(c.present || 0), 0);
                return (
                  <>
                    <p className="cm-rail-status">
                      <strong>{present}/{total}</strong> students present today
                    </p>
                    <div className="cm-rail-status__bars">
                      {classStatus.classes.slice(0, 5).map((c) => (
                        <div key={c.id} className="cm-rail-status__row">
                          <span>{c.name}</span>
                          <span>{c.session_id ? `${c.present}/${c.students}` : `${c.students} enrolled`}</span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()
            )}
          </div>
        </aside>
      </div>
      )}

      {showAdd && (
        <AddClassMomentModal
          token={token}
          classes={classes}
          initialDescription={composerText}
          onClose={() => setShowAdd(false)}
          onPublished={(moment) => {
            setComposerText('');
            setMoments((prev) => {
              const id = momentIdNum(moment.id);
              const withoutDup = prev.filter((m) => momentIdNum(m.id) !== id && !m._pending);
              return [moment, ...withoutDup];
            });
          }}
        />
      )}
    </section>
  );
}
