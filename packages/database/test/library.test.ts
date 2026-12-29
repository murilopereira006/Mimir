import { beforeEach, describe, expect, it } from 'vitest';
import { Library, migrate, MIGRATIONS, type NewBook } from '../src/index.ts';
import { nodeDatabase } from './node-database.ts';

const book: NewBook = {
  sha256: 'a'.repeat(64),
  title: 'Dom Casmurro',
  authors: ['Machado de Assis'],
  language: 'pt-BR',
  publisher: '',
  sizeBytes: 10,
  originalName: 'dom.epub',
  hasCover: false,
  textIndexVersion: 1,
  textLength: 100,
};

let db: ReturnType<typeof nodeDatabase>;
let library: Library;
beforeEach(async () => {
  db = nodeDatabase();
  await migrate(db);
  library = new Library(db);
});

describe('library', () => {
  it('does not duplicate the same file', async () => {
    const first = await library.add(book);
    const second = await library.add({ ...book, originalName: 'copy.epub' });
    expect(second).toEqual({ fileId: first.fileId, outcome: 'duplicate' });
    expect(await library.list()).toHaveLength(1);
  });

  it('keeps progress when a removed book is imported again', async () => {
    const { fileId } = await library.add(book);
    const progress = await library.progress(fileId);
    await library.saveProgress({ ...progress, readRanges: [[0, 50]], percentage: 50, offset: 50 });
    const [saved] = await library.list();
    expect(saved).toMatchObject({ status: 'reading', percentage: 50, authors: 'Machado de Assis' });
    await library.remove(saved!);
    expect(await library.list()).toEqual([]);
    expect((await library.add(book)).outcome).toBe('restored');
    expect((await library.progress(fileId)).readRanges).toEqual([[0, 50]]);
  });

  it('writes nothing when one statement of a transaction fails', async () => {
    await expect(
      db.transaction([
        { sql: "INSERT INTO preferences (key, value) VALUES ('a', '1')" },
        { sql: 'INSERT INTO missing VALUES (1)' },
      ]),
    ).rejects.toThrow();
    expect(await library.preference('a')).toBeNull();
  });
});

describe('migrations', () => {
  it('runs once and is safe to repeat', async () => {
    await migrate(db);
    expect((await db.query('PRAGMA user_version'))[0]?.user_version).toBe(MIGRATIONS.length);
  });
  it('rolls a failed step back and keeps the old version', async () => {
    await expect(migrate(db, [...MIGRATIONS, ['CREATE TABLE extra (a)', 'broken']])).rejects.toThrow();
    expect((await db.query('PRAGMA user_version'))[0]?.user_version).toBe(MIGRATIONS.length);
    expect(await db.query("SELECT name FROM sqlite_master WHERE name = 'extra'")).toEqual([]);
  });
  it('refuses a database from a newer version', async () => {
    await expect(migrate(db, [])).rejects.toThrow(/newer/);
  });
});
