import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

/** Compact premium card on the student dashboard — only renders when the student
 *  is in at least one paid class. Links to the full premium page. */
export default function StudentPremiumCard({ token }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!token) return;
    api.get('/classes/premium/mine', token).then(setData).catch(() => {});
  }, [token]);

  const classes = data?.premium_classes || [];
  if (!classes.length) return null;

  const active = classes.filter((c) => c.paid);
  const soonest = active.length ? Math.min(...active.map((c) => c.remaining_days)) : 0;
  const expiringSoon = active.length > 0 && soonest <= 7;

  return (
    <button
      type="button"
      onClick={() => navigate('/student/premium')}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        width: '100%', border: 'none', cursor: 'pointer', marginBottom: 14,
        background: 'linear-gradient(135deg,#fbbf24,#f59e0b)', color: '#1e1e1e',
        borderRadius: 14, padding: '12px 16px', fontWeight: 900, fontSize: 14,
        letterSpacing: .4, fontFamily: 'inherit',
        boxShadow: '0 4px 14px rgba(245,158,11,.35)',
      }}
    >
      👑 PAY NEXT TERM
      <span style={{ fontWeight: 600, fontSize: 12.5, opacity: .75 }}>
        {active.length
          ? `· ${soonest} day${soonest === 1 ? '' : 's'} left${expiringSoon ? ' — renew soon!' : ''}`
          : '· premium expired — renew'}
      </span>
    </button>
  );
}
