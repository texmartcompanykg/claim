import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import Admin from './admin/Admin';
import { lastSent } from './onec';

// Экраны свёрстаны под 1280×800 (Galaxy Tab Active5 при обычном масштабе экрана).
// На экране меньше, например при крупном масштабе Android, всё уменьшается целиком, а не обрезается.
const DESIGN_W = 1280;
const DESIGN_H = 760;
function fit() {
  const k = Math.min(1, innerWidth / DESIGN_W, innerHeight / DESIGN_H);
  const root = document.documentElement;
  root.style.setProperty('zoom', String(k));
  root.style.setProperty('--app-h', `${innerHeight / k}px`);
}
fit();
addEventListener('resize', fit);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.hash.startsWith('#admin') || location.pathname.startsWith('/admin') ? <Admin /> : location.hash === '#onec' ? <pre style={{ padding: 16, fontSize: 13, whiteSpace: 'pre-wrap' }}>{lastSent() ?? 'В 1С ещё ничего не отправляли'}</pre> : <App />}
  </StrictMode>,
);
