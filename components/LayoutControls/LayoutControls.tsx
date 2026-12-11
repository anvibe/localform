import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, WrapText } from 'lucide-react';
import { editor } from '../../engine/editor';
import { useComputed, useProp } from '../../hooks';
import { AlignGrid } from '../controls/AlignGrid';
import { NumberField } from '../controls/NumberField';
import { IconButton, PropSegmented, Row, Section, SelectField, Segmented } from '../controls/primitives';
import { SpacingBox } from '../controls/SpacingBox';

const DISPLAY_OPTIONS = [
  { value: 'block', label: 'Block' },
  { value: 'flex', label: 'Flex' },
  { value: 'grid', label: 'Grid' },
  { value: 'inline-block', label: 'Inline block' },
  { value: 'inline-flex', label: 'Inline flex' },
  { value: 'inline', label: 'Inline' },
  { value: 'contents', label: 'Contents' },
  { value: 'none', label: 'Hidden (none)' },
];

/** Layout tab for containers: display, flex/grid, alignment, gap, padding and margin. */
export function LayoutControls({ el }: { el: Element }) {
  const cs = useComputed(el)!;
  const display = useProp(el, 'display');
  const direction = useProp(el, 'flex-direction');
  const wrap = useProp(el, 'flex-wrap');
  const gap = useProp(el, 'column-gap');
  const rowGap = useProp(el, 'row-gap');
  const justify = useProp(el, 'justify-content');
  const columns = useProp(el, 'grid-template-columns');
  const alignItems = useProp(el, 'align-items');

  const isFlex = cs.display.includes('flex');
  const isGrid = cs.display.includes('grid');
  const gapBinding = {
    ...gap,
    changed: gap.changed || rowGap.changed,
    set: (v: string | null) => {
      if (isFlex && !cs.flexDirection.startsWith('row')) return editor.setStyle(el, 'row-gap', v);
      if (isFlex) return editor.setStyle(el, 'column-gap', v);
      editor.begin();
      const ok = editor.setStyle(el, 'row-gap', v) && editor.setStyle(el, 'column-gap', v);
      editor.commit();
      return ok;
    },
    reset: () => {
      editor.begin();
      editor.resetProperty(el, 'row-gap');
      editor.resetProperty(el, 'column-gap');
      editor.commit();
    },
    value: isFlex && cs.flexDirection.startsWith('column') ? rowGap.value : gap.value,
  };

  const colCount = isGrid ? cs.gridTemplateColumns.split(' ').filter(Boolean).length : 0;

  return (
    <>
      <Section title="Layout">
        <Segmented
          value={isFlex ? 'flex' : isGrid ? 'grid' : cs.display === 'none' ? 'none' : 'block'}
          changed={display.changed}
          onReset={display.reset}
          onChange={(v) => display.set(v === 'flex' && cs.display.startsWith('inline') ? 'inline-flex' : v)}
          options={[
            { value: 'block', label: 'Block', title: 'display: block' },
            { value: 'flex', label: 'Flex', title: 'display: flex (auto layout)' },
            { value: 'grid', label: 'Grid', title: 'display: grid' },
          ]}
        />
        {!isFlex && !isGrid && (
          <SelectField binding={display} options={DISPLAY_OPTIONS} label="Display" />
        )}

        {isFlex && (
          <div className="flex gap-1.5">
            <AlignGrid el={el} cs={cs} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex gap-1">
                <div className="min-w-0 flex-1">
                  <PropSegmented
                    binding={direction}
                    options={[
                      { value: 'row', label: <ArrowRight size={13} />, title: 'Horizontal (row)' },
                      { value: 'column', label: <ArrowDown size={13} />, title: 'Vertical (column)' },
                      { value: 'row-reverse', label: <ArrowLeft size={13} />, title: 'Row reverse' },
                      { value: 'column-reverse', label: <ArrowUp size={13} />, title: 'Column reverse' },
                    ]}
                  />
                </div>
                <IconButton
                  title={cs.flexWrap === 'wrap' ? 'Wrapping on: click for no wrap' : 'Wrap items'}
                  active={cs.flexWrap === 'wrap'}
                  onClick={() => wrap.set(cs.flexWrap === 'wrap' ? 'nowrap' : 'wrap')}
                >
                  <WrapText size={13} />
                </IconButton>
              </div>
              <Segmented
                value={cs.justifyContent.startsWith('space') ? cs.justifyContent : 'packed'}
                changed={justify.changed}
                onReset={justify.reset}
                onChange={(v) => justify.set(v === 'packed' ? 'flex-start' : v)}
                options={[
                  { value: 'packed', label: 'Packed', title: 'Items packed together (use the pad to position)' },
                  { value: 'space-between', label: 'Between', title: 'Space between items' },
                  { value: 'space-around', label: 'Around', title: 'Space around items' },
                ]}
              />
              <NumberField label="Gap" binding={gapBinding} min={0} title="Gap between items" />
            </div>
          </div>
        )}

        {isGrid && (
          <>
            <Row>
              <NumberField
                label="Cols"
                title="Number of equal columns (or type a grid-template-columns value)"
                binding={{
                  ...columns,
                  value: String(colCount),
                }}
                unit=""
                min={1}
                max={24}
                fromDisplay={(raw) => (/^\d+$/.test(raw.trim()) ? `repeat(${raw.trim()}, minmax(0, 1fr))` : raw)}
              />
              <NumberField label="Gap" binding={gapBinding} min={0} title="Row and column gap" />
            </Row>
            <SelectField
              binding={alignItems}
              label="Align"
              options={[
                { value: 'stretch', label: 'Stretch' },
                { value: 'start', label: 'Start' },
                { value: 'center', label: 'Centre' },
                { value: 'end', label: 'End' },
              ]}
              normalise={(v) => (v === 'normal' ? 'stretch' : v === 'flex-start' ? 'start' : v === 'flex-end' ? 'end' : v)}
            />
          </>
        )}
      </Section>
      <Section title="Padding">
        <SpacingBox el={el} box="padding" />
      </Section>
      <Section title="Margin">
        <SpacingBox el={el} box="margin" />
      </Section>
    </>
  );
}
