import { Braces, ChevronRight, Download, FileCode2, Sparkles, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { editor } from '../../engine/editor';
import { editorStore, useEditor } from '../../store/editorStore';

function Item({ icon, label, hint, onClick, danger }: { icon: ReactNode; label: string; hint?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[12px] transition-colors ${
        danger ? 'text-red-300 hover:bg-red-500/10' : 'text-zinc-200 hover:bg-lf-bg2 hover:text-white'
      }`}
    >
      <span className={danger ? 'text-red-400' : 'text-lf-muted'}>{icon}</span>
      <span className="flex-1">{label}</span>
      {hint && <span className="text-[10.5px] text-lf-muted">{hint}</span>}
    </button>
  );
}

export function ExportMenu() {
  const count = useEditor((s) => s.changeCount);
  const elements = useEditor((s) => s.elementCount);
  const bridge = useEditor((s) => s.bridge);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const close = () => editorStore.setState({ panel: 'none' });
  const disabled = count === 0;
  const connected = bridge === 'connected';

  const copyForAi = (
    <button
      disabled={disabled}
      onClick={() => {
        void editor.copyForAI();
        close();
      }}
      className={
        connected
          ? 'flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[12px] text-zinc-200 transition-colors hover:bg-lf-bg2 hover:text-white disabled:opacity-40'
          : 'flex w-full items-center gap-2.5 rounded-lg bg-lf-accent px-2.5 py-2 text-left text-white transition-colors hover:bg-lf-accentHover disabled:opacity-40'
      }
    >
      <Sparkles size={connected ? 14 : 15} className={connected ? 'text-lf-muted' : ''} />
      {connected ? (
        <span className="flex-1">Copy prompt for AI</span>
      ) : (
        <span className="flex flex-col">
          <span className="text-[12.5px] font-medium">Copy changes for AI</span>
          <span className="text-[10.5px] text-white/75">
            Prompt for Claude, Gemini, Cursor or Codex · {elements} element{elements === 1 ? '' : 's'}
          </span>
        </span>
      )}
    </button>
  );

  const others = (
    <>
      <Item icon={<FileCode2 size={14} />} label="Copy CSS" hint="styles only" onClick={() => { void editor.copyCss(); close(); }} />
      <Item icon={<Braces size={14} />} label="Copy JSON" onClick={() => { void editor.copyJson(); close(); }} />
      <Item icon={<Download size={14} />} label="Download JSON" onClick={() => { editor.downloadJson(); close(); }} />
    </>
  );

  return (
    <div className="lf-interactive lf-pop mb-2 w-[264px] rounded-[10px] border border-lf-border bg-lf-bg p-1.5 shadow-2xl">
      {connected ? (
        <>
          <BridgeStatus state="connected" count={count} />
          <button
            onClick={() => setShowMore(!showMore)}
            className="mt-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[12px] text-lf-muted transition-colors hover:bg-lf-bg2 hover:text-lf-text"
          >
            <ChevronRight size={13} className={`transition-transform ${showMore ? 'rotate-90' : ''}`} />
            Other exports
          </button>
          {showMore && (
            <div className="flex flex-col">
              {copyForAi}
              {others}
            </div>
          )}
        </>
      ) : (
        <>
          {copyForAi}
          {bridge !== 'unavailable' && <BridgeStatus state={bridge} count={count} />}
          <div className="mt-1 flex flex-col">{others}</div>
        </>
      )}
      <div className="my-1 h-px bg-lf-border/70" />
      <Item
        icon={<Trash2 size={14} />}
        label={confirmClear ? 'Click again to clear everything' : 'Clear all changes'}
        danger
        onClick={() => {
          if (!confirmClear) {
            setConfirmClear(true);
            return;
          }
          editor.clearAll();
          close();
        }}
      />
    </div>
  );
}

function BridgeStatus({ state, count }: { state: 'unknown' | 'connected' | 'offline'; count: number }) {
  const connected = state === 'connected';
  return (
    <div className={`flex items-start gap-2 rounded-lg px-2.5 py-2 ${connected ? 'bg-emerald-500/10' : 'mt-1.5 bg-lf-bg2'}`}>
      <span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[12px] font-medium text-lf-text">
          {connected ? (count > 0 ? 'Synced to your AI agent' : 'AI agent connected') : 'No AI agent connected'}
        </span>
        <span className="text-[10.5px] leading-[14px] text-lf-muted">
          {connected
            ? count > 0
              ? 'Changes sync automatically. In Claude Code, Gemini CLI or Antigravity, ask: \u201capply my Localform changes\u201d.'
              : 'Your changes will sync automatically as you edit.'
            : 'Add the Localform MCP server to Claude Code, Gemini CLI or Antigravity to skip copy and paste.'}
        </span>
      </div>
    </div>
  );
}
