import { useNavigate } from 'react-router-dom';

const FEATURES = [
  'Mid-term, Term I, II & III report cards',
  'Attendance cockpit + dropout alerts',
  'Staff analytics & smart leave inbox',
  'Staff roll call',
  'School-wide Showcase to every parent',
  'School events & announcements covered on Umunsi.com media',
  'Students study at home with UCLASS — supported by their teachers',
];

function PlanCard({ name, audience, price, popular, onStart }) {
  return (
    <div style={{
      position: 'relative',
      background: '#fff',
      borderRadius: 18,
      padding: '30px 26px 26px',
      width: '100%',
      maxWidth: 330,
      boxShadow: '0 18px 44px rgba(15,23,42,0.22)',
      textAlign: 'left',
    }}>
      {popular && (
        <div style={{
          position: 'absolute', top: -12, right: 18,
          background: '#facc15', color: '#713f12',
          fontSize: 10, fontWeight: 800, letterSpacing: '0.09em',
          padding: '5px 12px', borderRadius: 6,
          boxShadow: '0 4px 10px rgba(0,0,0,0.18)',
        }}>
          POPULAR CHOICE
        </div>
      )}
      <h3 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0f172a' }}>{name}</h3>
      <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b' }}>{audience}</p>
      <div style={{ marginTop: 20, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 32, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
          {price}
        </span>
        <span style={{ fontSize: 14, color: '#64748b', fontWeight: 600 }}>/ year</span>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 12, color: '#94a3b8' }}>Pay with MTN MoMo, bank transfer or cash</p>
      <div style={{ margin: '18px 0 0', fontSize: 12, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        All features included
      </div>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
        {FEATURES.map((f) => (
          <li key={f} style={{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 13.5, color: '#334155', lineHeight: 1.35 }}>
            <span style={{ color: '#059669', fontWeight: 900 }}>✓</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onStart}
        style={{
          marginTop: 22, width: '100%',
          background: popular ? 'linear-gradient(135deg,#facc15,#eab308)' : '#0f172a',
          color: popular ? '#713f12' : '#fff',
          border: 'none', borderRadius: 12, padding: '13px 0',
          fontSize: 15, fontWeight: 800, cursor: 'pointer',
          boxShadow: popular ? '0 6px 18px rgba(234,179,8,0.4)' : '0 6px 18px rgba(15,23,42,0.25)',
        }}
      >
        Get started
      </button>
    </div>
  );
}

/** Public pricing section — two yearly plans, priced by school size. */
export default function LandingPricing() {
  const navigate = useNavigate();
  const go = () => navigate('/login');
  return (
    <section
      className="mt-16 animate-fade-up"
      style={{
        borderRadius: 28,
        background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #1e40af 100%)',
        padding: '44px 20px 46px',
        textAlign: 'center',
        boxShadow: '0 24px 60px -18px rgba(37,99,235,0.5)',
      }}
    >
      <h2 style={{ margin: 0, fontSize: 30, fontWeight: 900, color: '#fff', letterSpacing: '-0.02em' }}>
        One plan. Every feature. One yearly price.
      </h2>
      <p style={{ margin: '10px auto 0', maxWidth: 560, fontSize: 14.5, color: 'rgba(255,255,255,0.88)', lineHeight: 1.5 }}>
        UCLASS Premium gives your school report cards for every term, the live attendance
        cockpit, staff analytics and the School Showcase — teachers, parents and students always use it free.
      </p>
      <div style={{
        marginTop: 34, display: 'flex', flexWrap: 'wrap', gap: 22,
        justifyContent: 'center', alignItems: 'stretch',
      }}>
        <PlanCard
          name="School Premium"
          audience="Primary & secondary schools — up to 800 students"
          price="RWF 300,000"
          popular
          onStart={go}
        />
        <PlanCard
          name="Large School"
          audience="Schools with more than 800 students"
          price="RWF 500,000"
          onStart={go}
        />
      </div>
      <p style={{ margin: '26px 0 0', fontSize: 12.5, color: 'rgba(255,255,255,0.75)' }}>
        Pay yearly with MTN MoMo from inside the app — or by bank transfer. Your records stay yours, always.
      </p>
    </section>
  );
}
