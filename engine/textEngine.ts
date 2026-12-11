/**
 * Text editing helpers. Text values are stored as snapshots of every text node of the
 * element so that edits can be undone without replacing the element's children
 * (important for framework-owned DOM). A sanitised HTML copy is kept as a fallback for
 * when the node structure changed during editing.
 */

export interface TextSnapshot {
  t: string[];
  h: string;
}

const PHRASING = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark',
  'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr', 'svg', 'img',
]);

const NON_TEXT = new Set([
  'img', 'input', 'textarea', 'select', 'svg', 'video', 'audio', 'canvas', 'iframe', 'picture',
  'object', 'embed', 'hr', 'br',
]);

export function textNodes(el: Element): Text[] {
  const out: Text[] = [];
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) {
    out.push(n as Text);
    n = walker.nextNode();
  }
  return out;
}

export function hasDirectText(el: Element): boolean {
  return Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
}

export type EditableCheck = { ok: true } | { ok: false; reason: string };

/** Decides whether an element can be edited inline without breaking its structure. */
export function canEditText(el: Element): EditableCheck {
  const tag = el.tagName.toLowerCase();
  if (NON_TEXT.has(tag)) return { ok: false, reason: 'This element has no editable text.' };
  if ((el.textContent ?? '').trim() === '') return { ok: false, reason: 'This element has no text to edit.' };
  for (const child of Array.from(el.children)) {
    if (!PHRASING.has(child.tagName.toLowerCase())) {
      return {
        ok: false,
        reason: 'This element contains nested blocks. Select the specific text inside it to edit.',
      };
    }
  }
  return { ok: true };
}

/** Removes scripts and inline event handlers from an HTML fragment. */
export function sanitiseHtml(html: string, doc: Document = document): string {
  const tpl = doc.createElement('template');
  tpl.innerHTML = html;
  tpl.content.querySelectorAll('script, iframe, object, embed').forEach((n) => n.remove());
  tpl.content.querySelectorAll('*').forEach((n) => {
    for (const attr of Array.from(n.attributes)) {
      if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) n.removeAttribute(attr.name);
    }
  });
  return tpl.innerHTML;
}

export function snapshotText(el: Element): TextSnapshot {
  return { t: textNodes(el).map((n) => n.data), h: el.innerHTML };
}

export function encodeSnapshot(s: TextSnapshot): string {
  return JSON.stringify(s);
}

export function decodeSnapshot(v: string): TextSnapshot {
  try {
    const s = JSON.parse(v) as TextSnapshot;
    if (Array.isArray(s.t) && typeof s.h === 'string') return s;
  } catch {
    /* plain text */
  }
  return { t: [v], h: v.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!) };
}

export function snapshotDisplay(v: string): string {
  return decodeSnapshot(v).t.join('').replace(/\s+/g, ' ').trim();
}

/** Restores a snapshot, reusing the existing text nodes whenever the structure matches. */
export function applySnapshot(el: Element, s: TextSnapshot): void {
  const nodes = textNodes(el);
  if (nodes.length === s.t.length) {
    nodes.forEach((n, i) => {
      if (n.data !== s.t[i]) n.data = s.t[i]!;
    });
    return;
  }
  if (nodes.length === 1 && s.t.length > 0 && el.children.length === 0) {
    nodes[0]!.data = s.t.join('');
    return;
  }
  el.innerHTML = sanitiseHtml(s.h, el.ownerDocument);
}

/**
 * Replaces the visible text of an element (e.g. a button with an icon) by updating its
 * primary text node only, leaving icons and other markup untouched.
 */
export function setPrimaryText(el: Element, text: string): void {
  const nodes = textNodes(el).filter((n) => n.data.trim() !== '');
  if (nodes.length === 0) {
    el.appendChild(el.ownerDocument.createTextNode(text));
    return;
  }
  const primary = nodes.reduce((a, b) => (b.data.trim().length > a.data.trim().length ? b : a));
  const lead = /^\s*/.exec(primary.data)?.[0] ?? '';
  const trail = /\s*$/.exec(primary.data)?.[0] ?? '';
  primary.data = `${lead}${text}${trail}`;
  for (const n of nodes) if (n !== primary && nodes.length > 1 && el.children.length === 0) n.data = '';
}

export function primaryText(el: Element): string {
  const nodes = textNodes(el).filter((n) => n.data.trim() !== '');
  if (nodes.length === 0) return '';
  if (el.children.length === 0) return (el.textContent ?? '').trim();
  return nodes.reduce((a, b) => (b.data.trim().length > a.data.trim().length ? b : a)).data.trim();
}

/* ------------------------------ Inline editing ------------------------------ */

export interface InlineEditSession {
  el: HTMLElement;
  before: TextSnapshot;
  finish(commit: boolean): TextSnapshot | null;
}

const SINGLE_LINE = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'button', 'span', 'label', 'li', 'strong', 'em', 'small', 'b']);

/**
 * Makes an element temporarily editable with `contenteditable="plaintext-only"` so pasted
 * markup cannot be injected. Enter confirms single-line text, Shift+Enter inserts a line
 * break, Escape cancels. Returns null when the element cannot be edited.
 */
export function beginInlineEdit(
  el: HTMLElement,
  onDone: (commit: boolean) => void,
): InlineEditSession {
  const before = snapshotText(el);
  const prevEditable = el.getAttribute('contenteditable');
  const prevSpellcheck = el.getAttribute('spellcheck');
  const singleLine = SINGLE_LINE.has(el.tagName.toLowerCase());

  el.setAttribute('contenteditable', 'plaintext-only');
  el.setAttribute('spellcheck', 'false');
  el.dataset.localformEditing = 'true';

  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      onDone(false);
    } else if (e.key === 'Enter' && !e.shiftKey && (singleLine || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onDone(true);
    } else if (e.key === 'Enter' && !e.shiftKey && !singleLine) {
      // Multiline blocks: plain Enter confirms as well, Shift+Enter adds a line break.
      e.preventDefault();
      onDone(true);
    }
  };
  // Keep the page's own keyboard handlers out of the way while typing.
  const stop = (e: Event) => e.stopPropagation();
  el.addEventListener('keydown', onKey);
  el.addEventListener('keyup', stop);
  el.addEventListener('keypress', stop);

  el.focus({ preventScroll: true });
  const sel = el.ownerDocument.getSelection();
  if (sel) {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  let finished = false;
  return {
    el,
    before,
    finish(commit: boolean) {
      if (finished) return null;
      finished = true;
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('keyup', stop);
      el.removeEventListener('keypress', stop);
      if (prevEditable === null) el.removeAttribute('contenteditable');
      else el.setAttribute('contenteditable', prevEditable);
      if (prevSpellcheck === null) el.removeAttribute('spellcheck');
      else el.setAttribute('spellcheck', prevSpellcheck);
      delete el.dataset.localformEditing;
      el.ownerDocument.getSelection()?.removeAllRanges();
      if (!commit) {
        applySnapshot(el, before);
        return null;
      }
      const after = snapshotText(el);
      return after.t.join('') === before.t.join('') ? null : after;
    },
  };
}
