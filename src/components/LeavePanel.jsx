import { useState, useEffect, useCallback } from 'react';
import { attendanceApi } from '../api/attendance';

const STATUS_META = {
  pending: { label: 'Waiting for HT', color: '#d97706', bg: '#fffbeb', border: '#fcd34d' },
  approved: { label: 'Approved', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' },
  rejected: { label: 'Rejected', color: '#dc2626', bg: '#fef2f2', border: '#fca5a5' },
  explanation: { label: 'Explanation needed', color: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },
};
const LEAVE_TYPES = [
  { id: 'sick', icon: '🤒', label: 'Sick' },
  { id: 'wedding', icon: '💍', label: 'Wedding' },
  { id: 'family', icon: '👨‍👩‍👧', label: 'Family matter' },
  { id: 'emergency', icon: '🚨', label: 'Emergency' },
  { id: 'study', icon: '📚', label: 'Study / training' },
  { id: 'personal', icon: '🧍', label: 'Personal' },
  { id: 'other', icon: '✏️', label: 'Other' },
];
const TYPE_LABEL = Object.fromEntries(LEAVE_TYPES.map((t) => [t.id, `${t.icon} ${t.label}`]));

const badge = (s) => ({
  padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
  color: STATUS_META[s].color, background: STATUS_META[s].bg, border: `1px solid ${STATUS_META[s].border}`,
});

export default function LeavePanel({ token, onError, onSuccess }) {
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const [requests, setRequests] = useState(null);
  const [myClasses, setMyClasses] = useState([]);
  const [from, setFrom] = useState(todayStr);
  const [to, setTo] = useState(todayStr);
  const [leaveType, setLeaveType] = useState('sick');
  const [reason, setReason] = useState('');
  const [missed, setMissed] = useState(new Set());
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
    try {
      const ctx = await attendanceApi.leaveContext(token);
      setMyClasses(ctx.classes || []);
    } catch {}
  }, [token, onError]);

  useEffect(() => { load(); }, [load]);

  const nDays = from && to && to >= from
    ? Math.round((new Date(to) - new Date(from)) / 86400000) + 1
    : 0;

  const toggleClass = (id) => setMissed((m) => {
    const n = new Set(m);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const submit = async () => {
    if (leaveType === 'other' && !reason.trim()) { onError?.('Please write the reason when you choose "Other".'); return; }
    setBusy(true);
    try {
      await attendanceApi.createLeave({
        from_date: from, to_date: to, leave_type: leaveType,
        reason: reason.trim() || undefined,
        affected_class_ids: [...missed],
      }, token);
      onSuccess?.('Leave request sent to the Head Teacher.');
      setReason(''); setMissed(new Set());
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
  const typeChip = (t) => ({
    padding: '7px 13px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer', userSelect: 'none',
    border: `1.5px solid ${leaveType === t.id ? '#6366f1' : '#e5e7eb'}`,
    background: leaveType === t.id ? '#eef2ff' : '#fff',
    color: leaveType === t.id ? '#4338ca' : '#374151',
  });
  const classChip = (on) => ({
    padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer', userSelect: 'none',
    border: `1.5px solid ${on ? '#0ea5e9' : '#e5e7eb'}`,
    background: on ? '#f0f9ff' : '#fff',
    color: on ? '#0369a1' : '#374151',
  });

  return (
    <div style={{ padding: '8px 0' }}>
      <h2 style={{ fontSize: 22, color: '#111827', marginBottom: 4 }}>🏖️ My Leave</h2>
      <p style={{ fontSize: 13, color: '#6b7280', marginTop: 0 }}>
        Ask the Head Teacher for permission to be away. You get a notification when they decide.
      </p>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16, marginBottom: 20 }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>New request</h3>

        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>Reason for the leave</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {LEAVE_TYPES.map((t) => (
            <span key={t.id} style={typeChip(t)} onClick={() => setLeaveType(t.id)}>{t.icon} {t.label}</span>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10, alignItems: 'flex-end' }}>
          <label style={{ fontSize: 12, color: '#6b7280' }}>
            Leaving on<br />
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} style={input} />
          </label>
          <label style={{ fontSize: 12, color: '#6b7280' }}>
            Back on<br />
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} style={input} />
          </label>
          {nDays > 0 && (
            <span style={{ padding: '8px 14px', borderRadius: 10, background: '#eef2ff', color: '#4338ca', fontWeight: 700, fontSize: 14 }}>
              {nDays} day{nDays > 1 ? 's' : ''} away
            </span>
          )}
        </div>

        {myClasses.length > 0 && (
          <>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>Which lessons will you miss? (the HT will arrange cover)</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {myClasses.map((c) => (
                <span key={c.id} style={classChip(missed.has(c.id))} onClick={() => toggleClass(c.id)}>
                  {missed.has(c.id) ? '✓ ' : ''}{c.name}
                </span>
              ))}
            </div>
          </>
        )}

        <textarea
          value={reason} onChange={(e) => setReason(e.target.value)} rows={leaveType === 'other' ? 3 : 2}
          placeholder={leaveType === 'other' ? 'Write the reason — required for "Other"' : 'Any detail for the Head Teacher (optional)'}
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
          {requests.map((r) => {
            const reqDays = Math.round((new Date(r.to_date) - new Date(r.from_date)) / 86400000) + 1;
            const affected = Array.isArray(r.affected_classes) ? r.affected_classes : [];
            return (
              <div key={r.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>{TYPE_LABEL[r.leave_type] || '✏️ Other'}</strong>
                  <span style={{ fontSize: 13, color: '#374151' }}>{r.from_date} → {r.to_date} · {reqDays}d</span>
                  <span style={badge(r.status)}>{STATUS_META[r.status].label}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: '#9ca3af' }}>
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
                {affected.length > 0 && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
                    Misses: {affected.map((c) => c.name).join(', ')}
                  </div>
                )}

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
            );
          })}
        </div>
      )}
    </div>
  );
}
