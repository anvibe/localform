import { editor } from '../../engine/editor';
import { primaryText } from '../../engine/textEngine';
import { useComputed, useProp, type PropBinding } from '../../hooks';
import { normaliseInput } from '../../utils/css';
import { RadiusField } from '../AppearanceControls/AppearanceControls';
import { ColorField } from '../controls/ColorField';
import { NumberField } from '../controls/NumberField';
import { Row, Section, SelectField, TextField } from '../controls/primitives';

function pairBinding(el: Element, a: PropBinding, b: PropBinding, pa: string, pb: string): PropBinding {
  return {
    ...a,
    changed: a.changed || b.changed,
    set: (v) => {
      const css = v === null ? null : normaliseInput(v, 'px');
      editor.begin();
      const ok = editor.setStyle(el, pa, css) && editor.setStyle(el, pb, css);
      editor.commit();
      return ok;
    },
    reset: () => {
      editor.begin();
      editor.resetProperty(el, pa);
      editor.resetProperty(el, pb);
      editor.commit();
    },
  };
}

/** Main tab for buttons and button-like links. */
export function ButtonControls({ el }: { el: Element }) {
  useComputed(el);
  const size = useProp(el, 'font-size');
  const weight = useProp(el, 'font-weight');
  const color = useProp(el, 'color');
  const bg = useProp(el, 'background-color');
  const pl = useProp(el, 'padding-left');
  const pr = useProp(el, 'padding-right');
  const pt = useProp(el, 'padding-top');
  const pb = useProp(el, 'padding-bottom');
  const width = useProp(el, 'width');
  const isInput = el instanceof HTMLInputElement;
  const text = isInput ? el.value : primaryText(el);

  return (
    <>
      <Section title="Content">
        <TextField
          value={text}
          label="Text"
          onCommit={(v) => (isInput ? editor.replaceAttr(el, 'value', v) : editor.setText(el, v))}
        />
      </Section>
      <Section title="Text">
        <Row>
          <NumberField label="Size" binding={size} min={1} />
          <SelectField
            binding={weight}
            options={['300', '400', '500', '600', '700', '800'].map((w) => ({ value: w, label: w }))}
            label="Wt"
          />
        </Row>
        <ColorField binding={color} label="Text" />
      </Section>
      <Section title="Button">
        <ColorField binding={bg} label="Fill" />
        <Row>
          <NumberField label="↔" title="Horizontal padding" binding={pairBinding(el, pl, pr, 'padding-left', 'padding-right')} min={0} />
          <NumberField label="↕" title="Vertical padding" binding={pairBinding(el, pt, pb, 'padding-top', 'padding-bottom')} min={0} />
        </Row>
        <Row>
          <RadiusField el={el} />
          <NumberField label="W" binding={width} min={0} title="Width" />
        </Row>
      </Section>
    </>
  );
}
