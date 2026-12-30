import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { formatMomentWhen } from '../../utils/momentImages';
import MomentAvatar from './MomentAvatar';
import { momentIdNum } from '../../utils/momentReactions';

/** Comment thread under a moment — parents, students and staff all talk here. */
export default function ClassMomentComments({ moment, token, onCountChange }) {
  const { user } = useAuth();
  const momentId = momentIdNum(moment.id);
  const [comments, setComments] = useState(null);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    if (!momentId) return;
    api
      .get(`/class-moments/${momentId}/comments`, token)
      .then((rows) => setComments(Array.isArray(rows) ? rows : []))
      .catch(() => setComments([]));
  }, [momentId, token]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [comments?.length]);

  const bump = (n) => onCountChange?.(momentId, n);

  const send = async (e) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || posting || !token) return;
    setPosting(true);
    setError('');
    try {
      const c = await api.post(`/class-moments/${momentId}/comments`, { body }, token);
      setComments((prev) => [...(prev || []), c]);
      setDraft('');
      bump((moment.comment_count || 0) + 1);
    } catch (err) {
      setError(err.message || 'Could not post the comment.');
    } finally {
      setPosting(false);
    }
  };

  const remove = async (commentId) => {
    try {
      await api.delete(`/class-moments/comments/${commentId}`, token);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      bump(Math.max(0, (moment.comment_count || 0) - 1));
    } catch (err) {
      setError(err.message || 'Could not remove the comment.');
    }
  };

  const roleLabel = (r) =>
    r === 'head_teacher' ? 'Head Teacher' : r === 'teacher' ? 'Teacher' : r === 'parent' ? 'Parent' : r === 'student' ? 'Student' : '';

  return (
    <div className="cm-comments">
      <div className="cm-comments__list" ref={listRef}>
        {comments === null ? (
          <p className="cm-comments__empty">Loading…</p>
        ) : !comments.length ? (
          <p className="cm-comments__empty">No comments yet — be the first to encourage the class!</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="cm-comment">
              <MomentAvatar name={c.user_name} avatarPath={c.user_avatar_path} size={32} className="cm-comment__avatar" />
              <div className="cm-comment__bubble">
                <div className="cm-comment__head">
                  <strong>{c.user_name}</strong>
                  {c.user_role && <span className={`cm-comment__role cm-comment__role--${c.user_role}`}>{roleLabel(c.user_role)}</span>}
                  <time>{formatMomentWhen(c.created_at)}</time>
                  {(c.user_id === user?.id || ['admin', 'head_teacher', 'teacher'].includes(user?.role)) && (
                    <button type="button" className="cm-comment__del" title="Remove comment" onClick={() => remove(c.id)}>×</button>
                  )}
                </div>
                <p>{c.body}</p>
              </div>
            </div>
          ))
        )}
      </div>
      {error && <p className="cm-comments__error">{error}</p>}
      <form className="cm-comments__form" onSubmit={send}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a comment…"
          maxLength={1000}
          disabled={posting}
        />
        <button type="submit" disabled={posting || !draft.trim()} aria-label="Send comment">
          {posting ? '…' : '➤'}
        </button>
      </form>
    </div>
  );
}
