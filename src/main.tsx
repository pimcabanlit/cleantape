import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/barlow-condensed/300.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

// A deploy replaces the site's hashed files, so a tab opened before it can ask for a file that is gone
// (the wallet page's wallet code, loaded on demand). Vite says so with this event; reload once to get the
// new page. The time guard stops a loop when the file is missing for another reason.
window.addEventListener('vite:preloadError', () => {
  // Only a time is stored, for this tab, and nothing about the visitor.
  const key = 'cleantape:reloaded-for-deploy';
  try {
    if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 30_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return; // storage refused: no guard against a loop, so leave the error to the page
  }
  window.location.reload();
});

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
