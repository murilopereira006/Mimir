import { SyncClient } from '@mimir/sync-client';
import { describe, expect, it } from 'vitest';
import { Library, LOCAL_SOURCE, MIGRATIONS, migrate, type NewBook, Sources } from '../src/index.ts';
import { nodeDatabase } from './node-database.ts';

const book = (letter: string): NewBook => ({
  sha256: letter.repeat(64),
  title: `Livro ${letter}`,
  authors: ['Ana'],
  language: 'pt-BR',
  publisher: '',
  sizeBytes: 10,
  originalName: `${letter}.epub`,
  hasCover: false,
  textIndexVersion: 1,
  textLength: 100,
});

const account = (url: string, serverId: string | null = null) => ({ url, serverId, username: 'ana', userId: 'u1' });

async function open() {
  const db = nodeDatabase();
  await migrate(db);
  return { db, library: new Library(db), sources: new Sources(db) };
}

describe('server sources', () => {
  it('keeps the connection of an earlier version, with its books and its session slot', async () => {
    const db = nodeDatabase();
    await migrate(db, MIGRATIONS.slice(0, 3));
    const library = new Library(db);
    await library.add(book('a'));
    await library.setPreference('server', JSON.stringify({ url: 'https://casa', username: 'ana', userId: 'u1' }));
    await migrate(db);
    expect(await new Sources(db).servers()).toMatchObject([
      { id: 'server-1', url: 'https://casa', userId: 'u1', sync: true, tokenKey: '' },
    ]);
    expect(await library.preference('server')).toBeNull();
    expect(await library.list()).toHaveLength(1);
  });

  it('holds two servers at once, each with its own session slot; only a chosen one keeps the notes', async () => {
    const { sources } = await open();
    const home = await sources.save(account('https://casa', 's1'), 'Casa');
    const family = await sources.save(account('https://familia', 's2'), 'Família');
    expect(home.id).not.toBe(family.id);
    expect(home.tokenKey).not.toBe(family.tokenKey);
    expect((await sources.servers()).map((s) => s.sync)).toEqual([false, false]);
    await sources.keepNotesOn(home.id);
    await sources.keepNotesOn(family.id);
    expect((await sources.servers()).map((s) => s.sync)).toEqual([false, true]);
  });

  it('lists servers in the order they were added, also within one millisecond', async () => {
    const { db } = await open();
    const sources = new Sources(db, () => 1000);
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (const name of names) await sources.save(account(`https://${name}`, name), name);
    expect((await sources.servers()).map((s) => s.name)).toEqual(names);
  });

  it('recognizes an account again after removal and after a change of address', async () => {
    const { sources } = await open();
    const first = await sources.save(account('https://casa', 's1'), 'Casa');
    await sources.remove(first.id);
    expect(await sources.servers()).toEqual([]);
    const again = await sources.save(account('https://10.0.0.2', 's1'), 'ignored');
    expect(again).toMatchObject({ id: first.id, name: 'Casa', url: 'https://10.0.0.2' });
  });

  it('keeps books and notes when a server is removed, and its origin of each file', async () => {
    const { db, library, sources } = await open();
    const family = await sources.save(account('https://familia'), 'Família');
    await library.add(book('a'));
    await sources.addOrigins([{ sha256: book('a').sha256, sourceId: family.id, libraryId: 'l1', remoteId: 'e1' }]);
    await sources.remove(family.id);
    expect(await library.list()).toHaveLength(1);
    expect(await sources.origins()).toEqual(new Map());
    const [row] = await db.query('SELECT count(*) AS n FROM file_origins');
    expect(row?.n).toBe(1);
  });

  it('never offers the server of the notes a book that only came from another server', async () => {
    const { db, library, sources } = await open();
    const casa = await sources.save(account('https://casa', 's1'), 'Casa');
    await sources.keepNotesOn(casa.id);
    const family = await sources.save(account('https://familia', 's2'), 'Família');
    for (const letter of ['a', 'b', 'c', 'd']) await library.add(book(letter));
    const origin = (letter: string, sourceId: string) => ({
      sha256: book(letter).sha256,
      sourceId,
      libraryId: '',
      remoteId: '',
    });
    const [home] = await sources.servers();
    await sources.addOrigins([
      origin('b', family.id),
      origin('c', family.id),
      origin('c', LOCAL_SOURCE),
      origin('d', home?.id ?? ''),
    ]);
    const client = new SyncClient(db, 'device');
    const offered = async () => (await client.filesToSend()).map((sha) => sha[0]).sort();
    expect(await offered()).toEqual(['a', 'c', 'd']);
    await sources.remove(family.id);
    expect(await offered()).toEqual(['a', 'c', 'd']);
  });

  it('follows the copies that are really on the device', async () => {
    const { sources } = await open();
    await sources.reconcileCopies(new Set(['a', 'b']));
    await sources.reconcileCopies(new Set(['b']));
    expect(await sources.copies()).toEqual(new Set(['b']));
  });
});
