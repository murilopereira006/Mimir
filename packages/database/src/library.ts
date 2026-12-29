/** Repository of books and reading state. The screen reads from here; SQLite is the source of truth. */
import { parseRanges, type Range, uuidv7 } from '@mimir/core';
import type { LocalDatabase, Row, Statement } from './database.ts';

export interface NewBook {
  sha256: string;
  title: string;
  authors: string[];
  language: string;
  publisher: string;
  sizeBytes: number;
  originalName: string;
  hasCover: boolean;
  textIndexVersion: number;
  textLength: number;
}

export interface Book {
  fileId: string;
  workId: string;
  editionId: string;
  sha256: string;
  title: string;
  authors: string;
  hasCover: boolean;
  coverSha256: string | null;
  status: 'want' | 'reading' | 'finished' | 'abandoned';
  percentage: number;
  lastReadAt: number | null;
  importedAt: number;
}

export interface BookFile {
  fileId: string;
  sha256: string;
  originalName: string;
  importedAt: number;
  textIndexVersion: number;
  current: boolean;
}

export type NewFile = Pick<NewBook, 'sha256' | 'sizeBytes' | 'originalName' | 'textIndexVersion' | 'textLength'>;

export interface Progress {
  cycleId: string;
  cfi: string | null;
  offset: number;
  furthestOffset: number;
  readRanges: Range[];
  percentage: number;
  askedFinished: boolean;
}

export interface Session {
  cycleId: string;
  deviceId: string;
  startedAt: number;
  endedAt: number;
  activeMs: number;
  fromOffset: number;
  toOffset: number;
}

const toBook = (row: Row): Book => ({
  fileId: String(row.file_id),
  workId: String(row.work_id),
  editionId: String(row.edition_id),
  sha256: String(row.sha256),
  title: String(row.title),
  authors: String(row.authors ?? ''),
  hasCover: row.cover_sha256 !== null,
  coverSha256: row.cover_sha256 === null ? null : String(row.cover_sha256),
  status: row.status as Book['status'],
  percentage: Number(row.percentage ?? 0),
  lastReadAt: row.last_read_at === null ? null : Number(row.last_read_at),
  importedAt: Number(row.imported_at),
});

const BOOKS = `SELECT f.id AS file_id, w.id AS work_id, e.id AS edition_id, f.sha256, w.title, w.status,
    e.cover_sha256, f.imported_at, p.reading_percentage AS percentage, p.last_read_at,
    (SELECT group_concat(a.name, ', ') FROM work_authors wa JOIN authors a ON a.id = wa.author_id
      WHERE wa.work_id = w.id) AS authors
  FROM book_files f
  JOIN editions e ON e.id = f.edition_id AND e.current_file_id = f.id
  JOIN works w ON w.id = e.work_id
  LEFT JOIN reading_cycles c ON c.edition_id = e.id AND c.number =
    (SELECT max(number) FROM reading_cycles WHERE edition_id = e.id)
  LEFT JOIN reading_progress p ON p.cycle_id = c.id
  WHERE f.deleted_at IS NULL`;

export class Library {
  constructor(
    private readonly db: LocalDatabase,
    private readonly now: () => number = Date.now,
  ) {}

  async list(): Promise<Book[]> {
    const rows = await this.db.query(`${BOOKS} ORDER BY coalesce(p.last_read_at, f.imported_at) DESC`);
    return rows.map(toBook);
  }

  async get(fileId: string): Promise<Book | null> {
    const [row] = await this.db.query(`${BOOKS} AND f.id = ?`, [fileId]);
    return row ? toBook(row) : null;
  }

  /**
   * Adds a book, or returns the one already there: the same bytes are never duplicated. A removed book
   * that is imported again comes back with its reading history.
   */
  async add(book: NewBook): Promise<{ fileId: string; outcome: 'added' | 'duplicate' | 'restored' }> {
    const [existing] = await this.db.query('SELECT id, edition_id, deleted_at FROM book_files WHERE sha256 = ?', [
      book.sha256,
    ]);
    const at = this.now();
    if (existing) {
      const fileId = String(existing.id);
      if (existing.deleted_at === null) return { fileId, outcome: 'duplicate' };
      await this.setDeleted(String(existing.edition_id), null);
      return { fileId, outcome: 'restored' };
    }
    // Derived from the content: two devices that import the same file agree without talking.
    const [work, edition, file, cycle] = [
      `w:${book.sha256}`,
      `e:${book.sha256}`,
      `f:${book.sha256}`,
      `c:${book.sha256}:1`,
    ];
    const authors = [...new Set(book.authors)].map((name, position) => ({ name, position }));
    await this.db.transaction([
      {
        sql: 'INSERT INTO works (id, title, sort_title, created_at, updated_at) VALUES (?,?,?,?,?)',
        args: [work, book.title, book.title.toLocaleLowerCase(), at, at],
      },
      ...authors.flatMap((a) => [
        {
          sql: `INSERT OR IGNORE INTO authors (id, name, sort_name, created_at, updated_at)
                VALUES ('a:' || lower(?),?,?,?,?)`,
          args: [a.name, a.name, a.name.toLocaleLowerCase(), at, at],
        },
        {
          sql: `INSERT OR IGNORE INTO work_authors (work_id, author_id, position, created_at, updated_at)
                VALUES (?,'a:' || lower(?),?,?,?)`,
          args: [work, a.name, a.position, at, at],
        },
      ]),
      {
        sql: `INSERT INTO editions (id, work_id, language, publisher, cover_sha256, created_at, updated_at)
              VALUES (?,?,?,?,?,?,?)`,
        args: [edition, work, book.language, book.publisher, book.hasCover ? book.sha256 : null, at, at],
      },
      {
        sql: `INSERT INTO book_files (id, edition_id, sha256, format, size_bytes, original_name, imported_at,
              text_index_version, text_length, created_at, updated_at) VALUES (?,?,?,'epub',?,?,?,?,?,?,?)`,
        args: [
          file,
          edition,
          book.sha256,
          book.sizeBytes,
          book.originalName,
          at,
          book.textIndexVersion,
          book.textLength,
          at,
          at,
        ],
      },
      {
        sql: 'INSERT INTO reading_cycles (id, edition_id, number, started_at, created_at, updated_at) VALUES (?,?,1,?,?,?)',
        args: [cycle, edition, at, at, at],
      },
      {
        sql: 'INSERT INTO reading_progress (cycle_id, file_id, created_at, updated_at) VALUES (?,?,?,?)',
        args: [cycle, file, at, at],
      },
      { sql: 'UPDATE editions SET current_file_id = ? WHERE id = ?', args: [file, edition] },
    ]);
    return { fileId: file, outcome: 'added' };
  }

  /** Every version of the file of an edition, newest first. */
  async files(editionId: string): Promise<BookFile[]> {
    const rows = await this.db.query(
      `SELECT f.*, e.current_file_id FROM book_files f JOIN editions e ON e.id = f.edition_id
       WHERE f.edition_id = ? AND f.deleted_at IS NULL ORDER BY f.imported_at DESC, f.id DESC`,
      [editionId],
    );
    return rows.map((row) => ({
      fileId: String(row.id),
      sha256: String(row.sha256),
      originalName: String(row.original_name),
      importedAt: Number(row.imported_at),
      textIndexVersion: Number(row.text_index_version),
      current: row.id === row.current_file_id,
    }));
  }

  /** Records another version of the file of an edition; `switchFile` makes it the one that is read. */
  async addFile(editionId: string, file: NewFile): Promise<string> {
    const [existing] = await this.db.query('SELECT id, edition_id FROM book_files WHERE sha256 = ?', [file.sha256]);
    if (existing) {
      if (existing.edition_id !== editionId) throw new Error('This file belongs to another book.');
      return String(existing.id);
    }
    const at = this.now();
    const id = `f:${file.sha256}`;
    await this.db.transaction([
      {
        sql: `INSERT INTO book_files (id, edition_id, sha256, format, size_bytes, original_name, imported_at,
              text_index_version, text_length, created_at, updated_at) VALUES (?,?,?,'epub',?,?,?,?,?,?,?)`,
        args: [
          id,
          editionId,
          file.sha256,
          file.sizeBytes,
          file.originalName,
          at,
          file.textIndexVersion,
          file.textLength,
          at,
          at,
        ],
      },
    ]);
    return id;
  }

  /** Statements that change the version being read, with the reading position carried over to it. */
  switchStatements(editionId: string, fileId: string, progress: Progress): Statement[] {
    const at = this.now();
    return [
      { sql: 'UPDATE editions SET current_file_id = ?, updated_at = ? WHERE id = ?', args: [fileId, at, editionId] },
      {
        sql: `UPDATE reading_progress SET file_id = ?, current_cfi = ?, current_offset = ?, furthest_offset = ?,
              read_ranges = ?, reading_percentage = ?, updated_at = ? WHERE cycle_id = ?`,
        args: [
          fileId,
          progress.cfi,
          progress.offset,
          progress.furthestOffset,
          JSON.stringify(progress.readRanges),
          progress.percentage,
          at,
          progress.cycleId,
        ],
      },
    ];
  }

  /** Soft delete: reading history stays, so importing the same file again restores it. */
  async remove(book: Book): Promise<void> {
    await this.setDeleted(book.editionId, this.now());
  }

  private async setDeleted(editionId: string, deletedAt: number | null): Promise<void> {
    const at = this.now();
    await this.db.transaction([
      {
        sql: 'UPDATE book_files SET deleted_at = ?, updated_at = ? WHERE edition_id = ?',
        args: [deletedAt, at, editionId],
      },
      { sql: 'UPDATE editions SET deleted_at = ?, updated_at = ? WHERE id = ?', args: [deletedAt, at, editionId] },
      {
        sql: 'UPDATE works SET deleted_at = ?, updated_at = ? WHERE id = (SELECT work_id FROM editions WHERE id = ?)',
        args: [deletedAt, at, editionId],
      },
    ]);
  }

  async progress(fileId: string): Promise<Progress> {
    const [row] = await this.db.query(
      `SELECT p.* FROM reading_progress p JOIN reading_cycles c ON c.id = p.cycle_id
       WHERE p.file_id = ? ORDER BY c.number DESC LIMIT 1`,
      [fileId],
    );
    if (!row) throw new Error(`No reading progress for file ${fileId}`);
    return {
      cycleId: String(row.cycle_id),
      cfi: row.current_cfi === null ? null : String(row.current_cfi),
      offset: Number(row.current_offset),
      furthestOffset: Number(row.furthest_offset),
      readRanges: parseRanges(String(row.read_ranges)),
      percentage: Number(row.reading_percentage),
      askedFinished: row.asked_finished === 1,
    };
  }

  async saveProgress(progress: Progress): Promise<void> {
    const at = this.now();
    await this.db.transaction([
      {
        sql: `UPDATE reading_progress SET current_cfi = ?, current_offset = ?, furthest_offset = ?, read_ranges = ?,
              reading_percentage = ?, last_read_at = ?, asked_finished = ?, updated_at = ? WHERE cycle_id = ?`,
        args: [
          progress.cfi,
          progress.offset,
          progress.furthestOffset,
          JSON.stringify(progress.readRanges),
          progress.percentage,
          at,
          progress.askedFinished ? 1 : 0,
          at,
          progress.cycleId,
        ],
      },
      {
        sql: `UPDATE works SET status = 'reading', updated_at = ? WHERE status = 'want' AND id =
              (SELECT e.work_id FROM editions e JOIN reading_cycles c ON c.edition_id = e.id WHERE c.id = ?)`,
        args: [at, progress.cycleId],
      },
    ]);
  }

  /** The user's own statement that the book is finished; it is never set automatically. */
  async finish(book: Book, cycleId: string): Promise<void> {
    const at = this.now();
    await this.db.transaction([
      { sql: "UPDATE works SET status = 'finished', updated_at = ? WHERE id = ?", args: [at, book.workId] },
      { sql: 'UPDATE reading_cycles SET completed_at = ?, updated_at = ? WHERE id = ?', args: [at, at, cycleId] },
    ]);
  }

  async addSession(s: Session): Promise<void> {
    await this.db.transaction([
      {
        sql: `INSERT INTO reading_sessions (id, cycle_id, device_id, mode, started_at, ended_at, active_ms,
              from_offset, to_offset) VALUES (?,?,?,'read',?,?,?,?,?)`,
        args: [
          uuidv7(s.startedAt),
          s.cycleId,
          s.deviceId,
          s.startedAt,
          s.endedAt,
          s.activeMs,
          s.fromOffset,
          s.toOffset,
        ],
      },
    ]);
  }

  async preference(key: string): Promise<string | null> {
    const [row] = await this.db.query('SELECT value FROM preferences WHERE key = ?', [key]);
    return row ? String(row.value) : null;
  }

  async setPreference(key: string, value: string): Promise<void> {
    await this.db.transaction([
      {
        sql: 'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        args: [key, value],
      },
    ]);
  }
}
