import { editor } from '../../engine/editor';

const POS = ['flex-start', 'center', 'flex-end'] as const;

function norm(v: string): string {
  if (v === 'start' || v === 'left' || v === 'normal' || v === 'stretch' || v === 'baseline') return 'flex-start';
  if (v === 'end' || v === 'right') return 'flex-end';
  return v;
}

/**
 * Figma-style 3×3 alignment pad for flex containers. The horizontal axis maps to
 * justify-content in a row and to align-items in a column (and vice versa).
 */
export function AlignGrid({ el, cs }: { el: Element; cs: CSSStyleDeclaration }) {
  const column = cs.flexDirection.startsWith('column');
  const justify = norm(cs.justifyContent);
  const align = norm(cs.alignItems);
  const spaced = justify.startsWith('space');

  const x = column ? align : justify;
  const y = column ? justify : align;

  const set = (cx: string, cy: string) => {
    editor.setStyles(
      el,
      column
        ? { 'align-items': cx, ...(spaced ? {} : { 'justify-content': cy }) }
        : { 'justify-content': spaced ? cs.justifyContent : cx, 'align-items': cy },
      'Align',
    );
  };

  return (
    <div className="grid h-[58px] w-[58px] shrink-0 grid-cols-3 grid-rows-3 gap-0 rounded-md bg-lf-input p-1">
      {POS.map((py) =>
        POS.map((px) => {
          const activeX = spaced && !column ? true : x === px;
          const activeY = spaced && column ? true : y === py;
          const active = activeX && activeY;
          return (
            <button
              key={`${px}-${py}`}
              title={`${column ? 'Align' : 'Justify'} ${px.replace('flex-', '')} · ${column ? 'Justify' : 'Align'} ${py.replace('flex-', '')}`}
              onClick={() => set(px, py)}
              className="group flex items-center justify-center"
            >
              <span
                className={`rounded-[2px] transition-all ${
                  active
                    ? `bg-lf-accent ${column ? 'h-1 w-3' : 'h-3 w-1'}`
                    : 'h-1 w-1 bg-zinc-500 group-hover:bg-zinc-300'
                }`}
              />
            </button>
          );
        }),
      )}
    </div>
  );
}
