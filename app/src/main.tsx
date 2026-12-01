import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import Admin from './admin/Admin';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.hash.startsWith('#admin') ? <Admin /> : <App />}
  </StrictMode>,
);
