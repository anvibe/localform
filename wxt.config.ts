import { defineConfig } from 'wxt';
import { LOCAL_MATCHES } from './utils/matches';

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  imports: false,
  // Build into a visible folder: load dist/chrome-mv3 in chrome://extensions.
  outDir: 'dist',
  manifest: {
    name: 'Localform',
    description: 'Visually edit websites running on localhost. Select. Change. Apply.',
    permissions: ['storage', 'scripting'],
    host_permissions: LOCAL_MATCHES,
    action: {
      default_title: 'Localform: toggle visual editing (Alt+Shift+L)',
    },
    icons: {
      16: 'icons/16.png',
      32: 'icons/32.png',
      48: 'icons/48.png',
      128: 'icons/128.png',
    },
    commands: {
      'toggle-editor': {
        suggested_key: { default: 'Alt+Shift+L', mac: 'Alt+Shift+L' },
        description: 'Toggle Localform visual editing',
      },
    },
  },
});
