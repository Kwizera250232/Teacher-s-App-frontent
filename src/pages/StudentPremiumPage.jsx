import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

/** Student premium page — shows paid classes, benefits, and "Pay next term" renewal via MTN MoMo. */
export default function StudentPremiumPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payingFor, setPayingFor] = useState(null); // class_id being paid
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const pollRef = useRef(null);

  const load = async () => {
    try {
      const d = await api.get('/classes/premium/mine', token);
      setData(d);
    } catch (e) { console.error(e); }
    setLoading(false);
  };
  useEffect(() => { load(); return () => { if (pollRef.current) clearInterval(pollRef.current); }; }, [token]); // eslint-disable-line

  const startPolling = (classId, ref) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const s = await api.get(`/classes/${classId}/pay-status/${ref}`, token);
        if (s.status === 'SUCCESSFUL') {
          clearInterval(pollRef.current);
          setStatus('SUCCESSFUL');
          setTimeout(() => { setPayingFor(null); setStatus(null); load(); }, 2500);
        } else if (['FAILED', 'REJECTED', 'EXPIRED'].includes(s.status)) {
          clearInterval(pollRef.current);
          setStatus(null);
          setError(s.reason_message || 'Payment was not completed — try again.');
        }
      } catch { /* keep polling */ }
    }, 5000);
  };

  const pay = async (cls) => {
    setError('');
    if (!phone.trim()) { setError('Andika numero yawe hano. (Enter your MTN number)'); return; }
    setPaying(true);
    try {
      const r = await api.post(`/classes/${cls.class_id}/pay`, { phone: phone.trim() }, token);
      if (r.status === 'SUCCESSFUL') {
        setStatus('SUCCESSFUL');
        setTimeout(() => { setPayingFor(null); setStatus(null); load(); }, 2500);
      } else {
        setStatus('PENDING');
        startPolling(cls.class_id, r.reference_id);
      }
    } catch (e) {
      setError(e.message || 'Payment failed. Try again.');
    } finally {
      setPaying(false);
    }
  };

  const classes = data?.premium_classes || [];
  const benefits = data?.benefits || [];
  const termLabel = (d) => (d >= 80 ? 'the term' : `${d} days`);

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg,#1e1b4b 0%,#312e81 30%,#f8fafc 30.2%,#f8fafc 100%)', paddingBottom: 0 }}>
      {/* Hero */}
      <div style={{ padding: '32px 16px 0', maxWidth: 560, margin: '0 auto' }}>
        <button onClick={() => navigate(-1)} style={{ background: 'rgba(255,255,255,.15)', border: 'none', color: '#fff', borderRadius: 20, padding: '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>← Back</button>
        <div style={{ textAlign: 'center', marginTop: 18 }}>
          <div style={{ fontSize: 52 }}>👑</div>
          <h1 style={{ color: '#fff', fontSize: 28, fontWeight: 900, margin: '6px 0 4px', letterSpacing: 0.5 }}>UClass Premium</h1>
          <p style={{ color: '#c7d2fe', fontSize: 14, margin: 0 }}>Your superpowers for learning 🚀</p>
        </div>
      </div>

      <div style={{ maxWidth: 560, margin: '0 auto', padding: '20px 16px 0' }}>
        {loading ? (
          <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>Loading your premium…</div>
        ) : classes.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 20, padding: '32px 24px', textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,.08)' }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>🎒</div>
            <h3 style={{ margin: '0 0 8px' }}>No premium classes yet</h3>
            <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>When your teacher opens premium for a class, it will appear here with your plan and benefits.</p>
          </div>
        ) : (
          classes.map((cls) => (
            <div key={cls.class_id} style={{ background: '#fff', borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,.08)', marginBottom: 18 }}>
              {/* Card head */}
              <div style={{ background: cls.paid ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#64748b,#475569)', padding: '18px 20px', color: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{cls.class_name}</div>
                    <div style={{ fontSize: 12, opacity: .9 }}>👨‍🏫 {cls.teacher_name}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {cls.paid ? (
                      <>
                        <div style={{ fontSize: 11, fontWeight: 700, background: 'rgba(255,255,255,.25)', borderRadius: 10, padding: '3px 10px' }}>✨ PREMIUM ACTIVE</div>
                        <div style={{ fontSize: 20, fontWeight: 900, marginTop: 4 }}>{cls.remaining_days}<span style={{ fontSize: 12, fontWeight: 600 }}> days left</span></div>
                      </>
                    ) : (
                      <div style={{ fontSize: 11, fontWeight: 700, background: 'rgba(255,255,255,.25)', borderRadius: 10, padding: '3px 10px' }}>EXPIRED</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Benefits */}
              <div style={{ padding: '16px 20px 8px' }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#7c3aed', letterSpacing: .5, marginBottom: 8 }}>🎁 WHAT YOU GET</div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {benefits.map((b, i) => (
                    <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', fontSize: 14, color: '#334155' }}>
                      <span style={{ color: '#16a34a', fontWeight: 800 }}>✓</span><span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pay next term */}
              <div style={{ padding: '12px 20px 20px' }}>
                {payingFor !== cls.class_id ? (
                  <>
                    <button
                      onClick={() => { setPayingFor(cls.class_id); setError(''); setStatus(null); }}
                      style={{
                        width: '100%', padding: '15px', borderRadius: 14, border: 'none', cursor: 'pointer',
                        background: 'linear-gradient(135deg,#7c3aed,#a855f7)', color: '#fff',
                        fontWeight: 900, fontSize: 16, letterSpacing: .5,
                        boxShadow: '0 6px 18px rgba(124,58,237,.35)',
                      }}
                    >
                      💳 PAY NEXT TERM — {cls.amount_rwf.toLocaleString()} RWF
                    </button>
                    <div style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8', marginTop: 8 }}>
                      Adds +{cls.duration_days} days{cls.paid ? ` on top of your ${cls.remaining_days} left` : ''} — nothing is lost ✨
                    </div>
                  </>
                ) : status === 'SUCCESSFUL' ? (
                  <div style={{ textAlign: 'center', padding: '16px 0' }}>
                    <div style={{ fontSize: 44 }}>🎉</div>
                    <p style={{ color: '#16a34a', fontWeight: 800, fontSize: 16 }}>Paid! Your premium is extended 🚀</p>
                  </div>
                ) : status === 'PENDING' ? (
                  <div style={{ textAlign: 'center', padding: '12px 0' }}>
                    <div style={{ fontSize: 36 }}>🔔</div>
                    <p style={{ fontWeight: 700, color: '#111827', margin: '8px 0 4px' }}>Check your phone!</p>
                    <p style={{ color: '#6b7280', fontSize: 13 }}>Approve the MTN MoMo request for <strong>{cls.amount_rwf.toLocaleString()} RWF</strong>.<br />No prompt? Dial <strong>*182#</strong>.</p>
                    <button onClick={() => { if (pollRef.current) clearInterval(pollRef.current); setStatus(null); }} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}>Cancel</button>
                  </div>
                ) : (
                  <div>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 6 }}>MTN MoMo number</label>
                    <input
                      type="tel" placeholder="07XX XXX XXX" value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      style={{ width: '100%', padding: '13px 14px', borderRadius: 12, border: '2px solid #e2e8f0', fontSize: 16, boxSizing: 'border-box' }}
                    />
                    <button
                      onClick={() => pay(cls)} disabled={paying}
                      style={{
                        width: '100%', marginTop: 10, padding: '14px', borderRadius: 12, border: 'none',
                        background: paying ? '#fde68a' : '#ffcc00', color: '#1e1e1e',
                        fontWeight: 800, fontSize: 15, cursor: paying ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {paying ? 'Sending to your phone…' : `📱 Pay ${cls.amount_rwf.toLocaleString()} RWF for ${termLabel(cls.duration_days)}`}
                    </button>
                    <button onClick={() => { setPayingFor(null); setError(''); }} style={{ width: '100%', marginTop: 8, background: 'none', border: 'none', color: '#94a3b8', fontSize: 13, cursor: 'pointer' }}>Not now</button>
                  </div>
                )}
                {error && <div style={{ background: '#fef2f2', color: '#dc2626', borderRadius: 10, padding: '10px 14px', fontSize: 13, fontWeight: 600, marginTop: 10 }}>{error}</div>}
              </div>
            </div>
          ))
        )}

        {/* Brands footer */}
        <div style={{ textAlign: 'center', padding: '28px 16px 36px', color: '#94a3b8' }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: '#cbd5e1', marginBottom: 10 }}>OUR BRANDS</div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ fontWeight: 800, color: '#475569', fontSize: 14 }}>UMUNSI SITE Ltd</span>
            <span style={{ color: '#cbd5e1' }}>·</span>
            <span style={{ fontWeight: 800, color: '#6366f1', fontSize: 14 }}>UCLASS</span>
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>
            CEO — <strong style={{ color: '#475569' }}>Kwizera Jean de Dieu</strong>
          </div>
          <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 10 }}>Made with ❤️ for Rwanda's schools · umunsi.com</div>
        </div>
      </div>
    </div>
  );
}
