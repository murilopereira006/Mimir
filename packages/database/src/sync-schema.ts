/**
 * The local side of synchronization. Triggers record which columns changed, in the same transaction
 * as the change, so no repository can forget to queue something (SYNC_PROTOCOL 2).
 */
import { SYNC_ENTITIES, type SyncEntity } from '@mimir/protocol';

const keyOf = (entity: SyncEntity, row: 'NEW' | 'OLD') =>
  `json_array(${entity.keys.map((k) => `${row}.${k}`).join(', ')})`;

/** A millisecond that is unique on this device and never behind anything it has seen. */
const TICK = `UPDATE sync_state SET value = max(CAST(unixepoch('subsec') * 1000 AS INTEGER)
  + (SELECT value FROM sync_state WHERE key = 'offset'), value + 1) WHERE key = 'clock';`;

const record = (entity: SyncEntity, row: 'NEW' | 'OLD', field: string) => `
  ${TICK}
  DELETE FROM outbox WHERE entity = '${entity.name}' AND key = ${keyOf(entity, row)} AND field = '${field}';
  INSERT INTO outbox (entity, key, field, at)
    SELECT '${entity.name}', ${keyOf(entity, row)}, '${field}', value FROM sync_state WHERE key = 'clock';`;

// Rows that come from the server are written with this flag on, so they are not sent back.
const LOCAL = "(SELECT value FROM sync_state WHERE key = 'applying') = 0";

function triggers(entity: SyncEntity): string[] {
  const { name, fields } = entity;
  return [
    `CREATE TRIGGER sync_${name}_insert AFTER INSERT ON ${name} WHEN ${LOCAL} BEGIN ${record(entity, 'NEW', '*')} END`,
    `CREATE TRIGGER sync_${name}_delete AFTER DELETE ON ${name} WHEN ${LOCAL} BEGIN ${record(entity, 'OLD', '!')} END`,
    ...fields.map(
      (field) => `CREATE TRIGGER sync_${name}_${field} AFTER UPDATE OF ${field} ON ${name}
        WHEN ${LOCAL} AND NEW.${field} IS NOT OLD.${field} BEGIN ${record(entity, 'NEW', field)} END`,
    ),
  ];
}

/**
 * Books got random ids in phases 1 and 2, so the same file on two devices would be two books. They
 * become ids derived from the content, with every reference rewritten.
 */
const SHARED_IDS = [
  'PRAGMA defer_foreign_keys = ON',
  `CREATE TEMP TABLE new_editions AS SELECT e.id AS old, e.work_id AS old_work, 
     (SELECT f.sha256 FROM book_files f WHERE f.edition_id = e.id ORDER BY f.imported_at, f.id LIMIT 1) AS sha
   FROM editions e`,
  'DELETE FROM new_editions WHERE sha IS NULL',
  `CREATE TEMP TABLE new_files AS SELECT id AS old, 'f:' || sha256 AS new FROM book_files`,
  `CREATE TEMP TABLE new_cycles AS SELECT c.id AS old, 'c:' || n.sha || ':' || c.number AS new
   FROM reading_cycles c JOIN new_editions n ON n.old = c.edition_id`,
  `CREATE TEMP TABLE new_authors AS SELECT id AS old, 'a:' || lower(name) AS new FROM authors`,
  `CREATE TEMP TABLE new_tags AS SELECT id AS old, 't:' || lower(name) AS new FROM tags`,

  // Authors with the same name become one.
  `INSERT OR IGNORE INTO authors (id, name, sort_name, user_id, created_at, updated_at, deleted_at)
     SELECT n.new, a.name, a.sort_name, a.user_id, a.created_at, a.updated_at, a.deleted_at
     FROM authors a JOIN new_authors n ON n.old = a.id`,
  'UPDATE OR IGNORE work_authors SET author_id = (SELECT new FROM new_authors WHERE old = author_id) WHERE author_id IN (SELECT old FROM new_authors)',
  'DELETE FROM work_authors WHERE author_id IN (SELECT old FROM new_authors WHERE old <> new)',
  'DELETE FROM authors WHERE id IN (SELECT old FROM new_authors WHERE old <> new)',

  `UPDATE works SET id = (SELECT 'w:' || sha FROM new_editions WHERE old_work = works.id)
     WHERE id IN (SELECT old_work FROM new_editions)`,
  `UPDATE work_authors SET work_id = (SELECT 'w:' || sha FROM new_editions WHERE old_work = work_id)
     WHERE work_id IN (SELECT old_work FROM new_editions)`,
  `UPDATE editions SET work_id = (SELECT 'w:' || sha FROM new_editions WHERE old = editions.id),
     current_file_id = (SELECT new FROM new_files WHERE old = current_file_id),
     id = (SELECT 'e:' || sha FROM new_editions WHERE old = editions.id)
     WHERE id IN (SELECT old FROM new_editions)`,
  ...['book_files', 'reading_cycles', 'annotations'].map(
    (table) => `UPDATE ${table} SET edition_id = (SELECT 'e:' || sha FROM new_editions WHERE old = edition_id)
       WHERE edition_id IN (SELECT old FROM new_editions)`,
  ),
  'UPDATE book_files SET id = (SELECT new FROM new_files WHERE old = book_files.id)',
  ...['reading_progress', 'annotation_anchors'].map(
    (table) => `UPDATE ${table} SET file_id = (SELECT new FROM new_files WHERE old = file_id)
       WHERE file_id IN (SELECT old FROM new_files)`,
  ),
  'UPDATE reading_cycles SET id = (SELECT new FROM new_cycles WHERE old = reading_cycles.id) WHERE id IN (SELECT old FROM new_cycles)',
  ...['reading_progress', 'reading_sessions'].map(
    (table) => `UPDATE ${table} SET cycle_id = (SELECT new FROM new_cycles WHERE old = cycle_id)
       WHERE cycle_id IN (SELECT old FROM new_cycles)`,
  ),
  'UPDATE tags SET id = (SELECT new FROM new_tags WHERE old = tags.id)',
  'UPDATE annotation_tags SET tag_id = (SELECT new FROM new_tags WHERE old = tag_id) WHERE tag_id IN (SELECT old FROM new_tags)',
  ...['new_editions', 'new_files', 'new_cycles', 'new_authors', 'new_tags'].map((table) => `DROP TABLE ${table}`),
];

export const syncMigration = (): string[] => [
  ...SHARED_IDS,
  // Device state: none of these tables synchronizes.
  'CREATE TABLE sync_state (key TEXT PRIMARY KEY, value)',
  "INSERT INTO sync_state (key, value) VALUES ('clock', 0), ('offset', 0), ('applying', 0), ('cursor', 0)",
  `CREATE TABLE outbox (n INTEGER PRIMARY KEY AUTOINCREMENT, entity TEXT NOT NULL, key TEXT NOT NULL,
     field TEXT NOT NULL, at INTEGER NOT NULL, problem TEXT)`,
  'CREATE UNIQUE INDEX outbox_field ON outbox (entity, key, field)',
  'CREATE TABLE sync_rows (entity TEXT NOT NULL, key TEXT NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY (entity, key))',
  'CREATE TABLE sync_files (sha256 TEXT PRIMARY KEY)',
  // Text written on something that had already been deleted for good elsewhere (SYNC_PROTOCOL 7).
  'CREATE TABLE recovered (id TEXT PRIMARY KEY, excerpt TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL)',
  ...SYNC_ENTITIES.flatMap(triggers),
];
