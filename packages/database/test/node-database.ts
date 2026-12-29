/** Test adapter over node:sqlite, so repositories and migrations run against a real SQLite. */
import { DatabaseSync } from 'node:sqlite';
import type { LocalDatabase, Row, SqlValue, Statement } from '../src/database.ts';

/** `now` stands in for the device clock that the sync triggers read. */
export function nodeDatabase(now?: () => number): LocalDatabase & { close(): void } {
  const db = new DatabaseSync(':memory:');
  if (now) db.function('unixepoch', (_: unknown) => now() / 1000);
  db.exec('PRAGMA foreign_keys = ON');
  return {
    close: () => db.close(),
    async query(sql: string, args: readonly SqlValue[] = []) {
      return db.prepare(sql).all(...args) as Row[];
    },
    async transaction(statements: readonly Statement[]) {
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const { sql, args = [] } of statements) db.prepare(sql).run(...args);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
