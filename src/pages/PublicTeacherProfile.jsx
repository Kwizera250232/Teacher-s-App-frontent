import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, UPLOADS_BASE } from '../api';

/** Public teacher profile — no login needed. Teachers share this link; visitors see a clean page + Join UClass. */
export default function PublicTeacherProfile() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api.get(`/public/teachers/${id}`)
      .then(setP)
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div style={{ padding: 60, textAlign: 'center', color: '#64748b' }}>Loading…</div>;
  if (notFound || !p) {
    return (
      <div style={{ minHeight: '100vh', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div style={{ background: '#fff', borderRadius: 18, padding: '36px 28px', textAlign: 'center', maxWidth: 380 }}>
          <div style={{ fontSize: 42, marginBottom: 10 }}>👩‍🏫</div>
          <h2 style={{ margin: '0 0 8px' }}>Teacher not found</h2>
          <p style={{ color: '#64748b', fontSize: 14, marginBottom: 18 }}>This profile link may be wrong or removed.</p>
          <Link to="/welcome" style={{ color: '#6366f1', fontWeight: 700 }}>Go to UClass →</Link>
        </div>
      </div>
    );
  }

  const initials = (p.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const avatar = p.avatar_url ? (p.avatar_url.startsWith('http') ? p.avatar_url : `${UPLOADS_BASE}${p.avatar_url}`) : null;
  const stats = [
    p.stats?.students > 0 && { icon: '🎓', n: p.stats.students, label: 'Students' },
    p.stats?.classes > 0 && { icon: '📚', n: p.stats.classes, label: 'Classes' },
    p.stats?.quizzes > 0 && { icon: '✅', n: p.stats.quizzes, label: 'Quizzes' },
    p.stats?.articles > 0 && { icon: '✍️', n: p.stats.articles, label: 'Articles' },
  ].filter(Boolean);
  const badges = [];
  if (p.stats?.students >= 50) badges.push('🏅 50+ students taught');
  if (p.stats?.quizzes >= 10) badges.push('📝 Active quiz maker');
  if (p.stats?.articles >= 5) badges.push('✍️ Writer');
  if (p.role === 'head_teacher') badges.push('🏫 Head Teacher');

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', paddingBottom: 40 }}>
      <div style={{ height: 200, background: 'linear-gradient(135deg,#0e7490,#6366f1)' }} />

      <div style={{ maxWidth: 640, margin: '-70px auto 0', padding: '0 14px' }}>
        <div style={{ background: '#fff', borderRadius: 18, padding: '76px 20px 24px', boxShadow: '0 4px 20px rgba(0,0,0,.08)', position: 'relative' }}>
          <div style={{ position: 'absolute', top: -56, left: '50%', transform: 'translateX(-50%)', width: 112, height: 112, borderRadius: '50%', border: '5px solid #fff', background: `hsl(${p.id * 137 % 360},55%,45%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 800, color: '#fff', overflow: 'hidden' }}>
            {avatar ? <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
          </div>

          <div style={{ textAlign: 'center' }}>
            <h2 style={{ margin: '4px 0 2px', fontSize: 24 }}>{p.name}</h2>
            <div style={{ color: '#64748b', fontSize: 14 }}>
              {p.role === 'head_teacher' ? '🏫 Head Teacher' : '👩‍🏫 Teacher'} · on UClass
            </div>
            {p.school_name && <div style={{ color: '#64748b', fontSize: 14, marginTop: 2 }}>🏫 {p.school_name}</div>}
            {(p.district || p.sector) && <div style={{ color: '#94a3b8', fontSize: 13, marginTop: 2 }}>📍 {[p.district, p.sector].filter(Boolean).join(', ')}</div>}
          </div>

          {badges.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
              {badges.map((b) => <span key={b} style={{ background: '#fefce8', color: '#a16207', border: '1px solid #fde68a', borderRadius: 16, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>{b}</span>)}
            </div>
          )}

          {stats.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 0, marginTop: 18, borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9', padding: '12px 0' }}>
              {stats.map((s) => (
                <div key={s.label} style={{ textAlign: 'center', padding: '0 18px' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{s.icon} {s.n}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {p.bio && (
            <p style={{ margin: '16px 0 0', lineHeight: 1.7, color: '#334155', fontSize: 15, textAlign: 'center', whiteSpace: 'pre-line' }}>{p.bio}</p>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 16 }}>
            {p.favorite_subject && <span style={{ background: '#eef2ff', color: '#4f46e5', borderRadius: 16, padding: '5px 12px', fontSize: 13 }}>📚 {p.favorite_subject}</span>}
            {p.current_occupation && <span style={{ background: '#ecfeff', color: '#0e7490', borderRadius: 16, padding: '5px 12px', fontSize: 13 }}>💼 {p.current_occupation}</span>}
            {(p.skills || []).map((s) => <span key={s} style={{ background: '#f0fdf4', color: '#15803d', borderRadius: 16, padding: '5px 12px', fontSize: 13 }}>⭐ {s}</span>)}
            {p.personal_motto && <span style={{ background: '#fdf4ff', color: '#a21caf', borderRadius: 16, padding: '5px 12px', fontSize: 13 }}>💭 “{p.personal_motto}”</span>}
          </div>
        </div>

        {/* Join CTA */}
        <div style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', borderRadius: 18, padding: '22px 20px', marginTop: 16, textAlign: 'center', color: '#fff' }}>
          <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>UClass</div>
          <p style={{ margin: '0 0 14px', fontSize: 14, color: '#e0e7ff' }}>Classes, quizzes, marks & school reports — all in one app.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" style={{ padding: '11px 22px', borderRadius: 22, background: '#fff', color: '#6366f1', fontWeight: 800, textDecoration: 'none', fontSize: 14 }}>Join UClass free</Link>
            <Link to="/login" style={{ padding: '11px 22px', borderRadius: 22, border: '1.5px solid rgba(255,255,255,.6)', color: '#fff', fontWeight: 700, textDecoration: 'none', fontSize: 14 }}>Log in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
