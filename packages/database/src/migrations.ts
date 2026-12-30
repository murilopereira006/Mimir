/** Versioned local schema (DATABASE 4 and 8). Only the tables in use; never edit a released step. */
import type { LocalDatabase, Statement } from './database.ts';
import { syncMigration } from './sync-schema.ts';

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
  // Phase 2: marks, post-its and their organisation. Everything is private unless the user says otherwise.
  [
    'ALTER TABLE editions ADD COLUMN current_file_id TEXT',
    'UPDATE editions SET current_file_id = (SELECT id FROM book_files WHERE edition_id = editions.id LIMIT 1)',
    `CREATE TABLE annotations (id TEXT PRIMARY KEY, edition_id TEXT NOT NULL REFERENCES editions(id),
      kind TEXT NOT NULL CHECK (kind IN ('pencil','postit','bookmark')), comment TEXT NOT NULL DEFAULT '',
      current_revision_id TEXT,
      comment_visibility TEXT NOT NULL DEFAULT 'private' CHECK (comment_visibility IN ('private','public')),
      excerpt_visibility TEXT NOT NULL DEFAULT 'private' CHECK (excerpt_visibility IN ('private','public')), ${SYNC})`,
    'CREATE INDEX annotations_edition ON annotations (edition_id, kind)',
    'CREATE INDEX annotations_updated ON annotations (updated_at)',
    `CREATE TABLE annotation_anchors (id TEXT PRIMARY KEY, annotation_id TEXT NOT NULL REFERENCES annotations(id),
      file_id TEXT NOT NULL REFERENCES book_files(id), cfi TEXT, section_index INTEGER NOT NULL,
      section_href TEXT NOT NULL, start_offset INTEGER NOT NULL, end_offset INTEGER NOT NULL, exact TEXT NOT NULL,
      prefix TEXT NOT NULL, suffix TEXT NOT NULL, text_index_version INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('placed','confirm','unplaced')), method TEXT NOT NULL,
      confidence REAL NOT NULL, candidates TEXT NOT NULL DEFAULT '[]', ${SYNC})`,
    'CREATE UNIQUE INDEX annotation_anchors_file ON annotation_anchors (annotation_id, file_id)',
    'CREATE INDEX annotation_anchors_position ON annotation_anchors (file_id, start_offset)',
    `CREATE TABLE annotation_revisions (id TEXT PRIMARY KEY, annotation_id TEXT NOT NULL REFERENCES annotations(id),
      body TEXT NOT NULL, parent_revision_id TEXT, device_id TEXT NOT NULL, is_conflict INTEGER NOT NULL DEFAULT 0,
      resolved_at INTEGER, created_at INTEGER NOT NULL)`,
    'CREATE INDEX annotation_revisions_of ON annotation_revisions (annotation_id)',
    `CREATE TABLE postit_categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL,
      icon TEXT NOT NULL, position INTEGER NOT NULL, favorite INTEGER NOT NULL DEFAULT 0, ${SYNC})`,
    `CREATE TABLE people (id TEXT PRIMARY KEY, name TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', ${SYNC})`,
    `CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '', archived_at INTEGER, ${SYNC})`,
    `CREATE TABLE postits (annotation_id TEXT PRIMARY KEY REFERENCES annotations(id), title TEXT NOT NULL DEFAULT '',
      category_id TEXT NOT NULL REFERENCES postit_categories(id), person_id TEXT REFERENCES people(id),
      project_id TEXT REFERENCES projects(id),
      state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','resolved','archived')), resolved_at INTEGER,
      ${SYNC})`,
    'CREATE INDEX postits_state ON postits (state, category_id)',
    'CREATE INDEX postits_person ON postits (person_id)',
    'CREATE INDEX postits_project ON postits (project_id)',
    `CREATE TABLE postit_events (id TEXT PRIMARY KEY, annotation_id TEXT NOT NULL REFERENCES annotations(id),
      type TEXT NOT NULL, from_value TEXT, to_value TEXT, device_id TEXT NOT NULL, at INTEGER NOT NULL)`,
    'CREATE INDEX postit_events_of ON postit_events (annotation_id)',
    `CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'topic'
      CHECK (kind IN ('genre','topic')), ${SYNC})`,
    'CREATE UNIQUE INDEX tags_name ON tags (user_id, kind, name COLLATE NOCASE)',
    `CREATE TABLE annotation_tags (annotation_id TEXT NOT NULL REFERENCES annotations(id),
      tag_id TEXT NOT NULL REFERENCES tags(id), PRIMARY KEY (annotation_id, tag_id))`,
    // Fixed ids: the same suggestion on two devices is the same category.
    `INSERT INTO postit_categories (id, name, color, icon, position, favorite, created_at, updated_at) VALUES
      ('retomar','Retomar','yellow','rotate',0,1,0,0), ('conversar','Conversar','green','chat',1,1,0,0),
      ('pesquisar','Pesquisar','blue','search',2,0,0,0), ('ideia','Ideia','pink','bulb',3,0,0,0)`,
  ],
  // Phase 3: identifiers that two devices agree on, and the queue of changes to send.
  syncMigration(),
  // Several servers, the origin of each file and the copies on this device (ADR 0007). Device only.
  [
    `CREATE TABLE sources (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('local','server')),
      name TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', username TEXT NOT NULL DEFAULT '',
      user_id TEXT NOT NULL DEFAULT '', server_id TEXT, sync INTEGER NOT NULL DEFAULT 0, token_key TEXT NOT NULL DEFAULT '',
      added_at INTEGER NOT NULL, removed_at INTEGER)`,
    // An account is the same at a new address when the server says who it is (`serverId`).
    "CREATE UNIQUE INDEX sources_account ON sources (url, user_id) WHERE kind = 'server'",
    'CREATE UNIQUE INDEX sources_sync ON sources (sync) WHERE sync = 1',
    "INSERT INTO sources (id, kind, name, added_at) VALUES ('local', 'local', '', 0)",
    // The one server of earlier versions. Its session stays in the unnamed slot of secure storage.
    `INSERT INTO sources (id, kind, name, url, username, user_id, sync, added_at)
      SELECT 'server-1', 'server', json_extract(value, '$.url'), json_extract(value, '$.url'),
        json_extract(value, '$.username'), json_extract(value, '$.userId'), 1, 0
      FROM preferences WHERE key = 'server' AND json_valid(value) AND json_extract(value, '$.url') IS NOT NULL
        AND json_extract(value, '$.username') IS NOT NULL AND json_extract(value, '$.userId') IS NOT NULL`,
    "DELETE FROM preferences WHERE key = 'server'",
    `CREATE TABLE file_origins (sha256 TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(id),
      library_id TEXT NOT NULL DEFAULT '', remote_id TEXT NOT NULL DEFAULT '', seen_at INTEGER NOT NULL,
      PRIMARY KEY (sha256, source_id, library_id, remote_id))`,
    // Books from before origins existed stay the user's own.
    "INSERT INTO file_origins (sha256, source_id, seen_at) SELECT DISTINCT sha256, 'local', 0 FROM book_files",
    'CREATE TABLE local_copies (sha256 TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, stored_at INTEGER NOT NULL)',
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
