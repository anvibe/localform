import { AlertTriangle, ImageUp, Lock, Unlock } from 'lucide-react';
import { useRef, useState } from 'react';
import { editor } from '../../engine/editor';
import { useComputed, useProp } from '../../hooks';
import { useEditor } from '../../store/editorStore';
import { OpacityField, RadiusField } from '../AppearanceControls/AppearanceControls';
import { NumberField } from '../controls/NumberField';
import { IconButton, PropSegmented, Row, Section, SelectField } from '../controls/primitives';

export function ImageControls({ el }: { el: Element }) {
  useComputed(el);
  useEditor((s) => s.version);
  const width = useProp(el, 'width');
  const height = useProp(el, 'height');
  const fit = useProp(el, 'object-fit');
  const position = useProp(el, 'object-position');
  const [locked, setLocked] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const isImg = el instanceof HTMLImageElement;
  const srcChange = editor.changes.getChange(el, 'attr', 'src');
  const rect = el.getBoundingClientRect();
  const ratio = rect.height > 0 ? rect.width / rect.height : 1;

  const sized = (axis: 'width' | 'height') => ({
    ...(axis === 'width' ? width : height),
    set: (v: string | null) => {
      editor.begin();
      const ok = editor.setStyle(el, axis, v);
      if (ok && v && locked) {
        const cs = getComputedStyle(el);
        const n = parseFloat(axis === 'width' ? cs.width : cs.height);
        if (Number.isFinite(n)) {
          editor.setStyle(el, axis === 'width' ? 'height' : 'width', `${Math.round(axis === 'width' ? n / ratio : n * ratio)}px`);
        }
      }
      editor.commit();
      return ok;
    },
  });

  return (
    <>
      <Section title="Image">
        {isImg ? (
          <>
            <div className="flex gap-1.5">
              <input
                key={(el as HTMLImageElement).currentSrc}
                defaultValue={srcChange?.temporary ? '' : el.getAttribute('src') ?? ''}
                placeholder="Image URL or /assets/path.png"
                spellCheck={false}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                onBlur={(e) => {
                  const v = e.currentTarget.value.trim();
                  if (v && v !== el.getAttribute('src') && !/^\s*javascript:/i.test(v)) editor.replaceImage(el, v, false);
                }}
                className="h-7 min-w-0 flex-1 rounded-md bg-lf-input px-2 font-mono text-[11px] ring-1 ring-inset ring-transparent focus:ring-lf-accent"
              />
              <IconButton title="Preview a local file" onClick={() => fileRef.current?.click()}>
                <ImageUp size={14} />
              </IconButton>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) editor.replaceImage(el, URL.createObjectURL(file), true);
                  e.target.value = '';
                }}
              />
            </div>
            {srcChange?.temporary && (
              <div className="flex items-start gap-1.5 rounded-md bg-amber-500/10 px-2 py-1.5 text-[11px] leading-[15px] text-amber-200">
                <AlertTriangle size={12} className="mt-px" />
                <span>Temporary local preview. Add the file to your project to make it permanent.</span>
              </div>
            )}
          </>
        ) : (
          <p className="text-[11px] text-lf-muted">Source replacement is available for &lt;img&gt; elements.</p>
        )}
        <div className="flex gap-1.5">
          <div className="grid flex-1 grid-cols-2 gap-1.5">
            <NumberField label="W" binding={sized('width')} min={0} />
            <NumberField label="H" binding={sized('height')} min={0} />
          </div>
          <IconButton title={locked ? 'Aspect ratio locked' : 'Aspect ratio unlocked'} active={locked} onClick={() => setLocked(!locked)}>
            {locked ? <Lock size={12} /> : <Unlock size={12} />}
          </IconButton>
        </div>
      </Section>
      <Section title="Fit">
        <PropSegmented
          binding={fit}
          options={[
            { value: 'fill', label: 'Fill', title: 'object-fit: fill (stretch)' },
            { value: 'cover', label: 'Cover', title: 'object-fit: cover' },
            { value: 'contain', label: 'Contain', title: 'object-fit: contain' },
          ]}
        />
        <SelectField
          binding={position}
          label="Position"
          options={[
            { value: '50% 50%', label: 'Centre' },
            { value: '50% 0%', label: 'Top' },
            { value: '50% 100%', label: 'Bottom' },
            { value: '0% 50%', label: 'Left' },
            { value: '100% 50%', label: 'Right' },
          ]}
        />
        <Row>
          <RadiusField el={el} />
          <OpacityField el={el} />
        </Row>
      </Section>
    </>
  );
}
