/** Simulated devices: the real local database and repositories, talking to the real server rules. */
import { exportBackup, Library, migrate, Notebook } from '@mimir/database';
import { nodeDatabase } from '../../database/test/node-database.ts';
import { SyncClient } from '../src/client.ts';
import type { Transport } from '../src/protocol.ts';
import { SyncService } from '../src/server.ts';
import { MemoryStore } from './memory-store.ts';

export const quote = (exact = 'um trecho qualquer do livro') => ({
  section: 0,
  href: 'c1.xhtml',
  start: 10,
  end: 10 + exact.length,
  exact,
  prefix: 'antes ',
  suffix: ' depois',
});

export class Server {
  readonly store = new MemoryStore();
  readonly service = new SyncService(this.store);

  transport(deviceId: string): Transport {
    return {
      push: (operations) => this.service.push('user', deviceId, structuredClone(operations) as typeof operations),
      pull: (cursor, limit) => this.service.pull('user', cursor, limit),
    };
  }
}

export async function device(name: string, server: Server, now: () => number = Date.now) {
  const db = nodeDatabase(now);
  await migrate(db);
  const library = new Library(db, now);
  const notebook = new Notebook(db, name, now);
  const client = new SyncClient(db, name, now);
  const transport = server.transport(name);
  return { name, db, library, notebook, client, transport, sync: () => client.sync(transport) };
}
export type Device = Awaited<ReturnType<typeof device>>;

export const BOOK = {
  sha256: 'a'.repeat(64),
  title: 'O Vizinho',
  authors: ['Ana Lima'],
  language: 'pt',
  publisher: '',
  sizeBytes: 10,
  originalName: 'vizinho.epub',
  hasCover: false,
  textIndexVersion: 1,
  textLength: 1000,
};

/** Everything that must be the same on two devices that are up to date. */
export async function state(d: Device): Promise<string> {
  const { tables } = await exportBackup(d.db, 0);
  const rows = Object.entries(tables).map(([table, list]) => [
    table,
    list
      .map(({ user_id, rev, field_versions, ...row }) => {
        // The local anchor id is not shared: the pair (mark, file) identifies it.
        if (table === 'annotation_anchors') delete row.id;
        return JSON.stringify(Object.entries(row).sort(([a], [b]) => a.localeCompare(b)));
      })
      .sort(),
  ]);
  return JSON.stringify(rows);
}
