import { useRef } from 'react';
import { editor } from '../../engine/editor';
import { setDragLabel, useComputed, useDrag, useRect } from '../../hooks';
import { useEditor } from '../../store/editorStore';
import type { Side } from '../../utils/css';

const PADDING_FILL = 'rgba(16, 185, 129, 0.16)';
const MARGIN_FILL = 'rgba(249, 115, 22, 0.14)';
const GAP_FILL = 'rgba(236, 72, 153, 0.18)';
const HANDLE = '#10B981';
const GAP_HANDLE = '#EC4899';

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

function PaddingHandle({ el, side, x, y, vertical }: { el: Element; side: Side; x: number; y: number; vertical: boolean }) {
  const startRef = useRef({ value: 0, opposite: 0 });
  const onDown = useDrag(
    {
      onStart: () => {
        const cs = getComputedStyle(el);
        startRef.current = {
          value: parseFloat(cs.getPropertyValue(`padding-${side}`)) || 0,
          opposite: parseFloat(cs.getPropertyValue(`padding-${OPPOSITE[side]}`)) || 0,
        };
      },
      onMove: (dx, dy, e) => {
        const delta = side === 'top' ? dy : side === 'bottom' ? -dy : side === 'left' ? dx : -dx;
        const v = Math.max(0, Math.round(startRef.current.value + delta));
        const sides: Side[] = e.altKey ? ['top', 'right', 'bottom', 'left'] : e.shiftKey ? [side, OPPOSITE[side]] : [side];
        for (const s of sides) editor.setStyle(el, `padding-${s}`, `${v}px`);
        setDragLabel(e.clientX, e.clientY, `Padding ${sides.length === 4 ? 'all' : sides.join(' + ')}: ${v}`);
      },
    },
    'Padding',
  );
  return (
    <div
      onPointerDown={onDown}
      title={`Drag to change padding-${side} · Shift: both ${vertical ? 'vertical' : 'horizontal'} sides · Alt: all sides`}
      className="lf-interactive fixed rounded-full"
      style={{
        left: x - (vertical ? 8 : 2),
        top: y - (vertical ? 2 : 8),
        width: vertical ? 16 : 4,
        height: vertical ? 4 : 16,
        background: HANDLE,
        cursor: vertical ? 'ns-resize' : 'ew-resize',
        boxShadow: '0 0 0 1.5px white',
      }}
    />
  );
}

interface GapRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'column' | 'row';
}

function gapRegions(el: Element): GapRegion[] {
  const kids = Array.from(el.children).filter((c) => {
    const cs = getComputedStyle(c);
    return cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed';
  });
  if (kids.length < 2 || kids.length > 40) return [];
  const rects = kids.map((k) => k.getBoundingClientRect());
  const out: GapRegion[] = [];
  for (let i = 0; i < rects.length - 1; i++) {
    const a = rects[i]!;
    const b = rects[i + 1]!;
    const vOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const hOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (b.left >= a.right - 0.5 && vOverlap > 0) {
      out.push({ x: a.right, y: Math.max(a.top, b.top), w: b.left - a.right, h: vOverlap, axis: 'column' });
    } else if (a.left >= b.right - 0.5 && vOverlap > 0) {
      out.push({ x: b.right, y: Math.max(a.top, b.top), w: a.left - b.right, h: vOverlap, axis: 'column' });
    } else if (b.top >= a.bottom - 0.5 && hOverlap > 0) {
      out.push({ x: Math.max(a.left, b.left), y: a.bottom, w: hOverlap, h: b.top - a.bottom, axis: 'row' });
    }
  }
  return out;
}

function GapHandle({ el, region, cs }: { el: Element; region: GapRegion; cs: CSSStyleDeclaration }) {
  const startRef = useRef(0);
  const prop = region.axis === 'column' ? 'column-gap' : 'row-gap';
  const isGrid = cs.display.includes('grid');
  const onDown = useDrag(
    {
      onStart: () => {
        startRef.current = parseFloat(getComputedStyle(el).getPropertyValue(prop)) || 0;
      },
      onMove: (dx, dy, e) => {
        const v = Math.max(0, Math.round(startRef.current + (region.axis === 'column' ? dx : dy)));
        // Flex: change the gap of the main axis. Grid: Shift changes both gaps.
        if (isGrid && e.shiftKey) {
          editor.setStyle(el, 'row-gap', `${v}px`);
          editor.setStyle(el, 'column-gap', `${v}px`);
        } else editor.setStyle(el, prop, `${v}px`);
        setDragLabel(e.clientX, e.clientY, `Gap ${v}`);
      },
    },
    'Gap',
  );
  const value = Math.round(region.axis === 'column' ? region.w : region.h);
  const vertical = region.axis === 'row';
  return (
    <>
      <div className="pointer-events-none fixed" style={{ left: region.x, top: region.y, width: region.w, height: region.h, background: GAP_FILL }} />
      <div
        onPointerDown={onDown}
        title={`Drag to change ${prop}${isGrid ? ' · Shift: both gaps' : ''}`}
        className="lf-interactive fixed flex items-center justify-center"
        style={{
          left: region.x + region.w / 2 - (vertical ? 12 : 6),
          top: region.y + region.h / 2 - (vertical ? 6 : 12),
          width: vertical ? 24 : 12,
          height: vertical ? 12 : 24,
          cursor: vertical ? 'ns-resize' : 'ew-resize',
        }}
      >
        <span className="rounded-full" style={{ width: vertical ? 16 : 3, height: vertical ? 3 : 16, background: GAP_HANDLE, boxShadow: '0 0 0 1.5px white' }} />
      </div>
      {value >= 14 && (
        <span
          className="pointer-events-none fixed rounded bg-[#EC4899] px-1 font-mono text-[9.5px] leading-[13px] text-white"
          style={{ left: region.x + region.w / 2 + (vertical ? 14 : -8), top: region.y + region.h / 2 + (vertical ? -7 : 16) }}
        >
          {value}
        </span>
      )}
    </>
  );
}

/** Padding handles appear for containers and buttons (and anything in the layout tool). */
export function showsPaddingHandles(kind: string | null, tool: string, rect: DOMRect): boolean {
  if (kind === 'image' || !kind) return false;
  return (kind === 'container' || kind === 'button' || tool === 'layout') && rect.width > 40 && rect.height > 28;
}

/**
 * Direct manipulation layer for the selection: padding (green) and margin (orange)
 * visualisation, draggable padding handles and gap handles for flex/grid containers.
 */
export function SpacingHandles() {
  const el = useEditor((s) => s.selected);
  const kind = useEditor((s) => s.selectedKind);
  const tool = useEditor((s) => s.tool);
  const editing = useEditor((s) => s.editingText);
  const rect = useRect(el);
  const cs = useComputed(el);
  if (!el || !rect || !cs || editing || kind === 'image') return null;

  const pad = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  };
  const bw = {
    top: parseFloat(cs.borderTopWidth) || 0,
    right: parseFloat(cs.borderRightWidth) || 0,
    bottom: parseFloat(cs.borderBottomWidth) || 0,
    left: parseFloat(cs.borderLeftWidth) || 0,
  };
  const mar = {
    top: parseFloat(cs.marginTop) || 0,
    right: parseFloat(cs.marginRight) || 0,
    bottom: parseFloat(cs.marginBottom) || 0,
    left: parseFloat(cs.marginLeft) || 0,
  };
  const showMargins = tool === 'layout';
  const showHandles = showsPaddingHandles(kind, tool, rect);
  const showGaps = (cs.display.includes('flex') || cs.display.includes('grid')) && (tool === 'layout' || tool === 'select');

  // Inner (padding) box edges.
  const inner = {
    left: rect.left + bw.left,
    top: rect.top + bw.top,
    right: rect.right - bw.right,
    bottom: rect.bottom - bw.bottom,
  };
  const fill = (x: number, y: number, w: number, h: number, color: string, key: string) =>
    w > 0 && h > 0 ? <div key={key} className="pointer-events-none fixed" style={{ left: x, top: y, width: w, height: h, background: color }} /> : null;

  const cx = (inner.left + inner.right) / 2;
  const cy = (inner.top + inner.bottom) / 2;

  return (
    <>
      {showMargins && (
        <>
          {fill(rect.left - mar.left, rect.top - mar.top, rect.width + mar.left + mar.right, mar.top, MARGIN_FILL, 'mt')}
          {fill(rect.left - mar.left, rect.bottom, rect.width + mar.left + mar.right, mar.bottom, MARGIN_FILL, 'mb')}
          {fill(rect.left - mar.left, rect.top, mar.left, rect.height, MARGIN_FILL, 'ml')}
          {fill(rect.right, rect.top, mar.right, rect.height, MARGIN_FILL, 'mr')}
        </>
      )}
      {(showHandles || showMargins) && (
        <>
          {fill(inner.left, inner.top, inner.right - inner.left, pad.top, PADDING_FILL, 'pt')}
          {fill(inner.left, inner.bottom - pad.bottom, inner.right - inner.left, pad.bottom, PADDING_FILL, 'pb')}
          {fill(inner.left, inner.top + pad.top, pad.left, inner.bottom - inner.top - pad.top - pad.bottom, PADDING_FILL, 'pl')}
          {fill(inner.right - pad.right, inner.top + pad.top, pad.right, inner.bottom - inner.top - pad.top - pad.bottom, PADDING_FILL, 'pr')}
        </>
      )}
      {showGaps && gapRegions(el).map((r, i) => <GapHandle key={i} el={el} region={r} cs={cs} />)}
      {showHandles && (
        <>
          <PaddingHandle el={el} side="top" x={cx} y={inner.top + Math.max(pad.top / 2, 9)} vertical />
          <PaddingHandle el={el} side="bottom" x={cx} y={inner.bottom - Math.max(pad.bottom / 2, 9)} vertical />
          <PaddingHandle el={el} side="left" x={inner.left + Math.max(pad.left / 2, 9)} y={cy} vertical={false} />
          <PaddingHandle el={el} side="right" x={inner.right - Math.max(pad.right / 2, 9)} y={cy} vertical={false} />
        </>
      )}
    </>
  );
}
