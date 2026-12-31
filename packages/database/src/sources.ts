/**
 * Where book files come from, and which copies are on this device (ADR 0007). Everything here belongs
 * to the device: none of these tables synchronizes.
 */
import { uuidv7 } from '@mimir/core';
import type { LocalDatabase, Row } from './database.ts';

/** The source of files the user picked on this device. */
export const LOCAL_SOURCE = 'local';

export interface ServerAccount {
  url: string;
  username: string;
  userId: string;
  /** Permanent identity of the server; older servers do not say it. */
  serverId: string | null;
}

export interface ServerSource extends ServerAccount {
  /** sourceId: permanent on this device, also after the server is removed and added again. */
  id: string;
  name: string;
  /** The one server that keeps the user's notes and progress. */
  sync: boolean;
  /** Names the slot of secure storage that holds this server's session, and no other. */
  tokenKey: string;
}

export interface Origin {
  sha256: string;
  sourceId: string;
  libraryId: string;
  /** The identifier of the entry at the source. */
  remoteId: string;
}

const toServer = (row: Row): ServerSource => ({
  id: String(row.id),
  name: String(row.name),
  url: String(row.url),
  username: String(row.username),
  userId: String(row.user_id),
  serverId: row.server_id === null ? null : String(row.server_id),
  sync: row.sync === 1,
  tokenKey: String(row.token_key),
});

export class Sources {
  constructor(
    private readonly db: LocalDatabase,
    private readonly now: () => number = Date.now,
  ) {}

  async servers(): Promise<ServerSource[]> {
    const rows = await this.db.query(
      "SELECT * FROM sources WHERE kind = 'server' AND removed_at IS NULL ORDER BY added_at, rowid",
    );
    return rows.map(toServer);
  }

  /** The record of this account on this server, also when it was removed or the address changed. */
  async find({ url, userId, serverId }: ServerAccount): Promise<ServerSource | null> {
    const [row] = await this.db.query(
      `SELECT * FROM sources WHERE kind = 'server' AND user_id = ? AND (url = ? OR server_id = ?)
       ORDER BY url = ? DESC LIMIT 1`,
      [userId, url, serverId, url],
    );
    return row ? toServer(row) : null;
  }

  /**
   * Records a signed-in account. Adding one that is already known keeps its identity, so what was
   * learned about its books still applies. Which server keeps the notes is a separate, explicit
   * choice (`keepNotesOn`).
   */
  async save(account: ServerAccount, name: string): Promise<ServerSource> {
    const existing = await this.find(account);
    const at = this.now();
    const id = existing?.id ?? uuidv7(at);
    await this.db.transaction([
      existing
        ? {
            sql: 'UPDATE sources SET url = ?, username = ?, server_id = ?, removed_at = NULL WHERE id = ?',
            args: [account.url, account.username, account.serverId, id],
          }
        : {
            sql: `INSERT INTO sources (id, kind, name, url, username, user_id, server_id, token_key, added_at)
                  VALUES (?, 'server', ?, ?, ?, ?, ?, ?, ?)`,
            args: [id, name, account.url, account.username, account.userId, account.serverId, id, at],
          },
    ]);
    return (await this.servers()).find((s) => s.id === id) as ServerSource;
  }

  async rename(id: string, name: string): Promise<void> {
    await this.db.transaction([{ sql: 'UPDATE sources SET name = ? WHERE id = ?', args: [name, id] }]);
  }

  /** Moves synchronization to one server; `null` turns it off. */
  async keepNotesOn(id: string | null): Promise<void> {
    await this.db.transaction([
      { sql: 'UPDATE sources SET sync = 0 WHERE sync = 1' },
      ...(id ? [{ sql: 'UPDATE sources SET sync = 1 WHERE id = ?', args: [id] }] : []),
    ]);
  }

  /**
   * Forgets the connection. Books, progress and notes stay, and so does the origin of each file: a book
   * that came from this server must still not be sent to another one.
   */
  async remove(id: string): Promise<void> {
    await this.db.transaction([
      { sql: 'UPDATE sources SET removed_at = ?, sync = 0 WHERE id = ?', args: [this.now(), id] },
    ]);
  }

  async addOrigins(origins: readonly Origin[]): Promise<void> {
    const at = this.now();
    await this.db.transaction(
      origins.map((o) => ({
        sql: `INSERT OR IGNORE INTO file_origins (sha256, source_id, library_id, remote_id, seen_at)
              VALUES (?, ?, ?, ?, ?)`,
        args: [o.sha256, o.sourceId, o.libraryId, o.remoteId, at],
      })),
    );
  }

  /** The sources of each file, by content hash. Removed servers are not listed. */
  async origins(): Promise<Map<string, string[]>> {
    const rows = await this.db.query(
      `SELECT DISTINCT o.sha256, o.source_id FROM file_origins o JOIN sources s ON s.id = o.source_id
       WHERE s.removed_at IS NULL`,
    );
    const found = new Map<string, string[]>();
    for (const row of rows) {
      const sha = String(row.sha256);
      found.set(sha, [...(found.get(sha) ?? []), String(row.source_id)]);
    }
    return found;
  }

  /** Where one file can be had again, among the servers still connected. */
  async originsOf(sha256: string): Promise<Origin[]> {
    const rows = await this.db.query(
      `SELECT o.* FROM file_origins o JOIN sources s ON s.id = o.source_id
       WHERE o.sha256 = ? AND s.kind = 'server' AND s.removed_at IS NULL ORDER BY o.seen_at`,
      [sha256],
    );
    return rows.map((row) => ({
      sha256,
      sourceId: String(row.source_id),
      libraryId: String(row.library_id),
      remoteId: String(row.remote_id),
    }));
  }

  /** Records that the file is on this device. The copy keeps its identifier until it is removed. */
  async addCopy(sha256: string): Promise<void> {
    const at = this.now();
    await this.db.transaction([
      {
        sql: 'INSERT OR IGNORE INTO local_copies (sha256, id, stored_at) VALUES (?, ?, ?)',
        args: [sha256, uuidv7(at), at],
      },
    ]);
  }

  async removeCopy(sha256: string): Promise<void> {
    await this.db.transaction([{ sql: 'DELETE FROM local_copies WHERE sha256 = ?', args: [sha256] }]);
  }

  async copies(): Promise<Set<string>> {
    const rows = await this.db.query('SELECT sha256 FROM local_copies');
    return new Set(rows.map((r) => String(r.sha256)));
  }

  /** Brings the record in line with the files that are really there. */
  async reconcileCopies(present: ReadonlySet<string>): Promise<void> {
    const known = await this.copies();
    for (const sha of present) if (!known.has(sha)) await this.addCopy(sha);
    for (const sha of known) if (!present.has(sha)) await this.removeCopy(sha);
  }
}
