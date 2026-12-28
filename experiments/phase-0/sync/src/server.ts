import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { parse } from './hlc.ts';
import {
  type Annotation,
  type Change,
  type Fields,
  type Operation,
  type OpResult,
  type PullResponse,
  type PushResponse,
  type Transport,
  VISIBILITY_RANK,
  type Visibility,
} from './types.ts';

const MAX_CLOCK_AHEAD_MS = 5 * 60 * 1000;

interface AnnotationRow {
  id: string;
  rev: number;
  fields: Fields;
  field_versions: Annotation['fieldVersions'];
  current_revision_id: string | null;
  deleted: boolean;
}

export async function migrate(pool: pg.Pool): Promise<void> {
  await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
}

export class SyncServer implements Transport {
  constructor(
    private readonly pool: pg.Pool,
    private readonly userId: string,
    private readonly now: () => number = Date.now,
  ) {}

  async push(operations: readonly Operation[]): Promise<PushResponse> {
    const results: OpResult[] = [];
    for (const operation of operations) {
      // A clock far ahead stops the batch: later operations must be re-stamped too.
      if (parse(operation.hlc).millis > this.now() + MAX_CLOCK_AHEAD_MS) {
        results.push({ opId: operation.opId, status: 'rejected', reason: 'clock_ahead' });
        break;
      }
      results.push(await this.transaction((client) => this.apply(client, operation)));
    }
    return { results, serverTime: this.now() };
  }

  async pull(cursor: number, limit: number): Promise<PullResponse> {
    return this.transaction(async (client) => {
      await this.lock(client);
      const log = await client.query<{ annotation_id: string; seq: string }>(
        'SELECT annotation_id, seq FROM change_log WHERE user_id = $1 AND seq > $2 ORDER BY seq LIMIT $3',
        [this.userId, cursor, limit + 1],
      );
      const page = log.rows.slice(0, limit);
      const changes: Change[] = [];
      for (const row of page) {
        changes.push({
          seq: Number(row.seq),
          annotationId: row.annotation_id,
          annotation: await this.load(client, row.annotation_id),
        });
      }
      return {
        changes,
        nextCursor: changes.at(-1)?.seq ?? cursor,
        hasMore: log.rows.length > limit,
      };
    });
  }

  /** Empties the trash. Content goes away; the change_log deletion record stays forever. */
  async purge(): Promise<void> {
    await this.transaction(async (client) => {
      await this.lock(client);
      const gone = await client.query<{ id: string }>(
        'DELETE FROM annotations WHERE user_id = $1 AND deleted RETURNING id',
        [this.userId],
      );
      for (const { id } of gone.rows) {
        await client.query('DELETE FROM revisions WHERE user_id = $1 AND annotation_id = $2', [this.userId, id]);
        await this.record(client, id, true);
      }
    });
  }

  private async transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /** Serialises writers per user so that seq order equals commit order. */
  private async lock(client: pg.PoolClient): Promise<void> {
    await client.query('INSERT INTO user_counter (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [this.userId]);
    await client.query('SELECT seq FROM user_counter WHERE user_id = $1 FOR UPDATE', [this.userId]);
  }

  private async record(client: pg.PoolClient, annotationId: string, deleted: boolean): Promise<void> {
    await client.query(
      `WITH next AS (UPDATE user_counter SET seq = seq + 1 WHERE user_id = $1 RETURNING seq)
       INSERT INTO change_log (user_id, annotation_id, seq, deleted)
       SELECT $1, $2, seq, $3 FROM next
       ON CONFLICT (user_id, annotation_id) DO UPDATE SET seq = EXCLUDED.seq, deleted = EXCLUDED.deleted`,
      [this.userId, annotationId, deleted],
    );
  }

  private async load(client: pg.PoolClient, id: string): Promise<Annotation | null> {
    const found = await client.query<AnnotationRow>('SELECT * FROM annotations WHERE user_id = $1 AND id = $2', [
      this.userId,
      id,
    ]);
    const row = found.rows[0];
    if (!row) return null;
    const revisions = await client.query<{
      id: string;
      body: string;
      parent_id: string | null;
      device_id: string;
      is_conflict: boolean;
    }>('SELECT * FROM revisions WHERE user_id = $1 AND annotation_id = $2 ORDER BY position', [this.userId, id]);
    return {
      id: row.id,
      rev: row.rev,
      fields: row.fields,
      fieldVersions: row.field_versions,
      currentRevisionId: row.current_revision_id,
      deleted: row.deleted,
      revisions: revisions.rows.map((r) => ({
        id: r.id,
        body: r.body,
        parentId: r.parent_id,
        deviceId: r.device_id,
        isConflict: r.is_conflict,
      })),
    };
  }

  private async apply(client: pg.PoolClient, op: Operation): Promise<OpResult> {
    await this.lock(client);
    const seen = await client.query('SELECT 1 FROM applied_ops WHERE user_id = $1 AND op_id = $2', [
      this.userId,
      op.opId,
    ]);
    if (seen.rowCount) return { opId: op.opId, status: 'duplicate' };

    const result = await this.merge(client, op);
    await client.query('INSERT INTO applied_ops (user_id, op_id, result) VALUES ($1, $2, $3)', [
      this.userId,
      op.opId,
      result,
    ]);
    return result;
  }

  private async merge(client: pg.PoolClient, op: Operation): Promise<OpResult> {
    const existing = await this.load(client, op.annotationId);
    if (!existing) {
      const purged = await client.query(
        'SELECT 1 FROM change_log WHERE user_id = $1 AND annotation_id = $2 AND deleted',
        [this.userId, op.annotationId],
      );
      if (purged.rowCount) return { opId: op.opId, status: 'gone' };
    }
    const item: Annotation = existing ?? {
      id: op.annotationId,
      rev: 0,
      fields: {},
      fieldVersions: {},
      currentRevisionId: null,
      deleted: false,
      revisions: [],
    };
    const rev = item.rev + 1;
    let status: OpResult['status'] = 'applied';

    if (op.type === 'delete') item.deleted = true;
    if (op.type === 'restore') item.deleted = false;

    for (const [key, value] of Object.entries(op.fields ?? {}) as [keyof Fields, string][]) {
      const last = item.fieldVersions[key];
      const concurrent = last !== undefined && last.deviceId !== op.deviceId && op.baseRev < last.rev;
      let wins = last === undefined || op.hlc > last.hlc;
      if (key === 'visibility' && concurrent) {
        // Security exception: on concurrent edits the more private option wins.
        wins = VISIBILITY_RANK[value as Visibility] < VISIBILITY_RANK[item.fields.visibility!];
      }
      if (wins) {
        item.fields = { ...item.fields, [key]: value };
        item.fieldVersions[key] = { hlc: op.hlc, rev, deviceId: op.deviceId };
      }
    }

    await client.query(
      `INSERT INTO annotations (user_id, id, rev, fields, field_versions, current_revision_id, deleted)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id, id) DO UPDATE SET rev = $3, fields = $4, field_versions = $5, deleted = $7`,
      [this.userId, item.id, rev, item.fields, item.fieldVersions, item.currentRevisionId, item.deleted],
    );

    if (op.comment) {
      const { revisionId, parentRevisionId, body } = op.comment;
      // Text written against a deleted item or a stale parent is kept, never applied on top.
      const conflict = item.deleted || parentRevisionId !== item.currentRevisionId;
      await client.query(
        `INSERT INTO revisions (user_id, id, annotation_id, body, parent_id, device_id, is_conflict)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
        [this.userId, revisionId, item.id, body, parentRevisionId, op.deviceId, conflict],
      );
      if (conflict) status = 'conflict_saved';
      else {
        await client.query('UPDATE annotations SET current_revision_id = $3 WHERE user_id = $1 AND id = $2', [
          this.userId,
          item.id,
          revisionId,
        ]);
      }
    }
    await this.record(client, item.id, item.deleted);
    return { opId: op.opId, status };
  }
}
