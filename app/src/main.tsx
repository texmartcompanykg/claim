import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import Admin from './admin/Admin';
import { lastSent } from './onec';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.hash.startsWith('#admin') ? <Admin /> : location.hash === '#onec' ? <pre style={{ padding: 16, fontSize: 13, whiteSpace: 'pre-wrap' }}>{lastSent() ?? 'В 1С ещё ничего не отправляли'}</pre> : <App />}
  </StrictMode>,
);
