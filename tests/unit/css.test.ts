import { describe, expect, it } from 'vitest';
import { displayColor, normaliseInput, parseNumeric, toHex, withAlpha } from '../../utils/css';

describe('parseNumeric', () => {
  it('parses numbers with units', () => {
    expect(parseNumeric('48px')).toEqual({ number: 48, unit: 'px' });
    expect(parseNumeric('-2.5em')).toEqual({ number: -2.5, unit: 'em' });
    expect(parseNumeric('1.2')).toEqual({ number: 1.2, unit: '' });
    expect(parseNumeric('50%')).toEqual({ number: 50, unit: '%' });
  });
  it('returns null for keywords', () => {
    expect(parseNumeric('auto')).toBeNull();
    expect(parseNumeric('normal')).toBeNull();
  });
});

describe('normaliseInput', () => {
  it('adds the default unit to bare numbers only', () => {
    expect(normaliseInput('24', 'px')).toBe('24px');
    expect(normaliseInput('2rem', 'px')).toBe('2rem');
    expect(normaliseInput('auto', 'px')).toBe('auto');
    expect(normaliseInput('1.4', '')).toBe('1.4');
  });
});

describe('colours', () => {
  it('converts computed colours to hex', () => {
    expect(toHex('rgb(139, 92, 246)')).toBe('#8B5CF6');
    expect(toHex('#fff')).toBe('#FFFFFF');
    expect(toHex('rgba(0, 0, 0, 0.5)')).toBe('#000000');
  });
  it('formats colours for display', () => {
    expect(displayColor('rgba(0, 0, 0, 0)')).toBe('transparent');
    expect(displayColor('rgba(255, 0, 0, 0.5)')).toBe('#FF0000 50%');
  });
  it('applies alpha', () => {
    expect(withAlpha('#ff0000', 1)).toBe('#FF0000');
    expect(withAlpha('#ff0000', 0.25)).toBe('rgba(255, 0, 0, 0.25)');
  });
});
