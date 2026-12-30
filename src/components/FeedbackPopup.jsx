import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { subscriptionApi } from '../api/subscription';
import './FeedbackPopup.css';

const DISMISS_KEY = 'uclass_feedback_dismissed';
const QUESTIONS = {
  student: 'Do you think this app is important to you? Tell us how.',
  teacher: 'How do you think this app is supportive to you or other teachers?',
  head_teacher: 'How do you think this app is supportive to you or other teachers?',
};

export default function FeedbackPopup() {
  const { user, token } = useAuth();
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const question = QUESTIONS[user?.role];

  useEffect(() => {
    if (!user || !token || !question) return;
    if (sessionStorage.getItem(DISMISS_KEY) === user.id) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        // HTs get asked only once their school has paid — the paywall owns
        // the screen until then.
        if (user.role === 'head_teacher') {
          const sub = await subscriptionApi.status(token).catch(() => null);
          if (!sub?.active && !sub?.has_payments) return;
        }
        const data = await api.get('/feedback/mine', token);
        if (!cancelled && !data.submitted) setVisible(true);
      } catch {
        /* server not updated yet — stay silent */
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [user, token, question]);

  if (!visible) return null;

  const close = () => {
    sessionStorage.setItem(DISMISS_KEY, user.id);
    setVisible(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (message.trim().length < 5 || sending) return;
    setSending(true);
    setError('');
    try {
      await api.post('/feedback', { message: message.trim() }, token);
      setDone(true);
      setTimeout(() => setVisible(false), 2200);
    } catch (err) {
      setError(err.message || 'Could not send. Try again.');
      setSending(false);
    }
  };

  return (
    <div className="fb-overlay" role="dialog" aria-modal="true">
      <div className="fb-card">
        <button className="fb-close" onClick={close} aria-label="Close">×</button>
        {done ? (
          <div className="fb-thanks">
            <div className="fb-thanks-icon">🎉</div>
            <h3>Thank you!</h3>
            <p>Your words will appear on our homepage for the world to see.</p>
          </div>
        ) : (
          <>
            <div className="fb-badge">💬 Quick feedback</div>
            <h3 className="fb-question">{question}</h3>
            <p className="fb-sub">Your answer is shown publicly on the UClass homepage.</p>
            <form onSubmit={submit}>
              <textarea
                className="fb-textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={user.role === 'student'
                  ? 'e.g. UClass helps me revise lessons and see my marks…'
                  : 'e.g. UClass saves me time on marks, reports and communication…'}
                rows={4}
                maxLength={600}
                autoFocus
              />
              {error && <p className="fb-error">{error}</p>}
              <div className="fb-actions">
                <button type="button" className="fb-later" onClick={close}>Maybe later</button>
                <button type="submit" className="fb-submit" disabled={sending || message.trim().length < 5}>
                  {sending ? 'Sending…' : 'Submit'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
