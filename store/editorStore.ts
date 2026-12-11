import { createStore, useStore } from 'zustand';
import type { ElementKind, Tool } from '../types';

export type Panel = 'none' | 'changes' | 'export';

export interface Toast {
  id: number;
  message: string;
  tone?: 'info' | 'success' | 'warning';
  action?: { label: string; run: () => void };
  secondary?: { label: string; run: () => void };
  sticky?: boolean;
}

export interface EditorState {
  active: boolean;
  tool: Tool;
  hovered: Element | null;
  selected: Element | null;
  selectedKind: ElementKind | null;
  editingText: Element | null;
  /** True while the pass-through modifier (Alt) is held. */
  passthrough: boolean;
  popoverOpen: boolean;
  popoverTab: string;
  panel: Panel;
  /** Incremented whenever changes are applied, so controls re-read computed values. */
  version: number;
  /** Incremented on scroll/resize/mutation so overlays re-measure. */
  frame: number;
  canUndo: boolean;
  canRedo: boolean;
  changeCount: number;
  elementCount: number;
  toast: Toast | null;
  toolbarOffset: { x: number; y: number } | null;
  /** Live value shown while dragging a handle. */
  dragLabel: { x: number; y: number; text: string } | null;
  /** Connection to the local AI agent bridge (localform-mcp). */
  bridge: 'unavailable' | 'unknown' | 'connected' | 'offline';
}

export const initialState: EditorState = {
  active: false,
  tool: 'select',
  hovered: null,
  selected: null,
  selectedKind: null,
  editingText: null,
  passthrough: false,
  popoverOpen: false,
  popoverTab: '',
  panel: 'none',
  version: 0,
  frame: 0,
  canUndo: false,
  canRedo: false,
  changeCount: 0,
  elementCount: 0,
  toast: null,
  toolbarOffset: null,
  dragLabel: null,
  bridge: 'unknown',
};

export const editorStore = createStore<EditorState>()(() => ({ ...initialState }));

export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useStore(editorStore, selector);
}

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(t: Omit<Toast, 'id'>, ms = 2400): void {
  clearTimeout(toastTimer);
  const toast = { ...t, id: ++toastId };
  editorStore.setState({ toast });
  if (!t.sticky) {
    toastTimer = setTimeout(() => {
      if (editorStore.getState().toast?.id === toast.id) editorStore.setState({ toast: null });
    }, ms);
  }
}

export function dismissToast(): void {
  clearTimeout(toastTimer);
  editorStore.setState({ toast: null });
}
