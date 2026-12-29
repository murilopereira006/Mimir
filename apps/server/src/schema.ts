/** Numbered, forward-only migrations (DATABASE 8). Never edit a released step. */
import type pg from 'pg';

const MIGRATIONS: readonly string[] = [
  `CREATE TABLE meta (key text PRIMARY KEY, value text NOT NULL);
   INSERT INTO meta (key, value) VALUES ('epoch', gen_random_uuid()::text);
   CREATE TABLE users (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     username text NOT NULL UNIQUE,
     password_hash text NOT NULL,
     disabled boolean NOT NULL DEFAULT false,
     seq bigint NOT NULL DEFAULT 0,
     clock bigint NOT NULL DEFAULT 0,
     created_at timestamptz NOT NULL DEFAULT now()
   );
   CREATE TABLE devices (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id uuid NOT NULL REFERENCES users(id),
     client_id text NOT NULL,
     name text NOT NULL,
     refresh_hash text,
     previous_hash text,
     rotated_at timestamptz,
     revoked_at timestamptz,
     created_at timestamptz NOT NULL DEFAULT now(),
     last_seen_at timestamptz NOT NULL DEFAULT now()
   );
   CREATE TABLE access_tokens (
     token_hash text PRIMARY KEY,
     device_id uuid NOT NULL REFERENCES devices(id),
     expires_at timestamptz NOT NULL
   );
   CREATE TABLE items (
     user_id uuid NOT NULL REFERENCES users(id),
     entity text NOT NULL,
     key text NOT NULL,
     data jsonb,
     versions jsonb NOT NULL,
     rev integer NOT NULL,
     seq bigint NOT NULL,
     gone boolean NOT NULL DEFAULT false,
     PRIMARY KEY (user_id, entity, key)
   );
   CREATE UNIQUE INDEX items_by_seq ON items (user_id, seq);
   CREATE INDEX items_by_annotation ON items (user_id, (data->>'annotation_id'));
   CREATE TABLE applied_ops (
     user_id uuid NOT NULL,
     op_id text NOT NULL,
     applied_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (user_id, op_id)
   );
   CREATE TABLE blobs (
     user_id uuid NOT NULL REFERENCES users(id),
     sha256 text NOT NULL,
     size_bytes bigint NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (user_id, sha256)
   );
   CREATE TABLE audit_log (
     id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     at timestamptz NOT NULL DEFAULT now(),
     user_id uuid,
     event text NOT NULL,
     detail text NOT NULL DEFAULT ''
   );`,
];

export async function migrate(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    // Only one instance migrates at a time.
    await client.query('SELECT pg_advisory_lock(726001)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_version (version integer NOT NULL)');
    const found = await client.query<{ version: number }>('SELECT version FROM schema_version');
    let version = found.rows[0]?.version ?? 0;
    if (version === 0 && found.rowCount === 0) await client.query('INSERT INTO schema_version VALUES (0)');
    if (version > MIGRATIONS.length) throw new Error('The database was written by a newer version of Mimir.');
    for (; version < MIGRATIONS.length; version++) {
      await client.query('BEGIN');
      try {
        await client.query(MIGRATIONS[version] as string);
        await client.query('UPDATE schema_version SET version = $1', [version + 1]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(726001)');
    client.release();
  }
}
