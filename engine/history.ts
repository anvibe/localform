import type { HistoryOp } from '../types';

export interface HistoryEntry {
  label: string;
  ops: HistoryOp[];
}

const opKey = (op: HistoryOp) => `${op.elementKey}|${op.kind}|${op.property}`;

/**
 * Merges operations on the same element/property so a drag from 48px to 72px becomes a
 * single 48px → 72px operation. Operations that end where they started are dropped.
 */
export function consolidate(ops: HistoryOp[]): HistoryOp[] {
  const map = new Map<string, HistoryOp>();
  for (const op of ops) {
    const k = opKey(op);
    const prev = map.get(k);
    if (prev) map.set(k, { ...prev, after: op.after, temporary: op.temporary ?? prev.temporary });
    else map.set(k, { ...op });
  }
  return Array.from(map.values()).filter((op) => op.before !== op.after);
}

/**
 * Command-based undo/redo history. Interactions such as scrubbing or dragging are wrapped
 * in a transaction (`begin`/`commit`) so they count as a single undo step.
 */
export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private pending: HistoryEntry | null = null;
  private depth = 0;

  constructor(private readonly limit = 200) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get inTransaction(): boolean {
    return this.pending !== null;
  }

  begin(label = 'Edit'): void {
    if (this.depth === 0) this.pending = { label, ops: [] };
    this.depth++;
  }

  commit(): HistoryEntry | null {
    if (this.depth === 0) return null;
    this.depth--;
    if (this.depth > 0 || !this.pending) return null;
    const entry = { ...this.pending, ops: consolidate(this.pending.ops) };
    this.pending = null;
    if (entry.ops.length === 0) return null;
    this.push(entry);
    return entry;
  }

  record(op: HistoryOp, label = 'Edit'): void {
    if (this.pending) {
      this.pending.ops.push(op);
      return;
    }
    if (op.before === op.after) return;
    this.push({ label, ops: [op] });
  }

  private push(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Pops the last entry; the caller applies each op's `before` value in reverse order. */
  undo(): HistoryEntry | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    this.redoStack.push(entry);
    return entry;
  }

  redo(): HistoryEntry | null {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    this.undoStack.push(entry);
    return entry;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.pending = null;
    this.depth = 0;
  }
}
