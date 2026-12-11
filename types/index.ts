export type Tool = 'select' | 'text' | 'layout' | 'appearance';

/** What kind of controls a selected element gets. */
export type ElementKind = 'text' | 'button' | 'image' | 'container';

export type ChangeKind = 'style' | 'text' | 'attr';

/** Stable, serialisable description of a page element. */
export interface ElementDescriptor {
  /** Best CSS selector found for the element. */
  selector: string;
  /** Number of elements the selector matched when it was generated. */
  matchCount: number;
  /** True when the selector alone is not unique and extra context is required. */
  ambiguous: boolean;
  tag: string;
  id: string | null;
  classes: string[];
  /** Short human readable name, e.g. `Heading "Welcome to our studio"`. */
  label: string;
  /** Ancestry path such as `body > main > section.hero > h1`. */
  path: string;
  /** First characters of the element text, used to disambiguate. */
  text: string;
  /** Stable data attributes (data-testid etc.) when present. */
  dataAttributes: Record<string, string>;
}

/** One consolidated change: the current requested value of one property of one element. */
export interface TrackedChange {
  id: string;
  elementKey: string;
  kind: ChangeKind;
  /** CSS property (kebab-case), `text`, or an attribute name. */
  property: string;
  /** Value before the first edit (computed style, text or attribute). */
  original: string;
  /** Current requested value. For text changes this is an encoded snapshot. */
  value: string;
  /** Display versions (text changes store snapshots internally). */
  displayOriginal: string;
  displayValue: string;
  /** Explicitly authored value found in the page stylesheets, if any. */
  authored: string | null;
  /** Whether `!important` was required to override existing CSS. */
  important: boolean;
  /** Local file previews that are not real project assets. */
  temporary: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ElementChanges {
  key: string;
  descriptor: ElementDescriptor;
  changes: TrackedChange[];
}

/** Flat structured record used for JSON export and session persistence. */
export interface ChangeRecord {
  id: string;
  type: 'style' | 'text' | 'attribute';
  pageUrl: string;
  elementId: string;
  selector: string;
  selectorIsAmbiguous: boolean;
  elementLabel: string;
  elementPath: string;
  elementText: string;
  tag: string;
  classes: string[];
  property: string;
  originalValue: string;
  newValue: string;
  authoredValue: string | null;
  originalText?: string;
  modifiedText?: string;
  important: boolean;
  temporary: boolean;
  timestamp: string;
  viewport: { width: number; height: number };
}

export interface Viewport {
  width: number;
  height: number;
}

export interface ExportInput {
  url: string;
  viewport: Viewport;
  generatedAt: Date;
  elements: ElementChanges[];
}

/** A single reversible history operation. `null` means "no override". */
export interface HistoryOp {
  elementKey: string;
  kind: ChangeKind;
  property: string;
  before: string | null;
  after: string | null;
  temporary?: boolean;
}

export interface SavedChange {
  descriptor: ElementDescriptor;
  kind: ChangeKind;
  property: string;
  /** Display form of the original value, used to detect stale changes. */
  original: string;
  value: string;
}

export interface SavedSession {
  url: string;
  savedAt: number;
  changes: SavedChange[];
}

export interface Preferences {
  toolbarOffset: { x: number; y: number } | null;
  /** The first-run hint has been dismissed. */
  onboarded?: boolean;
  theme: 'dark';
}
