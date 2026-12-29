import { quoteAt, resolveQuote } from '@mimir/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, importBackup } from '../src/backup.ts';
import type { LocalDatabase } from '../src/database.ts';
import { Library } from '../src/library.ts';
import { MIGRATIONS, migrate } from '../src/migrations.ts';
import { Notebook } from '../src/notebook.ts';
import { nodeDatabase } from './node-database.ts';

const TEXT = 'O vizinho pretendia erguer outra cerca. Fiquei calada. Ninguém mais falou do assunto naquele dia.';
const PASSAGE = 'pretendia erguer outra cerca';

let db: LocalDatabase;
let library: Library;
let notebook: Notebook;
let clock = 1000;
const now = () => ++clock;

const addBook = async (sha: string, title: string) => {
  const { fileId } = await library.add({
    sha256: sha,
    title,
    authors: ['Autora'],
    language: 'pt-BR',
    publisher: '',
    sizeBytes: 1,
    originalName: `${sha}.epub`,
    hasCover: false,
    textIndexVersion: 1,
    textLength: TEXT.length,
  });
  const book = await library.get(fileId);
  if (!book) throw new Error('no book');
  return book;
};

const quote = (part = PASSAGE, text = TEXT) => {
  const start = text.indexOf(part);
  return quoteAt({ index: 0, href: 'c.xhtml', text }, start, start + part.length);
};

const mark = async (book: { editionId: string; fileId: string }, kind: 'pencil' | 'postit', part = PASSAGE) =>
  notebook.create({
    editionId: book.editionId,
    fileId: book.fileId,
    kind,
    quote: quote(part),
    cfi: null,
    textIndexVersion: 1,
    categoryId: kind === 'postit' ? 'conversar' : undefined,
  });

beforeEach(async () => {
  db = nodeDatabase();
  await migrate(db);
  library = new Library(db, now);
  notebook = new Notebook(db, 'device', now);
});

it('upgrades a phase 1 database without losing its books', async () => {
  const old = nodeDatabase();
  await migrate(old, MIGRATIONS.slice(0, 1));
  await old.transaction([
    { sql: "INSERT INTO works (id,title,sort_title,created_at,updated_at) VALUES ('w','Livro','livro',1,1)" },
    { sql: "INSERT INTO editions (id,work_id,created_at,updated_at) VALUES ('e','w',1,1)" },
    {
      sql: `INSERT INTO book_files (id,edition_id,sha256,format,size_bytes,original_name,imported_at,
            text_index_version,text_length,created_at,updated_at) VALUES ('f','e','s','epub',1,'a',1,1,1,1,1)`,
    },
  ]);
  await migrate(old);
  expect((await new Library(old).list()).map((b) => b.fileId)).toEqual(['f:s']);
});

it('rewrites every reference when phase 2 ids become shared ids', async () => {
  const old = nodeDatabase();
  await migrate(old, MIGRATIONS.slice(0, 2));
  const stamps = 'created_at, updated_at';
  await old.transaction(
    [
      `INSERT INTO works (id,title,sort_title,${stamps}) VALUES ('w','Livro','livro',1,1)`,
      `INSERT INTO authors (id,name,sort_name,${stamps}) VALUES ('x','Ana','ana',1,1)`,
      `INSERT INTO work_authors (work_id,author_id,position,${stamps}) VALUES ('w','x',0,1,1)`,
      `INSERT INTO editions (id,work_id,current_file_id,${stamps}) VALUES ('e','w','f',1,1)`,
      `INSERT INTO book_files (id,edition_id,sha256,format,size_bytes,original_name,imported_at,
        text_index_version,text_length,${stamps}) VALUES ('f','e','s','epub',1,'a',1,1,100,1,1)`,
      `INSERT INTO reading_cycles (id,edition_id,number,started_at,${stamps}) VALUES ('c','e',1,1,1,1)`,
      `INSERT INTO reading_progress (cycle_id,file_id,current_offset,${stamps}) VALUES ('c','f',7,1,1)`,
      `INSERT INTO annotations (id,edition_id,kind,${stamps}) VALUES ('n','e','pencil',1,1)`,
      `INSERT INTO annotation_anchors (id,annotation_id,file_id,section_index,section_href,start_offset,end_offset,
        exact,prefix,suffix,text_index_version,status,method,confidence,${stamps})
        VALUES ('k','n','f',0,'h',0,1,'a','','',1,'placed','manual',1,1,1)`,
      `INSERT INTO tags (id,name,${stamps}) VALUES ('g','Tema',1,1)`,
      `INSERT INTO annotation_tags (annotation_id,tag_id) VALUES ('n','g')`,
    ].map((sql) => ({ sql })),
  );
  await migrate(old);
  const upgraded = new Library(old);
  expect(await upgraded.list()).toMatchObject([{ workId: 'w:s', editionId: 'e:s', fileId: 'f:s', authors: 'Ana' }]);
  expect(await upgraded.progress('f:s')).toMatchObject({ cycleId: 'c:s:1', offset: 7 });
  expect(await new Notebook(old, 'device').list()).toMatchObject([{ id: 'n', fileId: 'f:s', tags: ['Tema'] }]);
  expect(await old.query('PRAGMA foreign_key_check')).toEqual([]);
});

describe('marks', () => {
  it('are private unless the user says otherwise', async () => {
    const id = await mark(await addBook('a', 'Um'), 'postit');
    const [row] = await db.query('SELECT comment_visibility, excerpt_visibility FROM annotations WHERE id = ?', [id]);
    expect(row).toEqual({ comment_visibility: 'private', excerpt_visibility: 'private' });
  });

  it('keep every version of a comment', async () => {
    const id = await mark(await addBook('a', 'Um'), 'pencil');
    await notebook.setComment(id, 'primeira');
    await notebook.setComment(id, 'segunda');
    await notebook.setComment(id, 'segunda');
    expect((await notebook.revisions(id)).map((r) => r.body)).toEqual(['segunda', 'primeira']);
    expect((await notebook.get(id))?.comment).toBe('segunda');
  });

  it('go to the trash, come back, and are only deleted when asked or after 30 days', async () => {
    const id = await mark(await addBook('a', 'Um'), 'postit');
    await notebook.purge([id]);
    expect(await notebook.list()).toHaveLength(1);
    await notebook.remove(id);
    expect(await notebook.list()).toHaveLength(0);
    await notebook.purgeExpired();
    expect(await notebook.list({ trashed: true })).toHaveLength(1);
    clock += 31 * 86_400_000;
    await notebook.purgeExpired();
    expect(await notebook.list({ trashed: true })).toHaveLength(0);
    expect(await db.query('SELECT * FROM postit_events')).toEqual([]);
  });

  it('stay when the book leaves the library', async () => {
    const book = await addBook('a', 'Um');
    await mark(book, 'pencil');
    await library.remove(book);
    expect(await notebook.list()).toMatchObject([{ bookPresent: false, anchor: { exact: PASSAGE } }]);
  });

  it('merges two crossing pencils, keeping both comments', async () => {
    const book = await addBook('a', 'Um');
    const first = await mark(book, 'pencil', 'pretendia erguer');
    const second = await mark(book, 'pencil', 'erguer outra cerca');
    await notebook.setComment(first, 'um');
    await notebook.setComment(second, 'dois');
    const [a, b] = await notebook.list();
    if (!a || !b) throw new Error('two marks');
    await notebook.merge(a, b, quote());
    expect(await notebook.list()).toMatchObject([{ comment: 'um\n\ndois', anchor: { exact: PASSAGE } }]);
    expect(await notebook.list({ trashed: true })).toMatchObject([{ comment: 'dois' }]);
  });
});

describe('post-its', () => {
  it('gathers everything about one person from several books, with history', async () => {
    const person = await notebook.saveNamed('people', { name: 'Bia' });
    for (const [sha, title] of [
      ['a', 'Um'],
      ['b', 'Dois'],
    ] as const) {
      const id = await mark(await addBook(sha, title), 'postit');
      await notebook.updatePostIt(id, { personId: person, state: 'resolved' });
      await notebook.updatePostIt(id, { state: 'pending' });
      expect((await notebook.events(id)).map((e) => e.type)).toEqual(['created', 'personId', 'state', 'state']);
    }
    const hers = (await notebook.list()).filter((a) => a.postit?.personId === person);
    expect(hers.map((a) => a.bookTitle)).toEqual(['Um', 'Dois']);
    await notebook.deleteNamed('people', person);
    expect((await notebook.list()).map((a) => a.postit?.personId)).toEqual([null, null]);
  });

  it('moves post-its before a category goes away', async () => {
    const id = await mark(await addBook('a', 'Um'), 'postit');
    await expect(notebook.deleteCategory('conversar', 'conversar')).rejects.toThrow();
    await notebook.deleteCategory('conversar', 'retomar');
    expect((await notebook.get(id))?.postit?.categoryId).toBe('retomar');
    expect((await notebook.categories()).map((c) => c.id)).toEqual(['retomar', 'pesquisar', 'ideia']);
  });

  it('matches tags ignoring case', async () => {
    const book = await addBook('a', 'Um');
    await notebook.setTags(await mark(book, 'pencil'), ['Terra', 'terra', ' família ']);
    await notebook.setTags(await mark(book, 'pencil', 'Fiquei calada'), ['TERRA']);
    expect((await notebook.list()).map((a) => a.tags)).toEqual([['família', 'Terra'], ['Terra']]);
  });
});

it('records the outcome in a new file without touching the old position', async () => {
  const book = await addBook('a', 'Um');
  const kept = await mark(book, 'pencil');
  const lost = await mark(book, 'postit', 'Ninguém mais falou do assunto');
  const next = 'Nota do editor. O vizinho pretendia erguer outra cerca. Fiquei calada.';
  const file = await library.addFile(book.editionId, {
    sha256: 'a2',
    sizeBytes: 1,
    originalName: 'a2.epub',
    textIndexVersion: 1,
    textLength: next.length,
  });
  const results = (await notebook.list()).map((a) => ({
    annotationId: a.id,
    quote: a.anchor,
    resolution: resolveQuote(a.anchor, [{ index: 0, href: 'c.xhtml', text: next }]),
  }));
  const moved = results.map((r) =>
    r.resolution.status === 'placed'
      ? { ...r, quote: quoteAt({ index: 0, href: 'c.xhtml', text: next }, r.resolution.start, r.resolution.end) }
      : r,
  );
  const progress = await library.progress(book.fileId);
  await db.transaction([
    ...notebook.relocationStatements(file, 1, moved),
    ...library.switchStatements(book.editionId, file, progress),
  ]);
  expect(await library.list()).toMatchObject([{ fileId: file }]);
  const after = await notebook.list();
  expect(after.find((a) => a.id === kept)?.anchor).toMatchObject({ status: 'placed', start: 26 });
  expect(after.find((a) => a.id === lost)?.anchor).toMatchObject({
    status: 'unplaced',
    exact: 'Ninguém mais falou do assunto',
  });
  expect(await db.query('SELECT count(*) AS n FROM annotation_anchors')).toEqual([{ n: 4 }]);
});

describe('backup', () => {
  const fill = async () => {
    const book = await addBook('a', 'Um');
    const id = await mark(book, 'postit');
    await notebook.setComment(id, 'nota');
    await notebook.setTags(id, ['tema']);
    await notebook.updatePostIt(id, {
      title: 't',
      personId: await notebook.saveNamed('people', { name: 'Bia' }),
      projectId: await notebook.saveNamed('projects', { name: 'Clube' }),
    });
    await notebook.remove(await mark(book, 'pencil', 'Fiquei calada'));
  };

  it('imported into an empty database gives the same data', async () => {
    await fill();
    const backup = await exportBackup(db, 1);
    const other = nodeDatabase();
    await migrate(other);
    await importBackup(other, JSON.stringify(backup));
    expect(await exportBackup(other, 1)).toEqual(backup);
  });

  it('refuses a database with data, a damaged file and a foreign column', async () => {
    await fill();
    const backup = await exportBackup(db, 1);
    await expect(importBackup(db, JSON.stringify(backup))).rejects.toMatchObject({ code: 'not-empty' });
    const empty = nodeDatabase();
    await migrate(empty);
    await expect(importBackup(empty, '{')).rejects.toMatchObject({ code: 'invalid' });
    const hostile = structuredClone(backup);
    hostile.tables.works = [{ 'id) VALUES (1); DROP TABLE works; --': 1 }];
    await expect(importBackup(empty, JSON.stringify(hostile))).rejects.toMatchObject({ code: 'invalid' });
    expect(await empty.query('SELECT count(*) AS n FROM postit_categories')).toEqual([{ n: 4 }]);
  });
});
