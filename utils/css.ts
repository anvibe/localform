export interface NumericValue {
  number: number;
  unit: string;
}

const NUMERIC_RE = /^(-?\d*\.?\d+(?:e[+-]?\d+)?)([a-z%]*)$/i;

/** Parses `48px`, `1.2`, `-2.5em`, `50%`. Returns null for keywords such as `auto`. */
export function parseNumeric(value: string): NumericValue | null {
  const m = NUMERIC_RE.exec(value.trim());
  if (!m) return null;
  return { number: parseFloat(m[1]!), unit: m[2] ?? '' };
}

export function roundTo(n: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function formatNumeric(n: number, unit: string): string {
  return `${roundTo(n)}${unit}`;
}

/**
 * Normalises user input for a numeric property. A bare number gets the default unit
 * (unless the property accepts unitless numbers, such as line-height).
 */
export function normaliseInput(raw: string, defaultUnit: string): string {
  const v = raw.trim();
  if (v === '') return v;
  if (/^-?\d*\.?\d+$/.test(v)) return defaultUnit ? `${v}${defaultUnit}` : v;
  return v;
}

export function toKebab(prop: string): string {
  if (prop.startsWith('--')) return prop;
  return prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

export function isValidCss(property: string, value: string): boolean {
  if (value === '') return true;
  if (property.startsWith('--')) return true;
  try {
    return CSS.supports(property, value);
  } catch {
    return true;
  }
}

/* ---------------------------------- Colour --------------------------------- */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseRgb(value: string): Rgba | null {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
    value.trim(),
  );
  if (!m) return null;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1]!, g: +m[2]!, b: +m[3]!, a };
}

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');

/** Converts a computed colour to `#RRGGBB` (alpha ignored). */
export function toHex(value: string): string | null {
  const v = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toUpperCase();
  }
  const rgb = parseRgb(v);
  if (!rgb) return null;
  return `#${hex2(rgb.r)}${hex2(rgb.g)}${hex2(rgb.b)}`.toUpperCase();
}

export function alphaOf(value: string): number {
  return parseRgb(value)?.a ?? 1;
}

/** Friendly display form of a computed colour: `#RRGGBB`, `#RRGGBB 50%` or `transparent`. */
export function displayColor(value: string): string {
  const rgb = parseRgb(value);
  if (!rgb) return value;
  if (rgb.a === 0) return 'transparent';
  const hex = toHex(value)!;
  return rgb.a < 1 ? `${hex} ${Math.round(rgb.a * 100)}%` : hex;
}

export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if (alpha >= 1) return `#${h.toUpperCase()}`;
  return `rgba(${r}, ${g}, ${b}, ${roundTo(alpha, 2)})`;
}

/** Human readable names for CSS properties used in exports and the changes panel. */
const PROPERTY_LABELS: Record<string, string> = {
  'font-family': 'Font family',
  'font-weight': 'Font weight',
  'font-size': 'Font size',
  'line-height': 'Line height',
  'letter-spacing': 'Letter spacing',
  'text-align': 'Text align',
  color: 'Text colour',
  'text-transform': 'Text transform',
  'text-decoration-line': 'Text decoration',
  width: 'Width',
  height: 'Height',
  'min-width': 'Min width',
  'max-width': 'Max width',
  'min-height': 'Min height',
  'max-height': 'Max height',
  display: 'Display',
  'flex-direction': 'Flex direction',
  'justify-content': 'Justify content',
  'align-items': 'Align items',
  'flex-wrap': 'Flex wrap',
  gap: 'Gap',
  'row-gap': 'Row gap',
  'column-gap': 'Column gap',
  'grid-template-columns': 'Grid columns',
  'padding-top': 'Padding top',
  'padding-right': 'Padding right',
  'padding-bottom': 'Padding bottom',
  'padding-left': 'Padding left',
  'margin-top': 'Margin top',
  'margin-right': 'Margin right',
  'margin-bottom': 'Margin bottom',
  'margin-left': 'Margin left',
  overflow: 'Overflow',
  'background-color': 'Background colour',
  'border-radius': 'Border radius',
  'border-width': 'Border width',
  'border-style': 'Border style',
  'border-color': 'Border colour',
  opacity: 'Opacity',
  'box-shadow': 'Shadow',
  'object-fit': 'Object fit',
  'object-position': 'Object position',
  order: 'Order',
  text: 'Text',
  src: 'Image source',
  srcset: 'Image srcset',
};

export function propertyLabel(prop: string): string {
  return PROPERTY_LABELS[prop] ?? prop;
}

export const SPACING_SIDES = ['top', 'right', 'bottom', 'left'] as const;
export type Side = (typeof SPACING_SIDES)[number];
