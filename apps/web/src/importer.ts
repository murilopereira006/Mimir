/** The import pipeline: validate, deduplicate, index, store, record. */
import { type Book, type Library, LOCAL_SOURCE, type Origin, type Sources } from '@mimir/database';
import { buildContentMap, ImportError, openBook, readBookInfo, validateEpub } from '@mimir/reader';
import { t } from './i18n.ts';
import { writeFile } from './platform/files.ts';
import { publications } from './platform/publications.ts';

export interface ImportResult {
  name: string;
  ok: boolean;
  message: string;
}

const sha256 = async (file: Blob): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

/** Where a file came from; the hash is computed here. */
export type From = Omit<Origin, 'sha256'>;

const FROM_DEVICE: From = { sourceId: LOCAL_SOURCE, libraryId: '', remoteId: '' };

export interface Shelves {
  library: Library;
  sources: Sources;
}

async function importOne(
  { library, sources }: Shelves,
  file: File,
  from: From,
  onStep: (step: string) => void,
): Promise<string> {
  await validateEpub(file);
  const hash = await sha256(file);
  const book = await openBook(file);
  try {
    const info = await readBookInfo(book, file.name.replace(/\.epub$/i, ''));
    const map = await buildContentMap(book, hash, (done, total) => onStep(t.indexing(done, total)));
    // Files go first: a row never points to a file that was not written.
    await publications.put(hash, file);
    await writeFile('maps', hash, JSON.stringify(map));
    if (info.cover) await writeFile('covers', hash, info.cover);
    // Before the book exists, so synchronization never sees it without knowing whose it is.
    await sources.addOrigins([{ sha256: hash, ...from }]);
    await sources.addCopy(hash);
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
  shelves: Shelves,
  files: readonly File[],
  onStep: (file: string, step: string) => void,
  from: From = FROM_DEVICE,
): Promise<ImportResult[]> {
  const results: ImportResult[] = [];
  for (const file of files) {
    onStep(file.name, '');
    try {
      results.push({
        name: file.name,
        ok: true,
        message: await importOne(shelves, file, from, (s) => onStep(file.name, s)),
      });
    } catch (error) {
      console.warn('Import failed', error);
      results.push({ name: file.name, ok: false, message: messageOf(error) });
    }
  }
  return results;
}

/** Stores another version of the file of a book and returns its id; reading still uses the old one. */
export async function addVersion({ library, sources }: Shelves, book: Book, file: File): Promise<string> {
  await validateEpub(file);
  const hash = await sha256(file);
  const opened = await openBook(file);
  try {
    const map = await buildContentMap(opened, hash);
    await publications.put(hash, file);
    await writeFile('maps', hash, JSON.stringify(map));
    await sources.addOrigins([{ sha256: hash, ...FROM_DEVICE }]);
    await sources.addCopy(hash);
    return await library.addFile(book.editionId, {
      sha256: hash,
      sizeBytes: file.size,
      originalName: file.name,
      textIndexVersion: map.textIndexVersion,
      textLength: map.sections.reduce((n, s) => n + s.text.length, 0),
    });
  } finally {
    opened.destroy?.();
  }
}

export const importError = messageOf;

/** Brings the file of a book that is already in the library, downloaded from the server. */
export async function receiveFile(sha: string, coverName: string | null, file: File): Promise<void> {
  await validateEpub(file);
  if ((await sha256(file)) !== sha) throw new ImportError('corrupt');
  const opened = await openBook(file);
  try {
    const map = await buildContentMap(opened, sha);
    const info = await readBookInfo(opened, file.name);
    await publications.put(sha, file);
    await writeFile('maps', sha, JSON.stringify(map));
    if (info.cover && coverName) await writeFile('covers', coverName, info.cover);
  } finally {
    opened.destroy?.();
  }
}
