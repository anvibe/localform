import type { ChangeRecord, ExportInput, TrackedChange } from '../types';

export function toRecord(input: ExportInput, d: ExportInput['elements'][number]['descriptor'], key: string, c: TrackedChange): ChangeRecord {
  const rec: ChangeRecord = {
    id: c.id,
    type: c.kind === 'attr' ? 'attribute' : c.kind,
    pageUrl: input.url,
    elementId: key,
    selector: d.selector,
    selectorIsAmbiguous: d.ambiguous,
    elementLabel: d.label,
    elementPath: d.path,
    elementText: d.text,
    tag: d.tag,
    classes: d.classes,
    property: c.property,
    originalValue: c.kind === 'text' ? c.displayOriginal : c.original,
    newValue: c.kind === 'text' ? c.displayValue : c.value,
    authoredValue: c.authored,
    important: c.important,
    temporary: c.temporary,
    timestamp: new Date(c.updatedAt).toISOString(),
    viewport: input.viewport,
  };
  if (c.kind === 'text') {
    rec.originalText = c.displayOriginal;
    rec.modifiedText = c.displayValue;
  }
  return rec;
}

export function buildJson(input: ExportInput) {
  const records = input.elements.flatMap((g) => g.changes.map((c) => toRecord(input, g.descriptor, g.key, c)));
  return {
    tool: 'Localform',
    version: 1,
    page: input.url,
    viewport: input.viewport,
    generatedAt: input.generatedAt.toISOString(),
    summary: {
      elements: input.elements.length,
      changes: records.length,
    },
    elements: input.elements.map((g) => ({
      elementId: g.key,
      label: g.descriptor.label,
      selector: g.descriptor.selector,
      selectorIsAmbiguous: g.descriptor.ambiguous,
      selectorMatches: g.descriptor.matchCount,
      path: g.descriptor.path,
      tag: g.descriptor.tag,
      id: g.descriptor.id,
      classes: g.descriptor.classes,
      text: g.descriptor.text,
      dataAttributes: g.descriptor.dataAttributes,
    })),
    changes: records,
  };
}

export function exportJson(input: ExportInput): string {
  return JSON.stringify(buildJson(input), null, 2);
}
