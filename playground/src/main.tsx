import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Dev harness: `?localform` mounts the editor directly, without the Chrome extension.
if (new URLSearchParams(location.search).has('localform')) {
  void import('../../entrypoints/content/mount').then(async (m) => {
    m.installEditor();
    await m.toggleEditor(true);
    (window as unknown as { localform: typeof m }).localform = m;
  });
}
