import { describe, expect, it } from 'vitest';
import { mergeRanges, type Range, ReadingTracker } from '../src/index.ts';

describe('reading tracker', () => {
  it('counts a page when the reader stays and moves on', () => {
    const t = new ReadingTracker();
    t.show([0, 100], 0);
    expect(t.show([101, 200], 5000)).toEqual([[0, 100]]);
  });

  it('does not count pages flipped quickly', () => {
    const t = new ReadingTracker();
    t.show([0, 1000], 0);
    expect(t.show([1000, 2000], 500)).toEqual([]);
    expect(t.show([2000, 3000], 1000)).toEqual([]);
  });

  it('records nothing for a trip to the end and back', () => {
    const t = new ReadingTracker();
    t.show([0, 100], 0);
    expect(t.show([9000, 9100], 60_000)).toEqual([]);
    expect(t.show([0, 100], 120_000)).toEqual([]);
  });

  it('records nothing when the reader jumps or goes back', () => {
    const t = new ReadingTracker();
    t.show([500, 600], 0);
    expect(t.show([400, 500], 10_000)).toEqual([]);
    t.reset();
    expect(t.show([520, 620], 20_000)).toEqual([]);
  });

  it('accumulates small scroll steps', () => {
    const t = new ReadingTracker();
    const read: Range[] = [];
    for (let i = 0; i <= 10; i++) read.push(...t.show([i * 100, i * 100 + 500], i * 6000));
    expect(mergeRanges(read)).toEqual([[0, 1000]]);
  });

  it('ignores time in the background', () => {
    const t = new ReadingTracker();
    t.show([0, 100], 0);
    t.setActive(false, 100);
    t.setActive(true, 60_000);
    expect(t.show([100, 200], 60_500)).toEqual([]);
  });

  it('counts the last page when the reader turns past it', () => {
    const t = new ReadingTracker();
    t.show([900, 1000], 0);
    expect(t.finishPage(3000)).toEqual([[900, 1000]]);
  });
});
