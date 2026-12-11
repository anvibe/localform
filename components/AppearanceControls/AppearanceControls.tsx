import { Minus } from 'lucide-react';
import { useProp } from '../../hooks';
import { roundTo } from '../../utils/css';
import { ColorField } from '../controls/ColorField';
import { NumberField } from '../controls/NumberField';
import { PropSegmented, Row, Section, SelectField, TextField } from '../controls/primitives';

export const SHADOWS: Record<string, string> = {
  none: 'none',
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.08)',
  md: '0 4px 12px -2px rgba(0, 0, 0, 0.12), 0 2px 4px -2px rgba(0, 0, 0, 0.08)',
  lg: '0 16px 40px -8px rgba(0, 0, 0, 0.2), 0 6px 12px -6px rgba(0, 0, 0, 0.12)',
};

function shadowPreset(v: string): string {
  if (v === 'none') return 'none';
  const blur = /(\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px/.exec(v);
  if (!blur) return 'custom';
  const b = parseFloat(blur[3]!);
  return b <= 3 ? 'sm' : b <= 14 ? 'md' : 'lg';
}

export const opacityDisplay = {
  toDisplay: (v: string) => `${roundTo(parseFloat(v) * 100, 0)}%`,
  fromDisplay: (raw: string) => {
    const n = parseFloat(raw);
    return Number.isNaN(n) ? raw : String(roundTo(Math.max(0, Math.min(100, n)) / 100, 3));
  },
};

export function RadiusField({ el }: { el: Element }) {
  const radius = useProp(el, 'border-radius');
  return <NumberField label={<RadiusIcon />} binding={radius} min={0} title="Corner radius" />;
}

export function OpacityField({ el }: { el: Element }) {
  const opacity = useProp(el, 'opacity');
  return <NumberField label="Op" binding={opacity} unit="" min={0} max={100} title="Opacity" {...opacityDisplay} />;
}

export function BorderControls({ el }: { el: Element }) {
  const width = useProp(el, 'border-width');
  const style = useProp(el, 'border-style');
  const color = useProp(el, 'border-color');
  return (
    <Section title="Border">
      <Row>
        <NumberField label="W" binding={width} min={0} title="Border width" />
        <SelectField
          binding={style}
          normalise={(v) => v.split(' ')[0] ?? v}
          options={[
            { value: 'none', label: 'None' },
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'dotted', label: 'Dotted' },
            { value: 'double', label: 'Double' },
          ]}
        />
      </Row>
      <ColorField binding={{ ...color, value: color.value.split(' rgb')[0] ?? color.value }} />
    </Section>
  );
}

export function ShadowControls({ el }: { el: Element }) {
  const shadow = useProp(el, 'box-shadow');
  const preset = shadowPreset(shadow.value);
  return (
    <Section title="Shadow">
      <PropSegmented
        binding={{ ...shadow, value: preset, set: (v) => (v === 'custom' ? true : shadow.set(SHADOWS[v ?? 'none'] ?? v)) }}
        options={[
          { value: 'none', label: <Minus size={12} />, title: 'No shadow' },
          { value: 'sm', label: 'S', title: 'Small shadow' },
          { value: 'md', label: 'M', title: 'Medium shadow' },
          { value: 'lg', label: 'L', title: 'Large shadow' },
        ]}
      />
      {preset === 'custom' && <TextField value={shadow.value} mono onCommit={(v) => shadow.set(v)} title="box-shadow" />}
    </Section>
  );
}

/** Appearance ("Style") tab: fill, radius, opacity, border and shadow. */
export function AppearanceControls({ el, withFill = true }: { el: Element; withFill?: boolean }) {
  const bg = useProp(el, 'background-color');
  return (
    <>
      <Section title="Fill">
        {withFill && <ColorField binding={bg} />}
        <Row>
          <RadiusField el={el} />
          <OpacityField el={el} />
        </Row>
      </Section>
      <BorderControls el={el} />
      <ShadowControls el={el} />
    </>
  );
}

function RadiusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1.5 10.5V6a4.5 4.5 0 0 1 4.5-4.5h4.5" />
    </svg>
  );
}
