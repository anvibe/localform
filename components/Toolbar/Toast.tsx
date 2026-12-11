import { AlertTriangle, Check, Info } from 'lucide-react';
import { dismissToast, useEditor } from '../../store/editorStore';

export function Toast() {
  const toast = useEditor((s) => s.toast);
  const panel = useEditor((s) => s.panel);
  if (!toast || panel !== 'none') return null;
  const icon =
    toast.tone === 'success' ? <Check size={13} className="text-emerald-400" /> : toast.tone === 'warning' ? <AlertTriangle size={13} className="text-amber-400" /> : <Info size={13} className="text-lf-muted" />;
  return (
    <div
      key={toast.id}
      role="status"
      className="lf-interactive lf-pop mb-2 flex max-w-[420px] items-center gap-2 rounded-lg border border-lf-border bg-lf-bg py-1.5 pl-2.5 pr-1.5 text-[12px] text-lf-text shadow-xl"
    >
      {icon}
      <span className="min-w-0 flex-1 leading-[16px]">{toast.message}</span>
      {toast.secondary && (
        <button onClick={toast.secondary.run} className="rounded-md px-2 py-1 text-[11.5px] text-lf-muted hover:bg-lf-bg2 hover:text-lf-text">
          {toast.secondary.label}
        </button>
      )}
      {toast.action && (
        <button
          onClick={() => {
            dismissToast();
            toast.action!.run();
          }}
          className="rounded-md bg-lf-accent px-2 py-1 text-[11.5px] font-medium text-white hover:bg-lf-accentHover"
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
