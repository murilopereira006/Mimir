/**
 * Where an annotation sits in a book, and how to find it again when the file changes
 * (READER_SPECIFICATION 5). Offsets are relative to the normalized text of one section.
 */
export interface Quote {
  section: number;
  href: string;
  start: number;
  end: number;
  exact: string;
  prefix: string;
  suffix: string;
}

export interface AnchorSection {
  index: number;
  href: string;
  text: string;
}

export interface Candidate {
  section: number;
  href: string;
  start: number;
  end: number;
  confidence: number;
}

export type AnchorMethod = 'offset' | 'exact' | 'fuzzy' | 'manual';

export type Resolution =
  | (Candidate & { status: 'placed'; method: AnchorMethod })
  | { status: 'confirm'; candidates: Candidate[] }
  | { status: 'unplaced' };

export const CONTEXT_LENGTH = 64;
/** Initial values, to be calibrated with real samples. */
const AUTO = 0.9;
const LEAD = 0.1;
const ASK = 0.6;
const SHORT = 20;

export function quoteAt(section: AnchorSection, start: number, end: number): Quote {
  return {
    section: section.index,
    href: section.href,
    start,
    end,
    exact: section.text.slice(start, end),
    prefix: section.text.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    suffix: section.text.slice(end, end + CONTEXT_LENGTH),
  };
}

/**
 * Edit distance between `needle` and the closest substring of `hay`, and where that substring ends
 * (Sellers). With `anchored`, the substring has to start at the beginning of `hay`.
 */
function closest(needle: string, hay: string, anchored: boolean): { distance: number; end: number } {
  const m = needle.length;
  const column = new Int32Array(m + 1);
  for (let i = 0; i <= m; i++) column[i] = i;
  let best = { distance: m, end: 0 };
  for (let j = 1; j <= hay.length; j++) {
    let diagonal = column[0] as number;
    column[0] = anchored ? j : 0;
    for (let i = 1; i <= m; i++) {
      const left = column[i] as number;
      const cost = needle.charCodeAt(i - 1) === hay.charCodeAt(j - 1) ? 0 : 1;
      column[i] = Math.min(diagonal + cost, left + 1, (column[i - 1] as number) + 1);
      diagonal = left;
    }
    if ((column[m] as number) < best.distance) best = { distance: column[m] as number, end: j };
  }
  return best;
}

const reverse = (text: string): string => [...text].reverse().join('');

function editSimilarity(a: string, b: string): number {
  const length = Math.max(a.length, b.length);
  if (length === 0) return 1;
  const column = new Int32Array(a.length + 1);
  for (let i = 0; i <= a.length; i++) column[i] = i;
  for (let j = 1; j <= b.length; j++) {
    let diagonal = column[0] as number;
    column[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const left = column[i] as number;
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      column[i] = Math.min(diagonal + cost, left + 1, (column[i - 1] as number) + 1);
      diagonal = left;
    }
  }
  return 1 - (column[a.length] as number) / length;
}

function occurrences(text: string, needle: string, limit = 50): number[] {
  const found: number[] = [];
  if (!needle) return found;
  for (let at = text.indexOf(needle); at >= 0 && found.length < limit; at = text.indexOf(needle, at + 1)) {
    found.push(at);
  }
  return found;
}

function score(quote: Quote, section: AnchorSection, start: number, end: number, similarity: number): Candidate {
  const before = section.text.slice(Math.max(0, start - quote.prefix.length), start);
  const after = section.text.slice(end, end + quote.suffix.length);
  const context = (editSimilarity(quote.prefix, before) + editSimilarity(quote.suffix, after)) / 2;
  const proximity =
    section.index === quote.section
      ? 1 - Math.min(1, Math.abs(start - quote.start) / Math.max(1, section.text.length))
      : 0;
  const confidence = 0.6 * similarity + 0.3 * context + 0.1 * proximity;
  return { section: section.index, href: section.href, start, end, confidence: Math.round(confidence * 1000) / 1000 };
}

/** Places where the quote may be, found through pieces of it and of its context that did not change. */
function seeds(quote: Quote, text: string): number[] {
  const { exact, prefix, suffix } = quote;
  const starts = new Map<number, number>();
  const vote = (start: number) => {
    const key = Math.round(Math.max(0, start) / 8) * 8;
    starts.set(key, (starts.get(key) ?? 0) + 1);
  };
  const size = Math.min(10, Math.floor(exact.length / 2));
  if (size >= 4) {
    const step = Math.max(size, Math.floor(exact.length / 16));
    for (let at = 0; at + size <= exact.length; at += step) {
      for (const hit of occurrences(text, exact.slice(at, at + size), 20)) vote(hit - at);
    }
  }
  const lead = prefix.slice(-12);
  if (lead.length >= 6) for (const hit of occurrences(text, lead, 20)) vote(hit + lead.length);
  const tail = suffix.slice(0, 12);
  if (tail.length >= 6) for (const hit of occurrences(text, tail, 20)) vote(hit - exact.length);
  return [...starts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([start]) => start);
}

function approximate(quote: Quote, section: AnchorSection): Candidate[] {
  const { exact } = quote;
  const slack = Math.max(16, Math.ceil(exact.length * 0.3));
  return seeds(quote, section.text).flatMap((seed) => {
    const from = Math.max(0, seed - slack);
    const window = section.text.slice(from, seed + exact.length + slack);
    const forward = closest(exact, window, false);
    if (forward.end === 0) return [];
    const head = window.slice(0, forward.end);
    const backward = closest(reverse(exact), reverse(head), true);
    const start = from + forward.end - backward.end;
    const end = from + forward.end;
    return [score(quote, section, start, end, 1 - backward.distance / exact.length)];
  });
}

/** Best first, keeping one of the candidates that cover the same text. */
function ranked(candidates: Candidate[]): Candidate[] {
  const out: Candidate[] = [];
  for (const c of candidates.sort((a, b) => b.confidence - a.confidence)) {
    if (!out.some((o) => o.section === c.section && c.start < o.end && c.end > o.start)) out.push(c);
  }
  return out;
}

function decide(candidates: Candidate[], method: AnchorMethod, mayPlace: boolean): Resolution {
  const [best, second] = candidates;
  if (!best || best.confidence < ASK) return { status: 'unplaced' };
  if (mayPlace && best.confidence >= AUTO && best.confidence - (second?.confidence ?? 0) >= LEAD) {
    return { ...best, status: 'placed', method };
  }
  return { status: 'confirm', candidates: candidates.filter((c) => c.confidence >= ASK).slice(0, 5) };
}

export function resolveQuote(quote: Quote, sections: readonly AnchorSection[]): Resolution {
  if (!quote.exact) return { status: 'unplaced' };
  const target = sections.find((s) => s.href === quote.href) ?? sections.find((s) => s.index === quote.section);
  const exactIn = (section: AnchorSection) =>
    occurrences(section.text, quote.exact).map((at) => score(quote, section, at, at + quote.exact.length, 1));

  if (target) {
    const here = exactIn(target);
    const [only] = here;
    if (here.length === 1 && only) return { ...only, status: 'placed', method: 'exact' };
    const same = here.find((c) => c.start === quote.start);
    // The same offset is accepted only with the same surroundings: a repeated phrase is not enough.
    if (same && same.confidence >= AUTO && quote.exact.length >= SHORT)
      return { ...same, status: 'placed', method: 'offset' };
    if (here.length > 1) return decide(ranked(here), 'exact', quote.exact.length >= SHORT);
  }

  const near = target
    ? sections.filter((s) => Math.abs(s.index - target.index) <= 1)
    : sections.filter((s) => Math.abs(s.index - quote.section) <= 1);
  const candidates = near.flatMap((section) => [...exactIn(section), ...approximate(quote, section)]);
  return decide(ranked(candidates), 'fuzzy', true);
}
