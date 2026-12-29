/** Immutable files addressed by SHA-256 (SYNC_PROTOCOL 8), and the read-only folder of server books. */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';

export const MAX_FILE_BYTES = 200 * 1024 * 1024;
export const SHA256 = /^[0-9a-f]{64}$/;

export const blobPath = (root: string, sha256: string) => join(root, sha256.slice(0, 2), sha256.slice(2, 4), sha256);

export class BadFile extends Error {
  constructor(readonly code: 'too-large' | 'hash-mismatch') {
    super(code);
  }
}

/** Written under a temporary name and only published when the hash matches. */
export async function storeBlob(root: string, sha256: string, body: ReadableStream<Uint8Array>): Promise<number> {
  const target = blobPath(root, sha256);
  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  const file = await open(temporary, 'wx');
  const digest = createHash('sha256');
  let size = 0;
  try {
    for await (const chunk of body) {
      size += chunk.byteLength;
      if (size > MAX_FILE_BYTES) throw new BadFile('too-large');
      digest.update(chunk);
      await file.write(chunk);
    }
    if (digest.digest('hex') !== sha256) throw new BadFile('hash-mismatch');
    await file.sync();
    await file.close();
    await rename(temporary, target);
    return size;
  } catch (error) {
    await file.close().catch(() => {});
    await rm(temporary, { force: true });
    throw error;
  }
}

export interface Entry {
  id: string;
  name: string;
  folder: string;
  sizeBytes: number;
  path: string;
}

/**
 * The books the server offers to its users. The server never opens them: the name shown is the file
 * name, and the device reads the rest after downloading. Links are not followed.
 */
export async function catalog(root: string): Promise<Entry[]> {
  let found: import('node:fs').Dirent[];
  try {
    found = await readdir(root, { recursive: true, withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const books = found.filter((d) => d.isFile() && /\.epub$/i.test(d.name)).slice(0, 5000);
  const entries = await Promise.all(
    books.map(async (d) => {
      const path = join(d.parentPath, d.name);
      return {
        // The client picks by this id, never by a path.
        id: createHash('sha256').update(relative(root, path)).digest('hex').slice(0, 32),
        name: d.name.replace(/\.epub$/i, ''),
        folder: relative(root, d.parentPath) && basename(d.parentPath),
        sizeBytes: (await stat(path)).size,
        path,
      };
    }),
  );
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}
