import type { ExportInput } from '../types';

/** CSS rules for style changes only. Text and attribute changes are not representable in CSS. */
export function exportCss(input: ExportInput): string {
  const blocks: string[] = [];
  for (const g of input.elements) {
    const styles = g.changes.filter((c) => c.kind === 'style');
    if (styles.length === 0) continue;
    const head = [`/* ${g.descriptor.label}${g.descriptor.ambiguous ? ` (selector matches ${g.descriptor.matchCount} elements; context: ${g.descriptor.path})` : ''} */`];
    const lines = styles.map(
      (c) => `  ${c.property}: ${c.value}${c.important ? ' !important' : ''}; /* was ${c.authored ?? c.original} */`,
    );
    blocks.push(`${head.join('\n')}\n${g.descriptor.selector} {\n${lines.join('\n')}\n}`);
  }
  if (blocks.length === 0) return '/* No style changes. */\n';
  return `/* Localform: ${input.url} @ ${input.viewport.width}×${input.viewport.height} */\n\n${blocks.join('\n\n')}\n`;
}
