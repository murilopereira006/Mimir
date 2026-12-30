/** Brings the file of a known book from a server that has it. */
import type { Book, ServerSource } from '@mimir/database';
import { receiveFile } from '../importer.ts';
import type { Storage } from '../platform/index.ts';

/**
 * Tries the chosen server, or else the one with the notes and then every server the file came from.
 * Each download uses only that server's session.
 */
export async function downloadBook({ sync, sources }: Storage, book: Book, chosen?: ServerSource): Promise<void> {
  const origins = await sources.originsOf(book.sha256);
  const { servers, connection } = sync.snapshot();
  const attempts: (() => Promise<Blob>)[] = [];
  const own = sync.server;
  if (own && (!chosen || chosen.id === connection?.id)) attempts.push(() => own.getBlob(book.sha256));
  for (const { sourceId, libraryId, remoteId } of origins) {
    const server = servers.find((s) => s.id === sourceId);
    if (!server || (chosen && chosen.id !== server.id)) continue;
    const api = sync.clientFor(server);
    attempts.push(() => (libraryId ? api.entryFile(libraryId, remoteId) : api.catalogFile(remoteId)));
  }
  let failure: unknown = new Error('No server has this file.');
  for (const attempt of attempts) {
    try {
      const file = new File([await attempt()], `${book.title}.epub`);
      // Checked against the hash: a file that changed at the source is refused.
      await receiveFile(book.sha256, book.coverSha256, file);
      await sources.addCopy(book.sha256);
      return;
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}
