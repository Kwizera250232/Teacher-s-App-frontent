import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import AddSchoolModal from './AddSchoolModal';

export default function MySchoolCard() {
  const { user, token, updateUser } = useAuth();
  const [pending, setPending] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const isStaff = user?.role === 'teacher' || user?.role === 'head_teacher';
  const hasSchool = Boolean(user?.school_id);

  useEffect(() => {
    if (!isStaff || !token) return;
    api.get('/admin/my-school-request', token).then((r) => setPending(r)).catch(() => {});
  }, [isStaff, token, user?.school_id]);

  if (!isStaff) return null;

  const onLinked = async (res) => {
    setShowModal(false);
    if (res?.school_id) {
      updateUser({ ...user, school_id: res.school_id, school_name: res.school_name });
    } else {
      try {
        const me = await api.get('/auth/me', token);
        if (me?.user) updateUser(me.user);
      } catch { /* ignore */ }
    }
  };

  return (
    <div style={{ background: 'white', padding: '14px 16px', borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>🏫 My school</div>
          {hasSchool ? (
            <div style={{ fontSize: 13.5, color: '#166534', fontWeight: 700, marginTop: 3 }}>
              Linked to {user.school_name || `school #${user.school_id}`}
            </div>
          ) : (
            <div style={{ fontSize: 13.5, color: '#b45309', fontWeight: 600, marginTop: 3 }}>
              No school linked to this account yet.
            </div>
          )}
          {!hasSchool && pending?.status === 'pending' && (
            <div style={{ fontSize: 12.5, color: '#92400e', marginTop: 4 }}>
              ⏳ Request to join <strong>{pending.school_name}</strong> is waiting for the school admin.
            </div>
          )}
          {!hasSchool && pending?.status === 'declined' && (
            <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 4 }}>
              Your last request to {pending.school_name} was declined — you can request again.
            </div>
          )}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
          {hasSchool ? '🔁 Change school' : '🔗 Link a school'}
        </button>
      </div>

      {hasSchool && user?.role === 'teacher' && (
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
          Moving to another school sends a request — the new school's head teacher approves the change.
        </div>
      )}

      {showModal && (
        <AddSchoolModal
          token={token}
          role={user.role}
          currentSchoolName={user.school_name || ''}
          onClose={() => setShowModal(false)}
          onDone={onLinked}
        />
      )}
    </div>
  );
}
