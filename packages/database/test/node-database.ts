/** Test adapter over node:sqlite, so repositories and migrations run against a real SQLite. */
import { DatabaseSync } from 'node:sqlite';
import type { LocalDatabase, Row, SqlValue, Statement } from '../src/database.ts';

export function nodeDatabase(): LocalDatabase {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return {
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
