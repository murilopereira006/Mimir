/**
 * What synchronizes (DATABASE 4). The local triggers, the server merge and the client apply all read
 * this list, so a column is synchronized when, and only when, it is named here.
 */
export interface SyncEntity {
  /** Local table name, also the entity name on the wire. */
  name: string;
  keys: readonly string[];
  fields: readonly string[];
  /** Columns that must point to a row of another table. */
  parents?: readonly (readonly [column: string, table: string])[];
  /** The fields only make sense together: the newest write replaces all of them. */
  atomic?: boolean;
}

const stamps = ['created_at', 'updated_at'];
const soft = [...stamps, 'deleted_at'];

/** Parents come before children: this is the order rows are written in. */
export const SYNC_ENTITIES: readonly SyncEntity[] = [
  { name: 'works', keys: ['id'], fields: ['title', 'sort_title', 'status', ...soft] },
  { name: 'authors', keys: ['id'], fields: ['name', 'sort_name', ...soft] },
  {
    name: 'work_authors',
    keys: ['work_id', 'author_id', 'role'],
    fields: ['position', ...soft],
    parents: [
      ['work_id', 'works'],
      ['author_id', 'authors'],
    ],
  },
  {
    name: 'editions',
    keys: ['id'],
    fields: ['work_id', 'language', 'publisher', 'cover_sha256', 'current_file_id', ...soft],
    parents: [['work_id', 'works']],
  },
  {
    name: 'book_files',
    keys: ['id'],
    fields: [
      'edition_id',
      'sha256',
      'format',
      'size_bytes',
      'original_name',
      'imported_at',
      'text_index_version',
      'text_length',
      ...soft,
    ],
    parents: [['edition_id', 'editions']],
  },
  {
    name: 'reading_cycles',
    keys: ['id'],
    fields: ['edition_id', 'number', 'started_at', 'completed_at', 'abandoned_at', ...soft],
    parents: [['edition_id', 'editions']],
  },
  {
    name: 'reading_progress',
    keys: ['cycle_id'],
    fields: [
      'file_id',
      'current_cfi',
      'current_offset',
      'furthest_offset',
      'read_ranges',
      'reading_percentage',
      'last_read_at',
      'asked_finished',
      ...soft,
    ],
    parents: [['cycle_id', 'reading_cycles']],
  },
  {
    name: 'reading_sessions',
    keys: ['id'],
    fields: ['cycle_id', 'device_id', 'mode', 'started_at', 'ended_at', 'active_ms', 'from_offset', 'to_offset'],
    parents: [['cycle_id', 'reading_cycles']],
  },
  { name: 'postit_categories', keys: ['id'], fields: ['name', 'color', 'icon', 'position', 'favorite', ...soft] },
  { name: 'people', keys: ['id'], fields: ['name', 'note', ...soft] },
  { name: 'projects', keys: ['id'], fields: ['name', 'note', 'color', 'archived_at', ...soft] },
  { name: 'tags', keys: ['id'], fields: ['name', 'kind', ...soft] },
  {
    name: 'annotations',
    keys: ['id'],
    fields: [
      'edition_id',
      'kind',
      'comment',
      'current_revision_id',
      'comment_visibility',
      'excerpt_visibility',
      ...soft,
    ],
    parents: [['edition_id', 'editions']],
  },
  {
    name: 'annotation_anchors',
    keys: ['annotation_id', 'file_id'],
    fields: [
      'id',
      'cfi',
      'section_index',
      'section_href',
      'start_offset',
      'end_offset',
      'exact',
      'prefix',
      'suffix',
      'text_index_version',
      'status',
      'method',
      'confidence',
      'candidates',
      ...soft,
    ],
    parents: [
      ['annotation_id', 'annotations'],
      ['file_id', 'book_files'],
    ],
    atomic: true,
  },
  {
    name: 'annotation_revisions',
    keys: ['id'],
    fields: ['annotation_id', 'body', 'parent_revision_id', 'device_id', 'is_conflict', 'resolved_at', 'created_at'],
    parents: [['annotation_id', 'annotations']],
  },
  {
    name: 'postits',
    keys: ['annotation_id'],
    fields: ['title', 'category_id', 'person_id', 'project_id', 'state', 'resolved_at', ...soft],
    parents: [
      ['annotation_id', 'annotations'],
      ['category_id', 'postit_categories'],
      ['person_id', 'people'],
      ['project_id', 'projects'],
    ],
  },
  {
    name: 'postit_events',
    keys: ['id'],
    fields: ['annotation_id', 'type', 'from_value', 'to_value', 'device_id', 'at'],
    parents: [['annotation_id', 'annotations']],
  },
  {
    name: 'annotation_tags',
    keys: ['annotation_id', 'tag_id'],
    fields: [],
    parents: [
      ['annotation_id', 'annotations'],
      ['tag_id', 'tags'],
    ],
  },
];

export const syncEntity = (name: string): SyncEntity | undefined => SYNC_ENTITIES.find((e) => e.name === name);
