import type { ChangeKind, ElementChanges, ElementDescriptor, TrackedChange } from '../types';
import { describeElement, resolveDescriptor } from './elementLocator';
import {
  applyStyle,
  readAuthored,
  readComputed,
  readInline,
  restoreInline,
  type InlineSnapshot,
} from './styleEngine';
import { applySnapshot, decodeSnapshot, encodeSnapshot, snapshotDisplay, snapshotText } from './textEngine';

interface ChangeEntry extends TrackedChange {
  /** Inline declaration (style) or attribute value (attr) before Localform touched it. */
  inlineOriginal?: InlineSnapshot;
  attrOriginal?: string | null;
}

interface ElementRecord {
  key: string;
  el: Element;
  descriptor: ElementDescriptor;
  changes: Map<string, ChangeEntry>;
}

let counter = 0;
export const uid = (prefix = 'op') =>
  `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const changeKey = (kind: ChangeKind, prop: string) => `${kind}|${prop}`;

/**
 * Source of truth for every modification currently applied to the page. Each element/
 * property pair holds one consolidated change (original → current value), so exports
 * never contain intermediate values.
 */
export class ChangeSet {
  private records = new Map<string, ElementRecord>();
  private keys = new WeakMap<Element, string>();
  private listeners = new Set<() => void>();

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  keyFor(el: Element): string {
    let key = this.keys.get(el);
    if (!key) {
      key = uid('el');
      this.keys.set(el, key);
    }
    return key;
  }

  /** Returns the live element for a key, re-resolving it if the framework replaced the node. */
  elementFor(key: string): Element | null {
    const rec = this.records.get(key);
    if (!rec) return null;
    if (rec.el.isConnected) return rec.el;
    const replacement = resolveDescriptor(rec.descriptor);
    if (replacement && this.isFree(replacement, rec.key)) {
      this.rebind(rec, replacement);
      return replacement;
    }
    return null;
  }

  /** An element can take over a record when no other record owns it. */
  private isFree(el: Element, recordKey: string): boolean {
    const k = this.keys.get(el);
    return !k || k === recordKey || !this.records.has(k);
  }

  private rebind(rec: ElementRecord, el: Element): void {
    rec.el = el;
    this.keys.set(el, rec.key);
    // Re-apply the overrides on the new node.
    for (const ch of rec.changes.values()) this.applyValue(el, ch, ch.value);
  }

  /** Current override for a property, or null when the property is untouched. */
  get(el: Element, kind: ChangeKind, prop: string): string | null {
    const rec = this.records.get(this.keyFor(el));
    return rec?.changes.get(changeKey(kind, prop))?.value ?? null;
  }

  getChange(el: Element, kind: ChangeKind, prop: string): TrackedChange | null {
    const rec = this.records.get(this.keyFor(el));
    return rec?.changes.get(changeKey(kind, prop)) ?? null;
  }

  hasChanges(el: Element): boolean {
    return (this.records.get(this.keyFor(el))?.changes.size ?? 0) > 0;
  }

  /**
   * Sets (or with `null`, removes) an override and applies it to the DOM.
   * Returns false when the value is invalid.
   */
  set(el: Element, kind: ChangeKind, prop: string, value: string | null, opts: { temporary?: boolean } = {}): boolean {
    const key = this.keyFor(el);
    let rec = this.records.get(key);
    const ck = changeKey(kind, prop);
    let entry = rec?.changes.get(ck);

    if (value === null) {
      if (!rec || !entry) return true;
      this.restore(el, entry);
      rec.changes.delete(ck);
      if (rec.changes.size === 0) this.records.delete(key);
      this.emit();
      return true;
    }

    if (!rec) {
      rec = { key, el, descriptor: describeElement(el), changes: new Map() };
      this.records.set(key, rec);
    }

    if (!entry) {
      entry = this.createEntry(el, key, kind, prop);
      rec.changes.set(ck, entry);
    }

    const ok = this.applyValue(el, entry, value);
    if (!ok) {
      if (entry.value === '\u0000') {
        rec.changes.delete(ck);
        if (rec.changes.size === 0) this.records.delete(key);
      }
      return false;
    }
    entry.value = value;
    entry.displayValue = kind === 'text' ? snapshotDisplay(value) : value;
    entry.updatedAt = Date.now();
    if (opts.temporary !== undefined) entry.temporary = opts.temporary;

    // A change back to the original value is no change at all.
    if (kind !== 'text' && value === entry.original && entry.inlineOriginal?.value === '') {
      // keep the inline override (harmless) but drop the record from exports
      this.restore(el, entry);
      rec.changes.delete(ck);
      if (rec.changes.size === 0) this.records.delete(key);
    } else if (kind === 'text' && snapshotDisplay(value) === entry.displayOriginal) {
      applySnapshot(el, decodeSnapshot(value));
      rec.changes.delete(ck);
      if (rec.changes.size === 0) this.records.delete(key);
    }
    this.emit();
    return true;
  }

  private createEntry(el: Element, key: string, kind: ChangeKind, prop: string): ChangeEntry {
    const now = Date.now();
    const base: ChangeEntry = {
      id: uid(),
      elementKey: key,
      kind,
      property: prop,
      original: '',
      value: '\u0000',
      displayOriginal: '',
      displayValue: '',
      authored: null,
      important: false,
      temporary: false,
      createdAt: now,
      updatedAt: now,
    };
    if (kind === 'style') {
      base.original = readComputed(el, prop);
      base.displayOriginal = base.original;
      base.inlineOriginal = readInline(el, prop);
      base.authored = readAuthored(el, prop);
    } else if (kind === 'text') {
      base.original = encodeSnapshot(snapshotText(el));
      base.displayOriginal = snapshotDisplay(base.original);
    } else {
      base.attrOriginal = el.getAttribute(prop);
      base.original = base.attrOriginal ?? '';
      base.displayOriginal = base.original;
    }
    return base;
  }

  private applyValue(el: Element, entry: ChangeEntry, value: string): boolean {
    if (entry.kind === 'style') {
      const res = applyStyle(el, entry.property, value, entry.important);
      if (res.ok) entry.important = res.important;
      return res.ok;
    }
    if (entry.kind === 'text') {
      applySnapshot(el, decodeSnapshot(value));
      return true;
    }
    el.setAttribute(entry.property, value);
    return true;
  }

  private restore(el: Element, entry: ChangeEntry): void {
    if (entry.kind === 'style') restoreInline(el, entry.property, entry.inlineOriginal ?? { value: '', priority: '' });
    else if (entry.kind === 'text') applySnapshot(el, decodeSnapshot(entry.original));
    else if (entry.attrOriginal === null || entry.attrOriginal === undefined) el.removeAttribute(entry.property);
    else el.setAttribute(entry.property, entry.attrOriginal);
  }

  /** All changes grouped by element, in the order elements were first modified. */
  grouped(): ElementChanges[] {
    return Array.from(this.records.values()).map((rec) => ({
      key: rec.key,
      descriptor: rec.descriptor,
      changes: Array.from(rec.changes.values()).map(({ inlineOriginal: _i, attrOriginal: _a, ...c }) => c),
    }));
  }

  list(): TrackedChange[] {
    return this.grouped().flatMap((g) => g.changes);
  }

  get size(): number {
    let n = 0;
    for (const r of this.records.values()) n += r.changes.size;
    return n;
  }

  get elementCount(): number {
    return this.records.size;
  }

  /** Re-binds and re-applies overrides for elements replaced by framework re-renders. */
  reconcile(): boolean {
    let changed = false;
    for (const rec of this.records.values()) {
      if (rec.el.isConnected) continue;
      const replacement = resolveDescriptor(rec.descriptor);
      if (replacement && this.isFree(replacement, rec.key)) {
        this.rebind(rec, replacement);
        changed = true;
      }
    }
    if (changed) this.emit();
    return changed;
  }

  /** Records whose elements are no longer on the page. */
  get detachedCount(): number {
    let n = 0;
    for (const r of this.records.values()) if (!r.el.isConnected) n++;
    return n;
  }
}
