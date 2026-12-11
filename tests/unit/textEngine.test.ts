import { describe, expect, it } from 'vitest';
import { applySnapshot, canEditText, sanitiseHtml, setPrimaryText, snapshotText } from '../../engine/textEngine';

describe('textEngine', () => {
  it('allows inline markup but refuses nested blocks', () => {
    document.body.innerHTML = `<p id="a">Hi <strong>there</strong></p><div id="b"><p>One</p><p>Two</p></div>`;
    expect(canEditText(document.getElementById('a')!).ok).toBe(true);
    expect(canEditText(document.getElementById('b')!).ok).toBe(false);
  });

  it('restores snapshots by reusing text nodes', () => {
    document.body.innerHTML = `<p>Hello <b>you</b></p>`;
    const p = document.querySelector('p')!;
    const before = snapshotText(p);
    const b = p.querySelector('b')!;
    b.firstChild!.textContent = 'them';
    applySnapshot(p, before);
    expect(p.textContent).toBe('Hello you');
    expect(p.querySelector('b')).toBe(b);
  });

  it('changes only the primary text of a button with an icon', () => {
    document.body.innerHTML = `<button><svg></svg> Book a call </button>`;
    const btn = document.querySelector('button')!;
    setPrimaryText(btn, 'Get in touch');
    expect(btn.querySelector('svg')).not.toBeNull();
    expect(btn.textContent).toBe(' Get in touch ');
  });

  it('strips scripts and handlers from fallback HTML', () => {
    const out = sanitiseHtml('<img src=x onerror="alert(1)"><script>alert(1)</script><a href="javascript:void(0)">x</a>');
    expect(out).not.toContain('onerror');
    expect(out).not.toContain('<script');
    expect(out).not.toContain('javascript:');
  });
});
