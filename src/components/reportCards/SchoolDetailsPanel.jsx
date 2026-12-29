import { useEffect, useState } from 'react';
import { reportCardsApi } from '../../api/reportCards';

export default function SchoolDetailsPanel({ token }) {
  const [form, setForm] = useState({ school_name: '', district: '', academic_year: '', logo: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    reportCardsApi.schoolDetails(token)
      .then((d) => { setForm({ school_name: '', district: '', academic_year: '', logo: '', ...(d.details || {}) }); setLoaded(true); })
      .catch((e) => setError(e.message));
  }, [token]);

  const onLogo = (file) => {
    if (!file) return;
    if (file.size > 450 * 1024) { setError('Logo must be under 450 KB.'); return; }
    const r = new FileReader();
    r.onload = () => setForm((f) => ({ ...f, logo: r.result }));
    r.readAsDataURL(file);
  };

  const save = async () => {
    setBusy(true); setError(''); setMsg('');
    try {
      await reportCardsApi.saveSchoolDetails(form, token);
      setMsg('Saved — every generated report card now uses these details.');
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <div>
      {error && <div className="rc-errbox">{error}</div>}
      {msg && <div className="rc-okbox">{msg}</div>}

      <div className="rc-card">
        <h3>School report details</h3>
        <p className="rc-muted" style={{ marginTop: 0 }}>
          Set once — filled into every report card your school generates, exactly where the
          uploaded card has placeholders for them. Teachers only add marks and remarks.
        </p>
        {!loaded ? <div className="rc-muted">Loading…</div> : (
          <>
            <div className="rc-row">
              <div className="rc-field" style={{ flex: 2 }}><label className="rc-lbl">School name (as printed on the card)</label>
                <input className="rc-inp" value={form.school_name} onChange={(e) => setForm({ ...form, school_name: e.target.value })} placeholder="BRIGHT SCHOOL" /></div>
              <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">District</label>
                <input className="rc-inp" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} placeholder="MUHANGA" /></div>
              <div className="rc-field" style={{ flex: 1 }}><label className="rc-lbl">Academic year</label>
                <input className="rc-inp" value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} placeholder="2026-2027" /></div>
            </div>
            <div className="rc-row">
              <div className="rc-field"><label className="rc-lbl">School logo (optional — where the card has a photo/logo placeholder)</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  {form.logo && <img src={form.logo} alt="logo" style={{ width: 44, height: 44, objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: 6 }} />}
                  <input type="file" accept="image/*" className="rc-inp" style={{ maxWidth: 260 }} onChange={(e) => onLogo(e.target.files?.[0])} />
                  {form.logo && <button type="button" className="rc-btn ghost" onClick={() => setForm({ ...form, logo: '' })}>Remove</button>}
                </div>
              </div>
            </div>
            <div className="rc-row">
              <button type="button" className="rc-btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save details'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
