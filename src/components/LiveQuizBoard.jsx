import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

const MEDALS = ['🥇', '🥈', '🥉', '4.', '5.'];
const POLL_MS = 3000;

/** Live quiz standings overlay — polls the session's live-quiz endpoint and
 *  shows the animated top-5 as students submit. Renders nothing when the
 *  session has no quiz or nobody has submitted yet. */
export default function LiveQuizBoard({ classId, sessionId, token, isTeacher }) {
  const [data, setData] = useState(null);
  const prevTop = useRef([]);
  const [flash, setFlash] = useState(null); // student_id that just moved into view

  useEffect(() => {
    let alive = true;
    const poll = () => {
      api.get(`/classes/${classId}/coaching-sessions/${sessionId}/live-quiz`, token)
        .then((d) => {
          if (!alive) return;
          const ids = (d.top5 || []).map((s) => s.student_id);
          const prevIds = prevTop.current;
          if (prevIds.length && ids.length && ids[0] !== prevIds[0]) setFlash(ids[0]);
          prevTop.current = ids;
          setData(d);
        })
        .catch(() => {});
    };
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, [classId, sessionId, token]);

  if (!data || !data.quiz_id) return null;
  const top5 = data.top5 || [];
  const taking = (data.in_room || []).filter((p) => !p.submitted).length;

  return (
    <div style={{
      position: 'absolute', top: 8, right: 8, zIndex: 5,
      background: 'rgba(255,255,255,0.96)', borderRadius: 12,
      boxShadow: '0 4px 16px rgba(0,0,0,0.18)', padding: '8px 12px',
      minWidth: 170, maxWidth: 230,
      border: '1.5px solid #c4b5fd',
      animation: 'lqb-in .35s ease',
    }}>
      <style>{`@keyframes lqb-in { from { opacity:0; transform: translateY(-6px) scale(.97);} to { opacity:1; transform:none;} }
      @keyframes lqb-flash { 0% { background:#fef08a; } 100% { background:transparent; } }`}</style>
      <div style={{ fontSize: 11, fontWeight: 800, color: '#6d28d9', marginBottom: 5, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>🏆 Live Top 5</span>
        <span style={{ color: '#64748b', fontWeight: 700 }}>
          {data.submitted_count}/{data.room_count} done{isTeacher && taking > 0 ? ` · ${taking} taking` : ''}
        </span>
      </div>
      {top5.length === 0 && (
        <div style={{ fontSize: 12, color: '#94a3b8', padding: '4px 0' }}>Waiting for first submission…</div>
      )}
      {top5.map((s, i) => (
        <div key={s.student_id} style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '3px 4px', borderRadius: 6,
          fontSize: 12.5, fontWeight: i < 3 ? 800 : 600,
          background: s.student_id === flash ? '#fef08a' : 'transparent',
          animation: s.student_id === flash ? 'lqb-flash 1.2s ease' : undefined,
          transition: 'background .3s',
        }}>
          <span style={{ width: 20, textAlign: 'center' }}>{MEDALS[i]}</span>
          <span style={{
            flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            color: i === 0 ? '#b45309' : '#1e293b',
          }}>
            {s.name}
          </span>
          <span style={{ fontWeight: 800, color: '#6d28d9', fontSize: 12 }}>{s.pct}%</span>
        </div>
      ))}
    </div>
  );
}
