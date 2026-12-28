/** Anchor recovery (READER_SPECIFICATION 5.2) over the text of one chapter. */
export interface Quote {
  exact: string;
  prefix: string;
  suffix: string;
  start: number;
  length: number; // length of the original chapter text
}

export type Recovery =
  | { status: 'found'; start: number; method: 'position' | 'exact' | 'fuzzy'; confidence: number }
  | { status: 'confirm'; candidates: number[] }
  | { status: 'lost' };

const CONTEXT = 64;

export const quoteAt = (text: string, start: number, end: number): Quote => ({
  exact: text.slice(start, end),
  prefix: text.slice(Math.max(0, start - CONTEXT), start),
  suffix: text.slice(end, end + CONTEXT),
  start,
  length: text.length,
});

const bigrams = (value: string): Map<string, number> => {
  const out = new Map<string, number>();
  for (let i = 0; i < value.length - 1; i++) {
    const key = value.slice(i, i + 2);
    out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
};

/** Sørensen–Dice similarity of character bigrams. */
export const similarity = (a: string, b: string): number => {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const left = bigrams(a);
  let shared = 0;
  for (const [key, count] of bigrams(b)) shared += Math.min(count, left.get(key) ?? 0);
  return (2 * shared) / (a.length + b.length - 2);
};

const score = (text: string, quote: Quote, start: number): number => {
  const end = start + quote.exact.length;
  const exact = similarity(quote.exact, text.slice(start, end));
  const context =
    (similarity(quote.prefix, text.slice(Math.max(0, start - CONTEXT), start)) +
      similarity(quote.suffix, text.slice(end, end + CONTEXT))) /
    2;
  const near = 1 - Math.abs(quote.start / Math.max(1, quote.length) - start / Math.max(1, text.length));
  // Unchanged books with a chapter edge have empty context on both sides.
  return 0.6 * exact + 0.3 * context + 0.1 * near;
};

export function recover(text: string, quote: Quote): Recovery {
  if (text.length === quote.length && text.startsWith(quote.exact, quote.start)) {
    return { status: 'found', start: quote.start, method: 'position', confidence: 1 };
  }
  const starts: number[] = [];
  for (let i = text.indexOf(quote.exact); i >= 0; i = text.indexOf(quote.exact, i + 1)) starts.push(i);
  const method = starts.length > 0 ? 'exact' : 'fuzzy';
  if (starts.length === 0) {
    // Candidates: wherever a fragment of the quote or of its context still appears.
    const size = Math.min(16, Math.max(4, Math.floor(quote.exact.length / 3)));
    const seeds: [string, number][] = [];
    for (let at = 0; at + size <= quote.exact.length; at += size) seeds.push([quote.exact.slice(at, at + size), at]);
    if (quote.prefix.length >= 16) seeds.push([quote.prefix.slice(-16), -16]);
    for (const [seed, offset] of seeds) {
      for (let i = text.indexOf(seed); i >= 0; i = text.indexOf(seed, i + 1)) starts.push(Math.max(0, i - offset));
    }
  }
  const ranked = [...new Set(starts)]
    .map((start) => ({ start, value: score(text, quote, start) }))
    .sort((a, b) => b.value - a.value);
  const [best, second] = ranked;
  if (!best || best.value < 0.6) return { status: 'lost' };
  const tied = second !== undefined && best.value - second.value < 0.1;
  const shortAndRepeated = quote.exact.length < 20 && ranked.length > 1 && method === 'exact';
  if (best.value >= 0.9 && !tied && !shortAndRepeated) {
    return { status: 'found', start: best.start, method, confidence: best.value };
  }
  if (method === 'exact' && ranked.length === 1) {
    return { status: 'found', start: best.start, method, confidence: best.value };
  }
  return { status: 'confirm', candidates: ranked.slice(0, 3).map((c) => c.start) };
}
