import type { ElementKind } from '../types';
import { isSelectable } from '../utils/dom';
import { hasDirectText } from './textEngine';

const TEXT_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'a', 'label', 'li', 'blockquote', 'figcaption',
  'strong', 'em', 'b', 'i', 'small', 'code', 'pre', 'dt', 'dd', 'td', 'th', 'caption', 'legend',
  'cite', 'q', 'mark', 'time', 'summary',
]);

const BLOCKY = new Set(['block', 'flex', 'grid', 'table', 'list-item', 'flow-root']);

function looksLikeButton(el: Element, cs: CSSStyleDeclaration): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'button') return true;
  if (el.getAttribute('role') === 'button') return true;
  if (tag === 'input') {
    const type = (el as HTMLInputElement).type;
    return type === 'submit' || type === 'button' || type === 'reset';
  }
  if (tag === 'a') {
    const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const hasBorder = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
    const padded = parseFloat(cs.paddingLeft) >= 8 && parseFloat(cs.paddingTop) >= 4;
    return padded && (hasBg || hasBorder);
  }
  return false;
}

export function detectKind(el: Element): ElementKind {
  const tag = el.tagName.toLowerCase();
  if (tag === 'img' || tag === 'svg' || tag === 'video' || tag === 'picture' || tag === 'canvas') return 'image';
  const cs = getComputedStyle(el);
  if (looksLikeButton(el, cs)) return 'button';
  const hasBlockChildren = Array.from(el.children).some((c) => BLOCKY.has(getComputedStyle(c).display));
  if (TEXT_TAGS.has(tag) && !hasBlockChildren) return 'text';
  if (hasDirectText(el) && !hasBlockChildren) return 'text';
  return 'container';
}

export const KIND_LABEL: Record<ElementKind, string> = {
  text: 'Text',
  button: 'Button',
  image: 'Image',
  container: 'Container',
};

/** Selectable ancestors, nearest first (excluding <html>). */
export function ancestors(el: Element, max = 12): Element[] {
  const out: Element[] = [];
  let cur = el.parentElement;
  while (cur && out.length < max && isSelectable(cur)) {
    out.push(cur);
    cur = cur.parentElement;
  }
  return out;
}

function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0;
}

export function firstVisibleChild(el: Element): Element | null {
  for (const c of Array.from(el.children)) if (isSelectable(c) && isVisible(c)) return c;
  return null;
}

export function visibleSibling(el: Element, dir: 1 | -1): Element | null {
  let cur = dir === 1 ? el.nextElementSibling : el.previousElementSibling;
  while (cur) {
    if (isSelectable(cur) && isVisible(cur)) return cur;
    cur = dir === 1 ? cur.nextElementSibling : cur.previousElementSibling;
  }
  return null;
}

/** Short label for breadcrumbs: `section.hero`, `h1`, `div#app`. */
export function shortName(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id && el.id.length < 20) return `${tag}#${el.id}`;
  const cls = Array.from(el.classList).find((c) => c.length < 24 && !/[:[\]/]/.test(c));
  return cls ? `${tag}.${cls}` : tag;
}

/* ------------------------------ Split text -------------------------------- */

/** A single letter or symbol wrapped in its own element (animation libraries split headings). */
function isFragment(el: Element): boolean {
  return el.children.length === 0 && (el.textContent ?? '').trim().length <= 2;
}

/** An element whose children are all letter fragments or words made of fragments. */
function isSplitContainer(el: Element, depth = 0): boolean {
  const kids = Array.from(el.children);
  if (kids.length < 2 || depth > 2) return false;
  return kids.every((k) => isFragment(k) || isSplitContainer(k, depth + 1));
}

/**
 * Text split into one element per letter (GSAP SplitText, Framer Motion, etc.) would make
 * clicks select a single letter. Promote the click to the whole heading instead; the
 * letters stay reachable with Enter (select child).
 */
export function promoteSplitText(el: Element): Element {
  if (!isFragment(el)) return el;
  let cur = el;
  while (cur.parentElement && cur.parentElement !== document.body && isSplitContainer(cur.parentElement)) {
    cur = cur.parentElement;
  }
  return cur;
}

export function isFlexOrGrid(el: Element | null): boolean {
  if (!el) return false;
  const d = getComputedStyle(el).display;
  return d.includes('flex') || d.includes('grid');
}
