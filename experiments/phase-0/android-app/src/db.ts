/** Contract for local persistence. Native code is the only implementation that counts for the tests. */
import { registerPlugin } from '@capacitor/core';

export interface Statement {
  sql: string;
  args?: (string | null)[];
}

export interface LocalDatabase {
  /** Runs all statements in one transaction. */
  run(options: { statements: Statement[] }): Promise<void>;
  query(options: { sql: string; args?: (string | null)[] }): Promise<{ rows: Record<string, string | null>[] }>;
}

export const database = registerPlugin<LocalDatabase>('Phase0Sqlite');

const SCHEMA: Statement[] = [
  {
    sql: "CREATE TABLE IF NOT EXISTS annotation (id TEXT PRIMARY KEY, book TEXT NOT NULL, kind TEXT NOT NULL, category TEXT, section TEXT NOT NULL, cfi TEXT NOT NULL, exact TEXT NOT NULL, deleted TEXT NOT NULL DEFAULT '0')",
  },
  { sql: 'CREATE TABLE IF NOT EXISTS outbox (op TEXT PRIMARY KEY, annotation TEXT NOT NULL)' },
];

export interface Mark {
  id: string;
  book: string;
  kind: 'pencil' | 'postit';
  category: string | null;
  section: string;
  cfi: string;
  exact: string;
}

export const migrate = () => database.run({ statements: SCHEMA });

export async function saveMark(mark: Mark): Promise<void> {
  await database.run({
    statements: [
      {
        sql: 'INSERT INTO annotation (id, book, kind, category, section, cfi, exact) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [mark.id, mark.book, mark.kind, mark.category, mark.section, mark.cfi, mark.exact],
      },
      { sql: 'INSERT INTO outbox (op, annotation) VALUES (?, ?)', args: [crypto.randomUUID(), mark.id] },
    ],
  });
  // External record for the force-stop test: read it with `adb logcat`.
  console.log(`CONFIRMED ${mark.id}`);
}

export const removeMark = (id: string) =>
  database.run({ statements: [{ sql: "UPDATE annotation SET deleted = '1' WHERE id = ?", args: [id] }] });

export async function marksOf(book: string): Promise<Mark[]> {
  const { rows } = await database.query({
    sql: "SELECT * FROM annotation WHERE book = ? AND deleted = '0'",
    args: [book],
  });
  return rows as unknown as Mark[];
}

export async function health(): Promise<string> {
  const integrity = await database.query({ sql: 'PRAGMA integrity_check' });
  const counts = await database.query({
    sql: 'SELECT (SELECT count(*) FROM annotation) AS marks, (SELECT count(*) FROM annotation a LEFT JOIN outbox o ON o.annotation = a.id WHERE o.op IS NULL) AS orphans, sqlite_version() AS version',
  });
  const row = counts.rows[0]!;
  return `SQLite ${row.version} · integridade: ${integrity.rows[0]?.integrity_check} · marcas: ${row.marks} · sem outbox: ${row.orphans}`;
}
