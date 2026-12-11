import { describe, expect, it } from 'vitest';
import { exportAiPrompt } from '../../exporters/aiPrompt';
import { exportCss } from '../../exporters/css';
import { buildJson } from '../../exporters/json';
import type { ElementDescriptor, ExportInput, TrackedChange } from '../../types';

const descriptor = (over: Partial<ElementDescriptor> = {}): ElementDescriptor => ({
  selector: '.hero h1',
  matchCount: 1,
  ambiguous: false,
  tag: 'h1',
  id: null,
  classes: ['hero-title'],
  label: 'Heading "Welcome to our studio"',
  path: 'main > section.hero > h1.hero-title',
  text: 'Welcome to our studio',
  dataAttributes: {},
  ...over,
});

const change = (over: Partial<TrackedChange>): TrackedChange => ({
  id: 'op_1',
  elementKey: 'el_1',
  kind: 'style',
  property: 'font-size',
  original: '96px',
  value: '72px',
  displayOriginal: '96px',
  displayValue: '72px',
  authored: null,
  important: false,
  temporary: false,
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

const input: ExportInput = {
  url: 'http://localhost:5173/',
  viewport: { width: 1440, height: 900 },
  generatedAt: new Date('2026-01-01T00:00:00Z'),
  elements: [
    {
      key: 'el_1',
      descriptor: descriptor(),
      changes: [
        change({}),
        change({ id: 'op_2', property: 'letter-spacing', original: '-1px', value: '-3px', displayOriginal: '-1px', displayValue: '-3px', authored: 'var(--tracking)' }),
        change({ id: 'op_3', kind: 'text', property: 'text', displayOriginal: 'Welcome to our studio', displayValue: 'Design without limits' }),
      ],
    },
    {
      key: 'el_2',
      descriptor: descriptor({ selector: '.hero', tag: 'section', label: 'Section .hero', path: 'main > section.hero', ambiguous: true, matchCount: 2 }),
      changes: ['top', 'right', 'bottom', 'left'].map((s, i) =>
        change({ id: `p${i}`, elementKey: 'el_2', property: `padding-${s}`, original: '24px', value: '48px', displayOriginal: '24px', displayValue: '48px' }),
      ),
    },
  ],
};

describe('AI prompt', () => {
  const text = exportAiPrompt(input);
  it('lists page, viewport and elements', () => {
    expect(text).toContain('Target page: http://localhost:5173/');
    expect(text).toContain('Viewport: 1440 × 900px');
    expect(text).toContain('Selector: `.hero h1`');
  });
  it('describes style and text changes', () => {
    expect(text).toContain('Font size: 96px → 72px');
    expect(text).toContain('Letter spacing: -1px → -3px (authored as `var(--tracking)`)');
    expect(text).toContain('Text: "Welcome to our studio" → "Design without limits"');
  });
  it('combines four padding sides', () => {
    expect(text).toContain('Padding: 24px → 48px');
    expect(text).not.toContain('Padding top');
  });
  it('flags ambiguous selectors', () => {
    expect(text).toContain('matches 2 elements');
  });
  it('includes implementation requirements', () => {
    expect(text).toContain('Avoid introducing unnecessary inline styles.');
  });
});

describe('CSS export', () => {
  it('contains only style changes', () => {
    const css = exportCss(input);
    expect(css).toContain('.hero h1 {');
    expect(css).toContain('font-size: 72px;');
    expect(css).not.toContain('Design without limits');
  });
});

describe('JSON export', () => {
  it('produces flat change records', () => {
    const json = buildJson(input);
    expect(json.summary).toEqual({ elements: 2, changes: 7 });
    const text = json.changes.find((c) => c.type === 'text')!;
    expect(text.originalText).toBe('Welcome to our studio');
    expect(text.modifiedText).toBe('Design without limits');
    expect(json.changes[0]).toMatchObject({ pageUrl: 'http://localhost:5173/', viewport: { width: 1440, height: 900 }, selector: '.hero h1' });
  });
});
