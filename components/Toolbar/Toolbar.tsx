import { GripVertical, LayoutGrid, MousePointer2, Palette, Power, Redo2, Share, Type, Undo2 } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { editor } from '../../engine/editor';
import { editorStore, useEditor } from '../../store/editorStore';
import type { Tool } from '../../types';
import { ChangesPanel } from '../ChangesPanel/ChangesPanel';
import { ExportMenu } from '../ChangesPanel/ExportMenu';
import { Toast } from './Toast';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl+';

function ToolButton({
  tip,
  shortcut,
  active,
  disabled,
  onClick,
  children,
}: {
  tip: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className="lf-tip">
      <button
        aria-label={tip}
        onClick={onClick}
        disabled={disabled}
        className={`lf-focus flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-100 disabled:opacity-30 ${
          active ? 'bg-lf-accent text-white shadow-[0_1px_6px_rgba(139,92,246,0.45)]' : 'text-zinc-300 hover:bg-lf-bg2 hover:text-white'
        }`}
      >
        {children}
      </button>
      <span className="lf-tip-label flex items-center gap-1.5 rounded-md bg-zinc-950 px-2 py-1 text-[11px] text-lf-text ring-1 ring-lf-border">
        {tip}
        {shortcut && <kbd className="font-ui text-[10.5px] text-lf-muted">{shortcut}</kbd>}
      </span>
    </div>
  );
}

const TOOLS: { tool: Tool; tip: string; key: string; icon: ReactNode }[] = [
  { tool: 'select', tip: 'Select', key: 'V', icon: <MousePointer2 size={16} /> },
  { tool: 'text', tip: 'Edit text', key: 'T', icon: <Type size={16} /> },
  { tool: 'layout', tip: 'Layout & spacing', key: 'L', icon: <LayoutGrid size={16} /> },
  { tool: 'appearance', tip: 'Appearance', key: 'A', icon: <Palette size={16} /> },
];

function Divider() {
  return <span className="mx-1 h-5 w-px bg-lf-border" />;
}

/** Compact floating toolbar, bottom centre, draggable by its grip. */
export function Toolbar() {
  const tool = useEditor((s) => s.tool);
  const canUndo = useEditor((s) => s.canUndo);
  const canRedo = useEditor((s) => s.canRedo);
  const count = useEditor((s) => s.changeCount);
  const panel = useEditor((s) => s.panel);
  const offset = useEditor((s) => s.toolbarOffset);
  const passthrough = useEditor((s) => s.passthrough);
  const bridge = useEditor((s) => s.bridge);
  const barRef = useRef<HTMLDivElement>(null);

  const onGrip = (e: React.PointerEvent) => {
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, ox: offset?.x ?? 0, oy: offset?.y ?? 0 };
    const bar = barRef.current!.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const x = start.ox + ev.clientX - start.x;
      const y = start.oy + ev.clientY - start.y;
      // Keep the toolbar inside the viewport.
      const maxX = window.innerWidth / 2 - bar.width / 2 - 8;
      const maxY = 0;
      const minY = -(window.innerHeight - bar.height - 24);
      editorStore.setState({
        toolbarOffset: { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(minY, Math.min(maxY, y)) },
      });
    };
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      void editor.setToolbarOffset(editorStore.getState().toolbarOffset);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  };

  const togglePanel = (p: 'changes' | 'export') => editorStore.setState({ panel: panel === p ? 'none' : p });

  return (
    <div
      className="fixed bottom-4 left-1/2 flex flex-col items-center"
      style={{ transform: `translate(calc(-50% + ${offset?.x ?? 0}px), ${offset?.y ?? 0}px)` }}
    >
      <div className="relative flex flex-col items-center">
        <Toast />
        {panel === 'changes' && <ChangesPanel />}
        {panel === 'export' && <ExportMenu />}
      </div>
      <div
        ref={barRef}
        role="toolbar"
        aria-label="Localform"
        className="lf-interactive lf-pop flex h-12 items-center gap-0.5 rounded-xl border border-lf-border bg-lf-bg px-1.5 shadow-[0_10px_30px_-6px_rgba(0,0,0,0.5),0_2px_6px_rgba(0,0,0,0.3)]"
      >
        <div
          onPointerDown={onGrip}
          onDoubleClick={() => void editor.setToolbarOffset(null)}
          title="Drag to move · double-click to reset"
          className="flex h-8 w-4 cursor-grab items-center justify-center text-zinc-600 hover:text-zinc-400 active:cursor-grabbing"
        >
          <GripVertical size={14} />
        </div>
        {TOOLS.map((t) => (
          <ToolButton key={t.tool} tip={t.tip} shortcut={t.key} active={tool === t.tool} onClick={() => editor.setTool(t.tool)}>
            {t.icon}
          </ToolButton>
        ))}
        <Divider />
        <ToolButton tip="Undo" shortcut={`${MOD}Z`} disabled={!canUndo} onClick={() => editor.undo()}>
          <Undo2 size={16} />
        </ToolButton>
        <ToolButton tip="Redo" shortcut={`${MOD}⇧Z`} disabled={!canRedo} onClick={() => editor.redo()}>
          <Redo2 size={16} />
        </ToolButton>
        <Divider />
        <div className="lf-tip">
          <button
            aria-label="Review changes"
            onClick={() => togglePanel('changes')}
            className={`lf-focus flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[12px] font-semibold tabular-nums transition-colors ${
              panel === 'changes'
                ? 'bg-lf-bg2 text-white'
                : count > 0
                  ? 'text-[#C4B5FD] hover:bg-lf-bg2'
                  : 'text-zinc-500 hover:bg-lf-bg2'
            }`}
          >
            <span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${count > 0 ? 'bg-lf-accent' : 'bg-zinc-600'}`} />
            {count}
          </button>
          <span className="lf-tip-label rounded-md bg-zinc-950 px-2 py-1 text-[11px] text-lf-text ring-1 ring-lf-border">
            Review changes
          </span>
        </div>
        <div className="relative">
          <ToolButton
            tip={bridge === 'connected' ? 'Export changes · synced to your AI agent' : 'Export changes'}
            active={panel === 'export'}
            onClick={() => togglePanel('export')}
          >
            <Share size={15} />
          </ToolButton>
          {bridge === 'connected' && (
            <span className="pointer-events-none absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-400 ring-2 ring-lf-bg" />
          )}
        </div>
        <Divider />
        <ToolButton tip="Exit editing" shortcut="⌥⇧L" onClick={() => editor.deactivate()}>
          <Power size={15} />
        </ToolButton>
      </div>
      {passthrough && (
        <div className="pointer-events-none absolute -top-7 rounded-md bg-zinc-950/90 px-2 py-1 text-[11px] text-lf-muted ring-1 ring-lf-border">
          Interacting with the page (⌥ held)
        </div>
      )}
    </div>
  );
}
