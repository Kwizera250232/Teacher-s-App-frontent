import { useEffect, useRef, useState } from 'react';
import { subscriptionApi, formatRwf } from '../api/subscription';
import './SubscriptionCard.css';

const FEATURES = [
  'Mid-term, Term I, Term II & Term III report cards',
  'School attendance cockpit — who is in class right now',
  'Month calendar + dropout early-warning alerts',
  'Staff analytics & smart leave approvals',
  'Staff roll call — verified teacher presence',
  'School-wide Showcase posts to every parent',
  'Students can even study at home with UCLASS — supported by their teachers',
];

function StatusLine({ sub }) {
  if (sub?.active) {
    const urgent = sub.days_left <= 14;
    return (
      <div className={`sub-status ${urgent ? 'sub-status--warn' : 'sub-status--ok'}`}>
        {urgent ? '⏳' : '✅'} Premium active — {sub.days_left} day{sub.days_left === 1 ? '' : 's'} left
        {sub.paid_until ? ` (until ${new Date(sub.paid_until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}
      </div>
    );
  }
  return (
    <div className="sub-status sub-status--expired">
      🔒 {sub?.paid_until ? 'Subscription expired — renew to unlock premium features.' : 'Premium not active on this school yet.'}
    </div>
  );
}

/**
 * UCLASS Premium paywall / renewal card.
 * Props:
 *   subscription — school subscription object (from /school/subscription)
 *   token — auth token for MoMo pay
 *   onActivated() — called after a successful payment so the parent can refresh
 *   feature — optional name of the feature that was blocked ("Report Cards")
 */
export default function SubscriptionCard({ subscription, token, onActivated, feature }) {
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);
  const [payState, setPayState] = useState(null); // null | 'pending' | 'success' | 'failed'
  const [message, setMessage] = useState('');
  const [referenceId, setReferenceId] = useState(null);
  const pollRef = useRef(null);
  const sub = subscription;

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const startPolling = (ref) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const r = await subscriptionApi.payStatus(ref, token);
        if (r.status === 'SUCCESSFUL') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setPayState('success');
          setMessage('Payment received — Premium is now active on your school.');
          if (onActivated) onActivated(r.subscription);
        } else if (r.status === 'FAILED') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setPayState('failed');
          setMessage('Payment was declined or timed out. Try again.');
        }
      } catch { /* keep polling */ }
    }, 5000);
  };

  const handlePay = async () => {
    if (!phone.trim()) { setMessage('Enter the MTN number that will pay.'); return; }
    setPaying(true);
    setMessage('');
    try {
      const r = await subscriptionApi.pay(phone.trim(), token);
      setReferenceId(r.reference_id);
      if (r.status === 'SUCCESSFUL') {
        setPayState('success');
        setMessage('Payment received — Premium is now active on your school.');
        if (onActivated) onActivated(r.subscription);
      } else {
        setPayState('pending');
        setMessage('Check your phone and approve the MTN MoMo payment…');
        startPolling(r.reference_id);
      }
    } catch (e) {
      setPayState('failed');
      setMessage(e.message || 'Could not start the payment.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="sub-card">
      {feature && <div className="sub-card-feature-tag">🔒 {feature} is a Premium feature</div>}
      <div className="sub-card-badge">ONE PLAN · EVERYTHING INCLUDED</div>
      <h3 className="sub-card-title">UCLASS School Premium</h3>
      <p className="sub-card-sub">Every feature for your school — reports, attendance, staff & showcase.</p>

      <div className="sub-card-price">
        <span className="sub-card-amount">{formatRwf(sub?.price_rwf ?? 300000)}</span>
        <span className="sub-card-per">/ year</span>
      </div>
      {sub?.student_count != null && (
        <div className="sub-card-tier">
          {sub.tier === 'large' ? `Large school plan (${sub.student_count} students)` : `School plan (${sub.student_count} students)`}
        </div>
      )}

      <StatusLine sub={sub} />

      <ul className="sub-card-features">
        {FEATURES.map((f) => <li key={f}>{f}</li>)}
      </ul>

      {payState !== 'success' ? (
        <div className="sub-pay">
          <label className="sub-pay-label">Pay with MTN MoMo</label>
          <div className="sub-pay-row">
            <input
              className="sub-pay-input"
              type="tel"
              placeholder="078 000 0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={paying || payState === 'pending'}
            />
            <button
              type="button"
              className="sub-pay-btn"
              onClick={handlePay}
              disabled={paying || payState === 'pending'}
            >
              {paying ? 'Sending…' : payState === 'pending' ? 'Waiting for approval…' : 'Pay now'}
            </button>
          </div>
          {message && <p className={`sub-pay-msg ${payState === 'failed' ? 'sub-pay-msg--err' : ''}`}>{message}</p>}
          <p className="sub-pay-alt">
            Prefer bank transfer or cash? Contact UCLASS — we activate your school the same day.
          </p>
        </div>
      ) : (
        <div className="sub-paid">
          <div className="sub-paid-check">✅</div>
          <p>{message}</p>
          {referenceId && <p className="sub-pay-ref">Ref: {referenceId}</p>}
        </div>
      )}
    </div>
  );
}
