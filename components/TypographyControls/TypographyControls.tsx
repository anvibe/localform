import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Minus, Strikethrough, Underline } from 'lucide-react';
import { useId, useMemo } from 'react';
import { useProp } from '../../hooks';
import { ColorField } from '../controls/ColorField';
import { NumberField } from '../controls/NumberField';
import { PropSegmented, Row, Section, SelectField } from '../controls/primitives';

const WEIGHTS = [
  { value: '100', label: '100 Thin' },
  { value: '200', label: '200 Extra light' },
  { value: '300', label: '300 Light' },
  { value: '400', label: '400 Regular' },
  { value: '500', label: '500 Medium' },
  { value: '600', label: '600 Semibold' },
  { value: '700', label: '700 Bold' },
  { value: '800', label: '800 Extra bold' },
  { value: '900', label: '900 Black' },
];

const SYSTEM_FONTS = [
  'Inter, sans-serif',
  'system-ui, sans-serif',
  'Helvetica, Arial, sans-serif',
  'Georgia, serif',
  '"Times New Roman", serif',
  'ui-monospace, Menlo, monospace',
];

/** Font families already used on the page (sampled), then common system stacks. */
function pageFonts(): string[] {
  const seen = new Set<string>();
  const els = document.body.querySelectorAll('*');
  const step = Math.max(1, Math.floor(els.length / 400));
  for (let i = 0; i < els.length; i += step) seen.add(getComputedStyle(els[i]!).fontFamily);
  return [...seen, ...SYSTEM_FONTS].filter((f, i, a) => f && a.indexOf(f) === i).slice(0, 24);
}

export function FontFamilyField({ el }: { el: Element }) {
  const family = useProp(el, 'font-family');
  const listId = useId();
  const fonts = useMemo(pageFonts, []);
  return (
    <div className="flex h-7 min-w-0 items-center rounded-md bg-lf-input px-2 ring-1 ring-inset ring-transparent focus-within:ring-lf-accent">
      <span className="mr-1.5 shrink-0 font-serif text-[13px] italic text-lf-muted">Aa</span>
      <input
        key={family.value}
        list={listId}
        defaultValue={family.value}
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          // Picking from the datalist fires change without blur: apply immediately when it matches.
          if (fonts.includes(e.target.value)) family.set(e.target.value);
        }}
        onBlur={(e) => e.currentTarget.value !== family.value && family.set(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className={`h-full w-full min-w-0 truncate text-[12px] ${family.changed ? 'text-lf-text' : 'text-zinc-300'}`}
      />
      <datalist id={listId}>
        {fonts.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      {family.changed && (
        <button title="Reset to original" onClick={family.reset} className="ml-1 h-1.5 w-1.5 shrink-0 rounded-full bg-lf-accent" />
      )}
    </div>
  );
}

const lineHeightDisplay = (v: string) => v;

export function TypographyControls({ el, compact = false }: { el: Element; compact?: boolean }) {
  const weight = useProp(el, 'font-weight');
  const size = useProp(el, 'font-size');
  const lineHeight = useProp(el, 'line-height');
  const letter = useProp(el, 'letter-spacing');
  const align = useProp(el, 'text-align');
  const color = useProp(el, 'color');
  const transform = useProp(el, 'text-transform');
  const decoration = useProp(el, 'text-decoration-line');

  return (
    <>
      <Section title="Typography">
        <FontFamilyField el={el} />
        <Row>
          <SelectField binding={weight} options={WEIGHTS} title="Font weight" />
          <NumberField label="Size" binding={size} min={1} title="Font size" />
        </Row>
        <Row>
          <NumberField
            label={<LineHeightIcon />}
            title="Line height (unitless numbers allowed, e.g. 1.2)"
            binding={lineHeight}
            unit=""
            step={1}
            toDisplay={lineHeightDisplay}
            fromDisplay={(raw) => (/^-?\d*\.?\d+$/.test(raw.trim()) && parseFloat(raw) > 4 ? `${raw.trim()}px` : raw.trim())}
          />
          <NumberField
            label={<LetterIcon />}
            title="Letter spacing"
            binding={letter}
            step={0.1}
            toDisplay={(v) => (v === 'normal' ? '0px' : v)}
          />
        </Row>
        <PropSegmented
          binding={align}
          normalise={(v) => (v === 'start' ? 'left' : v === 'end' ? 'right' : v)}
          options={[
            { value: 'left', label: <AlignLeft size={13} />, title: 'Align left' },
            { value: 'center', label: <AlignCenter size={13} />, title: 'Align centre' },
            { value: 'right', label: <AlignRight size={13} />, title: 'Align right' },
            { value: 'justify', label: <AlignJustify size={13} />, title: 'Justify' },
          ]}
        />
        <ColorField binding={color} />
      </Section>
      {!compact && (
        <Section title="Style">
          <Row>
            <PropSegmented
              binding={transform}
              options={[
                { value: 'none', label: <Minus size={12} />, title: 'No transform' },
                { value: 'uppercase', label: 'AA', title: 'Uppercase' },
                { value: 'lowercase', label: 'aa', title: 'Lowercase' },
                { value: 'capitalize', label: 'Aa', title: 'Capitalize' },
              ]}
            />
            <PropSegmented
              binding={decoration}
              options={[
                { value: 'none', label: <Minus size={12} />, title: 'No decoration' },
                { value: 'underline', label: <Underline size={12} />, title: 'Underline' },
                { value: 'line-through', label: <Strikethrough size={12} />, title: 'Strikethrough' },
              ]}
            />
          </Row>
        </Section>
      )}
    </>
  );
}

function LineHeightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1 1.5h10M1 10.5h10M4 8.5l2-5 2 5M4.7 7h2.6" />
    </svg>
  );
}

function LetterIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1 1v10M11 1v10M3.8 8.5l2.2-5 2.2 5M4.5 7h3" />
    </svg>
  );
}
