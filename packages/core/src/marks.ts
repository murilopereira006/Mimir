/** Geometry of marks over the text: selection limits and overlaps (READER_SPECIFICATION 3). */
import type { ContentSection } from './content-map.ts';
import { mergeRanges, type Range } from './ranges.ts';

const WORD = /[\p{L}\p{M}\p{N}]/u;

/** Widens a selection to whole words and drops the blank space around it. */
export function snapToWords(text: string, start: number, end: number): Range {
  let from = Math.max(0, start);
  let to = Math.min(text.length, end);
  while (from < to && /\s/.test(text[from] as string)) from++;
  while (to > from && /\s/.test(text[to - 1] as string)) to--;
  if (to <= from) return [from, from];
  while (from > 0 && WORD.test(text[from - 1] as string) && WORD.test(text[from] as string)) from--;
  while (to < text.length && WORD.test(text[to] as string) && WORD.test(text[to - 1] as string)) to++;
  return [from, to];
}

export function expandToSentences(section: Pick<ContentSection, 'sentences'>, start: number, end: number): Range {
  const first = section.sentences.find((s) => s.end > start);
  const last = section.sentences.findLast((s) => s.start < end);
  return [Math.min(start, first?.start ?? start), Math.max(end, last?.end ?? end)];
}

export function expandToParagraphs(text: string, start: number, end: number): Range {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const to = text.indexOf('\n', Math.max(start, end - 1));
  return [from, to < 0 ? text.length : to];
}

export interface Span {
  id: string;
  start: number;
  end: number;
}

export const overlaps = (a: Omit<Span, 'id'>, b: Omit<Span, 'id'>): boolean => a.start < b.end && b.start < a.end;

/** Smallest first: the list shown when one tap hits several marks. */
export const bySize = <T extends Omit<Span, 'id'>>(spans: readonly T[]): T[] =>
  [...spans].sort((a, b) => a.end - a.start - (b.end - b.start));

export interface Slice {
  start: number;
  end: number;
  /** The most recent span covering the slice. */
  id: string;
  /** How many spans cover it. */
  count: number;
}

/**
 * Cuts overlapping highlights into pieces that do not overlap, so their backgrounds never add up.
 * `spans` comes oldest first.
 */
export function flatten(spans: readonly Span[]): Slice[] {
  const cuts = [...new Set(spans.flatMap((s) => [s.start, s.end]))].sort((a, b) => a - b);
  const out: Slice[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [start, end] = [cuts[i] as number, cuts[i + 1] as number];
    const covering = spans.filter((s) => s.start < end && s.end > start);
    const top = covering.at(-1);
    if (!top) continue;
    const last = out.at(-1);
    if (last && last.end === start && last.id === top.id && last.count === covering.length) last.end = end;
    else out.push({ start, end, id: top.id, count: covering.length });
  }
  return out;
}

type Sections = readonly Pick<ContentSection, 'href' | 'index' | 'text' | 'sentences'>[];

/**
 * Carries read ranges, as offsets in the whole book, over to another version of the file: a sentence
 * that was read stays read wherever the same sentence is now.
 */
export function remapRanges(from: Sections, to: Sections, ranges: readonly Range[]): Range[] {
  const starts = (sections: Sections) => {
    let at = 0;
    return sections.map((s) => {
      const start = at;
      at += s.text.length;
      return start;
    });
  };
  const [oldStarts, newStarts] = [starts(from), starts(to)];
  const out: Range[] = [];
  from.forEach((section, i) => {
    const target = to.findIndex((s) => s.href === section.href);
    const next = to[target];
    if (!next) return;
    const base = oldStarts[i] as number;
    const newBase = newStarts[target] as number;
    let cursor = 0;
    for (const sentence of section.sentences) {
      const [a, b] = [base + sentence.start, base + sentence.end];
      const covered = ranges.reduce((n, [x, y]) => n + Math.max(0, Math.min(y, b) - Math.max(x, a)), 0);
      if (covered * 2 < b - a) continue;
      const text = section.text.slice(sentence.start, sentence.end);
      let found = next.text.indexOf(text, cursor);
      if (found < 0) found = next.text.indexOf(text);
      if (found < 0) continue;
      cursor = found + text.length;
      // One more character joins a sentence to the space that follows it.
      out.push([newBase + found, newBase + Math.min(next.text.length, found + text.length + 1)]);
    }
  });
  return mergeRanges(out);
}
