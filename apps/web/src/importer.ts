/** The import pipeline: validate, deduplicate, index, store, record. */
import type { Library } from '@mimir/database';
import { buildContentMap, ImportError, openBook, readBookInfo, validateEpub } from '@mimir/reader';
import { t } from './i18n.ts';
import { writeFile } from './platform/files.ts';

export interface ImportResult {
  name: string;
  ok: boolean;
  message: string;
}

const sha256 = async (file: Blob): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

async function importOne(library: Library, file: File, onStep: (step: string) => void): Promise<string> {
  await validateEpub(file);
  const hash = await sha256(file);
  const book = await openBook(file);
  try {
    const info = await readBookInfo(book, file.name.replace(/\.epub$/i, ''));
    const map = await buildContentMap(book, hash, (done, total) => onStep(t.indexing(done, total)));
    // Files go first: a row never points to a file that was not written.
    await writeFile('books', hash, file);
    await writeFile('maps', hash, JSON.stringify(map));
    if (info.cover) await writeFile('covers', hash, info.cover);
    const { outcome } = await library.add({
      sha256: hash,
      title: info.title,
      authors: info.authors,
      language: info.language,
      publisher: info.publisher,
      sizeBytes: file.size,
      originalName: file.name,
      hasCover: info.cover !== null,
      textIndexVersion: map.textIndexVersion,
      textLength: map.sections.reduce((n, s) => n + s.text.length, 0),
    });
    return t[outcome];
  } finally {
    book.destroy?.();
  }
}

const messageOf = (error: unknown): string => {
  if (error instanceof ImportError) return t.errors[error.code];
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return t.errors.storage;
  return t.errors.unknown;
};

/** One bad file does not stop the others. */
export async function importFiles(
  library: Library,
  files: readonly File[],
  onStep: (file: string, step: string) => void,
): Promise<ImportResult[]> {
  const results: ImportResult[] = [];
  for (const file of files) {
    onStep(file.name, '');
    try {
      results.push({ name: file.name, ok: true, message: await importOne(library, file, (s) => onStep(file.name, s)) });
    } catch (error) {
      console.warn('Import failed', error);
      results.push({ name: file.name, ok: false, message: messageOf(error) });
    }
  }
  return results;
}
