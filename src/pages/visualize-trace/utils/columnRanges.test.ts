import { describe, it, expect } from 'vitest';
import { computeColumnRanges, describeRange, formatRangeNumber } from './columnRanges';

describe('computeColumnRanges', () => {
  it('gives min, max, median and a middle-90-percent range', () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({ amount: i }));
    const r = computeColumnRanges(rows, ['amount']).amount;
    expect(r.min).toBe(0);
    expect(r.max).toBe(100);
    expect(r.median).toBe(50);
    expect(r.low).toBe(5);
    expect(r.high).toBe(95);
    expect(r.count).toBe(101);
  });

  it('keeps one huge outlier from stretching the typical range', () => {
    const rows = [...Array.from({ length: 99 }, (_, i) => ({ v: i + 1 })), { v: 1_000_000 }];
    const r = computeColumnRanges(rows, ['v']).v;
    expect(r.max).toBe(1_000_000);
    expect(r.high).toBeLessThan(100);
  });

  it('ignores blanks and text, reads numbers stored as text, and skips empty columns', () => {
    const rows = [{ a: '10' }, { a: '' }, { a: 'n/a' }, { a: 20 }, { a: null }, { b: 'x' }];
    const out = computeColumnRanges(rows, ['a', 'b', 'missing']);
    expect(out.a.count).toBe(2);
    expect(out.a.min).toBe(10);
    expect(out.a.max).toBe(20);
    expect(out.b).toBeUndefined();
    expect(out.missing).toBeUndefined();
  });
});

describe('number formatting', () => {
  it('rounds big numbers to whole numbers and keeps two decimals for small ones', () => {
    expect(formatRangeNumber(12345.6)).toBe('12,346');
    expect(formatRangeNumber(0.12345)).toBe('0.12');
    expect(formatRangeNumber(7)).toBe('7');
  });

  it('describes a range, or one value when both ends match', () => {
    const base = { min: 0, max: 9, median: 5, count: 10 };
    expect(describeRange({ ...base, low: 1, high: 8 })).toBe('1 - 8');
    expect(describeRange({ ...base, low: 3, high: 3 })).toBe('3');
  });
});
