import { useState } from 'react';
import {
  momentImageUrl,
  isMomentVideo,
} from '../../utils/momentImages';
import ClassMomentReactions from './ClassMomentReactions';
import MomentAvatar from './MomentAvatar';
import { canReactToMoment } from '../../utils/momentReactions';

function relTime(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function roleLabel(role) {
  if (role === 'head_teacher') return 'Head Teacher';
  if (role === 'admin') return 'Admin';
  return 'Teacher';
}

function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'Friend';
}

export default function ClassMomentCard({
  moment,
  style,
  token,
  onReactionsChange,
  showReactions = true,
}) {
  const images = Array.isArray(moment.images) ? moment.images : [];
  const [lightbox, setLightbox] = useState(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [liveComments, setLiveComments] = useState(null);
  const canReact = showReactions && token && canReactToMoment(moment);
  const pending = Boolean(moment._pending);

  const people = Array.isArray(moment.reactions?.people) ? moment.reactions.people : [];
  const counts = moment.reactions?.counts || {};
  const seenCount = Number(moment.seen_count || 0);
  const commentCount = liveComments != null ? liveComments : Number(moment.comment_count || 0);

  const handleReactions = (reactions) => {
    onReactionsChange?.(moment.id, reactions);
  };

  const collageCls =
    images.length === 1 ? 'cm-collage--one'
    : images.length === 2 ? 'cm-collage--two'
    : 'cm-collage--multi';
  const shown = images.slice(0, 4);
  const extra = images.length - shown.length;

  return (
    <article
      className={`cm-soc-post${pending ? ' cm-soc-post--pending' : ''}`}
      style={style}
    >
      <header className="cm-soc-post__head">
        <MomentAvatar name={moment.teacher_name} avatarPath={moment.teacher_avatar_path} size={44} />
        <div className="cm-soc-post__meta">
          <strong className="cm-soc-post__name">{moment.teacher_name}</strong>
          <div className="cm-soc-post__sub">
            {roleLabel(moment.teacher_role)} · <time className="cm-soc-time">{relTime(moment.published_at)}</time>
            {!moment.school_wide && moment.class_name ? ` · ${moment.class_name}` : ''}
          </div>
        </div>
        {pending ? (
          <span className="cm-soc-sending" role="status">Sending…</span>
        ) : (
          <span className={`cm-moment-pill${moment.school_wide ? ' cm-moment-pill--school' : ''}`}>
            {moment.school_wide ? '🏫 School Moment' : 'Class Moment'}
          </span>
        )}
      </header>

      {moment.description ? (
        <p className="cm-soc-post__caption">{moment.description}</p>
      ) : null}

      {shown.length > 0 && (
        <div className={`cm-collage ${collageCls}`}>
          {shown.map((img, i) => {
            const isVid = isMomentVideo(img.file_path);
            return (
              <button
                key={img.id || i}
                type="button"
                className="cm-collage__cell"
                onClick={() => setLightbox(i)}
                aria-label={`Photo ${i + 1}`}
              >
                {isVid ? (
                  <video src={momentImageUrl(img.file_path)} controls playsInline preload="metadata" className="cm-collage__media" />
                ) : (
                  <img src={momentImageUrl(img.file_path)} alt="" loading="lazy" decoding="async" className="cm-collage__media" />
                )}
                {i === shown.length - 1 && extra > 0 && (
                  <span className="cm-collage__more">+{extra}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {people.length > 0 && (
        <div className="cm-reactors" aria-label="People who reacted">
          {people.map((p) => (
            <span key={`${p.user_id}-${p.emoji}`} className="cm-reactor-chip" title={`${p.name} reacted ${p.emoji}`}>
              <MomentAvatar name={p.name} size={18} />
              <span className="cm-reactor-chip__name">@{firstName(p.name)}</span>
              <span aria-hidden>{p.emoji}</span>
            </span>
          ))}
        </div>
      )}

      <div className="cm-soc-tallyrow">
        <span className="cm-soc-tallyrow__counts">
          {Object.entries(counts).map(([emoji, n]) => (
            <span key={emoji} className="cm-tally-item">{emoji} <b>{n}</b></span>
          ))}
          {commentCount > 0 && (
            <button
              type="button"
              className="cm-tally-item cm-tally-item--comments"
              onClick={() => setCommentsOpen((o) => !o)}
            >
              💬 {commentCount} comment{commentCount === 1 ? '' : 's'}
            </button>
          )}
        </span>
        {seenCount > 0 && (
          <span className="cm-seenby">👁 Seen by {seenCount}</span>
        )}
      </div>

      {canReact && (
        <footer className="cm-soc-post__footer">
          <ClassMomentReactions
            moment={moment}
            token={token}
            onReactionsChange={handleReactions}
            hideTally
            commentsOpen={commentsOpen}
            onCommentsToggle={setCommentsOpen}
            onCommentCount={setLiveComments}
          />
        </footer>
      )}

      {lightbox != null && images[lightbox] && (
        <div className="cm-lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label="Photo viewer">
          <img src={momentImageUrl(images[lightbox].file_path)} alt="" className="cm-lightbox__img" />
          {images.length > 1 && (
            <div className="cm-lightbox__nav">
              <button type="button" onClick={(e) => { e.stopPropagation(); setLightbox((i) => (i - 1 + images.length) % images.length); }}>‹</button>
              <button type="button" onClick={(e) => { e.stopPropagation(); setLightbox((i) => (i + 1) % images.length); }}>›</button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
