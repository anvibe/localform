import { useEffect, useRef, useState } from 'react';
import type { PropBinding } from '../../hooks';
import { alphaOf, displayColor, toHex, withAlpha } from '../../utils/css';

/** Swatch + native colour picker, hex input and alpha percentage. */
export function ColorField({ binding, label }: { binding: PropBinding; label?: string }) {
  const hex = toHex(binding.value) ?? '#000000';
  const alpha = alphaOf(binding.value);
  const transparent = alpha === 0;
  const [draft, setDraft] = useState<string | null>(null);
  const [alphaDraft, setAlphaDraft] = useState<string | null>(null);
  const live = useRef(false);

  useEffect(() => () => {
    if (live.current) binding.commit();
  }, []);

  const endLive = () => {
    if (live.current) {
      live.current = false;
      binding.commit();
    }
  };

  const commitHex = () => {
    if (draft === null) return;
    const v = draft.trim();
    setDraft(null);
    if (!v) return;
    const normalised = /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) ? `#${v}` : v;
    const asHex = toHex(normalised);
    binding.set(asHex ? withAlpha(asHex, transparent ? 1 : alpha) : normalised);
  };

  const commitAlpha = () => {
    if (alphaDraft === null) return;
    const n = Math.max(0, Math.min(100, parseFloat(alphaDraft)));
    setAlphaDraft(null);
    if (Number.isNaN(n)) return;
    binding.set(withAlpha(hex, n / 100));
  };

  return (
    <div className="flex h-7 min-w-0 items-center gap-2 rounded-md bg-lf-input pl-1 pr-1.5 ring-1 ring-inset ring-transparent focus-within:ring-lf-accent">
      <label className="relative h-5 w-5 shrink-0 cursor-pointer overflow-hidden rounded-[4px] ring-1 ring-inset ring-white/10">
        <span className="lf-checker absolute inset-0" />
        <span className="absolute inset-0" style={{ background: binding.value }} />
        <input
          type="color"
          value={hex.toLowerCase()}
          onInput={(e) => {
            if (!live.current) {
              live.current = true;
              binding.begin();
            }
            binding.set(withAlpha((e.target as HTMLInputElement).value, transparent ? 1 : alpha));
          }}
          onChange={() => {
            /* handled in onInput; React requires onChange for controlled inputs */
          }}
          onBlur={endLive}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
      {label && <span className="shrink-0 text-[11px] text-lf-muted">{label}</span>}
      <input
        value={draft ?? (transparent ? 'transparent' : hex.replace('#', ''))}
        spellCheck={false}
        onFocus={(e) => {
          endLive();
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitHex}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        title={displayColor(binding.value)}
        className={`w-full min-w-0 font-mono text-[11.5px] uppercase ${binding.changed ? 'text-lf-text' : 'text-zinc-300'}`}
      />
      <input
        value={alphaDraft ?? String(Math.round(alpha * 100))}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setAlphaDraft(e.target.value)}
        onBlur={commitAlpha}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        title="Opacity of this colour (%)"
        className="w-7 shrink-0 text-right text-[11px] tabular-nums text-lf-muted"
      />
      <span className="-ml-1.5 text-[11px] text-lf-muted">%</span>
      {binding.changed && (
        <button
          title="Reset to original"
          onClick={binding.reset}
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-lf-accent hover:ring-2 hover:ring-lf-accent/40"
        />
      )}
    </div>
  );
}
