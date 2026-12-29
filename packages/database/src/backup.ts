/**
 * Every synchronized record as JSON (CAD-06, PER-05), and back into an empty database. Device
 * preferences and the book files are not part of it (DATABASE 6).
 */
import type { LocalDatabase, Row, SqlValue, Statement } from './database.ts';

/** In the order that satisfies the foreign keys. */
export const BACKUP_TABLES = [
  'works',
  'authors',
  'work_authors',
  'editions',
  'book_files',
  'reading_cycles',
  'reading_progress',
  'reading_sessions',
  'annotations',
  'annotation_anchors',
  'annotation_revisions',
  'postit_categories',
  'people',
  'projects',
  'postits',
  'postit_events',
  'tags',
  'annotation_tags',
] as const;

export const BACKUP_VERSION = 1;

export interface Backup {
  format: 'mimir-backup';
  version: number;
  exportedAt: number;
  tables: Record<string, Row[]>;
}

export type BackupErrorCode = 'invalid' | 'newer' | 'not-empty';

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) {
    super(`Backup refused: ${code}`);
  }
}

export async function exportBackup(db: LocalDatabase, now = Date.now()): Promise<Backup> {
  const tables: Record<string, Row[]> = {};
  for (const table of BACKUP_TABLES) tables[table] = await db.query(`SELECT * FROM ${table} ORDER BY rowid`);
  return { format: 'mimir-backup', version: BACKUP_VERSION, exportedAt: now, tables };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The file is untrusted: table and column names come from this database, never from the file. */
export async function importBackup(db: LocalDatabase, json: string): Promise<void> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new BackupError('invalid');
  }
  if (!isObject(value) || value.format !== 'mimir-backup' || !isObject(value.tables)) throw new BackupError('invalid');
  if (value.version !== BACKUP_VERSION) throw new BackupError('newer');

  const [count] = await db.query('SELECT (SELECT count(*) FROM works) + (SELECT count(*) FROM annotations) AS n');
  if (Number(count?.n) > 0) throw new BackupError('not-empty');

  // The suggested categories are replaced by the ones in the file.
  const statements: Statement[] = [
    { sql: 'DELETE FROM postit_categories' },
    { sql: 'DELETE FROM tags' },
    { sql: 'DELETE FROM people' },
    { sql: 'DELETE FROM projects' },
  ];
  for (const table of BACKUP_TABLES) {
    const rows = value.tables[table];
    if (!Array.isArray(rows)) throw new BackupError('invalid');
    const known = new Set((await db.query(`PRAGMA table_info(${table})`)).map((c) => String(c.name)));
    for (const row of rows) {
      if (!isObject(row)) throw new BackupError('invalid');
      const columns = Object.keys(row);
      const values = Object.values(row);
      const valid =
        columns.length > 0 &&
        columns.every((c) => known.has(c)) &&
        values.every((v) => v === null || typeof v === 'string' || Number.isFinite(v));
      if (!valid) throw new BackupError('invalid');
      statements.push({
        sql: `INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`,
        args: values as SqlValue[],
      });
    }
  }
  try {
    await db.transaction(statements);
  } catch (error) {
    console.warn('The backup did not fit the schema', error);
    throw new BackupError('invalid');
  }
}
