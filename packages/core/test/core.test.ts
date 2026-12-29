import { describe, expect, it } from 'vitest';
import {
  type ContentMap,
  effectiveRead,
  mergeRanges,
  minDwellMs,
  parseContentMap,
  parseRanges,
  readingPercentage,
  searchBook,
  splitSentences,
  uuidv7,
} from '../src/index.ts';

const section = (index: number, text: string, countsForProgress = true) => ({
  index,
  href: `c${index}.xhtml`,
  text,
  sentences: [],
  countsForProgress,
});
const map: ContentMap = {
  textIndexVersion: 1,
  fileSha256: 'x',
  lang: 'pt-BR',
  sections: [section(0, 'S'.repeat(50), false), section(1, 'a'.repeat(100)), section(2, 'b'.repeat(100))],
};

describe('ranges', () => {
  it('merges overlapping and touching ranges', () => {
    expect(
      mergeRanges([
        [5, 9],
        [0, 3],
        [3, 6],
        [20, 20],
      ]),
    ).toEqual([[0, 9]]);
  });
  it('rejects damaged storage values', () => {
    expect(parseRanges('not json')).toEqual([]);
    expect(parseRanges('[[1,2],["a",3],4]')).toEqual([[1, 2]]);
  });
});

describe('progress', () => {
  it('ignores sections that do not count', () => {
    expect(readingPercentage(map, [[0, 50]])).toBe(0);
    expect(readingPercentage(map, [[50, 150]])).toBe(50);
    expect(readingPercentage(map, [[0, 250]])).toBe(100);
  });
  it('counts a passage once however many times it is read', () => {
    expect(
      readingPercentage(map, [
        [50, 150],
        [60, 150],
      ]),
    ).toBe(50);
  });
  it('requires a quarter of the expected time, at least two seconds', () => {
    expect(minDwellMs(10)).toBe(2000);
    expect(effectiveRead({ range: [0, 100], since: 0 }, 1999)).toBeNull();
    expect(effectiveRead({ range: [0, 100], since: 0 }, 2000)).toEqual([0, 100]);
    expect(effectiveRead({ range: [0, 11_000], since: 0 }, 60_000)).toBeNull();
    expect(effectiveRead({ range: [0, 11_000], since: 0 }, 120_000)).toEqual([0, 11_000]);
  });
});

describe('text', () => {
  it('does not split after common abbreviations', () => {
    const text = 'O Sr. Silva chegou. Depois saiu.';
    expect(splitSentences(text, 'pt-BR').map((s) => text.slice(s.start, s.end))).toEqual([
      'O Sr. Silva chegou.',
      'Depois saiu.',
    ]);
  });
  it('searches ignoring case and accents, with offsets in the original text', () => {
    const book: ContentMap = { ...map, sections: [section(0, 'A canção da Água.')] };
    expect(searchBook(book, 'agua')[0]).toMatchObject({ offset: 12, match: 'Água' });
  });
  it('rebuilds a map from another index version', () => {
    expect(parseContentMap(JSON.stringify(map))).not.toBeNull();
    expect(parseContentMap(JSON.stringify({ ...map, textIndexVersion: 0 }))).toBeNull();
    expect(parseContentMap('{')).toBeNull();
  });
  it('creates time ordered UUIDv7', () => {
    const [a, b] = [uuidv7(1000), uuidv7(2000)];
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
  });
});
