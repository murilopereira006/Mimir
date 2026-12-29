import type { ContentMap } from './content-map.ts';

export interface SearchHit {
  section: number;
  offset: number;
  length: number;
  before: string;
  match: string;
  after: string;
}

/** Lower case without accents, keeping one character for each original one so offsets stay valid. */
const fold = (text: string): string =>
  text.replace(/[^\x20-\x7e\n]|[A-Z]/g, (char) => {
    const folded = char
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
    return folded.length === char.length ? folded : char;
  });

export function searchBook(map: ContentMap, query: string, limit = 100): SearchHit[] {
  const needle = fold(query.normalize('NFC').trim());
  const hits: SearchHit[] = [];
  if (needle.length < 2) return hits;
  for (const section of map.sections) {
    const hay = fold(section.text);
    for (let at = hay.indexOf(needle); at >= 0 && hits.length < limit; at = hay.indexOf(needle, at + needle.length)) {
      const end = at + needle.length;
      hits.push({
        section: section.index,
        offset: at,
        length: needle.length,
        before: section.text.slice(Math.max(0, at - 40), at),
        match: section.text.slice(at, end),
        after: section.text.slice(end, end + 60),
      });
    }
  }
  return hits;
}
