import { useEffect, useRef, useState } from 'react';
import { API_BASE, UPLOADS_BASE } from '../api';
import './ReviewsMarquee.css';

function avatarUrl(path) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  if (path.startsWith('/uploads/')) return `${UPLOADS_BASE}${path}`;
  return `${UPLOADS_BASE}/uploads/${path.replace(/^\/+/, '')}`;
}

function roleMeta(role) {
  if (role === 'student') return { label: 'Student', cls: 'rm-role--student' };
  if (role === 'head_teacher') return { label: 'Head Teacher', cls: 'rm-role--head' };
  return { label: 'Teacher', cls: 'rm-role--teacher' };
}

function ReviewCard({ r }) {
  const meta = roleMeta(r.role);
  const src = avatarUrl(r.avatar_path);
  const sub = [r.school_name, r.role === 'student' ? r.class_name : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <article className="rm-card">
      <span className="rm-quote" aria-hidden="true">“</span>
      <p className="rm-text">{r.message}</p>
      <footer className="rm-footer">
        {src ? (
          <img className="rm-avatar" src={src} alt="" loading="lazy" />
        ) : (
          <span className="rm-avatar rm-avatar--initial">{(r.name || '?')[0].toUpperCase()}</span>
        )}
        <span className="rm-who">
          <span className="rm-name">{r.name}</span>
          <span className="rm-sub">
            <span className={`rm-role ${meta.cls}`}>{meta.label}</span>
            {sub && <span className="rm-school">{sub}</span>}
          </span>
        </span>
      </footer>
    </article>
  );
}

export default function ReviewsMarquee() {
  const [reviews, setReviews] = useState(null);
  const trackRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/feedback/public`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setReviews(d.reviews || []); })
      .catch(() => { if (!cancelled) setReviews([]); });
    return () => { cancelled = true; };
  }, []);

  // Pause while the user presses (mouse or touch), resume on release
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const pause = () => el.classList.add('rm-track--paused');
    const resume = () => el.classList.remove('rm-track--paused');
    el.addEventListener('pointerdown', pause);
    window.addEventListener('pointerup', resume);
    el.addEventListener('pointerleave', resume);
    return () => {
      el.removeEventListener('pointerdown', pause);
      window.removeEventListener('pointerup', resume);
      el.removeEventListener('pointerleave', resume);
    };
  }, [reviews]);

  if (!reviews || reviews.length === 0) return null;

  // Repeat the list until the strip is full enough to scroll, then
  // duplicate once for a seamless loop — animates even with 1 review.
  let filled = [...reviews];
  while (filled.length < 8) filled = [...filled, ...reviews];
  const items = [...filled, ...filled];
  const duration = Math.max(35, items.length * 4);

  return (
    <section className="rm-section animate-fade-up" style={{ animationDelay: '80ms' }}>
      <div className="rm-head">
        <p className="rm-kicker">Community voices</p>
        <h2 className="rm-title">What teachers &amp; students say</h2>
      </div>
      <div className="rm-viewport">
        <div
          ref={trackRef}
          className="rm-track rm-track--loop"
          style={{ animationDuration: `${duration}s` }}
        >
          {items.map((r, i) => <ReviewCard key={`${r.id}-${i}`} r={r} />)}
        </div>
      </div>
    </section>
  );
}
