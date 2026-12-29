/** Another version of the file of a book: positions are found again, and nothing old is removed. */
import {
  type ContentMap,
  quoteAt,
  readingPercentage,
  remapRanges,
  resolveQuote,
  sectionStarts,
  textLength,
} from '@mimir/core';
import type { Book } from '@mimir/database';
import type { Storage } from './platform/index.ts';
import { loadMap } from './reader/load-map.ts';

export interface Relocation {
  placed: number;
  confirm: number;
  unplaced: number;
}

/** A position in the whole book, looked for in the other version. */
function movePosition(from: ContentMap, to: ContentMap, offset: number): number {
  const [oldStarts, newStarts] = [sectionStarts(from), sectionStarts(to)];
  const index = Math.max(
    0,
    oldStarts.findLastIndex((start) => start <= offset),
  );
  const section = from.sections[index];
  if (!section) return 0;
  const at = Math.min(offset - (oldStarts[index] ?? 0), Math.max(0, section.text.length - 80));
  const found = resolveQuote(quoteAt(section, at, at + 80), to.sections);
  if (found.status === 'placed') return (newStarts[found.section] ?? 0) + found.start;
  return Math.round((offset / Math.max(1, textLength(from))) * textLength(to));
}

export async function switchVersion(storage: Storage, book: Book, targetId: string): Promise<Relocation> {
  const { library, notebook, database } = storage;
  const files = await library.files(book.editionId);
  const target = files.find((f) => f.fileId === targetId);
  const current = files.find((f) => f.current);
  if (!target || !current) throw new Error('Unknown file version');
  const [from, to] = [await loadMap(current.sha256), await loadMap(target.sha256)];

  // Marks in the trash move too, so restoring one later finds it.
  const all = [
    ...(await notebook.list({ editionId: book.editionId })),
    ...(await notebook.list({ editionId: book.editionId, trashed: true })),
  ];
  const done = await notebook.anchoredIn(targetId);
  const results = all
    .filter((a) => !done.has(a.id))
    .map((a) => {
      const resolution = resolveQuote(a.anchor, to.sections);
      const section = resolution.status === 'placed' ? to.sections[resolution.section] : undefined;
      const quote =
        resolution.status === 'placed' && section ? quoteAt(section, resolution.start, resolution.end) : a.anchor;
      return { annotationId: a.id, quote, resolution };
    });

  const progress = await library.progress(current.fileId);
  const readRanges = remapRanges(from.sections, to.sections, progress.readRanges);
  await database.transaction([
    ...notebook.relocationStatements(targetId, to.textIndexVersion, results),
    ...library.switchStatements(book.editionId, targetId, {
      ...progress,
      cfi: null,
      offset: movePosition(from, to, progress.offset),
      furthestOffset: progress.furthestOffset ? movePosition(from, to, progress.furthestOffset) : 0,
      readRanges,
      percentage: readingPercentage(to, readRanges),
    }),
  ]);

  const summary: Relocation = { placed: 0, confirm: 0, unplaced: 0 };
  for (const a of await notebook.list({ editionId: book.editionId })) summary[a.anchor.status]++;
  return summary;
}
