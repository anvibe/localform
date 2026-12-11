import { describe, expect, it } from 'vitest';
import { promoteSplitText } from '../../engine/selection';

describe('promoteSplitText', () => {
  it('selects the whole heading when a single letter is clicked', () => {
    document.body.innerHTML =
      '<section><h1 id="t"><div class="w"><div>F</div><div>i</div><div>r</div></div><div class="w"><div>u</div><div>p</div></div></h1></section>';
    const letter = document.querySelector('#t .w div')!;
    expect(promoteSplitText(letter).id).toBe('t');
  });

  it('leaves normal elements alone', () => {
    document.body.innerHTML = '<div id="card"><h2 id="h">Hello world</h2><span id="b">New</span></div>';
    expect(promoteSplitText(document.getElementById('h')!).id).toBe('h');
    expect(promoteSplitText(document.getElementById('b')!).id).toBe('b');
  });

  it('does not promote a lone short label', () => {
    document.body.innerHTML = '<p id="p">Price <span id="s">€</span> 20</p>';
    expect(promoteSplitText(document.getElementById('s')!).id).toBe('s');
  });
});
