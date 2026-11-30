import { useState, useEffect } from 'react';
import { api } from '../../api';

const rwf = (n) => `${Number(n || 0).toLocaleString()} RWF`;

export default function AdminEarnings({ token }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get('/teacher/admin/earnings', token)
      .then(r => { setData(r); setErr(''); })
      .catch(e => setErr(e.message || 'Could not load earnings.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) return <div className="admin-card"><p className="empty-text">Loading…</p></div>;
  if (err) return <div className="admin-card"><div className="alert alert-error">{err}</div></div>;

  const { teachers, totals, payout_wallet_balance: wallet, teacher_share_pct: pct } = data;
  const walletShort = wallet != null && wallet < totals.available;
  const stats = [
    ['Paid by students', totals.collected],
    [`Teachers' share (${pct}%)`, totals.teacher_share],
    ['UClass fee', totals.platform_fee],
    ['Already withdrawn', totals.withdrawn],
    ['Owed to teachers now', totals.available],
  ];

  return (
    <div>
      <div className="admin-card" style={{ marginBottom: 24 }}>
        <h3 className="admin-card-title">💰 Teacher Earnings</h3>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {stats.map(([label, value]) => (
            <div key={label} style={{ flex: '1 1 150px', background: '#f8fafc', borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ fontSize: 12, color: '#64748b' }}>{label}</div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{rwf(value)}</div>
            </div>
          ))}
        </div>
        {wallet != null && (
          <div className={`alert ${walletShort ? 'alert-error' : 'alert-success'}`} style={{ marginTop: 14 }}>
            MTN payout wallet: {rwf(wallet)}.{' '}
            {walletShort
              ? `It cannot cover the ${rwf(totals.available)} teachers can withdraw — withdrawals will be refused until it is topped up.`
              : 'Enough to cover what teachers can withdraw.'}
          </div>
        )}
      </div>

      <div className="admin-card">
        <h3 className="admin-card-title">Teachers earning from students ({teachers.length})</h3>
        {teachers.length === 0 ? (
          <p className="empty-text">No teacher has received a student payment yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Email</th>
                  <th>Students paid</th>
                  <th>Payments</th>
                  <th>Collected</th>
                  <th>Teacher share</th>
                  <th>Withdrawn</th>
                  <th>Available now</th>
                  <th>Last payment</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map(t => (
                  <tr key={t.teacher_id}>
                    <td>{t.name}</td>
                    <td>{t.email || '—'}</td>
                    <td>{t.students}</td>
                    <td>{t.payments}</td>
                    <td>{rwf(t.collected)}</td>
                    <td>{rwf(t.teacher_share)}</td>
                    <td>{rwf(t.withdrawn)}</td>
                    <td style={{ fontWeight: 700 }}>{rwf(t.available)}</td>
                    <td>{t.last_paid_at ? new Date(t.last_paid_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
