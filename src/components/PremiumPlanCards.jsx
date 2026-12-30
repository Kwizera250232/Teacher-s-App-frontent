import { useEffect, useRef, useState } from 'react';
import { subscriptionApi, formatRwf } from '../api/subscription';
import './SubscriptionCard.css';

const FEATURES = [
  'Mid-term, Term I, Term II & Term III report cards',
  'Attendance cockpit + dropout early-warning alerts',
  'Staff analytics & smart leave inbox',
  'Staff roll call',
  'School-wide Showcase to every parent',
  'Your school events & announcements covered on Umunsi.com media',
  'Students can even study at home with UCLASS — supported by their teachers',
];

const PLANS = [
  { tier: 'standard', name: 'School Premium', desc: 'Primary & secondary schools — up to 800 students', price: 300000 },
  { tier: 'large', name: 'Large School', desc: 'Schools with more than 800 students', price: 500000 },
];

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * The two yearly plans side by side + MTN MoMo pay.
 * The card matching the school's tier is marked "YOUR PLAN" and carries the
 * price the backend will actually charge. When the plan is already active the
 * pay box renews ahead: every payment stacks +1 year on top of paid_until
 * ("book next year").
 */
export default function PremiumPlanCards({ subscription, token, onActivated }) {
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);
  const [payState, setPayState] = useState(null); // null | 'pending' | 'success' | 'failed'
  const [message, setMessage] = useState('');
  const [referenceId, setReferenceId] = useState(null);
  const [selected, setSelected] = useState(null); // chosen plan tier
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
          setMessage('Payment received — Premium extended by one year.');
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
      const r = await subscriptionApi.pay(phone.trim(), token, selected);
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

  const active = sub?.active === true;
  const chosen = PLANS.find((p) => p.tier === (selected || sub?.tier)) || PLANS[0];
  // Schools that never paid (e.g. granted periods) pay the current year first;
  // "book next year" only makes sense after a real payment exists.
  const renewing = active && sub?.has_payments;
  const charge = Math.max(chosen.price, sub?.price_rwf ?? 0);
  const tierNote = selected && selected !== sub?.tier
    ? chosen.price >= (sub?.price_rwf ?? 0)
      ? `The ${chosen.name} rate (${formatRwf(chosen.price)}) will be charged.`
      : `Your school's rate is ${formatRwf(sub?.price_rwf)} — the enrollment-based price applies.`
    : '';

  return (
    <div>
      <div className="plan-cards">
        {PLANS.map((p) => {
          const mine = sub?.tier === p.tier;
          const isSelected = chosen.tier === p.tier;
          return (
            <button
              key={p.tier}
              type="button"
              className={`plan-card${isSelected ? ' plan-card--mine' : ''}`}
              onClick={() => setSelected(p.tier)}
              aria-pressed={isSelected}
            >
              {isSelected && (
                <div className="plan-card-flag">{mine ? (active ? 'YOUR PLAN' : 'YOUR SCHOOL SIZE') : 'SELECTED'}</div>
              )}
              <h4 className="plan-card-name">{p.name}</h4>
              <p className="plan-card-desc">{p.desc}</p>
              <div className="plan-card-price">
                <span className="plan-card-amount">{formatRwf(p.price)}</span>
                <span className="plan-card-per">/ year</span>
              </div>
              <ul className="plan-card-features">
                {FEATURES.map((f) => <li key={f}>{f}</li>)}
              </ul>
              {!mine && (
                <p className="plan-card-note">
                  {sub?.student_count != null
                    ? `Your school has ${sub.student_count} students — the ${sub.tier === 'large' ? 'Large School' : 'School Premium'} rate applies.`
                    : 'Applies to schools of this size.'}
                </p>
              )}
            </button>
          );
        })}
      </div>

      <div className={`sub-status ${active ? 'sub-status--ok' : 'sub-status--expired'}`} style={{ marginTop: 16 }}>
        {active
          ? `✅ Premium active — ${sub.days_left} day${sub.days_left === 1 ? '' : 's'} left${sub.paid_until ? ` (until ${fmtDate(sub.paid_until)})` : ''}`
          : sub?.paid_until
            ? `🔒 Subscription expired — renew to keep Premium features.`
            : '🔒 Premium is not active on this school yet.'}
      </div>

      {payState !== 'success' ? (
        <div className="sub-pay" style={{ marginTop: 12 }}>
          <label className="sub-pay-label">
            {renewing
              ? `Pay for next year with MTN MoMo — adds 1 year after ${sub?.paid_until ? fmtDate(sub.paid_until) : 'the current period'}`
              : `Pay ${chosen.name} with MTN MoMo`}
          </label>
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
              {paying ? 'Sending…' : payState === 'pending' ? 'Waiting for approval…' : renewing ? 'Book next year' : `Pay ${formatRwf(charge)}`}
            </button>
          </div>
          {tierNote && <p className="sub-pay-msg">{tierNote}</p>}
          {message && <p className={`sub-pay-msg ${payState === 'failed' ? 'sub-pay-msg--err' : ''}`}>{message}</p>}
          <p className="sub-pay-alt">
            Prefer bank transfer or cash? Contact UCLASS — we activate your school the same day.
          </p>
        </div>
      ) : (
        <div className="sub-paid" style={{ marginTop: 12 }}>
          <div className="sub-paid-check">✅</div>
          <p>{message}</p>
          {referenceId && <p className="sub-pay-ref">Ref: {referenceId}</p>}
        </div>
      )}
    </div>
  );
}
