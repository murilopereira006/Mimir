/**
 * The text of a book, indexed once on the device (ARCHITECTURE 2.1). Percentage, search and, later,
 * anchors and narration all use these offsets, so they are the same on every screen.
 */
import type { Sentence } from './sentences.ts';

export const TEXT_INDEX_VERSION = 1;

export interface ContentSection {
  /** Position in the spine. */
  index: number;
  href: string;
  text: string;
  sentences: Sentence[];
  countsForProgress: boolean;
}

export interface ContentMap {
  textIndexVersion: number;
  fileSha256: string;
  lang: string;
  sections: ContentSection[];
}

/** Offset of each section in the whole book text. */
export function sectionStarts(map: ContentMap): number[] {
  let at = 0;
  return map.sections.map((section) => {
    const start = at;
    at += section.text.length;
    return start;
  });
}

export const textLength = (map: ContentMap): number => map.sections.reduce((n, s) => n + s.text.length, 0);

/** Validates a map read back from storage. A stale or damaged one is rebuilt from the EPUB. */
export function parseContentMap(json: string): ContentMap | null {
  let value: Partial<ContentMap> | null;
  try {
    value = JSON.parse(json) as Partial<ContentMap> | null;
  } catch {
    return null;
  }
  if (value?.textIndexVersion !== TEXT_INDEX_VERSION || !Array.isArray(value.sections)) return null;
  const valid = value.sections.every((s) => typeof s?.text === 'string' && typeof s.countsForProgress === 'boolean');
  return valid ? (value as ContentMap) : null;
}
