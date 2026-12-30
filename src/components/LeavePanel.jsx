import { useState, useEffect, useCallback } from 'react';
import { attendanceApi } from '../api/attendance';

const STATUS_META = {
  pending: { label: 'Waiting for HT', color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  approved: { label: 'Approved', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  rejected: { label: 'Rejected', color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
  explanation: { label: 'Explanation needed', color: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },
};

const badge = (s) => ({
  padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
  color: STATUS_META[s].color, background: STATUS_META[s].bg, border: `1px solid ${STATUS_META[s].border}`,
});

export default function LeavePanel({ token, onError, onSuccess }) {
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const [requests, setRequests] = useState(null);
  const [from, setFrom] = useState(todayStr);
  const [to, setTo] = useState(todayStr);
  const [reason, setReason] = useState('');
  const [replyFor, setReplyFor] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await attendanceApi.myLeave(token);
      setRequests(res.requests);
    } catch (e) {
      onError?.(e.message || 'Could not load leave requests.');
    }
  }, [token, onError]);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!reason.trim()) { onError?.('Please write a reason.'); return; }
    setBusy(true);
    try {
      await attendanceApi.createLeave({ from_date: from, to_date: to, reason }, token);
      onSuccess?.('Leave request sent to the Head Teacher.');
      setReason('');
      load();
    } catch (e) {
      onError?.(e.message || 'Could not send the request.');
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (r) => {
    if (!reply.trim()) return;
    setBusy(true);
    try {
      await attendanceApi.replyLeave(r.id, { message: reply }, token);
      setReply(''); setReplyFor(null);
      onSuccess?.('Reply sent to the Head Teacher.');
      load();
    } catch (e) {
      onError?.(e.message || 'Could not send the reply.');
    } finally {
      setBusy(false);
    }
  };

  const input = { padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14 };

  return (
    <div style={{ padding: '8px 0' }}>
      <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 4 }}>🏖️ My Leave</h2>
      <p style={{ fontSize: 13, color: '#6b7280', marginTop: 0 }}>
        Ask the Head Teacher for permission to be away. You get a notification when they decide.
      </p>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16, marginBottom: 20 }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>New request</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <label style={{ fontSize: 12, color: '#6b7280' }}>
            From<br />
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={input} />
          </label>
          <label style={{ fontSize: 12, color: '#6b7280' }}>
            To<br />
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} style={input} />
          </label>
        </div>
        <textarea
          value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
          placeholder="Why do you need to be away? (e.g. family matter, medical appointment)"
          style={{ ...input, width: '100%', boxSizing: 'border-box', resize: 'vertical' }}
        />
        <div style={{ textAlign: 'right', marginTop: 10 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={submit}>
            {busy ? 'Sending…' : 'Send to Head Teacher'}
          </button>
        </div>
      </div>

      <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>My requests</h3>
      {!requests ? (
        <p style={{ color: '#6b7280' }}>Loading…</p>
      ) : requests.length === 0 ? (
        <p style={{ color: '#6b7280', fontSize: 13 }}>No leave requests yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {requests.map((r) => (
            <div key={r.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14 }}>{r.from_date} → {r.to_date}</strong>
                <span style={badge(r.status)}>{STATUS_META[r.status].label}</span>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: '#9ca3af' }}>
                  {new Date(r.created_at).toLocaleDateString()}
                </span>
              </div>

              {/* message thread */}
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(r.messages || []).map((m, i) => (
                  <div key={i} style={{
                    alignSelf: m.by === 'teacher' ? 'flex-end' : 'flex-start',
                    background: m.by === 'teacher' ? '#eff6ff' : '#f3f4f6',
                    borderRadius: 10, padding: '6px 12px', fontSize: 13, maxWidth: '85%',
                  }}>
                    <span style={{ fontWeight: 700, fontSize: 11, color: '#6b7280', display: 'block' }}>
                      {m.by === 'teacher' ? 'You' : 'Head Teacher'}
                    </span>
                    {m.text}
                  </div>
                ))}
              </div>

              {r.status === 'explanation' && (
                replyFor === r.id ? (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                    <input
                      type="text" value={reply} onChange={(e) => setReply(e.target.value)}
                      placeholder="Your explanation…"
                      style={{ ...input, flex: 1 }}
                    />
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => sendReply(r)}>Send</button>
                  </div>
                ) : (
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={() => setReplyFor(r.id)}>
                    Reply
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
