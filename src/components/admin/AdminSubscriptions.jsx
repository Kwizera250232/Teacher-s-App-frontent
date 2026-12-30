import { useEffect, useState } from 'react';
import { subscriptionApi, formatRwf } from '../../api/subscription';

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((d - t) / 86400000);
}

function statusBadge(school) {
  const left = daysUntil(school.paid_until);
  if (school.plan === 'premium' && left != null && left >= 0) {
    const warn = left <= 30;
    return (
      <span style={{
        background: warn ? '#fef3c7' : '#d1fae5',
        color: warn ? '#92400e' : '#065f46',
        borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700,
      }}>
        Premium · {left}d left
      </span>
    );
  }
  if (school.plan === 'premium') {
    return <span style={{ background: '#fee2e2', color: '#991b1b', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>Expired</span>;
  }
  return <span style={{ background: '#f1f5f9', color: '#64748b', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>Free</span>;
}

/** Admin: activate / extend / expire school subscriptions (manual payments). */
export default function AdminSubscriptions({ token }) {
  const [schools, setSchools] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const load = () => {
    subscriptionApi.schools(token).then(setSchools).catch((e) => setError(e.message));
  };
  useEffect(() => { load(); }, [token]);

  const activateYear = async (school) => {
    setBusyId(school.id);
    setError('');
    try {
      const base = school.paid_until && daysUntil(school.paid_until) > 0
        ? new Date(school.paid_until)
        : new Date();
      const until = new Date(base.getTime() + 365 * 86400000).toISOString().slice(0, 10);
      await subscriptionApi.setSchool(school.id, { plan: 'premium', paid_until: until, amount_rwf: school.price_rwf }, token);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const saveCustom = async (school) => {
    if (!editDate) { setError('Pick an expiry date.'); return; }
    setBusyId(school.id);
    setError('');
    try {
      await subscriptionApi.setSchool(school.id, {
        plan: 'premium',
        paid_until: editDate,
        amount_rwf: editAmount ? Number(editAmount) : undefined,
      }, token);
      setEditId(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const expire = async (school) => {
    if (!window.confirm(`Set ${school.name} back to free? Premium features lock immediately.`)) return;
    setBusyId(school.id);
    try {
      await subscriptionApi.setSchool(school.id, { plan: 'free' }, token);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ padding: '8px 0' }}>
      <h2 style={{ fontSize: 22, color: '#111827', margin: '0 0 6px' }}>💳 School Subscriptions</h2>
      <p style={{ color: '#6b7280', fontSize: 14, margin: '0 0 18px' }}>
        UCLASS Premium — one plan, every feature. {formatRwf(300000)}/yr under 800 students, {formatRwf(500000)}/yr above.
        Activate after bank transfer / MoMo confirmation, or grant a free pilot by setting a short expiry.
      </p>
      {error && <div style={{ background: '#fef2f2', color: '#b91c1c', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 14 }}>{error}</div>}
      {!schools && !error && <p style={{ color: '#6b7280' }}>Loading…</p>}
      {schools && schools.length === 0 && <p style={{ color: '#6b7280' }}>No schools yet.</p>}
      {schools && schools.map((s) => (
        <div key={s.id} style={{
          background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14,
          padding: '14px 16px', marginBottom: 10,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div style={{ fontWeight: 800, color: '#111827', fontSize: 15 }}>{s.name}</div>
              <div style={{ fontSize: 12.5, color: '#6b7280', marginTop: 2 }}>
                {s.student_count} students · {s.staff_count} staff · {formatRwf(s.price_rwf)}/yr
                {s.paid_until ? ` · paid until ${new Date(s.paid_until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {statusBadge(s)}
              <button
                type="button"
                disabled={busyId === s.id}
                onClick={() => activateYear(s)}
                style={{
                  background: '#059669', color: '#fff', border: 'none', borderRadius: 10,
                  padding: '8px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}
              >
                {s.plan === 'premium' && daysUntil(s.paid_until) > 0 ? '+1 year' : 'Activate 1 year'}
              </button>
              <button
                type="button"
                onClick={() => { setEditId(editId === s.id ? null : s.id); setEditDate(s.paid_until || ''); setEditAmount(String(s.price_rwf)); }}
                style={{
                  background: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0', borderRadius: 10,
                  padding: '8px 12px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}
              >
                Custom…
              </button>
              {s.plan === 'premium' && (
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => expire(s)}
                  style={{
                    background: 'none', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: 10,
                    padding: '8px 12px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  Expire
                </button>
              )}
            </div>
          </div>
          {editId === s.id && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ fontSize: 13, color: '#475569' }}>
                Paid until:{' '}
                <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)}
                  style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 8px', fontSize: 13 }} />
              </label>
              <label style={{ fontSize: 13, color: '#475569' }}>
                Amount RWF:{' '}
                <input type="number" value={editAmount} onChange={(e) => setEditAmount(e.target.value)}
                  style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 8px', fontSize: 13, width: 110 }} />
              </label>
              <button type="button" disabled={busyId === s.id} onClick={() => saveCustom(s)}
                style={{ background: '#0f172a', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                Save
              </button>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>Use a short date for free pilots.</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
