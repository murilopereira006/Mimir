/** The sync store over PostgreSQL. The user row is the lock that keeps sequence order equal to commit order. */
import type { Data, FieldVersion, Item, Store, Tx } from '@mimir/sync';
import type pg from 'pg';

interface ItemRow {
  entity: string;
  key: string;
  data: Data | null;
  versions: Record<string, FieldVersion>;
  rev: number;
  seq: string;
  gone: boolean;
}

const toItem = (row: ItemRow): Item => ({ ...row, seq: Number(row.seq) });
const COLUMNS = 'entity, key, data, versions, rev, seq, gone';

export async function transaction<T>(pool: pg.Pool, work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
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

const tx = (client: pg.PoolClient, userId: string): Tx => ({
  async get(entity, key) {
    const found = await client.query<ItemRow>(
      `SELECT ${COLUMNS} FROM items WHERE user_id = $1 AND entity = $2 AND key = $3`,
      [userId, entity, key],
    );
    return found.rows[0] ? toItem(found.rows[0]) : null;
  },
  async put(item) {
    await client.query(
      `WITH next AS (UPDATE users SET seq = seq + 1 WHERE id = $1 RETURNING seq)
       INSERT INTO items (user_id, entity, key, data, versions, rev, seq, gone)
       SELECT $1, $2, $3, $4, $5, $6, seq, $7 FROM next
       ON CONFLICT (user_id, entity, key) DO UPDATE
         SET data = EXCLUDED.data, versions = EXCLUDED.versions, rev = EXCLUDED.rev, seq = EXCLUDED.seq,
             gone = EXCLUDED.gone`,
      [userId, item.entity, item.key, item.data, item.versions, item.rev, item.gone],
    );
  },
  async childrenOf(annotationId) {
    const found = await client.query<ItemRow>(
      `SELECT ${COLUMNS} FROM items WHERE user_id = $1 AND data->>'annotation_id' = $2`,
      [userId, annotationId],
    );
    return found.rows.map(toItem);
  },
  async applied(opId) {
    const found = await client.query('SELECT 1 FROM applied_ops WHERE user_id = $1 AND op_id = $2', [userId, opId]);
    return (found.rowCount ?? 0) > 0;
  },
  async remember(opId) {
    await client.query('INSERT INTO applied_ops (user_id, op_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      userId,
      opId,
    ]);
  },
  async changes(cursor, limit) {
    const found = await client.query<ItemRow>(
      `SELECT ${COLUMNS} FROM items WHERE user_id = $1 AND seq > $2 ORDER BY seq LIMIT $3`,
      [userId, cursor, limit],
    );
    return found.rows.map(toItem);
  },
  async observe(millis) {
    await client.query('UPDATE users SET clock = greatest(clock, $2) WHERE id = $1', [userId, millis]);
  },
  async clock() {
    const found = await client.query<{ clock: string }>('SELECT clock FROM users WHERE id = $1', [userId]);
    return Number(found.rows[0]?.clock ?? 0);
  },
});

export const postgresStore = (pool: pg.Pool): Store => ({
  transaction: (userId, work) =>
    transaction(pool, async (client) => {
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
      return work(tx(client, userId));
    }),
  async epoch() {
    const found = await pool.query<{ value: string }>("SELECT value FROM meta WHERE key = 'epoch'");
    return found.rows[0]?.value ?? '';
  },
});
