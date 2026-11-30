import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register lightweight asset-caching service worker for offline shell support
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-fatal in sandboxed iframe environments
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
