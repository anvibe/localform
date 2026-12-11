import { beforeEach, describe, expect, it } from 'vitest';
import { ChangeSet } from '../../engine/mutationTracker';
import { encodeSnapshot, snapshotDisplay } from '../../engine/textEngine';

let el: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = `<h1 class="title" style="color: red">Hello <em>big</em> world</h1>`;
  el = document.querySelector('h1')!;
});

describe('ChangeSet', () => {
  it('applies style overrides and restores the original inline style', () => {
    const cs = new ChangeSet();
    expect(cs.set(el, 'style', 'font-size', '48px')).toBe(true);
    expect(el.style.fontSize).toBe('48px');
    cs.set(el, 'style', 'color', 'blue');
    expect(el.style.color).toBe('blue');
    expect(cs.size).toBe(2);

    cs.set(el, 'style', 'color', null);
    expect(el.style.color).toBe('red');
    cs.set(el, 'style', 'font-size', null);
    expect(el.style.fontSize).toBe('');
    expect(cs.size).toBe(0);
  });

  it('keeps one consolidated change per property', () => {
    const cs = new ChangeSet();
    for (let i = 40; i <= 72; i++) cs.set(el, 'style', 'font-size', `${i}px`);
    const list = cs.list();
    expect(list).toHaveLength(1);
    expect(list[0]!.value).toBe('72px');
  });

  it('edits text while preserving nested markup', () => {
    const cs = new ChangeSet();
    const em = el.querySelector('em')!;
    const value = encodeSnapshot({ t: ['Hi ', 'small', ' planet'], h: '' });
    cs.set(el, 'text', 'text', value);
    expect(el.textContent).toBe('Hi small planet');
    expect(el.querySelector('em')).toBe(em); // same node, not re-created
    const change = cs.list()[0]!;
    expect(change.displayOriginal).toBe('Hello big world');
    expect(change.displayValue).toBe('Hi small planet');
    cs.set(el, 'text', 'text', null);
    expect(el.textContent).toBe('Hello big world');
  });

  it('restores attributes', () => {
    document.body.innerHTML = `<img src="/a.png" alt="">`;
    const img = document.querySelector('img')!;
    const cs = new ChangeSet();
    cs.set(img, 'attr', 'src', '/b.png');
    expect(img.getAttribute('src')).toBe('/b.png');
    cs.set(img, 'attr', 'src', null);
    expect(img.getAttribute('src')).toBe('/a.png');
  });

  it('groups changes by element with a descriptor', () => {
    const cs = new ChangeSet();
    cs.set(el, 'style', 'font-size', '30px');
    const [group] = cs.grouped();
    expect(group!.descriptor.selector).toBe('h1.title');
    expect(snapshotDisplay(encodeSnapshot({ t: ['a', 'b'], h: '' }))).toBe('ab');
  });
});
