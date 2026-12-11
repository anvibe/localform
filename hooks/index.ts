import { useCallback, useMemo, useRef } from 'react';
import { editor } from '../engine/editor';
import { readComputed } from '../engine/styleEngine';
import { editorStore, useEditor } from '../store/editorStore';

/** Bounding rect of an element, re-measured on scroll, resize, mutations and edits. */
export function useRect(el: Element | null): DOMRect | null {
  const frame = useEditor((s) => s.frame);
  return useMemo(() => (el && el.isConnected ? el.getBoundingClientRect() : null), [el, frame]);
}

export function useComputed(el: Element | null): CSSStyleDeclaration | null {
  const version = useEditor((s) => s.version);
  const frame = useEditor((s) => s.frame);
  return useMemo(() => (el ? getComputedStyle(el) : null), [el, version, frame]);
}

export interface PropBinding {
  value: string;
  changed: boolean;
  /** Apply a value. Returns false if the value is invalid CSS. */
  set: (v: string | null) => boolean;
  reset: () => void;
  begin: () => void;
  commit: () => void;
}

/** Binds a control to a CSS property of an element through the editor (history + tracking). */
export function useProp(el: Element, prop: string): PropBinding {
  const version = useEditor((s) => s.version);
  const value = useMemo(() => readComputed(el, prop), [el, prop, version]);
  const changed = useMemo(() => editor.isChanged(el, prop), [el, prop, version]);
  const set = useCallback((v: string | null) => editor.setStyle(el, prop, v), [el, prop]);
  const reset = useCallback(() => editor.resetProperty(el, prop), [el, prop]);
  return { value, changed, set, reset, begin: () => editor.begin(), commit: () => editor.commit() };
}

export interface DragHandlers {
  onStart?: (e: PointerEvent) => void;
  onMove: (dx: number, dy: number, e: PointerEvent) => void;
  onEnd?: (e: PointerEvent) => void;
}

/**
 * Pointer drag helper. A complete drag is wrapped in one history transaction so it can be
 * undone in a single step.
 */
export function useDrag(handlers: DragHandlers, label = 'Drag') {
  const ref = useRef(handlers);
  ref.current = handlers;
  return useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const target = e.currentTarget as HTMLElement;
      const startX = e.clientX;
      const startY = e.clientY;
      target.setPointerCapture(e.pointerId);
      editor.begin(label);
      ref.current.onStart?.(e.nativeEvent);
      const move = (ev: PointerEvent) => ref.current.onMove(ev.clientX - startX, ev.clientY - startY, ev);
      const up = (ev: PointerEvent) => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', up);
        target.removeEventListener('pointercancel', up);
        ref.current.onEnd?.(ev);
        editor.commit();
        editorStore.setState({ dragLabel: null });
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', up);
      target.addEventListener('pointercancel', up);
    },
    [label],
  );
}

export function setDragLabel(x: number, y: number, text: string): void {
  editorStore.setState({ dragLabel: { x, y, text } });
}
