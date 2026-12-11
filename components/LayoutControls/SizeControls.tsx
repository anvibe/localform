import { ChevronLeft, ChevronRight } from 'lucide-react';
import { editor } from '../../engine/editor';
import { useComputed, useProp } from '../../hooks';
import { NumberField } from '../controls/NumberField';
import { IconButton, PropSegmented, Row, Section } from '../controls/primitives';
import { SpacingBox } from '../controls/SpacingBox';

function SizePresets({ el, axis }: { el: Element; axis: 'width' | 'height' }) {
  const parent = el.parentElement ? getComputedStyle(el.parentElement) : null;
  const inFlexMain =
    !!parent && parent.display.includes('flex') && (axis === 'width') === parent.flexDirection.startsWith('row');
  return (
    <div className="flex gap-0.5">
      <button
        title={`Hug contents (${axis}: fit-content)`}
        onClick={() => editor.setStyle(el, axis, 'fit-content')}
        className="rounded px-1.5 text-[10.5px] text-lf-muted hover:bg-lf-input hover:text-lf-text"
      >
        Hug
      </button>
      <button
        title={inFlexMain ? 'Fill container (flex: 1 1 0%)' : `Fill container (${axis}: 100%)`}
        onClick={() =>
          inFlexMain
            ? editor.setStyles(el, { flex: '1 1 0%' }, 'Fill')
            : editor.setStyle(el, axis, '100%')
        }
        className="rounded px-1.5 text-[10.5px] text-lf-muted hover:bg-lf-input hover:text-lf-text"
      >
        Fill
      </button>
      <button
        title={`Automatic ${axis}`}
        onClick={() => editor.setStyle(el, axis, 'auto')}
        className="rounded px-1.5 text-[10.5px] text-lf-muted hover:bg-lf-input hover:text-lf-text"
      >
        Auto
      </button>
    </div>
  );
}

export function ReorderRow({ el }: { el: Element }) {
  useComputed(el); // re-render on changes
  const info = editor.reorderInfo(el);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-[11px] text-lf-muted" title={info.reason}>
        {info.ok ? `Position ${info.index + 1} of ${info.count}` : info.reason}
      </span>
      <div className="flex gap-0.5">
        <IconButton title="Move earlier (CSS order)" disabled={!info.ok || info.index <= 0} onClick={() => editor.reorder(el, -1)}>
          <ChevronLeft size={14} />
        </IconButton>
        <IconButton
          title="Move later (CSS order)"
          disabled={!info.ok || info.index >= info.count - 1}
          onClick={() => editor.reorder(el, 1)}
        >
          <ChevronRight size={14} />
        </IconButton>
      </div>
    </div>
  );
}

/** Width/height and min/max constraints. */
export function SizeControls({ el, withConstraints = true, lockRatio = false }: { el: Element; withConstraints?: boolean; lockRatio?: boolean }) {
  const width = useProp(el, 'width');
  const height = useProp(el, 'height');
  const minW = useProp(el, 'min-width');
  const maxW = useProp(el, 'max-width');
  const overflow = useProp(el, 'overflow');
  const rect = el.getBoundingClientRect();
  const ratio = rect.height > 0 ? rect.width / rect.height : 1;

  const widthBinding = lockRatio
    ? {
        ...width,
        set: (v: string | null) => {
          editor.begin();
          const ok = editor.setStyle(el, 'width', v);
          const w = parseFloat(getComputedStyle(el).width);
          if (ok && v && Number.isFinite(w)) editor.setStyle(el, 'height', `${Math.round(w / ratio)}px`);
          editor.commit();
          return ok;
        },
      }
    : width;

  return (
    <Section title="Size" action={<SizePresets el={el} axis="width" />}>
      <Row>
        <NumberField label="W" binding={widthBinding} min={0} title="Width (px, %, auto…)" />
        <NumberField label="H" binding={height} min={0} title="Height (px, %, auto…)" />
      </Row>
      {withConstraints && (
        <>
          <Row>
            <NumberField label="Min" binding={minW} min={0} title="Min width" placeholder="none" />
            <NumberField label="Max" binding={maxW} min={0} title="Max width" toDisplay={(v) => v} placeholder="none" />
          </Row>
          <PropSegmented
            binding={overflow}
            normalise={(v) => v.split(' ')[0] ?? v}
            options={[
              { value: 'visible', label: 'Visible', title: 'overflow: visible' },
              { value: 'hidden', label: 'Hidden', title: 'overflow: hidden (clip content)' },
              { value: 'auto', label: 'Scroll', title: 'overflow: auto (scroll when needed)' },
            ]}
          />
        </>
      )}
    </Section>
  );
}

/** "Box" tab for text, buttons and images: size, spacing and position in parent. */
export function BoxControls({ el, lockRatio }: { el: Element; lockRatio?: boolean }) {
  return (
    <>
      <SizeControls el={el} withConstraints={false} lockRatio={lockRatio} />
      <Section title="Padding">
        <SpacingBox el={el} box="padding" />
      </Section>
      <Section title="Margin">
        <SpacingBox el={el} box="margin" />
      </Section>
      <Section title="Arrange">
        <ReorderRow el={el} />
      </Section>
    </>
  );
}

/** "Size" tab for containers. */
export function ContainerSizeControls({ el }: { el: Element }) {
  return (
    <>
      <SizeControls el={el} />
      <Section title="Arrange">
        <ReorderRow el={el} />
      </Section>
    </>
  );
}
