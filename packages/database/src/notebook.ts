/**
 * Marks, post-its, people, projects, categories and tags. Nothing here discards user content without
 * an explicit order: removing goes to the trash, and only emptying it (or 30 days) deletes.
 */
import { type Candidate, type Quote, type Resolution, uuidv7 } from '@mimir/core';
import type { LocalDatabase, Row, SqlValue, Statement } from './database.ts';

export type Kind = 'pencil' | 'postit' | 'bookmark';
export type PostItState = 'pending' | 'resolved' | 'archived';
export type AnchorStatus = Resolution['status'];
export const TRASH_DAYS = 30;

export interface Anchor extends Quote {
  fileId: string;
  cfi: string | null;
  textIndexVersion: number;
  status: AnchorStatus;
  method: string;
  confidence: number;
  candidates: Candidate[];
}

export interface PostIt {
  title: string;
  categoryId: string;
  personId: string | null;
  projectId: string | null;
  state: PostItState;
}

export interface Annotation {
  id: string;
  editionId: string;
  kind: Kind;
  comment: string;
  /** The version of the comment being shown. */
  revisionId: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  bookTitle: string;
  authors: string;
  /** False when the book was removed from the library; its marks stay. */
  bookPresent: boolean;
  /** The file being read. */
  fileId: string;
  /** Position in that file; when it was never looked for there, the one it was made with. */
  anchor: Anchor;
  postit: PostIt | null;
  tags: string[];
  /** Versions of the comment written elsewhere at the same time, waiting for a choice. */
  conflicts: Revision[];
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  favorite: boolean;
}

export interface Named {
  id: string;
  name: string;
  note: string;
}

export interface Revision {
  id: string;
  body: string;
  createdAt: number;
}

export interface NewAnnotation {
  editionId: string;
  fileId: string;
  kind: Kind;
  quote: Quote;
  cfi: string | null;
  textIndexVersion: number;
  categoryId?: string;
}

const text = (value: SqlValue | undefined): string | null =>
  value === null || value === undefined ? null : String(value);

const candidatesOf = (json: string): Candidate[] => {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value)
      ? value.filter(
          (c): c is Candidate =>
            typeof c?.start === 'number' && typeof c.end === 'number' && typeof c.section === 'number',
        )
      : [];
  } catch {
    return [];
  }
};

const toAnchor = (row: Row): Anchor => ({
  fileId: String(row.file_id),
  cfi: text(row.cfi),
  section: Number(row.section_index),
  href: String(row.section_href),
  start: Number(row.start_offset),
  end: Number(row.end_offset),
  exact: String(row.exact),
  prefix: String(row.prefix),
  suffix: String(row.suffix),
  textIndexVersion: Number(row.text_index_version),
  status: row.status as AnchorStatus,
  method: String(row.method),
  confidence: Number(row.confidence),
  candidates: candidatesOf(String(row.candidates)),
});

const ID_LIMIT = 500;
const marks = (n: number) => Array(n).fill('?').join(',');

export class Notebook {
  constructor(
    private readonly db: LocalDatabase,
    private readonly deviceId: string,
    private readonly now: () => number = Date.now,
  ) {}

  /** Marks ordered by creation. `trashed` lists the trash instead. */
  async list(filter: { editionId?: string; id?: string; trashed?: boolean } = {}): Promise<Annotation[]> {
    const where = [filter.trashed ? 'a.deleted_at IS NOT NULL' : 'a.deleted_at IS NULL'];
    const args: SqlValue[] = [];
    if (filter.editionId) {
      where.push('a.edition_id = ?');
      args.push(filter.editionId);
    }
    if (filter.id) {
      where.push('a.id = ?');
      args.push(filter.id);
    }
    const condition = where.join(' AND ');
    const rows = await this.db.query(
      `SELECT a.*, w.title AS book_title, e.current_file_id, e.deleted_at AS edition_deleted,
         (SELECT group_concat(au.name, ', ') FROM work_authors wa JOIN authors au ON au.id = wa.author_id
           WHERE wa.work_id = w.id) AS authors,
         p.title AS postit_title, p.category_id, p.person_id, p.project_id, p.state
       FROM annotations a
       JOIN editions e ON e.id = a.edition_id
       JOIN works w ON w.id = e.work_id
       LEFT JOIN postits p ON p.annotation_id = a.id
       WHERE ${condition} ORDER BY a.created_at, a.id`,
      args,
    );
    const anchors = await this.db.query(
      `SELECT x.* FROM annotation_anchors x JOIN annotations a ON a.id = x.annotation_id
       WHERE ${condition} ORDER BY x.created_at, x.id`,
      args,
    );
    const tags = await this.db.query(
      `SELECT at.annotation_id, t.name FROM annotation_tags at JOIN tags t ON t.id = at.tag_id
       JOIN annotations a ON a.id = at.annotation_id WHERE ${condition} ORDER BY t.name COLLATE NOCASE`,
      args,
    );
    const conflicts = await this.db.query(
      `SELECT r.* FROM annotation_revisions r JOIN annotations a ON a.id = r.annotation_id
       WHERE ${condition} AND r.is_conflict = 1 AND r.resolved_at IS NULL ORDER BY r.created_at, r.id`,
      args,
    );
    const conflictsOf = new Map<string, Revision[]>();
    for (const r of conflicts) {
      const id = String(r.annotation_id);
      const revision = { id: String(r.id), body: String(r.body), createdAt: Number(r.created_at) };
      conflictsOf.set(id, [...(conflictsOf.get(id) ?? []), revision]);
    }
    const anchorsOf = new Map<string, Row[]>();
    for (const row of anchors) {
      const id = String(row.annotation_id);
      anchorsOf.set(id, [...(anchorsOf.get(id) ?? []), row]);
    }
    const tagsOf = new Map<string, string[]>();
    for (const row of tags) {
      const id = String(row.annotation_id);
      tagsOf.set(id, [...(tagsOf.get(id) ?? []), String(row.name)]);
    }
    return rows.flatMap((row) => {
      const own = anchorsOf.get(String(row.id)) ?? [];
      const anchor = own.find((x) => x.file_id === row.current_file_id) ?? own.at(-1);
      if (!anchor) return [];
      return [
        {
          id: String(row.id),
          editionId: String(row.edition_id),
          kind: row.kind as Kind,
          comment: String(row.comment),
          revisionId: text(row.current_revision_id),
          createdAt: Number(row.created_at),
          updatedAt: Number(row.updated_at),
          deletedAt: row.deleted_at === null ? null : Number(row.deleted_at),
          bookTitle: String(row.book_title),
          authors: String(row.authors ?? ''),
          bookPresent: row.edition_deleted === null,
          fileId: String(row.current_file_id),
          anchor: toAnchor(anchor),
          postit:
            row.kind === 'postit' && row.category_id !== null
              ? {
                  title: String(row.postit_title),
                  categoryId: String(row.category_id),
                  personId: text(row.person_id),
                  projectId: text(row.project_id),
                  state: row.state as PostItState,
                }
              : null,
          tags: tagsOf.get(String(row.id)) ?? [],
          conflicts: conflictsOf.get(String(row.id)) ?? [],
        },
      ];
    });
  }

  async get(id: string): Promise<Annotation | null> {
    const [live] = await this.list({ id });
    return live ?? (await this.list({ id, trashed: true }))[0] ?? null;
  }

  /** Writes the mark in one transaction: after it returns, it survives the app being killed. */
  async create(mark: NewAnnotation): Promise<string> {
    const at = this.now();
    const id = uuidv7(at);
    const statements: Statement[] = [
      {
        sql: 'INSERT INTO annotations (id, edition_id, kind, created_at, updated_at) VALUES (?,?,?,?,?)',
        args: [id, mark.editionId, mark.kind, at, at],
      },
      this.anchorStatement(id, mark.fileId, mark.quote, {
        cfi: mark.cfi,
        textIndexVersion: mark.textIndexVersion,
        status: 'placed',
        method: 'manual',
        confidence: 1,
        candidates: [],
      }),
    ];
    if (mark.kind === 'postit') {
      if (!mark.categoryId) throw new Error('A post-it needs a category.');
      statements.push(
        {
          sql: 'INSERT INTO postits (annotation_id, category_id, created_at, updated_at) VALUES (?,?,?,?)',
          args: [id, mark.categoryId, at, at],
        },
        this.event(id, 'created', null, mark.categoryId),
      );
    }
    await this.db.transaction(statements);
    return id;
  }

  private anchorStatement(
    annotationId: string,
    fileId: string,
    quote: Quote,
    how: Pick<Anchor, 'cfi' | 'textIndexVersion' | 'status' | 'method' | 'confidence' | 'candidates'>,
  ): Statement {
    const at = this.now();
    return {
      sql: `INSERT INTO annotation_anchors (id, annotation_id, file_id, cfi, section_index, section_href,
              start_offset, end_offset, exact, prefix, suffix, text_index_version, status, method, confidence,
              candidates, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON CONFLICT (annotation_id, file_id) DO UPDATE SET cfi = excluded.cfi,
              section_index = excluded.section_index, section_href = excluded.section_href,
              start_offset = excluded.start_offset, end_offset = excluded.end_offset, exact = excluded.exact,
              prefix = excluded.prefix, suffix = excluded.suffix, status = excluded.status,
              method = excluded.method, confidence = excluded.confidence, candidates = excluded.candidates,
              updated_at = excluded.updated_at`,
      args: [
        uuidv7(at),
        annotationId,
        fileId,
        how.cfi,
        quote.section,
        quote.href,
        quote.start,
        quote.end,
        quote.exact,
        quote.prefix,
        quote.suffix,
        how.textIndexVersion,
        how.status,
        how.method,
        how.confidence,
        JSON.stringify(how.candidates),
      ].concat([at, at]),
    };
  }

  /**
   * Statements that record the outcome of looking for marks in another file. A mark that was not
   * placed keeps the quote it had, so it can be shown, searched and placed by hand.
   */
  relocationStatements(
    fileId: string,
    textIndexVersion: number,
    results: readonly { annotationId: string; quote: Quote; resolution: Resolution }[],
  ): Statement[] {
    return results.map(({ annotationId, quote, resolution }) =>
      this.anchorStatement(annotationId, fileId, quote, {
        cfi: null,
        textIndexVersion,
        status: resolution.status,
        method: resolution.status === 'placed' ? resolution.method : 'none',
        confidence: resolution.status === 'placed' ? resolution.confidence : 0,
        candidates: resolution.status === 'confirm' ? resolution.candidates : [],
      }),
    );
  }

  /** Files that already have a position for each mark of an edition. */
  async anchoredIn(fileId: string): Promise<Set<string>> {
    const rows = await this.db.query('SELECT annotation_id FROM annotation_anchors WHERE file_id = ?', [fileId]);
    return new Set(rows.map((row) => String(row.annotation_id)));
  }

  /** The user chose where the mark goes: a candidate, or a passage they selected. */
  async place(id: string, fileId: string, quote: Quote, textIndexVersion: number): Promise<void> {
    await this.db.transaction([
      this.anchorStatement(id, fileId, quote, {
        cfi: null,
        textIndexVersion,
        status: 'placed',
        method: 'manual',
        confidence: 1,
        candidates: [],
      }),
      this.touch(id),
    ]);
  }

  private touch(id: string): Statement {
    return { sql: 'UPDATE annotations SET updated_at = ? WHERE id = ?', args: [this.now(), id] };
  }

  private event(id: string, type: string, from: string | null, to: string | null): Statement {
    const at = this.now();
    return {
      sql: `INSERT INTO postit_events (id, annotation_id, type, from_value, to_value, device_id, at)
            VALUES (?,?,?,?,?,?,?)`,
      args: [uuidv7(at), id, type, from, to, this.deviceId, at],
    };
  }

  /**
   * Each saved comment is kept as a version. `seen` is the version the user was editing: if another
   * one arrived meanwhile, the server keeps both and asks.
   */
  async setComment(id: string, body: string, seen?: string | null): Promise<void> {
    const [row] = await this.db.query('SELECT comment, current_revision_id FROM annotations WHERE id = ?', [id]);
    if (!row || row.comment === body) return;
    const at = this.now();
    const revision = uuidv7(at);
    await this.db.transaction([
      {
        sql: `INSERT INTO annotation_revisions (id, annotation_id, body, parent_revision_id, device_id, created_at)
              VALUES (?,?,?,?,?,?)`,
        args: [revision, id, body, seen === undefined ? (row.current_revision_id ?? null) : seen, this.deviceId, at],
      },
      {
        sql: 'UPDATE annotations SET comment = ?, current_revision_id = ?, updated_at = ? WHERE id = ?',
        args: [body, revision, at, id],
      },
    ]);
  }

  /** Keeps `body` as the comment. The other versions stay in the history. */
  async resolveConflicts(id: string, body: string): Promise<void> {
    await this.setComment(id, body);
    await this.db.transaction([
      {
        sql: 'UPDATE annotation_revisions SET resolved_at = ? WHERE annotation_id = ? AND is_conflict = 1 AND resolved_at IS NULL',
        args: [this.now(), id],
      },
      this.touch(id),
    ]);
  }

  async revisions(id: string): Promise<Revision[]> {
    const rows = await this.db.query(
      'SELECT id, body, created_at FROM annotation_revisions WHERE annotation_id = ? ORDER BY created_at DESC, id DESC',
      [id],
    );
    return rows.map((r) => ({ id: String(r.id), body: String(r.body), createdAt: Number(r.created_at) }));
  }

  async updatePostIt(id: string, patch: Partial<PostIt>): Promise<void> {
    const [row] = await this.db.query('SELECT * FROM postits WHERE annotation_id = ?', [id]);
    if (!row) throw new Error(`No post-it ${id}`);
    const columns = {
      title: 'title',
      categoryId: 'category_id',
      personId: 'person_id',
      projectId: 'project_id',
      state: 'state',
    } as const;
    const statements: Statement[] = [];
    const at = this.now();
    for (const [key, column] of Object.entries(columns) as [keyof PostIt, string][]) {
      const value = patch[key];
      if (value === undefined || value === row[column]) continue;
      statements.push({
        sql: `UPDATE postits SET ${column} = ?, updated_at = ? WHERE annotation_id = ?`,
        args: [value, at, id],
      });
      if (key !== 'title') statements.push(this.event(id, key, text(row[column]), value));
      if (key === 'state') {
        statements.push({
          sql: 'UPDATE postits SET resolved_at = ? WHERE annotation_id = ?',
          args: [value === 'resolved' ? at : null, id],
        });
      }
    }
    if (statements.length) await this.db.transaction([...statements, this.touch(id)]);
  }

  async events(id: string): Promise<{ type: string; from: string | null; to: string | null; at: number }[]> {
    const rows = await this.db.query('SELECT * FROM postit_events WHERE annotation_id = ? ORDER BY at, id', [id]);
    return rows.map((r) => ({
      type: String(r.type),
      from: text(r.from_value),
      to: text(r.to_value),
      at: Number(r.at),
    }));
  }

  async setTags(id: string, names: readonly string[]): Promise<void> {
    const at = this.now();
    const clean = [...new Map(names.toReversed().map((n) => [n.trim().toLocaleLowerCase(), n.trim()])).values()].filter(
      Boolean,
    );
    await this.db.transaction([
      { sql: 'DELETE FROM annotation_tags WHERE annotation_id = ?', args: [id] },
      ...clean.flatMap((name) => [
        {
          sql: "INSERT OR IGNORE INTO tags (id, name, created_at, updated_at) VALUES ('t:' || lower(?),?,?,?)",
          args: [name, name, at, at],
        },
        {
          sql: `INSERT OR IGNORE INTO annotation_tags (annotation_id, tag_id)
                SELECT ?, id FROM tags WHERE kind = 'topic' AND name = ? COLLATE NOCASE`,
          args: [id, name],
        },
      ]),
      this.touch(id),
    ]);
  }

  private async setDeleted(id: string, deletedAt: number | null): Promise<void> {
    await this.db.transaction([
      {
        sql: 'UPDATE annotations SET deleted_at = ?, updated_at = ? WHERE id = ?',
        args: [deletedAt, this.now(), id],
      },
    ]);
  }

  remove(id: string): Promise<void> {
    return this.setDeleted(id, this.now());
  }

  restore(id: string): Promise<void> {
    return this.setDeleted(id, null);
  }

  /** Deletes for good what is already in the trash. */
  async purge(ids: readonly string[]): Promise<void> {
    for (let i = 0; i < ids.length; i += ID_LIMIT) {
      const chunk = ids.slice(i, i + ID_LIMIT);
      const inTrash = `SELECT id FROM annotations WHERE deleted_at IS NOT NULL AND id IN (${marks(chunk.length)})`;
      await this.db.transaction([
        ...['annotation_tags', 'postit_events', 'postits', 'annotation_revisions', 'annotation_anchors'].map(
          (table) => ({ sql: `DELETE FROM ${table} WHERE annotation_id IN (${inTrash})`, args: chunk }),
        ),
        { sql: `DELETE FROM annotations WHERE id IN (${inTrash})`, args: chunk },
      ]);
    }
  }

  async purgeExpired(): Promise<void> {
    const rows = await this.db.query('SELECT id FROM annotations WHERE deleted_at < ?', [
      this.now() - TRASH_DAYS * 86_400_000,
    ]);
    await this.purge(rows.map((r) => String(r.id)));
  }

  /**
   * Joins two pencil marks of the same chapter into the first one. The other goes to the trash, so
   * the operation can be undone and no comment is lost.
   */
  async merge(keep: Annotation, other: Annotation, quote: Quote): Promise<void> {
    const comment = [keep.comment, other.comment].filter(Boolean).join('\n\n');
    await this.place(keep.id, keep.fileId, quote, keep.anchor.textIndexVersion);
    await this.setComment(keep.id, comment);
    await this.remove(other.id);
  }

  async categories(): Promise<Category[]> {
    const rows = await this.db.query('SELECT * FROM postit_categories WHERE deleted_at IS NULL ORDER BY position, id');
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      color: String(r.color),
      icon: String(r.icon),
      favorite: r.favorite === 1,
    }));
  }

  async saveCategory(category: Omit<Category, 'id'> & { id?: string }): Promise<string> {
    const at = this.now();
    const id = category.id ?? uuidv7(at);
    await this.db.transaction([
      {
        sql: `INSERT INTO postit_categories (id, name, color, icon, position, favorite, created_at, updated_at)
              VALUES (?,?,?,?,(SELECT coalesce(max(position), -1) + 1 FROM postit_categories),?,?,?)
              ON CONFLICT (id) DO UPDATE SET name = excluded.name, color = excluded.color, icon = excluded.icon,
                favorite = excluded.favorite, updated_at = excluded.updated_at`,
        args: [id, category.name.trim(), category.color, category.icon, category.favorite ? 1 : 0, at, at],
      },
    ]);
    return id;
  }

  async reorderCategories(ids: readonly string[]): Promise<void> {
    const at = this.now();
    await this.db.transaction(
      ids.map((id, position) => ({
        sql: 'UPDATE postit_categories SET position = ?, updated_at = ? WHERE id = ?',
        args: [position, at, id],
      })),
    );
  }

  /** Its post-its move to another category first (DATABASE 4). */
  async deleteCategory(id: string, moveTo: string): Promise<void> {
    if (id === moveTo) throw new Error('Choose another category to receive the post-its.');
    const at = this.now();
    const moved = await this.db.query('SELECT annotation_id FROM postits WHERE category_id = ?', [id]);
    await this.db.transaction([
      ...moved.map((r) => this.event(String(r.annotation_id), 'categoryId', id, moveTo)),
      { sql: 'UPDATE postits SET category_id = ?, updated_at = ? WHERE category_id = ?', args: [moveTo, at, id] },
      { sql: 'UPDATE postit_categories SET deleted_at = ?, updated_at = ? WHERE id = ?', args: [at, at, id] },
    ]);
  }

  private async named(table: 'people' | 'projects'): Promise<Named[]> {
    const rows = await this.db.query(
      `SELECT id, name, note FROM ${table} WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE`,
    );
    return rows.map((r) => ({ id: String(r.id), name: String(r.name), note: String(r.note) }));
  }

  people(): Promise<Named[]> {
    return this.named('people');
  }

  projects(): Promise<Named[]> {
    return this.named('projects');
  }

  /** Creates, or renames when an id is given. */
  async saveNamed(table: 'people' | 'projects', value: { id?: string; name: string; note?: string }): Promise<string> {
    const at = this.now();
    const id = value.id ?? uuidv7(at);
    await this.db.transaction([
      {
        sql: `INSERT INTO ${table} (id, name, note, created_at, updated_at) VALUES (?,?,?,?,?)
              ON CONFLICT (id) DO UPDATE SET name = excluded.name, note = excluded.note, updated_at = excluded.updated_at`,
        args: [id, value.name.trim(), value.note ?? '', at, at],
      },
    ]);
    return id;
  }

  /** Post-its stay, without the link, and the change is recorded. */
  async deleteNamed(table: 'people' | 'projects', id: string): Promise<void> {
    const [column, field] = table === 'people' ? ['person_id', 'personId'] : ['project_id', 'projectId'];
    const at = this.now();
    const linked = await this.db.query(`SELECT annotation_id FROM postits WHERE ${column} = ?`, [id]);
    await this.db.transaction([
      ...linked.map((r) => this.event(String(r.annotation_id), field as string, id, null)),
      { sql: `UPDATE postits SET ${column} = NULL, updated_at = ? WHERE ${column} = ?`, args: [at, id] },
      { sql: `UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE id = ?`, args: [at, at, id] },
    ]);
  }
}
