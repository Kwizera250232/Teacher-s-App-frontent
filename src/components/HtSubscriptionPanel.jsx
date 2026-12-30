import { useEffect, useState } from 'react';
import { subscriptionApi, formatRwf } from '../api/subscription';
import PremiumPlanCards from './PremiumPlanCards';

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function methodLabel(mode) {
  return mode === 'manual' ? 'Bank / cash (manual)' : 'MTN MoMo';
}

/** HT 💳 Subscription page — plan status, payment history, and MoMo renewal. */
export default function HtSubscriptionPanel({ token, subscription, onActivated }) {
  const [payments, setPayments] = useState(null);
  const [historyErr, setHistoryErr] = useState('');

  useEffect(() => {
    if (!token) return;
    subscriptionApi.history(token).then((r) => setPayments(r.payments || [])).catch((e) => setHistoryErr(e.message));
  }, [token, subscription?.paid_until]);

  const sub = subscription;

  return (
    <div style={{ padding: '8px 0', maxWidth: 860 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 22, color: '#111827' }}>💳 Subscription</h2>
      <p style={{ margin: '0 0 18px', color: '#6b7280', fontSize: 14 }}>
        One plan — every feature for your school. Pay with MTN MoMo and it activates instantly;
        paying while active books the next year on top of the remaining days.
      </p>

      <PremiumPlanCards
        subscription={sub}
        token={token}
        onActivated={onActivated}
      />

      <div style={{
        marginTop: 26, background: '#fff', border: '1px solid #e5e7eb',
        borderRadius: 14, padding: '16px 18px',
      }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 16, color: '#111827' }}>Payment history</h3>
        {historyErr && <p style={{ color: '#b91c1c', fontSize: 13 }}>{historyErr}</p>}
        {!payments && !historyErr && <p style={{ color: '#6b7280', fontSize: 14 }}>Loading…</p>}
        {payments && payments.length === 0 && (
          <p style={{ color: '#6b7280', fontSize: 14 }}>
            No payments recorded yet — this school's Premium was granted by UCLASS.
          </p>
        )}
        {payments && payments.map((p) => (
          <div
            key={p.reference_id}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              flexWrap: 'wrap', gap: 8,
              padding: '10px 0', borderTop: '1px solid #f1f5f9',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>
                {formatRwf(p.amount_rwf)} · {methodLabel(p.mode)}
              </div>
              <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                {fmtDate(p.paid_at || p.created_at)}
                {p.phone ? ` · ${p.phone}` : ''}
                {p.period_end ? ` · covers until ${fmtDate(p.period_end)}` : ''}
              </div>
            </div>
            <span style={{
              borderRadius: 999, padding: '3px 10px', fontSize: 11.5, fontWeight: 700,
              background: p.status === 'SUCCESSFUL' ? '#d1fae5' : p.status === 'FAILED' ? '#fee2e2' : '#fef3c7',
              color: p.status === 'SUCCESSFUL' ? '#065f46' : p.status === 'FAILED' ? '#991b1b' : '#92400e',
            }}>
              {p.status === 'SUCCESSFUL' ? 'Paid' : p.status === 'FAILED' ? 'Failed' : 'Pending'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
