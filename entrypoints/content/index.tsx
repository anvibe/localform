import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { LOCAL_MATCHES } from '../../utils/matches';
import { installEditor, toggleEditor } from './mount';

type Message = { type: 'localform:toggle'; force?: boolean } | { type: 'localform:ping' };

declare global {
  interface Window {
    __localformInstalled?: boolean;
  }
}

/**
 * Injected on demand by the background worker when the user clicks the extension icon,
 * so nothing runs on a page until editing is requested.
 */
export default defineContentScript({
  matches: LOCAL_MATCHES,
  registration: 'runtime',
  cssInjectionMode: 'manual',
  main() {
    if (window.__localformInstalled) return;
    window.__localformInstalled = true;

    installEditor((active) => {
      void browser.runtime.sendMessage({ type: 'localform:state', active }).catch(() => undefined);
    });

    browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
      const msg = message as Message;
      if (msg?.type === 'localform:ping') {
        sendResponse({ ok: true });
        return false;
      }
      if (msg?.type === 'localform:toggle') {
        toggleEditor(msg.force).then(
          (active) => sendResponse({ active }),
          (err: unknown) => sendResponse({ active: false, error: String(err) }),
        );
        return true;
      }
      return false;
    });
  },
});
