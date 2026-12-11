import { useRef } from 'react';
import { editor } from '../../engine/editor';
import { isMeaningfulClass } from '../../engine/elementLocator';
import { setDragLabel, useDrag, useRect } from '../../hooks';
import { editorStore, useEditor } from '../../store/editorStore';
import { roundTo } from '../../utils/css';

const ACCENT = '#8B5CF6';

function elementLabel(el: Element, rect: DOMRect): string {
  const tag = el.tagName.toUpperCase();
  const id = el.id && el.id.length < 24 ? `#${el.id}` : '';
  const cls = !id ? Array.from(el.classList).find(isMeaningfulClass) : undefined;
  return `${tag}${id}${cls ? `.${cls}` : ''} · ${Math.round(rect.width)} × ${Math.round(rect.height)}`;
}

function Label({ rect, text, muted }: { rect: DOMRect; text: string; muted?: boolean }) {
  const above = rect.top > 24;
  return (
    <div
      className="absolute whitespace-nowrap rounded-[4px] px-1.5 py-[2px] font-mono text-[10.5px] leading-[14px] text-white"
      style={{
        left: Math.max(4, Math.min(rect.left, window.innerWidth - 220)),
        top: above ? rect.top - 20 : Math.min(rect.bottom + 4, window.innerHeight - 22),
        background: muted ? 'rgba(139,92,246,0.85)' : ACCENT,
      }}
    >
      {text}
    </div>
  );
}

/** Thin outline + label following the hovered element. Never intercepts pointer events. */
export function HoverOverlay() {
  const hovered = useEditor((s) => s.hovered);
  const selected = useEditor((s) => s.selected);
  const editing = useEditor((s) => s.editingText);
  const rect = useRect(hovered);
  if (!hovered || !rect || hovered === selected || editing) return null;
  return (
    <>
      <div
        className="pointer-events-none fixed"
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, outline: `1px solid ${ACCENT}`, outlineOffset: 0 }}
      />
      <Label rect={rect} text={elementLabel(hovered, rect)} muted />
    </>
  );
}

type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

function ResizeHandle({ el, handle, rect }: { el: Element; handle: Handle; rect: DOMRect }) {
  const isImage = el instanceof HTMLImageElement || el instanceof SVGSVGElement || el instanceof HTMLVideoElement;
  const startRef = useRef({ w: 0, h: 0, ratio: 1, pctW: false, pctH: false, parentW: 0, parentH: 0 });

  const onDown = useDrag(
    {
      onStart: () => {
        const cs = getComputedStyle(el);
        const parent = el.parentElement;
        const inlineW = (el as HTMLElement).style?.width ?? '';
        const inlineH = (el as HTMLElement).style?.height ?? '';
        startRef.current = {
          w: parseFloat(cs.width) || rect.width,
          h: parseFloat(cs.height) || rect.height,
          ratio: rect.height > 0 ? rect.width / rect.height : 1,
          pctW: inlineW.endsWith('%'),
          pctH: inlineH.endsWith('%'),
          parentW: parent ? parent.clientWidth : window.innerWidth,
          parentH: parent ? parent.clientHeight : window.innerHeight,
        };
      },
      onMove: (dx, dy, e) => {
        const start = startRef.current;
        const horiz = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
        const vert = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;
        let w = Math.max(0, start.w + dx * horiz);
        let h = Math.max(0, start.h + dy * vert);
        const lock = horiz !== 0 && vert !== 0 && (isImage ? !e.shiftKey : e.shiftKey);
        if (lock) h = w / start.ratio;
        const styles: Record<string, string> = {};
        const fmt = (v: number, pct: boolean, parent: number) => (pct && parent > 0 ? `${roundTo((v / parent) * 100, 1)}%` : `${Math.round(v)}px`);
        if (horiz !== 0) styles.width = fmt(w, start.pctW, start.parentW);
        if (vert !== 0 || lock) styles.height = fmt(h, start.pctH, start.parentH);
        for (const [p, v] of Object.entries(styles)) editor.setStyle(el, p, v);
        w = Math.round(w);
        h = Math.round(h);
        setDragLabel(e.clientX, e.clientY, `${horiz ? w : Math.round(start.w)} × ${vert || lock ? h : Math.round(start.h)}`);
      },
    },
    'Resize',
  );

  const x = handle.includes('e') ? rect.right : handle.includes('w') ? rect.left : rect.left + rect.width / 2;
  const y = handle.includes('s') ? rect.bottom : handle.includes('n') ? rect.top : rect.top + rect.height / 2;
  const corner = handle.length === 2;
  const cursor = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' }[handle];
  const sizeW = corner ? 8 : handle === 'n' || handle === 's' ? 16 : 6;
  const sizeH = corner ? 8 : handle === 'n' || handle === 's' ? 6 : 16;

  return (
    <div
      onPointerDown={onDown}
      onDoubleClick={() => {
        editor.begin('Reset size');
        if (handle !== 'n' && handle !== 's') editor.resetProperty(el, 'width');
        if (handle !== 'e' && handle !== 'w') editor.resetProperty(el, 'height');
        editor.commit();
      }}
      title="Drag to resize · Shift locks ratio · double-click resets"
      className="lf-interactive fixed rounded-[2px] border-[1.5px] bg-white"
      style={{ left: x - sizeW / 2, top: y - sizeH / 2, width: sizeW, height: sizeH, borderColor: ACCENT, cursor }}
    />
  );
}

/** Outline, label and resize handles for the selected element. */
export function SelectionOverlay() {
  const selected = useEditor((s) => s.selected);
  const editing = useEditor((s) => s.editingText);
  const kind = useEditor((s) => s.selectedKind);
  const rect = useRect(selected);
  if (!selected || !rect) return null;
  const isEditing = editing === selected;
  const big = rect.width > 24 && rect.height > 24;
  // Padding handles sit at least 9px inside the edges, so edge resize handles never overlap them.
  const showEdges = big && rect.width > 48 && rect.height > 40;
  const handles: Handle[] = showEdges ? ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'] : ['nw', 'ne', 'sw', 'se'];
  return (
    <>
      <div
        className="pointer-events-none fixed"
        style={{
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          outline: `${isEditing ? 1 : 1.5}px ${isEditing ? 'dashed' : 'solid'} ${ACCENT}`,
        }}
      />
      <Label rect={rect} text={isEditing ? 'Editing text' : elementLabel(selected, rect)} />
      {!isEditing && kind && handles.map((h) => <ResizeHandle key={h} el={selected} handle={h} rect={rect} />)}
    </>
  );
}

export function DragLabel() {
  const label = useEditor((s) => s.dragLabel);
  if (!label) return null;
  return (
    <div
      className="pointer-events-none fixed rounded-[4px] bg-lf-bg px-1.5 py-0.5 font-mono text-[10.5px] text-white shadow-lg ring-1 ring-lf-border"
      style={{ left: label.x + 14, top: label.y + 14 }}
    >
      {label.text}
    </div>
  );
}

export function clearHover(): void {
  editorStore.setState({ hovered: null });
}
