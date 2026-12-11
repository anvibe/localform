import { ArrowRight, Crosshair, RotateCcw, X } from 'lucide-react';
import { editor } from '../../engine/editor';
import { editorStore, useEditor } from '../../store/editorStore';
import { displayColor, propertyLabel } from '../../utils/css';
import type { TrackedChange } from '../../types';

const isColorProp = (p: string) => p === 'color' || p.endsWith('-color');

function fmt(c: TrackedChange, v: string): string {
  if (c.kind === 'text') return `“${v}”`;
  if (c.property === 'src' && c.temporary && v.startsWith('blob:')) return 'local file (temporary)';
  if (isColorProp(c.property)) return displayColor(v);
  return v || '(unset)';
}

/** Compact floating review panel listing every change with its original and new value. */
export function ChangesPanel() {
  useEditor((s) => s.version);
  const bridge = useEditor((s) => s.bridge);
  const groups = editor.changes.grouped();
  const total = groups.reduce((n, g) => n + g.changes.length, 0);

  return (
    <div className="lf-interactive lf-pop mb-2 flex max-h-[min(440px,60vh)] w-[340px] flex-col overflow-hidden rounded-[10px] border border-lf-border bg-lf-bg shadow-2xl">
      <div className="flex h-10 shrink-0 items-center justify-between pl-3 pr-1.5">
        <div className="flex items-baseline gap-2">
          <span className="text-[12.5px] font-medium">Changes</span>
          <span className="text-[11px] text-lf-muted">
            {groups.length} element{groups.length === 1 ? '' : 's'} · {total} propert{total === 1 ? 'y' : 'ies'}
          </span>
        </div>
        <button
          title="Close"
          onClick={() => editorStore.setState({ panel: 'none' })}
          className="flex h-6 w-6 items-center justify-center rounded-md text-lf-muted hover:bg-lf-input hover:text-lf-text"
        >
          <X size={14} />
        </button>
      </div>
      <div className="lf-scroll min-h-0 flex-1 overflow-y-auto border-t border-lf-border/70">
        {groups.length === 0 && (
          <div className="px-3 py-6 text-center text-[12px] text-lf-muted">
            No changes yet. Select an element on the page and adjust it.
          </div>
        )}
        {groups.map((g) => {
          const el = editor.changes.elementFor(g.key);
          return (
            <div key={g.key} className="border-b border-lf-border/50 px-3 py-2 last:border-b-0">
              <div className="mb-1 flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-lf-text">{g.descriptor.label}</div>
                  <div className="truncate font-mono text-[10.5px] text-lf-muted" title={g.descriptor.path}>
                    {g.descriptor.selector}
                    {g.descriptor.ambiguous && <span className="ml-1 text-amber-400">· ambiguous</span>}
                  </div>
                </div>
                {el ? (
                  <button
                    title="Select on page"
                    onClick={() => {
                      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                      editor.select(el);
                      editorStore.setState({ panel: 'none' });
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-lf-muted hover:bg-lf-input hover:text-lf-text"
                  >
                    <Crosshair size={12} />
                  </button>
                ) : (
                  <span className="text-[10.5px] text-amber-400">not on page</span>
                )}
                {el && (
                  <button
                    title="Reset element"
                    onClick={() => editor.resetElement(el)}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-lf-muted hover:bg-lf-input hover:text-lf-text"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
              {g.changes.map((c) => (
                <div key={c.id} className="group flex min-h-[24px] items-center gap-2 rounded-md px-1 hover:bg-lf-bg2">
                  <span className="w-[88px] shrink-0 truncate text-[11px] text-lf-muted">{propertyLabel(c.property)}</span>
                  <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-400" title={c.kind === 'text' ? c.displayOriginal : c.original}>
                    {fmt(c, c.displayOriginal)}
                  </span>
                  <ArrowRight size={10} className="shrink-0 text-zinc-600" />
                  <span className="min-w-0 flex-1 truncate text-[11px] text-lf-text" title={c.kind === 'text' ? c.displayValue : c.value}>
                    {fmt(c, c.displayValue)}
                  </span>
                  <button
                    title="Remove this change"
                    onClick={() => editor.removeChange(g.key, c.kind, c.property)}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-500 opacity-0 hover:bg-lf-input hover:text-lf-text group-hover:opacity-100"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {total > 0 && bridge !== 'unavailable' && (
        <div className="flex items-center gap-2 border-t border-lf-border/70 px-3 py-2 text-[11px] leading-[15px]">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${bridge === 'connected' ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
          {bridge === 'connected' ? (
            <span className="text-lf-muted">
              <span className="text-lf-text">Sent to your AI agent.</span> Ask it to “apply my Localform changes”.
            </span>
          ) : (
            <span className="text-lf-muted">
              No AI agent connected. Open Claude Code, Gemini CLI or Antigravity with Localform installed, or copy the changes below.
            </span>
          )}
        </div>
      )}
      {total > 0 && (
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-t border-lf-border/70 px-2">
          <button
            onClick={() => editor.resetAll()}
            className="rounded-md px-2 py-1 text-[11.5px] text-lf-muted hover:bg-lf-bg2 hover:text-lf-text"
          >
            Reset all
          </button>
          <button
            onClick={() => void editor.copyForAI()}
            className="rounded-md bg-lf-accent px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-lf-accentHover"
          >
            {bridge === 'connected' ? 'Copy anyway' : 'Copy changes for AI'}
          </button>
        </div>
      )}
    </div>
  );
}
