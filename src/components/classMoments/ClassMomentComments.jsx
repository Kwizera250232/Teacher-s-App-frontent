import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { formatMomentWhen } from '../../utils/momentImages';
import MomentAvatar from './MomentAvatar';
import { momentIdNum } from '../../utils/momentReactions';

const roleLabel = (r) =>
  r === 'head_teacher' ? 'Head Teacher' : r === 'teacher' ? 'Teacher' : r === 'parent' ? 'Parent' : r === 'student' ? 'Student' : '';

/** One comment row: bubble + like + reply actions. */
function CommentRow({ c, user, onLike, onReply, onDelete, depth }) {
  const canDelete = c.user_id === user?.id || ['admin', 'head_teacher', 'teacher'].includes(user?.role);
  return (
    <div className={`cm-comment${depth ? ' cm-comment--reply' : ''}`}>
      <MomentAvatar name={c.user_name} avatarPath={c.user_avatar_path} size={depth ? 26 : 32} className="cm-comment__avatar" />
      <div className="cm-comment__body">
        <div className="cm-comment__bubble">
          <div className="cm-comment__head">
            <strong>{c.user_name}</strong>
            {c.user_role && <span className={`cm-comment__role cm-comment__role--${c.user_role}`}>{roleLabel(c.user_role)}</span>}
          </div>
          <p>{c.body}</p>
        </div>
        <div className="cm-comment__actions">
          <button
            type="button"
            className={`cm-comment__act${c.liked ? ' cm-comment__act--liked' : ''}`}
            onClick={() => onLike(c)}
            aria-label={c.liked ? 'Unlike' : 'Like'}
          >
            {c.liked ? '❤️' : '🤍'} {c.like_count > 0 ? c.like_count : 'Like'}
          </button>
          <button type="button" className="cm-comment__act" onClick={() => onReply(c)}>
            Reply
          </button>
          <time>{formatMomentWhen(c.created_at)}</time>
          {canDelete && (
            <button type="button" className="cm-comment__del" title="Remove comment" onClick={() => onDelete(c)}>×</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Comment thread under a moment — comments, replies and likes, all roles. */
export default function ClassMomentComments({ moment, token, onCountChange }) {
  const { user } = useAuth();
  const momentId = momentIdNum(moment.id);
  const [comments, setComments] = useState(null);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState(null); // top-level comment being replied to
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!momentId) return;
    api
      .get(`/class-moments/${momentId}/comments`, token)
      .then((rows) => setComments(Array.isArray(rows) ? rows : []))
      .catch(() => setComments([]));
  }, [momentId, token]);

  const threads = useMemo(() => {
    const list = comments || [];
    const tops = list.filter((c) => !c.parent_id);
    const byParent = new Map();
    for (const c of list) {
      if (!c.parent_id) continue;
      if (!byParent.has(c.parent_id)) byParent.set(c.parent_id, []);
      byParent.get(c.parent_id).push(c);
    }
    return tops.map((t) => ({ ...t, replies: byParent.get(t.id) || [] }));
  }, [comments]);

  const total = comments?.length || 0;
  const bump = (n) => onCountChange?.(momentId, n);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  const send = async (e) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || posting || !token) return;
    const parentId = replyTo?.id || null;
    setPosting(true);
    setError('');
    // Optimistic insert — shows instantly, replaced by server row
    const optimistic = {
      id: `tmp-${Date.now()}`,
      moment_id: momentId,
      user_id: user?.id,
      user_name: user?.name || 'You',
      user_role: user?.role,
      body,
      parent_id: parentId,
      like_count: 0,
      liked: false,
      created_at: new Date().toISOString(),
      _optimistic: true,
    };
    setComments((prev) => [...(prev || []), optimistic]);
    setDraft('');
    setReplyTo(null);
    bump(total + 1);
    try {
      const c = await api.post(`/class-moments/${momentId}/comments`, { body, parent_id: parentId }, token);
      setComments((prev) => prev.map((x) => (x.id === optimistic.id ? { ...c, like_count: 0, liked: false } : x)));
    } catch (err) {
      setComments((prev) => prev.filter((x) => x.id !== optimistic.id));
      bump(total);
      setError(err.message || 'Could not post the comment.');
    } finally {
      setPosting(false);
    }
  };

  const like = async (c) => {
    if (c._optimistic) return;
    const willLike = !c.liked;
    setComments((prev) =>
      prev.map((x) =>
        x.id === c.id
          ? { ...x, liked: willLike, like_count: Math.max(0, (x.like_count || 0) + (willLike ? 1 : -1)) }
          : x
      )
    );
    try {
      const r = await api.post(`/class-moments/comments/${c.id}/like`, {}, token);
      setComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, liked: r.liked, like_count: r.like_count } : x)));
    } catch {
      setComments((prev) =>
        prev.map((x) =>
          x.id === c.id
            ? { ...x, liked: !willLike, like_count: Math.max(0, (x.like_count || 0) + (willLike ? -1 : 1)) }
            : x
        )
      );
    }
  };

  const remove = async (c) => {
    const removed = 1 + (threads.find((t) => t.id === c.id)?.replies?.length || 0);
    try {
      await api.delete(`/class-moments/comments/${c.id}`, token);
      setComments((prev) => prev.filter((x) => x.id !== c.id && x.parent_id !== c.id));
      bump(Math.max(0, total - removed));
    } catch (err) {
      setError(err.message || 'Could not remove the comment.');
    }
  };

  const startReply = (c) => {
    // replies always attach to the top-level comment (single level)
    const top = c.parent_id ? threads.find((t) => t.id === c.parent_id) : c;
    setReplyTo(top || c);
    inputRef.current?.focus();
  };

  return (
    <div className="cm-comments">
      <div className="cm-comments__list" ref={listRef}>
        {comments === null ? (
          <p className="cm-comments__empty">Loading…</p>
        ) : !comments.length ? (
          <p className="cm-comments__empty">No comments yet — be the first to encourage the class!</p>
        ) : (
          threads.map((t) => (
            <div key={t.id} className="cm-thread">
              <CommentRow c={t} user={user} onLike={like} onReply={startReply} onDelete={remove} depth={0} />
              {t.replies.map((r) => (
                <CommentRow key={r.id} c={r} user={user} onLike={like} onReply={startReply} onDelete={remove} depth={1} />
              ))}
              {replyTo?.id === t.id && (
                <form className="cm-comments__form cm-comments__form--reply" onSubmit={send}>
                  <input
                    ref={inputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Reply to ${t.user_name}…`}
                    maxLength={1000}
                    disabled={posting}
                  />
                  <button type="submit" disabled={posting || !draft.trim()} aria-label="Send reply">
                    {posting ? '…' : '➤'}
                  </button>
                  <button type="button" className="cm-reply-cancel" onClick={() => { setReplyTo(null); setDraft(''); }}>×</button>
                </form>
              )}
            </div>
          ))
        )}
      </div>
      {error && <p className="cm-comments__error">{error}</p>}
      {!replyTo && (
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
      )}
    </div>
  );
}
