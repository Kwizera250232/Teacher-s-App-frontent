import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Self-heal when a lazy chunk fails to load after a deploy (old hashed file
// no longer on the CDN, or connection dropped mid-download): clear the SW
// caches once and reload so the fresh bundle is fetched.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('app_reload_ts') || 0);
  if (Date.now() - last > 30000) {
    sessionStorage.setItem('app_reload_ts', String(Date.now()));
    const done = () => window.location.reload();
    if ('caches' in window) {
      caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).finally(done);
    } else done();
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
