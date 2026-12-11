import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PropBinding } from '../../hooks';

export function Section({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-lf-border/70 px-3 py-2.5 first:border-t-0">
      {title && (
        <div className="flex h-4 items-center justify-between">
          <span className="text-[11px] font-medium text-lf-muted">{title}</span>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Row({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 }) {
  const grid = cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-2' : 'grid-cols-3';
  return <div className={`grid ${grid} gap-1.5`}>{children}</div>;
}

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  title: string;
}

/** Segmented control. Clicking the active option of a changed property resets nothing; use the dot. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  changed,
  onReset,
}: {
  options: SegmentOption<T>[];
  value: string;
  onChange: (v: T) => void;
  changed?: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="flex h-7 min-w-0 items-center gap-0.5 rounded-md bg-lf-input p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`lf-focus flex h-full min-w-0 flex-1 items-center justify-center rounded-[5px] text-[11px] transition-colors ${
            value === o.value ? 'bg-lf-border text-lf-text shadow-sm' : 'text-lf-muted hover:text-lf-text'
          }`}
        >
          {o.label}
        </button>
      ))}
      {changed && onReset && (
        <button
          title="Reset to original"
          onClick={onReset}
          className="mx-1 h-1.5 w-1.5 shrink-0 rounded-full bg-lf-accent hover:ring-2 hover:ring-lf-accent/40"
        />
      )}
    </div>
  );
}

/** Binds a segmented control to a CSS property. */
export function PropSegmented<T extends string>({
  binding,
  options,
  normalise,
}: {
  binding: PropBinding;
  options: SegmentOption<T>[];
  normalise?: (v: string) => string;
}) {
  const value = normalise ? normalise(binding.value) : binding.value;
  return (
    <Segmented
      options={options}
      value={value}
      onChange={(v) => binding.set(v)}
      changed={binding.changed}
      onReset={binding.reset}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectField({
  binding,
  options,
  label,
  title,
  normalise,
}: {
  binding: PropBinding;
  options: SelectOption[];
  label?: ReactNode;
  title?: string;
  normalise?: (v: string) => string;
}) {
  const value = normalise ? normalise(binding.value) : binding.value;
  const known = options.some((o) => o.value === value);
  return (
    <div
      title={title}
      className="relative flex h-7 min-w-0 items-center rounded-md bg-lf-input ring-1 ring-inset ring-transparent focus-within:ring-lf-accent"
    >
      {label && <span className="shrink-0 pl-2 text-[11px] text-lf-muted">{label}</span>}
      <select
        value={value}
        onChange={(e) => binding.set(e.target.value)}
        className={`h-full w-full min-w-0 cursor-pointer pl-2 pr-6 text-[12px] ${binding.changed ? 'text-lf-text' : 'text-zinc-300'}`}
      >
        {!known && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-1.5 text-lf-muted" />
      {binding.changed && (
        <button
          title="Reset to original"
          onClick={binding.reset}
          className="absolute right-5 h-1.5 w-1.5 rounded-full bg-lf-accent"
        />
      )}
    </div>
  );
}

export function TextField({
  value,
  onCommit,
  placeholder,
  label,
  mono,
  title,
}: {
  value: string;
  onCommit: (v: string) => void;
  placeholder?: string;
  label?: ReactNode;
  mono?: boolean;
  title?: string;
}) {
  return (
    <div
      title={title}
      className="flex h-7 min-w-0 items-center gap-1.5 rounded-md bg-lf-input px-2 ring-1 ring-inset ring-transparent focus-within:ring-lf-accent"
    >
      {label && <span className="shrink-0 text-[11px] text-lf-muted">{label}</span>}
      <input
        key={value}
        defaultValue={value}
        placeholder={placeholder}
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => {
          if (e.currentTarget.value !== value) onCommit(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            e.currentTarget.value = value;
            e.currentTarget.blur();
          }
        }}
        className={`h-full w-full min-w-0 text-[12px] ${mono ? 'font-mono text-[11px]' : ''}`}
      />
    </div>
  );
}

export function IconButton({
  title,
  onClick,
  active,
  disabled,
  children,
  className = '',
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`lf-focus flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-35 ${
        active ? 'bg-lf-accent/20 text-[#C4B5FD]' : 'text-lf-muted hover:bg-lf-input hover:text-lf-text'
      } ${className}`}
    >
      {children}
    </button>
  );
}
