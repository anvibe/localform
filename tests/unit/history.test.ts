import { describe, expect, it } from 'vitest';
import { consolidate, History } from '../../engine/history';
import type { HistoryOp } from '../../types';

const op = (after: string | null, before: string | null, property = 'font-size'): HistoryOp => ({
  elementKey: 'el_1',
  kind: 'style',
  property,
  before,
  after,
});

describe('consolidate', () => {
  it('merges a drag into one operation', () => {
    const ops = [op('49px', null), op('50px', '49px'), op('72px', '50px')];
    expect(consolidate(ops)).toEqual([op('72px', null)]);
  });
  it('drops operations that end where they started', () => {
    expect(consolidate([op('49px', null), op(null, '49px')])).toEqual([]);
  });
});

describe('History', () => {
  it('records, undoes and redoes', () => {
    const h = new History();
    h.record(op('20px', null));
    h.record(op('30px', '20px'));
    expect(h.canUndo).toBe(true);
    expect(h.undo()?.ops[0]?.before).toBe('20px');
    expect(h.undo()?.ops[0]?.before).toBe(null);
    expect(h.canUndo).toBe(false);
    expect(h.redo()?.ops[0]?.after).toBe('20px');
  });
  it('treats a transaction as a single step', () => {
    const h = new History();
    h.begin();
    for (let i = 1; i <= 20; i++) h.record(op(`${40 + i}px`, i === 1 ? null : `${39 + i}px`));
    h.commit();
    const entry = h.undo();
    expect(entry?.ops).toHaveLength(1);
    expect(entry?.ops[0]).toMatchObject({ before: null, after: '60px' });
    expect(h.canUndo).toBe(false);
  });
  it('supports nested transactions', () => {
    const h = new History();
    h.begin();
    h.record(op('10px', null, 'padding-top'));
    h.begin();
    h.record(op('10px', null, 'padding-bottom'));
    h.commit();
    expect(h.canUndo).toBe(false);
    h.commit();
    expect(h.undo()?.ops).toHaveLength(2);
  });
  it('clears redo after a new change', () => {
    const h = new History();
    h.record(op('20px', null));
    h.undo();
    h.record(op('25px', null));
    expect(h.canRedo).toBe(false);
  });
});
