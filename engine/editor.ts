import { editorStore, showToast, dismissToast } from '../store/editorStore';
import type { ChangeKind, ExportInput, HistoryOp, SavedSession, Tool } from '../types';
import { exportAiPrompt } from '../exporters/aiPrompt';
import { exportCss } from '../exporters/css';
import { buildJson, exportJson } from '../exporters/json';
import { bridgeAvailable, bridgeStatus, syncToBridge } from './bridge';
import { copyText, downloadText } from '../utils/clipboard';
import { isEditorEvent, isEditorNode, isSensitiveField } from '../utils/dom';
import { clearSession, loadPrefs, loadSession, savePrefs, saveSession } from '../utils/storage';
import { describeElement, resolveDescriptor } from './elementLocator';
import { History } from './history';
import { Inspector } from './inspector';
import { ChangeSet } from './mutationTracker';
import { ancestors, detectKind, firstVisibleChild, isFlexOrGrid, visibleSibling } from './selection';
import { invalidateRuleCache, readComputed } from './styleEngine';
import {
  applySnapshot,
  beginInlineEdit,
  canEditText,
  decodeSnapshot,
  encodeSnapshot,
  snapshotDisplay,
  snapshotText,
  setPrimaryText,
  type InlineEditSession,
} from './textEngine';
import type { ElementDescriptor } from '../types';

export const TABS = {
  text: ['main', 'box', 'style'],
  button: ['main', 'box', 'style'],
  image: ['main', 'box', 'style'],
  container: ['layout', 'size', 'style'],
} as const;

function defaultTab(kind: keyof typeof TABS, tool: Tool): string {
  if (tool === 'appearance') return 'style';
  if (tool === 'layout') return kind === 'container' ? 'layout' : 'box';
  return TABS[kind][0];
}

/**
 * The editor controller. Owns the change set, history, page interception and persistence,
 * and exposes the actions the UI calls. UI state lives in the zustand store.
 */
export class Editor {
  readonly changes = new ChangeSet();
  readonly history = new History();
  private inspector: Inspector;
  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private mutationTimer: ReturnType<typeof setTimeout> | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private textSession: InlineEditSession | null = null;
  private selectedDescriptor: ElementDescriptor | null = null;
  private uiRoot: Node | null = null;
  private sessionChecked = false;
  /** True once the user changed something on this page load (prevents wiping bridge data on load). */
  private dirty = false;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private pollTimer: ReturnType<typeof setInterval> | undefined;
  private appliedNotified = false;
  private restoring = false;
  onActiveChange: ((active: boolean) => void) | null = null;

  constructor() {
    this.inspector = new Inspector({
      onHover: (el) => {
        if (editorStore.getState().hovered !== el) editorStore.setState({ hovered: el });
      },
      onSelect: (el) => this.handleClick(el),
      onDoubleClick: (el) => {
        this.select(el);
        this.startTextEdit(el);
      },
      onKey: (e, typing) => this.handleKey(e, typing),
      onPassthrough: (on) => editorStore.setState({ passthrough: on }),
      onViewportChange: () => this.bumpFrame(),
      editingElement: () => this.textSession?.el ?? null,
      onClickOutsideEditing: () => this.finishTextEdit(true),
    });
    this.changes.subscribe(() => {
      this.syncCounts();
      this.scheduleSave();
      this.scheduleSync();
    });
  }

  /* --------------------------------- Lifecycle -------------------------------- */

  setUiRoot(root: Node | null): void {
    this.uiRoot = root;
  }

  get isActive(): boolean {
    return editorStore.getState().active;
  }

  async activate(): Promise<void> {
    if (this.isActive) return;
    editorStore.setState({ active: true, tool: 'select', passthrough: false });
    this.inspector.start();
    this.observe();
    this.syncCounts();
    this.onActiveChange?.(true);
    const prefs = await loadPrefs();
    editorStore.setState({ toolbarOffset: prefs.toolbarOffset });
    if (!prefs.onboarded) {
      showToast({
        message: 'Click anything to edit it · double-click text to rewrite · hold ⌥ to use the page · Esc to deselect',
        sticky: true,
        action: { label: 'Got it', run: () => dismissToast() },
      });
      void loadPrefs().then((p) => savePrefs({ ...p, onboarded: true }));
    }
    void this.offerSessionRestore();
    this.startBridge();
  }

  deactivate(): void {
    if (!this.isActive) return;
    this.finishTextEdit(true);
    if (this.history.inTransaction) this.commit();
    this.inspector.stop();
    this.mutationObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.mutationObserver = null;
    this.resizeObserver = null;
    clearTimeout(this.mutationTimer);
    dismissToast();
    editorStore.setState({
      active: false,
      hovered: null,
      selected: null,
      selectedKind: null,
      editingText: null,
      popoverOpen: false,
      panel: 'none',
      passthrough: false,
      dragLabel: null,
    });
    this.flushSave();
    this.flushSync();
    clearInterval(this.pollTimer);
    this.onActiveChange?.(false);
  }

  toggle(): Promise<void> | void {
    return this.isActive ? this.deactivate() : this.activate();
  }

  private observe(): void {
    this.mutationObserver = new MutationObserver((records) => {
      if (records.every((r) => isEditorNode(r.target))) return;
      clearTimeout(this.mutationTimer);
      this.mutationTimer = setTimeout(() => this.onDomMutated(records.some((r) => r.target.nodeName === 'HEAD' || r.target instanceof HTMLStyleElement)), 120);
    });
    this.mutationObserver.observe(document.documentElement, { childList: true, subtree: true });
    this.resizeObserver = new ResizeObserver(() => this.bumpFrame());
  }

  private onDomMutated(stylesChanged: boolean): void {
    if (stylesChanged) invalidateRuleCache();
    this.changes.reconcile();
    const { selected, hovered } = editorStore.getState();
    if (hovered && !hovered.isConnected) editorStore.setState({ hovered: null });
    if (selected && !selected.isConnected) {
      if (this.textSession && !this.textSession.el.isConnected) this.textSession = null;
      const replacement = this.selectedDescriptor ? resolveDescriptor(this.selectedDescriptor) : null;
      if (replacement) this.select(replacement, { keepTab: true });
      else this.deselect();
    }
    this.bumpFrame();
  }

  bumpFrame(): void {
    editorStore.setState((s) => ({ frame: s.frame + 1 }));
  }

  private syncCounts(): void {
    editorStore.setState((s) => ({
      version: s.version + 1,
      frame: s.frame + 1,
      changeCount: this.changes.size,
      elementCount: this.changes.elementCount,
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
    }));
  }

  /* --------------------------------- Selection -------------------------------- */

  setTool(tool: Tool): void {
    const { selectedKind } = editorStore.getState();
    editorStore.setState({ tool, ...(selectedKind ? { popoverTab: defaultTab(selectedKind, tool), popoverOpen: true } : {}) });
    const sel = editorStore.getState().selected;
    if (tool === 'text' && sel) this.startTextEdit(sel);
  }

  private handleClick(el: Element): void {
    if (editorStore.getState().panel !== 'none') editorStore.setState({ panel: 'none' });
    this.select(el);
    if (editorStore.getState().tool === 'text') this.startTextEdit(el);
  }

  select(el: Element, opts: { keepTab?: boolean } = {}): void {
    const state = editorStore.getState();
    if (state.selected === el && state.popoverOpen) return;
    if (this.textSession && this.textSession.el !== el) this.finishTextEdit(true);
    const kind = detectKind(el);
    this.resizeObserver?.disconnect();
    this.resizeObserver?.observe(el);
    this.selectedDescriptor = describeElement(el);
    editorStore.setState({
      selected: el,
      selectedKind: kind,
      popoverOpen: true,
      popoverTab: opts.keepTab && state.selectedKind === kind ? state.popoverTab : defaultTab(kind, state.tool),
    });
  }

  deselect(): void {
    this.finishTextEdit(true);
    this.resizeObserver?.disconnect();
    this.selectedDescriptor = null;
    editorStore.setState({ selected: null, selectedKind: null, popoverOpen: false, editingText: null });
  }

  selectParent(): void {
    const sel = editorStore.getState().selected;
    const parent = sel ? ancestors(sel, 1)[0] : null;
    if (parent && parent !== document.body.parentElement) this.select(parent);
  }

  selectChild(): void {
    const sel = editorStore.getState().selected;
    const child = sel ? firstVisibleChild(sel) : null;
    if (child) this.select(child);
  }

  selectSibling(dir: 1 | -1): void {
    const sel = editorStore.getState().selected;
    const sib = sel ? visibleSibling(sel, dir) : null;
    if (sib) this.select(sib);
  }

  private handleKey(e: KeyboardEvent, typing: boolean): boolean {
    if (typing || this.textSession) return false;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'z') {
      if (e.shiftKey) this.redo();
      else this.undo();
      return true;
    }
    if (mod && key === 'y') {
      this.redo();
      return true;
    }
    if (mod || e.altKey) return false;

    const state = editorStore.getState();
    const inEditor = isEditorEvent(e);
    if (e.key === 'Escape') {
      if (state.panel !== 'none') editorStore.setState({ panel: 'none' });
      else if (state.selected) this.deselect();
      else return false;
      return true;
    }
    if (inEditor && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) return false;
    if (state.selected) {
      if (e.key === 'Enter') {
        if (e.shiftKey) this.selectParent();
        else this.selectChild();
        return true;
      }
      if (e.key === 'Tab') {
        this.selectSibling(e.shiftKey ? -1 : 1);
        return true;
      }
    }
    const tools: Record<string, Tool> = { v: 'select', t: 'text', l: 'layout', a: 'appearance' };
    if (!e.shiftKey && tools[key]) {
      this.setTool(tools[key]);
      return true;
    }
    return false;
  }

  /* ---------------------------------- Changes --------------------------------- */

  begin(label = 'Edit'): void {
    this.history.begin(label);
  }

  commit(): void {
    this.history.commit();
    this.syncCounts();
  }

  private apply(el: Element, kind: ChangeKind, prop: string, value: string | null, opts: { temporary?: boolean; label?: string } = {}): boolean {
    this.track(el);
    this.dirty = true;
    const before = this.changes.get(el, kind, prop);
    const ok = this.changes.set(el, kind, prop, value, opts);
    if (!ok) return false;
    const after = this.changes.get(el, kind, prop);
    this.history.record(
      { elementKey: this.changes.keyFor(el), kind, property: prop, before, after, temporary: opts.temporary },
      opts.label,
    );
    this.syncCounts();
    return true;
  }

  /** Sets a CSS property. Pass '' or null to remove the override. Returns false if invalid. */
  setStyle(el: Element, prop: string, value: string | null): boolean {
    if (value === '' || value === null) return this.apply(el, 'style', prop, null);
    return this.apply(el, 'style', prop, value);
  }

  setStyles(el: Element, styles: Record<string, string | null>, label = 'Edit'): void {
    this.begin(label);
    for (const [prop, value] of Object.entries(styles)) this.setStyle(el, prop, value);
    this.commit();
  }

  /** Current value to display: the override if any, else the computed value. */
  read(el: Element, prop: string): string {
    return readComputed(el, prop);
  }

  isChanged(el: Element, prop: string, kind: ChangeKind = 'style'): boolean {
    return this.changes.get(el, kind, prop) !== null;
  }

  resetProperty(el: Element, prop: string, kind: ChangeKind = 'style'): void {
    this.apply(el, kind, prop, null, { label: 'Reset property' });
  }

  resetElement(el: Element): void {
    const key = this.changes.keyFor(el);
    const group = this.changes.grouped().find((g) => g.key === key);
    if (!group) return;
    this.begin('Reset element');
    for (const c of group.changes) this.apply(el, c.kind, c.property, null);
    this.commit();
  }

  removeChange(elementKey: string, kind: ChangeKind, prop: string): void {
    const el = this.changes.elementFor(elementKey);
    if (el) this.apply(el, kind, prop, null, { label: 'Remove change' });
  }

  resetAll(): void {
    const groups = this.changes.grouped();
    this.begin('Reset all');
    for (const g of groups) {
      const el = this.changes.elementFor(g.key);
      if (!el) continue;
      for (const c of g.changes) this.apply(el, c.kind, c.property, null);
    }
    this.commit();
  }

  clearAll(): void {
    this.resetAll();
    void clearSession(location.href);
    showToast({ message: 'All changes cleared', tone: 'info' });
  }

  private applyOps(ops: HistoryOp[], which: 'before' | 'after'): void {
    this.dirty = true;
    const list = which === 'before' ? [...ops].reverse() : ops;
    for (const op of list) {
      const el = this.changes.elementFor(op.elementKey) ?? this.findByKey(op.elementKey);
      if (!el) continue;
      this.changes.set(el, op.kind, op.property, op[which], { temporary: op.temporary });
    }
    this.syncCounts();
  }

  /** Elements whose records were dropped (all changes removed) are still keyed in the WeakMap. */
  private findByKey(key: string): Element | null {
    const { selected } = editorStore.getState();
    if (selected && this.changes.keyFor(selected) === key) return selected;
    return this.keyedElements.get(key)?.deref() ?? null;
  }

  private keyedElements = new Map<string, WeakRef<Element>>();

  /** Remember elements touched by history so undo works after their record was removed. */
  private track(el: Element): void {
    this.keyedElements.set(this.changes.keyFor(el), new WeakRef(el));
  }

  undo(): void {
    if (this.textSession) return;
    const entry = this.history.undo();
    if (entry) this.applyOps(entry.ops, 'before');
    else showToast({ message: 'Nothing to undo' }, 1200);
  }

  redo(): void {
    if (this.textSession) return;
    const entry = this.history.redo();
    if (entry) this.applyOps(entry.ops, 'after');
    else showToast({ message: 'Nothing to redo' }, 1200);
  }

  /* ------------------------------------ Text ---------------------------------- */

  startTextEdit(el: Element): void {
    if (!(el instanceof HTMLElement) || isSensitiveField(el)) return;
    if (this.textSession?.el === el) return;
    this.finishTextEdit(true);
    const check = canEditText(el);
    if (!check.ok) {
      showToast({ message: check.reason, tone: 'warning' }, 3200);
      return;
    }
    this.track(el);
    this.textSession = beginInlineEdit(el, (commit) => this.finishTextEdit(commit));
    editorStore.setState({ editingText: el, hovered: null });
  }

  finishTextEdit(commit: boolean): void {
    const session = this.textSession;
    if (!session) return;
    this.textSession = null;
    editorStore.setState({ editingText: null });
    // Restore the DOM to its pre-edit state first so the change set records the true original.
    const after = session.finish(commit);
    if (!after) {
      this.bumpFrame();
      return;
    }
    const el = session.el;
    if (this.changes.get(el, 'text', 'text') === null) {
      // Put the original back so the change set records it as the original value.
      applySnapshot(el, session.before);
    }
    this.apply(el, 'text', 'text', encodeSnapshot(after), { label: 'Edit text' });
  }

  /** Replaces the visible text of an element from the popover (buttons, links). */
  setText(el: Element, text: string): void {
    const before = snapshotText(el);
    setPrimaryText(el, text);
    const after = snapshotText(el);
    if (this.changes.get(el, 'text', 'text') === null) applySnapshot(el, before);
    this.apply(el, 'text', 'text', encodeSnapshot(after), { label: 'Edit text' });
  }

  /* ----------------------------------- Images --------------------------------- */

  replaceImage(el: Element, src: string, temporary: boolean): void {
    if (!(el instanceof HTMLImageElement)) return;
    this.track(el);
    this.begin('Replace image');
    this.apply(el, 'attr', 'src', src, { temporary });
    if (el.hasAttribute('srcset') && el.getAttribute('srcset') !== '') this.apply(el, 'attr', 'srcset', '');
    this.commit();
  }

  replaceAttr(el: Element, name: string, value: string): void {
    if (/^on/i.test(name)) return;
    this.apply(el, 'attr', name, value, { label: 'Edit attribute' });
  }

  /* ---------------------------------- Reorder --------------------------------- */

  reorderInfo(el: Element): { ok: boolean; reason?: string; index: number; count: number } {
    const parent = el.parentElement;
    if (!parent || !isFlexOrGrid(parent)) {
      return { ok: false, reason: 'Reordering works inside flex or grid containers only.', index: 0, count: 0 };
    }
    const items = this.orderedSiblings(parent);
    return { ok: items.length > 1, reason: items.length > 1 ? undefined : 'No siblings to reorder with.', index: items.indexOf(el), count: items.length };
  }

  private orderedSiblings(parent: Element): Element[] {
    const kids = Array.from(parent.children).filter((c) => {
      if (isEditorNode(c)) return false;
      const cs = getComputedStyle(c);
      return cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed';
    });
    return kids
      .map((el, i) => ({ el, i, order: parseInt(getComputedStyle(el).order, 10) || 0 }))
      .sort((a, b) => a.order - b.order || a.i - b.i)
      .map((x) => x.el);
  }

  /** Moves an element earlier/later using the CSS `order` property (the DOM is untouched). */
  reorder(el: Element, dir: -1 | 1): void {
    const parent = el.parentElement;
    if (!parent || !isFlexOrGrid(parent)) return;
    const items = this.orderedSiblings(parent);
    const i = items.indexOf(el);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j]!, items[i]!];
    this.begin('Reorder');
    items.forEach((item, idx) => {
      this.track(item);
      const current = parseInt(getComputedStyle(item).order, 10) || 0;
      if (current !== idx) this.setStyle(item, 'order', String(idx));
    });
    this.commit();
  }

  /* ---------------------------------- Export ---------------------------------- */

  exportInput(): ExportInput {
    return {
      url: location.href,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      generatedAt: new Date(),
      elements: this.changes.grouped(),
    };
  }

  private async copy(text: string, what: string): Promise<void> {
    const ok = await copyText(text, this.uiRoot ?? undefined);
    showToast(ok ? { message: `${what} copied to clipboard`, tone: 'success' } : { message: 'Could not access the clipboard', tone: 'warning' });
  }

  copyForAI(): Promise<void> {
    return this.copy(exportAiPrompt(this.exportInput()), 'AI prompt');
  }

  copyCss(): Promise<void> {
    return this.copy(exportCss(this.exportInput()), 'CSS');
  }

  copyJson(): Promise<void> {
    return this.copy(exportJson(this.exportInput()), 'JSON');
  }

  downloadJson(): void {
    const host = location.host.replace(/[^a-z0-9.-]/gi, '_');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadText(`localform-${host}-${stamp}.json`, exportJson(this.exportInput()), this.uiRoot ?? document.documentElement);
    showToast({ message: 'JSON downloaded', tone: 'success' });
  }

  /* ---------------------------------- Session --------------------------------- */

  private scheduleSave(): void {
    if (this.restoring) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushSave(), 400);
  }

  private flushSave(): void {
    clearTimeout(this.saveTimer);
    if (!this.sessionChecked) return; // never overwrite a saved session before offering to restore it
    const session: SavedSession = {
      url: location.href,
      savedAt: Date.now(),
      changes: this.changes
        .grouped()
        .flatMap((g) =>
          g.changes
            .filter((c) => !c.temporary)
            .map((c) => ({ descriptor: g.descriptor, kind: c.kind, property: c.property, original: c.displayOriginal, value: c.value })),
        ),
    };
    void saveSession(session);
  }

  private async offerSessionRestore(): Promise<void> {
    if (this.sessionChecked) return;
    const saved = await loadSession(location.href);
    this.sessionChecked = true;
    if (!saved || saved.changes.length === 0 || this.changes.size > 0) {
      this.flushSave();
      return;
    }
    const n = saved.changes.length;
    showToast({
      message: `Restore ${n} change${n === 1 ? '' : 's'} from your last session?`,
      sticky: true,
      action: { label: 'Restore', run: () => this.restoreSession(saved) },
      secondary: {
        label: 'Discard',
        run: () => {
          dismissToast();
          void clearSession(location.href);
        },
      },
    });
  }

  restoreSession(saved: SavedSession): void {
    let applied = 0;
    let skipped = 0;
    this.restoring = true;
    this.begin('Restore session');
    for (const c of saved.changes) {
      const el = resolveDescriptor(c.descriptor);
      if (!el) {
        skipped++;
        continue;
      }
      // Skip stale text changes: the source text changed since the session was saved.
      if (c.kind === 'text') {
        const current = snapshotDisplay(encodeSnapshot(snapshotText(el)));
        if (current !== c.original && current !== snapshotDisplay(c.value)) {
          skipped++;
          continue;
        }
        if (decodeSnapshot(c.value).t.length !== snapshotText(el).t.length) {
          skipped++;
          continue;
        }
      }
      this.track(el);
      if (this.apply(el, c.kind, c.property, c.value)) applied++;
      else skipped++;
    }
    this.commit();
    this.restoring = false;
    this.flushSave();
    showToast({
      message: skipped ? `Restored ${applied} changes · ${skipped} skipped (elements not found)` : `Restored ${applied} changes`,
      tone: skipped ? 'warning' : 'success',
    }, 3200);
  }

  /* ------------------------------ AI agent bridge ---------------------------- */

  /**
   * Changes are pushed automatically to the local bridge (localform-mcp, packages/mcp) so Claude Code
   * can read them over MCP. The bridge is optional: when it is not running nothing breaks.
   */
  private startBridge(): void {
    if (!bridgeAvailable()) {
      editorStore.setState({ bridge: 'unavailable' });
      return;
    }
    void this.pollBridge();
    clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => void this.pollBridge(), 4000);
  }

  private async pollBridge(): Promise<void> {
    const res = await bridgeStatus(location.href);
    editorStore.setState({ bridge: res.connected ? 'connected' : 'offline' });
    if (res.status === 'applied' && this.changes.size > 0 && !this.appliedNotified) {
      this.appliedNotified = true;
      showToast({
        message: 'Your AI agent applied these changes to your code.',
        tone: 'success',
        sticky: true,
        action: {
          label: 'Clear preview',
          run: () => {
            this.resetAll();
            void clearSession(location.href);
          },
        },
        secondary: { label: 'Keep', run: () => dismissToast() },
      });
    }
  }

  private scheduleSync(): void {
    if (!this.dirty || !bridgeAvailable()) return;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.flushSync(), 500);
  }

  private flushSync(): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = undefined;
    if (!this.dirty || !bridgeAvailable()) return;
    const input = this.exportInput();
    this.appliedNotified = false;
    void syncToBridge({
      url: input.url,
      title: document.title,
      viewport: input.viewport,
      changeCount: this.changes.size,
      elementCount: this.changes.elementCount,
      prompt: exportAiPrompt(input),
      json: buildJson(input),
    }).then((connected) => editorStore.setState({ bridge: connected ? 'connected' : 'offline' }));
  }

  /* ---------------------------------- Prefs ----------------------------------- */

  async setToolbarOffset(offset: { x: number; y: number } | null): Promise<void> {
    editorStore.setState({ toolbarOffset: offset });
    const prefs = await loadPrefs();
    await savePrefs({ ...prefs, toolbarOffset: offset });
  }
}

export const editor = new Editor();
