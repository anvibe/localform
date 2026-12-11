import { isValidCss } from '../utils/css';

/**
 * Reads, applies and restores CSS on page elements using reversible inline overrides.
 * Original inline declarations are remembered so they can be restored exactly, and
 * `!important` is only used when the existing CSS would otherwise win.
 */
export interface InlineSnapshot {
  value: string;
  priority: string;
}

export function readComputed(el: Element, prop: string): string {
  return getComputedStyle(el).getPropertyValue(prop).trim();
}

export function readInline(el: Element, prop: string): InlineSnapshot {
  const style = (el as HTMLElement).style;
  if (!style) return { value: '', priority: '' };
  return { value: style.getPropertyValue(prop), priority: style.getPropertyPriority(prop) };
}

export function restoreInline(el: Element, prop: string, snap: InlineSnapshot): void {
  const style = (el as HTMLElement).style;
  if (!style) return;
  if (snap.value) style.setProperty(prop, snap.value, snap.priority);
  else style.removeProperty(prop);
  if (style.length === 0 && el.getAttribute('style') === '') el.removeAttribute('style');
}

export interface ApplyResult {
  ok: boolean;
  important: boolean;
}

/**
 * Applies `value` as an inline style. When the computed value does not change, the page's
 * own CSS probably uses `!important`, so the override is retried with `!important`.
 */
export function applyStyle(el: Element, prop: string, value: string, forceImportant = false): ApplyResult {
  const style = (el as HTMLElement).style;
  if (!style) return { ok: false, important: false };
  if (!isValidCss(prop, value)) return { ok: false, important: false };

  if (forceImportant) {
    style.setProperty(prop, value, 'important');
    return { ok: style.getPropertyValue(prop) !== '', important: true };
  }

  const before = readComputed(el, prop);
  style.setProperty(prop, value);
  if (style.getPropertyValue(prop) === '') return { ok: false, important: false };
  const after = readComputed(el, prop);
  if (after !== before) return { ok: true, important: false };

  style.setProperty(prop, value, 'important');
  if (readComputed(el, prop) !== before) return { ok: true, important: true };
  style.setProperty(prop, value);
  return { ok: true, important: false };
}

/* ------------------------------ Authored values ----------------------------- */

function specificity(selector: string): number {
  const s = selector.replace(/::?[a-z-]+\([^)]*\)/gi, ' ').replace(/"[^"]*"|'[^']*'/g, '');
  const ids = (s.match(/#[\w-]+/g) ?? []).length;
  const classes = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length;
  const types = (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::?[\w-]+/g, ' ').match(/\b[a-z][\w-]*\b/gi) ?? [])
    .length;
  return ids * 10000 + classes * 100 + types;
}

function collectRules(list: CSSRuleList, out: CSSStyleRule[]): void {
  for (const rule of Array.from(list)) {
    if (rule instanceof CSSStyleRule) out.push(rule);
    else if (rule instanceof CSSMediaRule) {
      if (window.matchMedia(rule.conditionText).matches) collectRules(rule.cssRules, out);
    } else if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) {
      collectRules((rule as CSSGroupingRule).cssRules, out);
    }
  }
}

let ruleCache: { stamp: number; rules: CSSStyleRule[] } | null = null;

function allRules(): CSSStyleRule[] {
  const stamp = document.styleSheets.length;
  if (ruleCache && ruleCache.stamp === stamp) return ruleCache.rules;
  const rules: CSSStyleRule[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      collectRules(sheet.cssRules, rules);
    } catch {
      // Cross-origin stylesheet: cannot be read.
    }
  }
  ruleCache = { stamp, rules };
  return rules;
}

export function invalidateRuleCache(): void {
  ruleCache = null;
}

/**
 * Best-effort lookup of the value explicitly written in the page's stylesheets (e.g.
 * `var(--brand)` or `clamp(...)`), as opposed to the computed value. Approximates the
 * cascade with selector specificity and source order.
 */
export function readAuthored(el: Element, prop: string): string | null {
  const inline = readInline(el, prop);
  if (inline.value) return inline.value;
  let best: { spec: number; important: boolean; value: string } | null = null;
  for (const rule of allRules()) {
    const value = rule.style.getPropertyValue(prop);
    if (!value) continue;
    for (const sel of rule.selectorText.split(',')) {
      let matches: boolean;
      try {
        matches = el.matches(sel);
      } catch {
        matches = false;
      }
      if (!matches) continue;
      const spec = specificity(sel);
      const important = rule.style.getPropertyPriority(prop) === 'important';
      if (
        !best ||
        (important && !best.important) ||
        (important === best.important && spec >= best.spec)
      ) {
        best = { spec, important, value: value.trim() };
      }
    }
  }
  return best?.value ?? null;
}
