/** Owns the only SQLite connection of the web app, on the opfs-sahpool VFS (no COOP/COEP needed). */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import type { DbRequest, DbResponse } from './database-web.ts';

async function open() {
  const sqlite3 = await sqlite3InitModule();
  // Another tab that just gave up the database may still hold the file handles for a moment.
  for (let attempt = 0; ; attempt++) {
    try {
      const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'mimir' });
      const db = new pool.OpfsSAHPoolDb('/mimir.db');
      db.exec('PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;');
      return db;
    } catch (error) {
      if (attempt === 20) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

const database = open();

self.onmessage = async ({ data }: MessageEvent<DbRequest>) => {
  const reply = (response: DbResponse) => self.postMessage(response);
  try {
    const db = await database;
    if (data.op === 'query') {
      const rows = db.exec({
        sql: data.sql,
        bind: data.args.length ? [...data.args] : undefined,
        rowMode: 'object',
        returnValue: 'resultRows',
      });
      reply({ id: data.id, rows: rows as DbResponse['rows'] });
    } else {
      db.transaction('IMMEDIATE', () => {
        for (const { sql, args = [] } of data.statements) db.exec({ sql, bind: args.length ? [...args] : undefined });
      });
      reply({ id: data.id });
    }
  } catch (error) {
    reply({ id: data.id, error: error instanceof Error ? error.message : String(error) });
  }
};
