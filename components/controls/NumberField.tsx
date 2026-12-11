import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatNumeric, normaliseInput, parseNumeric, roundTo } from '../../utils/css';
import type { PropBinding } from '../../hooks';

export interface NumberFieldProps {
  /** Text or icon shown on the left; dragging it horizontally scrubs the value. */
  label: ReactNode;
  title?: string;
  binding: PropBinding;
  /** Unit appended to bare numbers. Empty for unitless properties. */
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Converts the computed value to what is displayed (e.g. opacity 0.5 → 50). */
  toDisplay?: (computed: string) => string;
  /** Converts what the user typed back to a CSS value. */
  fromDisplay?: (input: string) => string;
  placeholder?: string;
  className?: string;
}

const clamp = (n: number, min?: number, max?: number) =>
  Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

/**
 * Compact numeric input: type a value (units and keywords allowed), use ↑/↓ (Shift ×10,
 * Alt ×0.1), or drag the label horizontally to scrub.
 */
export function NumberField({
  label,
  title,
  binding,
  unit = 'px',
  min,
  max,
  step = 1,
  toDisplay,
  fromDisplay,
  placeholder,
  className = '',
}: NumberFieldProps) {
  const display = toDisplay ? toDisplay(binding.value) : prettify(binding.value);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setInvalid(false), [binding.value]);

  const toCss = (raw: string): string => (fromDisplay ? fromDisplay(raw) : normaliseInput(raw, unit));

  const commitDraft = () => {
    if (draft === null) return;
    const raw = draft.trim();
    setDraft(null);
    if (raw === '' || raw === display) return;
    const ok = binding.set(toCss(raw));
    setInvalid(!ok);
  };

  const current = (): { n: number; u: string } => {
    const parsed = parseNumeric(display);
    if (parsed) return { n: parsed.number, u: parsed.unit || (toDisplay ? '' : unit) };
    return { n: 0, u: toDisplay ? '' : unit };
  };

  const nudge = (delta: number) => {
    const { n, u } = current();
    const next = clamp(roundTo(n + delta), min, max);
    binding.set(toCss(formatNumeric(next, u)));
  };

  const onScrub = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const { n: start, u } = current();
    let moved = false;
    binding.begin();
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 2) return;
      moved = true;
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      const next = clamp(roundTo(start + Math.round(dx / 2) * step * mult), min, max);
      binding.set(toCss(formatNumeric(next, u)));
    };
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      binding.commit();
      if (!moved) inputRef.current?.select();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };

  return (
    <div
      title={title}
      className={`group flex h-7 min-w-0 items-center rounded-md bg-lf-input pr-1.5 ring-1 ring-inset transition-colors ${
        invalid ? 'ring-red-500/70' : 'ring-transparent focus-within:ring-lf-accent'
      } ${className}`}
    >
      <span
        onPointerDown={onScrub}
        className="flex h-full min-w-[22px] shrink-0 cursor-ew-resize select-none items-center justify-center px-1.5 text-[11px] text-lf-muted hover:text-lf-text"
      >
        {label}
      </span>
      <input
        ref={inputRef}
        value={draft ?? display}
        placeholder={placeholder}
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitDraft();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            setDraft(null);
            const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
            nudge((e.key === 'ArrowUp' ? 1 : -1) * step * mult);
          }
        }}
        className={`h-full w-full min-w-0 text-[12px] tabular-nums ${binding.changed ? 'text-lf-text' : 'text-zinc-300'}`}
      />
      {binding.changed && (
        <button
          title="Reset to original"
          onClick={binding.reset}
          className="ml-1 h-1.5 w-1.5 shrink-0 rounded-full bg-lf-accent hover:ring-2 hover:ring-lf-accent/40"
        />
      )}
    </div>
  );
}

/** `24px` → `24px`, `24.123px` → `24.12px`, `normal` stays. */
function prettify(v: string): string {
  const p = parseNumeric(v);
  if (!p) return v;
  return formatNumeric(p.number, p.unit);
}
