import { isEditorEvent, isSelectable, isTypingTarget, normaliseTarget, realTarget } from '../utils/dom';
import { promoteSplitText } from './selection';

export interface InspectorCallbacks {
  onHover(el: Element | null): void;
  onSelect(el: Element, e: MouseEvent): void;
  onDoubleClick(el: Element, e: MouseEvent): void;
  /** Return true when the key was handled. */
  onKey(e: KeyboardEvent, typing: boolean): boolean;
  onPassthrough(on: boolean): void;
  onViewportChange(): void;
  /** The element currently being edited inline: events inside it reach the page. */
  editingElement(): Element | null;
  onClickOutsideEditing(): void;
}

const BLOCKED_POINTER_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'auxclick',
  'touchstart',
  'touchend',
  'dragstart',
  'submit',
] as const;

/**
 * Intercepts page interactions while editing mode is active: hover inspection, click to
 * select, double-click to edit text. Holding Alt (⌥) lets events through to the website.
 * All listeners are registered in the capture phase on window and removed on `stop()`.
 */
export class Inspector {
  private passthrough = false;
  private raf = 0;
  private pendingHover: Element | null = null;
  private viewportRaf = 0;
  private listening = false;

  constructor(private readonly cb: InspectorCallbacks) {}

  start(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('pointermove', this.onPointerMove, { capture: true, passive: true });
    window.addEventListener('pointerleave', this.onPointerLeave, { capture: true, passive: true });
    for (const t of BLOCKED_POINTER_EVENTS) window.addEventListener(t, this.onBlocked, { capture: true });
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('scroll', this.onViewport, { capture: true, passive: true });
    window.addEventListener('resize', this.onViewport, { passive: true });
  }

  stop(): void {
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener('pointermove', this.onPointerMove, { capture: true });
    window.removeEventListener('pointerleave', this.onPointerLeave, { capture: true });
    for (const t of BLOCKED_POINTER_EVENTS) window.removeEventListener(t, this.onBlocked, { capture: true });
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('scroll', this.onViewport, { capture: true });
    window.removeEventListener('resize', this.onViewport);
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.viewportRaf);
    this.raf = 0;
    this.viewportRaf = 0;
    this.setPassthrough(false);
  }

  private targetOf(e: Event): Element | null {
    const t = realTarget(e);
    const el = t instanceof Element ? t : t instanceof Node ? t.parentElement : null;
    if (!el) return null;
    const n = promoteSplitText(normaliseTarget(el));
    return isSelectable(n) ? n : null;
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (e.altKey !== this.passthrough) this.setPassthrough(e.altKey);
    let next: Element | null = null;
    if (!this.passthrough && !isEditorEvent(e)) next = this.targetOf(e);
    this.pendingHover = next;
    if (!this.raf) {
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.cb.onHover(this.pendingHover);
      });
    }
  };

  private onPointerLeave = (): void => {
    this.pendingHover = null;
    this.cb.onHover(null);
  };

  private onBlocked = (e: Event): void => {
    if (isEditorEvent(e)) return;
    if (this.passthrough || (e instanceof MouseEvent && e.altKey)) return;

    const editing = this.cb.editingElement();
    const target = this.targetOf(e);
    if (editing) {
      const t = realTarget(e);
      if (t instanceof Node && editing.contains(t)) return; // caret placement, text selection
      if (e.type === 'pointerdown' || e.type === 'mousedown') this.cb.onClickOutsideEditing();
    }

    e.preventDefault();
    e.stopImmediatePropagation();

    if (!target || !(e instanceof MouseEvent)) return;
    if (e.type === 'click' && e.button === 0) this.cb.onSelect(target, e);
    else if (e.type === 'dblclick') this.cb.onDoubleClick(target, e);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Alt') this.setPassthrough(true);
    const typing = isTypingTarget(realTarget(e));
    if (this.cb.onKey(e, typing)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'Alt') this.setPassthrough(false);
  };

  private onBlur = (): void => this.setPassthrough(false);

  private onViewport = (): void => {
    if (this.viewportRaf) return;
    this.viewportRaf = requestAnimationFrame(() => {
      this.viewportRaf = 0;
      this.cb.onViewportChange();
    });
  };

  private setPassthrough(on: boolean): void {
    if (on === this.passthrough) return;
    this.passthrough = on;
    if (on) this.cb.onHover(null);
    this.cb.onPassthrough(on);
  }
}
