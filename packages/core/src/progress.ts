/** Reading progress by coverage (READER_SPECIFICATION 6). */
import { type ContentMap, sectionStarts } from './content-map.ts';
import { mergeRanges, overlapLength, type Range } from './ranges.ts';

const WORDS_PER_MINUTE = 250;
const CHARS_PER_WORD = 5.5;
const MIN_DWELL_MS = 2000;
/** Fraction of the expected reading time a passage must stay on screen. */
const DWELL_FRACTION = 0.25;
/** The app asks once, from here on, whether the book was finished. It never decides alone. */
export const ASK_FINISHED_AT = 97;

export const minDwellMs = (chars: number): number =>
  Math.max(MIN_DWELL_MS, (DWELL_FRACTION * (chars / CHARS_PER_WORD) * 60_000) / WORDS_PER_MINUTE);

export interface Visible {
  range: Range;
  since: number;
}

/**
 * What counts as read when the reader moves on from `visible`. The caller invokes it only when the
 * user advances: jumping elsewhere, or going back, records nothing.
 */
export function effectiveRead(visible: Visible, now: number): Range | null {
  const [start, end] = visible.range;
  if (end <= start) return null;
  return now - visible.since >= minDwellMs(end - start) ? visible.range : null;
}

const countable = (map: ContentMap): Range[] => {
  const starts = sectionStarts(map);
  return mergeRanges(
    map.sections
      .filter((s) => s.countsForProgress)
      .map((s) => [starts[s.index] ?? 0, (starts[s.index] ?? 0) + s.text.length] as const),
  );
};

/** 0..100. It reaches 100 only when every countable character is covered. */
export function readingPercentage(map: ContentMap, read: readonly Range[]): number {
  const total = countable(map);
  const size = total.reduce((n, [a, b]) => n + b - a, 0);
  if (size === 0) return 0;
  return Math.floor((overlapLength(mergeRanges(read), total) * 1000) / size) / 10;
}
