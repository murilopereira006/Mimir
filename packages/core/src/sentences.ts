/** Sentence boundaries over normalized text (READER_SPECIFICATION 4). */
export interface Sentence {
  id: number;
  start: number;
  end: number;
}

// Intl.Segmenter splits after these. The list is deliberately short and grows with real samples.
const ABBREVIATION = /(?:^|[\s(])(?:Sr|Sra|Srta|Dr|Dra|Prof|Profa|Av|pág|p|vol|cap|Mr|Mrs|Ms|St|vs|e\.g|i\.e)\.\s*$/i;

export function splitSentences(text: string, lang: string): Sentence[] {
  const segmenter = new Intl.Segmenter(lang || undefined, { granularity: 'sentence' });
  const out: Sentence[] = [];
  let pending = -1;
  for (const { segment, index } of segmenter.segment(text)) {
    const start = pending >= 0 ? pending : index;
    const end = index + segment.length;
    if (ABBREVIATION.test(segment)) {
      pending = start;
      continue;
    }
    pending = -1;
    const raw = text.slice(start, end);
    const from = start + (raw.length - raw.trimStart().length);
    const to = end - (raw.length - raw.trimEnd().length);
    if (to > from) out.push({ id: out.length, start: from, end: to });
  }
  if (pending >= 0) out.push({ id: out.length, start: pending, end: text.trimEnd().length });
  return out;
}
