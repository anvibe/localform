import { createRoot, type Root } from 'react-dom/client';
import { editor } from '../../engine/editor';
import { HOST_TAG } from '../../utils/dom';
import { App } from './App';
import css from './style.css?inline';

interface Mounted {
  host: HTMLElement;
  root: Root;
}

let mounted: Mounted | null = null;

/**
 * Creates the isolated editor UI: a custom element on <html> (outside the app's root so
 * frameworks never re-render it) with a shadow root holding the styles and React tree.
 */
function mount(): Mounted {
  if (mounted) return mounted;
  const host = document.createElement(HOST_TAG);
  host.setAttribute('data-localform', '');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  shadow.appendChild(style);
  const container = document.createElement('div');
  shadow.appendChild(container);
  // Keep keyboard events typed into the editor UI away from the page's own shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress', 'input', 'paste', 'copy', 'cut']) {
    container.addEventListener(type, (e) => e.stopPropagation());
  }
  document.documentElement.appendChild(host);
  editor.setUiRoot(container);
  const root = createRoot(container);
  root.render(<App />);
  mounted = { host, root };
  return mounted;
}

function unmount(): void {
  if (!mounted) return;
  const { host, root } = mounted;
  mounted = null;
  editor.setUiRoot(null);
  root.unmount();
  host.remove();
}

/** Toggles editing mode. Returns whether the editor is active afterwards. */
export async function toggleEditor(force?: boolean): Promise<boolean> {
  const next = force ?? !editor.isActive;
  if (next) {
    mount();
    await editor.activate();
  } else {
    editor.deactivate();
  }
  return editor.isActive;
}

export function installEditor(onActiveChange?: (active: boolean) => void): void {
  editor.onActiveChange = (active) => {
    // Remove every trace of the UI when editing stops (from the toolbar or the extension icon).
    if (!active) queueMicrotask(unmount);
    onActiveChange?.(active);
  };
}
