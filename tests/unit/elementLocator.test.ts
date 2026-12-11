import { beforeEach, describe, expect, it } from 'vitest';
import { buildSelector, describeElement, isMeaningfulClass, isStableId, resolveDescriptor } from '../../engine/elementLocator';

beforeEach(() => {
  document.body.innerHTML = `
    <header class="site-header"><nav class="nav"><a href="#">Work</a><a href="#">About</a></nav></header>
    <main>
      <section class="hero" id="hero">
        <h1 class="hero-title css-1x9abz">Welcome</h1>
        <p>Lead</p>
      </section>
      <section class="features">
        <article class="card"><h3 class="card-title">One</h3></article>
        <article class="card"><h3 class="card-title">Two</h3></article>
      </section>
      <div><button data-testid="cta">Go</button></div>
      <div id=":r1:"><span class="sc-AbCdE1">x</span></div>
    </main>`;
});

describe('class and id heuristics', () => {
  it('rejects generated class names', () => {
    expect(isMeaningfulClass('hero-title')).toBe(true);
    expect(isMeaningfulClass('css-1x9abz')).toBe(false);
    expect(isMeaningfulClass('md:flex')).toBe(false);
    expect(isMeaningfulClass('w-[200px]')).toBe(false);
  });
  it('rejects framework ids', () => {
    expect(isStableId('hero')).toBe(true);
    expect(isStableId(':r1:')).toBe(false);
    expect(isStableId('radix-123')).toBe(false);
  });
});

describe('buildSelector', () => {
  it('prefers ids', () => {
    expect(buildSelector(document.getElementById('hero')!).selector).toBe('#hero');
  });
  it('prefers stable data attributes', () => {
    expect(buildSelector(document.querySelector('button')!).selector).toBe('button[data-testid="cta"]');
  });
  it('uses meaningful classes and skips hashed ones', () => {
    const { selector, matchCount } = buildSelector(document.querySelector('h1')!);
    expect(selector).toBe('h1.hero-title');
    expect(matchCount).toBe(1);
  });
  it('adds ancestry or position for repeated elements', () => {
    const second = document.querySelectorAll('.card-title')[1]!;
    const { selector, matchCount } = buildSelector(second);
    expect(matchCount).toBe(1);
    expect(document.querySelector(selector)).toBe(second);
  });
});

describe('describe/resolve', () => {
  it('round-trips an element', () => {
    const el = document.querySelectorAll('.card-title')[1]!;
    const d = describeElement(el);
    expect(d.tag).toBe('h3');
    expect(d.text).toBe('Two');
    expect(d.label).toContain('Two');
    expect(resolveDescriptor(d)).toBe(el);
  });
  it('disambiguates by text when the selector matches several elements', () => {
    const el = document.querySelectorAll('.card-title')[0]!;
    const d = { ...describeElement(el), selector: '.card-title', ambiguous: true, matchCount: 2 };
    expect(resolveDescriptor(d)).toBe(el);
  });
  it('returns null when an element cannot be identified confidently', () => {
    const d = { ...describeElement(document.querySelector('h1')!), selector: 'h3', tag: 'h3', text: 'Missing', path: 'x' };
    expect(resolveDescriptor(d)).toBeNull();
  });
});
