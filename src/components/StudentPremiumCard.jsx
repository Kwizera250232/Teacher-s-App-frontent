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
    <div
      onClick={() => navigate('/student/premium')}
      style={{
        borderRadius: 18, overflow: 'hidden', cursor: 'pointer', marginBottom: 16,
        background: 'linear-gradient(135deg,#1e1b4b,#5b21b6 55%,#7c3aed)',
        boxShadow: '0 8px 24px rgba(91,33,182,.30)', color: '#fff',
      }}
    >
      <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ fontSize: 34, lineHeight: 1 }}>{active.length ? '👑' : '💳'}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: .4 }}>
            UClass Premium
          </div>
          <div style={{ fontSize: 12.5, color: '#ddd6fe', marginTop: 2 }}>
            {active.length
              ? `Active in ${active.length} class${active.length > 1 ? 'es' : ''} · ${soonest} day${soonest === 1 ? '' : 's'} left${expiringSoon ? ' — renew soon!' : ''}`
              : 'Your premium expired — renew to keep learning'}
          </div>
        </div>
        <div style={{
          background: '#ffcc00', color: '#1e1e1e', borderRadius: 12,
          padding: '9px 14px', fontWeight: 900, fontSize: 13, whiteSpace: 'nowrap',
          boxShadow: '0 3px 10px rgba(0,0,0,.25)',
        }}>
          PAY NEXT TERM →
        </div>
      </div>
    </div>
  );
}
