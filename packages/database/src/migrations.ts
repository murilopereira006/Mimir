/** Versioned local schema (DATABASE 4 and 8). Only the tables phase 1 uses; never edit a released step. */
import type { LocalDatabase, Statement } from './database.ts';

const SYNC = `user_id TEXT NOT NULL DEFAULT 'local', rev INTEGER NOT NULL DEFAULT 0,
  field_versions TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  deleted_at INTEGER`;

export const MIGRATIONS: readonly (readonly string[])[] = [
  [
    `CREATE TABLE works (id TEXT PRIMARY KEY, title TEXT NOT NULL, sort_title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'want' CHECK (status IN ('want','reading','finished','abandoned')), ${SYNC})`,
    `CREATE TABLE authors (id TEXT PRIMARY KEY, name TEXT NOT NULL, sort_name TEXT NOT NULL, ${SYNC})`,
    `CREATE TABLE work_authors (work_id TEXT NOT NULL REFERENCES works(id), author_id TEXT NOT NULL REFERENCES authors(id),
      role TEXT NOT NULL DEFAULT 'author', position INTEGER NOT NULL, ${SYNC}, PRIMARY KEY (work_id, author_id, role))`,
    `CREATE TABLE editions (id TEXT PRIMARY KEY, work_id TEXT NOT NULL REFERENCES works(id), language TEXT,
      publisher TEXT, cover_sha256 TEXT, ${SYNC})`,
    `CREATE TABLE book_files (id TEXT PRIMARY KEY, edition_id TEXT NOT NULL REFERENCES editions(id), sha256 TEXT NOT NULL,
      format TEXT NOT NULL, size_bytes INTEGER NOT NULL, original_name TEXT NOT NULL, imported_at INTEGER NOT NULL,
      text_index_version INTEGER NOT NULL, text_length INTEGER NOT NULL, ${SYNC})`,
    'CREATE UNIQUE INDEX book_files_sha ON book_files (user_id, sha256)',
    `CREATE TABLE reading_cycles (id TEXT PRIMARY KEY, edition_id TEXT NOT NULL REFERENCES editions(id),
      number INTEGER NOT NULL, started_at INTEGER NOT NULL, completed_at INTEGER, abandoned_at INTEGER, ${SYNC})`,
    'CREATE UNIQUE INDEX reading_cycles_number ON reading_cycles (edition_id, number)',
    `CREATE TABLE reading_progress (cycle_id TEXT PRIMARY KEY REFERENCES reading_cycles(id), file_id TEXT NOT NULL,
      current_cfi TEXT, current_offset INTEGER NOT NULL DEFAULT 0, furthest_offset INTEGER NOT NULL DEFAULT 0,
      read_ranges TEXT NOT NULL DEFAULT '[]', reading_percentage REAL NOT NULL DEFAULT 0, last_read_at INTEGER,
      asked_finished INTEGER NOT NULL DEFAULT 0, ${SYNC})`,
    `CREATE TABLE reading_sessions (id TEXT PRIMARY KEY, cycle_id TEXT NOT NULL REFERENCES reading_cycles(id),
      device_id TEXT NOT NULL, mode TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL,
      active_ms INTEGER NOT NULL, from_offset INTEGER NOT NULL, to_offset INTEGER NOT NULL)`,
    'CREATE INDEX reading_sessions_cycle ON reading_sessions (cycle_id, started_at)',
    // Device preferences are not synchronized (DATABASE 6).
    'CREATE TABLE preferences (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  ],
];

/** Applies the missing steps, each in its own transaction with its version number. */
export async function migrate(db: LocalDatabase, migrations = MIGRATIONS): Promise<void> {
  const [row] = await db.query('PRAGMA user_version');
  const current = Number(row?.user_version ?? 0);
  if (current > migrations.length) throw new Error('The database was written by a newer version of Mimir.');
  for (let step = current; step < migrations.length; step++) {
    const statements: Statement[] = (migrations[step] ?? []).map((sql) => ({ sql }));
    await db.transaction([...statements, { sql: `PRAGMA user_version = ${step + 1}` }]);
  }
}
