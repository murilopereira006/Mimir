/* Test 5: official SQLite WASM on OPFS (opfs-sahpool VFS), inside a Worker. */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';

type Request = { id: number; kind: 'open' | 'insert' | 'dump' | 'fill'; value?: string; size?: number };
let db: any; // sqlite-wasm's oo1 types are loose; this is a test harness.

const handlers = {
  async open() {
    const sqlite3 = await sqlite3InitModule();
    const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'mimir-phase0' });
    db = new pool.OpfsSAHPoolDb('/annotations.db');
    db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL');
    db.exec('CREATE TABLE IF NOT EXISTS annotation (id TEXT PRIMARY KEY, body TEXT NOT NULL)');
    db.exec('CREATE TABLE IF NOT EXISTS outbox (op TEXT PRIMARY KEY, annotation TEXT NOT NULL)');
    return { sqlite: sqlite3.version.libVersion };
  },
  /** The annotation and its outbox entry are written in one transaction (SYNC_PROTOCOL 2). */
  insert({ value }: Request) {
    db.transaction(() => {
      db.exec({ sql: 'INSERT INTO annotation VALUES (?, ?)', bind: [value, `comment ${value} `.repeat(200)] });
      db.exec({ sql: 'INSERT INTO outbox VALUES (?, ?)', bind: [`op-${value}`, value] });
    });
    return value;
  },
  dump() {
    return {
      ids: db.selectValues('SELECT id FROM annotation') as string[],
      orphans: db.selectValue(
        'SELECT count(*) FROM annotation a LEFT JOIN outbox o ON o.annotation = a.id WHERE o.op IS NULL',
      ),
      integrity: db.selectValue('PRAGMA integrity_check'),
    };
  },
  fill({ size }: Request) {
    db.exec('CREATE TABLE IF NOT EXISTS blob (data BLOB)');
    for (let i = 0; i < 10_000; i++) db.exec({ sql: 'INSERT INTO blob VALUES (zeroblob(?))', bind: [size] });
    return 'never filled';
  },
};

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    self.postMessage({ id: data.id, result: await handlers[data.kind](data) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
