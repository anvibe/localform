import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
import { Box, ChevronRight, Image as ImageIcon, MousePointerClick, RotateCcw, Type, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { editor, TABS } from '../../engine/editor';
import { ancestors, KIND_LABEL, shortName } from '../../engine/selection';
import { editorStore, useEditor } from '../../store/editorStore';
import type { ElementKind } from '../../types';
import { AppearanceControls } from '../AppearanceControls/AppearanceControls';
import { ImageControls } from '../ImageControls/ImageControls';
import { LayoutControls } from '../LayoutControls/LayoutControls';
import { BoxControls, ContainerSizeControls } from '../LayoutControls/SizeControls';
import { TypographyControls } from '../TypographyControls/TypographyControls';
import { ButtonControls } from './ButtonControls';

const KIND_ICON: Record<ElementKind, ReactNode> = {
  text: <Type size={13} />,
  button: <MousePointerClick size={13} />,
  image: <ImageIcon size={13} />,
  container: <Box size={13} />,
};

const TAB_LABEL: Record<ElementKind, Record<string, string>> = {
  text: { main: 'Type', box: 'Box', style: 'Style' },
  button: { main: 'Button', box: 'Box', style: 'Style' },
  image: { main: 'Image', box: 'Box', style: 'Style' },
  container: { layout: 'Layout', size: 'Size', style: 'Style' },
};

function Breadcrumb({ el }: { el: Element }) {
  const chain = ancestors(el, 3).reverse();
  return (
    <div className="flex min-w-0 items-center gap-0.5 overflow-hidden px-3 pb-2 text-[11px] text-lf-muted">
      {chain.map((a, i) => (
        <span key={i} className="flex min-w-0 shrink items-center gap-0.5">
          <button
            onClick={() => editor.select(a)}
            onMouseEnter={() => editorStore.setState({ hovered: a })}
            onMouseLeave={() => editorStore.setState({ hovered: null })}
            title={`Select ${shortName(a)} (Shift+Enter selects the parent)`}
            className="max-w-[88px] truncate rounded px-1 py-0.5 hover:bg-lf-input hover:text-lf-text"
          >
            {shortName(a)}
          </button>
          <ChevronRight size={10} className="shrink-0 opacity-50" />
        </span>
      ))}
      <span className="truncate rounded bg-lf-input px-1 py-0.5 text-lf-text">{shortName(el)}</span>
    </div>
  );
}

function TabBody({ el, kind, tab }: { el: Element; kind: ElementKind; tab: string }) {
  if (tab === 'style') {
    return <AppearanceControls el={el} withFill={kind !== 'image'} />;
  }
  if (kind === 'container') {
    return tab === 'size' ? <ContainerSizeControls el={el} /> : <LayoutControls el={el} />;
  }
  if (tab === 'box') return <BoxControls el={el} lockRatio={kind === 'image'} />;
  if (kind === 'text') return <TypographyControls el={el} />;
  if (kind === 'button') return <ButtonControls el={el} />;
  return <ImageControls el={el} />;
}

/**
 * The contextual popover: a compact panel positioned next to the selected element with
 * controls adapted to its type. Positioned with Floating UI so it never overflows.
 */
export function ContextualPopover() {
  const el = useEditor((s) => s.selected);
  const kind = useEditor((s) => s.selectedKind);
  const open = useEditor((s) => s.popoverOpen);
  const tab = useEditor((s) => s.popoverTab);
  const editing = useEditor((s) => s.editingText);
  useEditor((s) => s.version);
  const floating = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; maxH: number } | null>(null);

  useLayoutEffect(() => {
    const f = floating.current;
    if (!el || !f || !open) return;
    setPos(null);
    const update = () => {
      void computePosition(el, f, {
        strategy: 'fixed',
        placement: 'right-start',
        middleware: [
          offset(12),
          flip({ fallbackPlacements: ['left-start', 'bottom-start', 'top-start'], padding: 8 }),
          shift({ padding: { top: 8, left: 8, right: 8, bottom: 76 }, crossAxis: true }),
          size({
            padding: { top: 8, bottom: 76 },
            apply: ({ availableHeight }) => {
              f.style.maxHeight = `${Math.max(220, Math.min(560, availableHeight))}px`;
            },
          }),
        ],
      }).then(({ x, y }) => setPos({ x, y, maxH: 0 }));
    };
    return autoUpdate(el, f, update, { animationFrame: false });
  }, [el, open, kind]);

  if (!el || !kind || !open) return null;
  const tabs = TABS[kind] as readonly string[];
  const activeTab = tabs.includes(tab) ? tab : tabs[0]!;
  const hasChanges = editor.changes.hasChanges(el);
  const rect = el.getBoundingClientRect();

  return (
    <div
      ref={floating}
      role="dialog"
      aria-label={`${KIND_LABEL[kind]} properties`}
      className="lf-interactive lf-pop fixed left-0 top-0 flex w-[264px] flex-col overflow-hidden rounded-[10px] border border-lf-border bg-lf-bg shadow-[0_12px_40px_-8px_rgba(0,0,0,0.55),0_2px_8px_rgba(0,0,0,0.3)]"
      style={{ transform: pos ? `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px)` : undefined, visibility: pos ? 'visible' : 'hidden' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex h-10 shrink-0 items-center gap-2 pl-3 pr-1.5">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-lf-accent/15 text-[#C4B5FD]">{KIND_ICON[kind]}</span>
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="text-[12.5px] font-medium text-lf-text">{KIND_LABEL[kind]}</span>
          <span className="truncate font-mono text-[10.5px] text-lf-muted">
            {el.tagName.toLowerCase()} · {Math.round(rect.width)}×{Math.round(rect.height)}
          </span>
        </div>
        <button
          title="Close (Esc)"
          onClick={() => editor.deselect()}
          className="flex h-6 w-6 items-center justify-center rounded-md text-lf-muted hover:bg-lf-input hover:text-lf-text"
        >
          <X size={14} />
        </button>
      </div>
      <Breadcrumb el={el} />
      <div className="flex shrink-0 gap-0.5 border-b border-lf-border/70 px-2 pb-1.5">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => editorStore.setState({ popoverTab: t })}
            className={`h-6 rounded-md px-2.5 text-[11.5px] font-medium transition-colors ${
              t === activeTab ? 'bg-lf-input text-lf-text' : 'text-lf-muted hover:text-lf-text'
            }`}
          >
            {TAB_LABEL[kind][t]}
          </button>
        ))}
      </div>
      <div className="lf-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {editing === el && (
          <div className="mx-3 mt-2 rounded-md bg-lf-accent/10 px-2 py-1.5 text-[11px] leading-[15px] text-[#DDD6FE]">
            Editing text. Enter to confirm · Shift+Enter for a new line · Esc to cancel
          </div>
        )}
        <TabBody el={el} kind={kind} tab={activeTab} key={`${activeTab}`} />
      </div>
      {hasChanges && (
        <div className="flex h-9 shrink-0 items-center justify-between border-t border-lf-border/70 px-3">
          <span className="text-[11px] text-lf-muted">Modified</span>
          <button
            onClick={() => editor.resetElement(el)}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-lf-muted hover:bg-lf-input hover:text-lf-text"
          >
            <RotateCcw size={11} /> Reset element
          </button>
        </div>
      )}
    </div>
  );
}
