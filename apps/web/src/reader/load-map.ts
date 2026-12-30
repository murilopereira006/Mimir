import { type ContentMap, parseContentMap } from '@mimir/core';
import { buildContentMap, openBook } from '@mimir/reader';
import { readFile, writeFile } from '../platform/files.ts';
import { publications } from '../platform/publications.ts';

/** A missing or outdated map is rebuilt from the book, which is kept unchanged. */
export async function loadMap(sha: string, file?: Blob): Promise<ContentMap> {
  const stored = await readFile('maps', sha);
  const map = stored ? parseContentMap(await stored.text()) : null;
  if (map) return map;
  const source = file ?? (await publications.get(sha));
  if (!source) throw new Error('The book is not on this device');
  const book = await openBook(source);
  try {
    const built = await buildContentMap(book, sha);
    await writeFile('maps', sha, JSON.stringify(built));
    return built;
  } finally {
    book.destroy?.();
  }
}
