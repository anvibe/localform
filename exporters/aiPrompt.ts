import type { ExportInput, TrackedChange } from '../types';
import { propertyLabel } from '../utils/css';

const quote = (s: string) => `"${s.replace(/\s+/g, ' ').trim()}"`;

function shorthand(changes: TrackedChange[], box: 'padding' | 'margin'): { line: string; used: Set<string> } | null {
  const sides = ['top', 'right', 'bottom', 'left'].map((s) => changes.find((c) => c.kind === 'style' && c.property === `${box}-${s}`));
  if (sides.some((c) => !c)) return null;
  const all = sides as TrackedChange[];
  const from = all.map((c) => c.original);
  const to = all.map((c) => c.value);
  const compact = (v: string[]) => (v.every((x) => x === v[0]) ? v[0]! : v.join(' '));
  return {
    line: `${box === 'padding' ? 'Padding' : 'Margin'}: ${compact(from)} → ${compact(to)}`,
    used: new Set(all.map((c) => c.property)),
  };
}

function describeChange(c: TrackedChange): string {
  if (c.kind === 'text') return `Text: ${quote(c.displayOriginal)} → ${quote(c.displayValue)}`;
  if (c.kind === 'attr') {
    if (c.property === 'src') {
      if (c.temporary) {
        return `Image: replace ${c.original || '(none)'} with a new image (temporary local preview: add the real asset to the project and reference it)`;
      }
      return `Image source: ${c.original || '(none)'} → ${c.value}`;
    }
    if (c.property === 'srcset') return `Image srcset: remove/update so the new image source is used`;
    return `Attribute ${c.property}: ${quote(c.original)} → ${quote(c.value)}`;
  }
  const from = c.original || '(unset)';
  let line = `${propertyLabel(c.property)}: ${from} → ${c.value}`;
  const notes: string[] = [];
  if (c.authored && c.authored !== c.original && /var\(|calc\(|clamp\(|min\(|max\(|%|rem|em|vw|vh/.test(c.authored)) {
    notes.push(`authored as \`${c.authored}\``);
  }
  if (c.important) notes.push('existing CSS uses !important here');
  if (c.property === 'order') notes.push('visual reorder inside its flex/grid container; reorder the source markup if more appropriate');
  if (notes.length) line += ` (${notes.join('; ')})`;
  return line;
}

/** Human-readable implementation prompt for Claude Code, Cursor or Codex. */
export function exportAiPrompt(input: ExportInput): string {
  const out: string[] = [];
  out.push('Implement the following visual changes in the original project source code.');
  out.push('');
  out.push(`Target page: ${input.url}`);
  out.push(`Viewport: ${input.viewport.width} × ${input.viewport.height}px`);
  out.push('');

  if (input.elements.length === 0) {
    out.push('(No changes recorded.)');
    return out.join('\n');
  }

  let hasTemporary = false;
  input.elements.forEach((g, i) => {
    const d = g.descriptor;
    out.push(`${i + 1}. Element: ${d.label}`);
    out.push(`   Selector: \`${d.selector}\``);
    if (d.ambiguous) {
      out.push(`   Note: this selector matches ${d.matchCount} elements. Use the context below to find the right one.`);
    }
    out.push(`   Context: \`${d.path}\``);
    if (d.text && !d.label.includes(d.text)) out.push(`   Contains text: ${quote(d.text)}`);
    if (Object.keys(d.dataAttributes).length) {
      out.push(`   Attributes: ${Object.entries(d.dataAttributes).map(([k, v]) => `${k}="${v}"`).join(', ')}`);
    }
    out.push('   Changes:');

    const used = new Set<string>();
    for (const box of ['padding', 'margin'] as const) {
      const s = shorthand(g.changes, box);
      if (s) {
        out.push(`   - ${s.line}`);
        s.used.forEach((p) => used.add(p));
      }
    }
    for (const c of g.changes) {
      if (used.has(c.property) && c.kind === 'style') continue;
      if (c.temporary) hasTemporary = true;
      out.push(`   - ${describeChange(c)}`);
    }
    out.push('');
  });

  out.push('Implementation requirements:');
  out.push('- Locate the original source components for each element (search for the text, class names or selectors above).');
  out.push("- Apply the changes using the project's existing styling conventions (Tailwind classes, CSS modules, styled components, design tokens, etc.).");
  out.push('- If a value comes from a shared token or CSS variable, decide whether to change the token or only this element, and prefer the narrowest change.');
  out.push('- Preserve responsive behaviour; these values were chosen at the viewport size above.');
  out.push('- Avoid introducing unnecessary inline styles.');
  out.push('- Preserve existing functionality and do not modify unrelated components.');
  if (hasTemporary) out.push('- Some images were previewed from local files: ask for or add the real asset to the project before referencing it.');
  out.push('- Verify the result in the running application.');
  return out.join('\n');
}
