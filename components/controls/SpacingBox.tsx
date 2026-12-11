import { Link2, Unlink2 } from 'lucide-react';
import { useState } from 'react';
import { editor } from '../../engine/editor';
import { useProp, type PropBinding } from '../../hooks';
import { normaliseInput } from '../../utils/css';
import { NumberField } from './NumberField';
import { IconButton } from './primitives';

/**
 * Padding or margin editor. Linked mode edits horizontal (left/right) and vertical
 * (top/bottom) pairs; unlinked mode exposes all four sides.
 */
export function SpacingBox({ el, box }: { el: Element; box: 'padding' | 'margin' }) {
  const top = useProp(el, `${box}-top`);
  const right = useProp(el, `${box}-right`);
  const bottom = useProp(el, `${box}-bottom`);
  const left = useProp(el, `${box}-left`);
  const symmetric = top.value === bottom.value && left.value === right.value;
  const [linked, setLinked] = useState(symmetric);

  const pair = (a: PropBinding, b: PropBinding, pa: string, pb: string): PropBinding => ({
    value: a.value,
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
    begin: () => editor.begin(),
    commit: () => editor.commit(),
  });

  const min = box === 'padding' ? 0 : undefined;

  return (
    <div className="flex items-start gap-1.5">
      {linked ? (
        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <NumberField
            label={<HIcon />}
            title={`Horizontal ${box} (left & right)`}
            binding={pair(left, right, `${box}-left`, `${box}-right`)}
            min={min}
          />
          <NumberField
            label={<VIcon />}
            title={`Vertical ${box} (top & bottom)`}
            binding={pair(top, bottom, `${box}-top`, `${box}-bottom`)}
            min={min}
          />
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <NumberField label="T" title={`${box} top`} binding={top} min={min} />
          <NumberField label="R" title={`${box} right`} binding={right} min={min} />
          <NumberField label="B" title={`${box} bottom`} binding={bottom} min={min} />
          <NumberField label="L" title={`${box} left`} binding={left} min={min} />
        </div>
      )}
      <IconButton
        title={linked ? 'Edit individual sides' : 'Link horizontal / vertical sides'}
        onClick={() => setLinked(!linked)}
        active={!linked}
      >
        {linked ? <Link2 size={13} /> : <Unlink2 size={13} />}
      </IconButton>
    </div>
  );
}

function HIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1 1v10M11 1v10" />
      <rect x="3.5" y="3.5" width="5" height="5" rx="1" />
    </svg>
  );
}

function VIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M1 1h10M1 11h10" />
      <rect x="3.5" y="3.5" width="5" height="5" rx="1" />
    </svg>
  );
}
