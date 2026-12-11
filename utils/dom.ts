/** Tag name of the custom element hosting the editor's shadow root. */
export const HOST_TAG = 'localform-root';

export function isEditorNode(node: EventTarget | null | undefined): boolean {
  if (!node || !(node instanceof Node)) return false;
  const el = node instanceof Element ? node : node.parentElement;
  if (!el) return false;
  if (el.tagName.toLowerCase() === HOST_TAG) return true;
  const root = el.getRootNode();
  return root instanceof ShadowRoot && root.host.tagName.toLowerCase() === HOST_TAG;
}

/** True when an event originated inside the editor UI (including its shadow DOM). */
export function isEditorEvent(e: Event): boolean {
  const path = e.composedPath();
  for (const n of path) {
    if (n instanceof Element && n.tagName.toLowerCase() === HOST_TAG) return true;
  }
  return false;
}

/** The innermost real target of an event, piercing open shadow roots. */
export function realTarget(e: Event): EventTarget | null {
  return e.composedPath()[0] ?? e.target;
}

export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (t as HTMLInputElement).type;
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'color', 'range', 'file'].includes(type);
  }
  return false;
}

/** Elements that can never be selected. */
export function isSelectable(el: Element | null): el is Element {
  if (!el) return false;
  if (isEditorNode(el)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'html' || tag === 'head' || tag === 'script' || tag === 'style' || tag === 'link') return false;
  if (tag === 'meta' || tag === 'title' || tag === 'noscript' || tag === 'template') return false;
  return true;
}

/** Walks up from SVG internals to the outer <svg> so icons are selected as one element. */
export function normaliseTarget(el: Element): Element {
  if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) {
    const svg = el.ownerSVGElement;
    if (svg) return svg;
  }
  return el;
}

export function textSnippet(el: Element, max = 60): string {
  // Join text nodes with spaces so sibling elements do not run together ("Book a call See our
  // work"). Unlike innerText this keeps the source casing (no text-transform applied).
  const parts: string[] = [];
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n && parts.length < 200; n = walker.nextNode()) {
    const p = n.parentElement?.tagName;
    if (p !== 'SCRIPT' && p !== 'STYLE') parts.push(n.textContent ?? '');
  }
  const t = parts.join(' ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function isSensitiveField(el: Element): boolean {
  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (type === 'password' || type === 'hidden') return true;
    const ac = (el.autocomplete || '').toLowerCase();
    if (ac.includes('cc-') || ac.includes('password')) return true;
  }
  return false;
}
