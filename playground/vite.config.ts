import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Test site for Localform. `npm run playground` → http://localhost:5173
// Add `?localform` to the URL to mount the editor directly without the extension (dev harness).
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  server: { port: 5173, strictPort: true, fs: { allow: ['..'] } },
  // Uses the root PostCSS config so the ?localform dev harness gets the editor's Tailwind styles.
  css: { postcss: resolve(import.meta.dirname, '..') },
});
