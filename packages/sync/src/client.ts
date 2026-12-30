/** The device side: send what changed, then take what the server has (SYNC_PROTOCOL 2, 6 and 7). */

import type { LocalDatabase, Row, SqlValue, Statement } from '@mimir/database';
import {
  type Change,
  type Data,
  type Operation,
  PUSH_LIMIT,
  SYNC_ENTITIES,
  type SyncEntity,
  stamp,
  syncEntity,
  type Transport,
} from '@mimir/protocol';

/** Comment versions go before the comment itself, so the server can tell which one came from which. */
const sendRank = (entity: string): number => {
  const names = SYNC_ENTITIES.map((e) => e.name);
  if (entity === 'annotation_revisions') return names.indexOf('annotations') - 0.5;
  return names.indexOf(entity);
};

export interface SyncResult {
  sent: number;
  received: number;
}

export interface SyncStatus {
  pending: number;
  problems: number;
  conflicts: number;
}

const keyFilter = (entity: SyncEntity) => entity.keys.map((k) => `${k} = ?`).join(' AND ');
const keyArgs = (key: string) => JSON.parse(key) as string[];
const PENDING = 'SELECT 1 FROM outbox WHERE entity = ? AND key = ?';

export class SyncClient {
  private running: Promise<SyncResult> | null = null;

  constructor(
    private readonly db: LocalDatabase,
    private readonly deviceId: string,
    private readonly now: () => number = Date.now,
  ) {}

  private async state(key: string): Promise<SqlValue> {
    const [row] = await this.db.query('SELECT value FROM sync_state WHERE key = ?', [key]);
    return row?.value ?? null;
  }

  private setState(key: string, value: SqlValue): Statement {
    return {
      sql: 'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      args: [key, value],
    };
  }

  async status(): Promise<SyncStatus> {
    const [row] = await this.db.query(
      `SELECT (SELECT count(*) FROM (SELECT DISTINCT entity, key FROM outbox WHERE problem IS NULL)) AS pending,
        (SELECT count(*) FROM outbox WHERE problem IS NOT NULL) AS problems,
        (SELECT count(DISTINCT annotation_id) FROM annotation_revisions
          WHERE is_conflict = 1 AND resolved_at IS NULL) AS conflicts`,
    );
    return { pending: Number(row?.pending), problems: Number(row?.problems), conflicts: Number(row?.conflicts) };
  }

  /**
   * To be called when the device is connected to an account. Another account starts from the
   * beginning: everything here is offered to it.
   */
  async attach(account: string): Promise<void> {
    if ((await this.state('account')) === account) return;
    await this.db.transaction([
      { sql: 'DELETE FROM sync_rows' },
      { sql: 'DELETE FROM sync_files' },
      this.setState('cursor', 0),
      this.setState('epoch', null),
      this.setState('account', account),
      ...this.enqueueAll(),
    ]);
  }

  /** Queues every row with the time it was last written, so newer data elsewhere still wins. */
  private enqueueAll(): Statement[] {
    return SYNC_ENTITIES.map((entity) => {
      const time = entity.fields.includes('updated_at')
        ? 'updated_at'
        : (['created_at', 'started_at', 'at'].find((c) => entity.fields.includes(c)) ?? '1');
      const key = `json_array(${entity.keys.join(', ')})`;
      return {
        sql: `INSERT OR IGNORE INTO outbox (entity, key, field, at)
              SELECT '${entity.name}', ${key}, '*', max(${time}, 1) FROM ${entity.name}`,
      };
    });
  }

  /** One exchange at a time; a call during another one waits for it. */
  sync(transport: Transport): Promise<SyncResult> {
    this.running ??= this.exchange(transport).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async exchange(transport: Transport): Promise<SyncResult> {
    // Deletions made elsewhere have to be known before sending.
    let received = await this.pull(transport);
    const sent = await this.push(transport);
    received += await this.pull(transport);
    return { sent, received };
  }

  async push(transport: Transport): Promise<number> {
    let sent = 0;
    // Each round either empties part of the queue or stops.
    for (let round = 0; round < 10_000; round++) {
      const batch = await this.batch();
      if (batch.operations.length === 0) return sent;
      const response = await transport.push(batch.operations);
      const statements: Statement[] = [];
      let wrongClock = false;
      for (const result of response.results) {
        const ns = batch.sources.get(result.opId) ?? [];
        if (result.reason === 'clock_ahead') wrongClock = true;
        else {
          const revision = batch.revisions.get(result.opId);
          if (result.status === 'gone' && revision) statements.push(this.keepAside(revision));
          const list = ns.map(() => '?').join(',');
          statements.push(
            result.status === 'rejected'
              ? { sql: `UPDATE outbox SET problem = ? WHERE n IN (${list})`, args: [result.reason ?? '', ...ns] }
              : { sql: `DELETE FROM outbox WHERE n IN (${list})`, args: ns },
          );
          if (result.status !== 'rejected') sent++;
        }
      }
      if (statements.length) await this.db.transaction(statements);
      if (wrongClock) await this.correctClock(response.serverTime);
      else if (response.results.length < batch.operations.length) return sent;
    }
    throw new Error('The queue of changes is not getting shorter.');
  }

  /** Text whose mark was deleted for good elsewhere before it arrived. */
  private keepAside(revisionId: string): Statement {
    return {
      sql: `INSERT OR IGNORE INTO recovered (id, excerpt, body, at)
            SELECT r.id, coalesce((SELECT exact FROM annotation_anchors a WHERE a.annotation_id = r.annotation_id
              LIMIT 1), ''), r.body, r.created_at FROM annotation_revisions r WHERE r.id = ? AND r.body <> ''`,
      args: [revisionId],
    };
  }

  /** The next operations, built from the rows as they are now. */
  private async batch(): Promise<{
    operations: Operation[];
    sources: Map<string, number[]>;
    revisions: Map<string, string>;
  }> {
    const entries = await this.db.query('SELECT * FROM outbox WHERE problem IS NULL ORDER BY n');
    const groups = new Map<string, Row[]>();
    for (const entry of entries) {
      const id = `${String(entry.entity)} ${String(entry.key)}`;
      groups.set(id, [...(groups.get(id) ?? []), entry]);
    }
    const ordered = [...groups.values()].sort(
      (a, b) => sendRank(String(a[0]?.entity)) - sendRank(String(b[0]?.entity)),
    );

    const operations: Operation[] = [];
    const sources = new Map<string, number[]>();
    const revisions = new Map<string, string>();
    const dropped: number[] = [];
    for (const group of ordered) {
      if (operations.length === PUSH_LIMIT) break;
      const entity = syncEntity(String(group[0]?.entity));
      if (!entity) continue;
      const key = String(group[0]?.key);
      const ns = group.map((e) => Number(e.n));
      const columns = [...entity.keys, ...entity.fields];
      const [row] = await this.db.query(
        `SELECT ${columns.join(', ')} FROM ${entity.name} WHERE ${keyFilter(entity)}`,
        keyArgs(key),
      );
      const removal = group.find((e) => e.field === '!');
      // Only marks and tag links are ever deleted on purpose; the rest goes with its mark.
      if (!row && !(removal && (entity.name === 'annotations' || entity.name === 'annotation_tags'))) {
        dropped.push(...ns);
        continue;
      }
      const changed = Object.fromEntries(
        group
          .filter((e) => (row ? e.field !== '!' : e.field === '!'))
          .map((e) => [String(e.field), stamp(Number(e.at), this.deviceId)]),
      );
      if (Object.keys(changed).length === 0) {
        dropped.push(...ns);
        continue;
      }
      const [seen] = await this.db.query('SELECT rev FROM sync_rows WHERE entity = ? AND key = ?', [entity.name, key]);
      const opId = `${this.deviceId}:${Math.max(...ns)}`;
      operations.push({
        opId,
        entity: entity.name,
        key,
        baseRev: Number(seen?.rev ?? 0),
        row: (row as Data | undefined) ?? null,
        changed,
      });
      sources.set(opId, ns);
      if (entity.name === 'annotation_revisions') revisions.set(opId, keyArgs(key)[0] as string);
    }
    if (dropped.length) {
      await this.db.transaction(dropped.map((n) => ({ sql: 'DELETE FROM outbox WHERE n = ?', args: [n] })));
    }
    // A batch that only had entries to drop must not end the loop.
    if (operations.length === 0 && dropped.length) return this.batch();
    return { operations, sources, revisions };
  }

  /** The server refused this clock: restamp the queue, keeping its order (SYNC_PROTOCOL 1). */
  private async correctClock(serverTime: number): Promise<void> {
    const entries = await this.db.query('SELECT n FROM outbox ORDER BY at, n');
    await this.db.transaction([
      ...entries.map((e, i) => ({
        sql: 'UPDATE outbox SET at = ? WHERE n = ?',
        args: [serverTime - entries.length + i, Number(e.n)],
      })),
      this.setState('offset', serverTime - this.now()),
      this.setState('clock', serverTime),
    ]);
  }

  async pull(transport: Transport): Promise<number> {
    let cursor = Number(await this.state('cursor'));
    const changes: Change[] = [];
    for (;;) {
      const page = await transport.pull(cursor, 500);
      const epoch = await this.state('epoch');
      if (epoch !== null && epoch !== page.epoch) {
        // The server went back in time: take it all again and offer back what it is missing.
        await this.db.transaction([
          { sql: 'DELETE FROM sync_rows' },
          { sql: 'DELETE FROM sync_files' },
          this.setState('cursor', 0),
          this.setState('epoch', page.epoch),
          ...this.enqueueAll(),
        ]);
        return this.pull(transport);
      }
      changes.push(...page.changes);
      cursor = page.nextCursor;
      if (!page.hasMore) {
        await this.apply(changes, cursor, page.epoch, page.clock, page.serverTime);
        return changes.length;
      }
    }
  }

  /** The batch and the cursor are written together: an interruption starts again from before. */
  private async apply(changes: Change[], cursor: number, epoch: string, clock: number, serverTime: number) {
    const order = (c: Change) => SYNC_ENTITIES.findIndex((e) => e.name === c.entity);
    const statements: Statement[] = [{ sql: "UPDATE sync_state SET value = 1 WHERE key = 'applying'" }];
    for (const change of [...changes].sort((a, b) => order(a) - order(b) || a.seq - b.seq)) {
      const entity = syncEntity(change.entity);
      if (!entity) continue;
      // A deletion waiting to be sent keeps the revision the user saw when deleting.
      statements.push({
        sql: `INSERT INTO sync_rows (entity, key, rev)
              SELECT ?,?,? WHERE NOT EXISTS (${PENDING} AND field = '!')
              ON CONFLICT (entity, key) DO UPDATE SET rev = excluded.rev`,
        args: [change.entity, change.key, change.rev, change.entity, change.key],
      });
      if (change.gone) statements.push(...this.purge(entity, change.key));
      else if (change.data === null) statements.push(this.unlink(entity, change.key));
      else statements.push(...this.write(entity, change.key, change.data));
    }
    const offset = serverTime - this.now();
    statements.push(
      this.setState('cursor', cursor),
      this.setState('epoch', epoch),
      {
        sql: "UPDATE sync_state SET value = max(value, ?) WHERE key = 'clock'",
        args: [clock],
      },
      // A device whose clock is visibly wrong borrows the server's.
      this.setState('offset', Math.abs(offset) > 60_000 ? offset : 0),
      { sql: "UPDATE sync_state SET value = 0 WHERE key = 'applying'" },
    );
    await this.db.transaction(statements);
  }

  private write(entity: SyncEntity, key: string, data: Data): Statement[] {
    const args = keyArgs(key);
    const table = entity.name;
    // What this device changed and has not sent yet is not overwritten.
    const statements: Statement[] = entity.fields.map((field) => ({
      sql: `UPDATE OR IGNORE ${table} SET ${field} = ? WHERE ${keyFilter(entity)}
            AND NOT EXISTS (${PENDING} ${entity.atomic ? '' : "AND field IN (?, '*')"})`,
      args: [data[field] ?? null, ...args, table, key, ...(entity.atomic ? [] : [field])],
    }));
    const columns = [...entity.keys, ...entity.fields];
    const parents = (entity.parents ?? []).filter(([column]) => data[column] !== null);
    statements.push({
      sql: `INSERT OR IGNORE INTO ${table} (${columns.join(', ')})
            SELECT ${columns.map(() => '?').join(', ')}
            WHERE NOT EXISTS (${PENDING} AND field = '!')
            ${parents.map(([, parent]) => `AND EXISTS (SELECT 1 FROM ${parent} WHERE id = ?)`).join(' ')}`,
      args: [
        ...columns.map((c) => data[c] ?? null),
        table,
        key,
        ...parents.map(([column]) => data[column] as SqlValue),
      ],
    });
    return statements;
  }

  private unlink(entity: SyncEntity, key: string): Statement {
    return {
      sql: `DELETE FROM ${entity.name} WHERE ${keyFilter(entity)} AND NOT EXISTS (${PENDING})`,
      args: [...keyArgs(key), entity.name, key],
    };
  }

  /** Deleted for good elsewhere. Text not yet sent from here is kept aside. */
  private purge(entity: SyncEntity, key: string): Statement[] {
    const args = keyArgs(key);
    const forget: Statement = { sql: 'DELETE FROM outbox WHERE entity = ? AND key = ?', args: [entity.name, key] };
    if (entity.name !== 'annotations') {
      return [{ sql: `DELETE FROM ${entity.name} WHERE ${keyFilter(entity)}`, args }, forget];
    }
    const id = args[0] as string;
    const children = SYNC_ENTITIES.filter((e) => e.parents?.some(([, parent]) => parent === 'annotations'));
    return [
      {
        sql: `INSERT OR IGNORE INTO recovered (id, excerpt, body, at)
              SELECT r.id, coalesce((SELECT exact FROM annotation_anchors WHERE annotation_id = ? LIMIT 1), ''),
                r.body, r.created_at
              FROM annotation_revisions r JOIN outbox o ON o.entity = 'annotation_revisions'
                AND o.key = json_array(r.id) WHERE r.annotation_id = ? AND r.body <> ''`,
        args: [id, id],
      },
      ...children.flatMap((child) => [
        {
          sql: `DELETE FROM outbox WHERE entity = '${child.name}' AND key IN
                (SELECT json_array(${child.keys.join(', ')}) FROM ${child.name} WHERE annotation_id = ?)`,
          args: [id],
        },
        { sql: `DELETE FROM ${child.name} WHERE annotation_id = ?`, args: [id] },
      ]),
      { sql: 'DELETE FROM annotations WHERE id = ?', args: [id] },
      forget,
    ];
  }

  /**
   * Books whose file the server has not confirmed. A file known only from another server stays out: it
   * is not the user's to pass on (ADR 0007).
   */
  async filesToSend(): Promise<string[]> {
    const rows = await this.db.query(
      `SELECT DISTINCT f.sha256 FROM book_files f WHERE f.deleted_at IS NULL
       AND f.sha256 NOT IN (SELECT sha256 FROM sync_files)
       AND (NOT EXISTS (SELECT 1 FROM file_origins o WHERE o.sha256 = f.sha256)
         OR EXISTS (SELECT 1 FROM file_origins o JOIN sources s ON s.id = o.source_id
           WHERE o.sha256 = f.sha256 AND (s.kind = 'local' OR s.sync = 1)))`,
    );
    return rows.map((r) => String(r.sha256));
  }

  async fileSent(sha256: string): Promise<void> {
    await this.db.transaction([{ sql: 'INSERT OR IGNORE INTO sync_files (sha256) VALUES (?)', args: [sha256] }]);
  }

  async recovered(): Promise<{ id: string; excerpt: string; body: string }[]> {
    const rows = await this.db.query('SELECT * FROM recovered ORDER BY at');
    return rows.map((r) => ({ id: String(r.id), excerpt: String(r.excerpt), body: String(r.body) }));
  }

  async discardRecovered(id: string): Promise<void> {
    await this.db.transaction([{ sql: 'DELETE FROM recovered WHERE id = ?', args: [id] }]);
  }
}
