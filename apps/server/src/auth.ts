/** Accounts, devices and tokens (SECURITY 3). Only hashes are stored. */
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { transaction } from './store.ts';

export const ACCESS_MINUTES = 15;
/** A device that lost the answer to a renewal may ask again with the token it had. */
const REUSE_GRACE_SECONDS = 30;
export const MIN_PASSWORD = 10;

const secret = () => randomBytes(32).toString('base64url');
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export interface Session {
  userId: string;
  deviceId: string;
  clientId: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  userId: string;
  username: string;
  deviceId: string;
}

export async function audit(pool: pg.Pool | pg.PoolClient, userId: string | null, event: string, detail = '') {
  await pool.query('INSERT INTO audit_log (user_id, event, detail) VALUES ($1, $2, $3)', [userId, event, detail]);
}

export async function createUser(pool: pg.Pool, username: string, password: string): Promise<void> {
  if (!/^[\p{L}\p{N}._-]{1,64}$/u.test(username)) throw new Error('Use letters, numbers, dot, dash or underscore.');
  if (password.length < MIN_PASSWORD) throw new Error(`The password needs at least ${MIN_PASSWORD} characters.`);
  const passwordHash = await Bun.password.hash(password, { algorithm: 'argon2id' });
  await pool.query(
    `INSERT INTO users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, disabled = false`,
    [username.toLocaleLowerCase(), passwordHash],
  );
  await audit(pool, null, 'user-saved', username);
}

export async function disableUser(pool: pg.Pool, username: string): Promise<void> {
  const found = await pool.query<{ id: string }>('UPDATE users SET disabled = true WHERE username = $1 RETURNING id', [
    username.toLocaleLowerCase(),
  ]);
  const user = found.rows[0];
  if (!user) throw new Error('No such user.');
  await pool.query('UPDATE devices SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [user.id]);
  await audit(pool, user.id, 'user-disabled');
}

// Verified against when the user does not exist, so both answers take the same time.
let decoy: Promise<string> | null = null;

async function issue(client: pg.PoolClient, deviceId: string): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = secret();
  const refreshToken = secret();
  await client.query('DELETE FROM access_tokens WHERE expires_at < now()');
  await client.query(
    `INSERT INTO access_tokens (token_hash, device_id, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))`,
    [hash(accessToken), deviceId, ACCESS_MINUTES],
  );
  await client.query(
    `UPDATE devices SET previous_hash = refresh_hash, refresh_hash = $2, rotated_at = now(), last_seen_at = now()
     WHERE id = $1`,
    [deviceId, hash(refreshToken)],
  );
  return { accessToken, refreshToken };
}

export async function login(
  pool: pg.Pool,
  username: string,
  password: string,
  deviceName: string,
  clientId: string,
): Promise<Tokens | null> {
  const found = await pool.query<{ id: string; username: string; password_hash: string; disabled: boolean }>(
    'SELECT id, username, password_hash, disabled FROM users WHERE username = $1',
    [username.toLocaleLowerCase()],
  );
  const user = found.rows[0];
  decoy ??= Bun.password.hash(secret(), { algorithm: 'argon2id' });
  const ok = await Bun.password.verify(password, user?.password_hash ?? (await decoy));
  if (!user || !ok || user.disabled) {
    await audit(pool, user?.id ?? null, 'login-failed');
    return null;
  }
  return transaction(pool, async (client) => {
    // Signing in again on the same installation replaces its previous entry.
    await client.query(
      'UPDATE devices SET revoked_at = now() WHERE user_id = $1 AND client_id = $2 AND revoked_at IS NULL',
      [user.id, clientId],
    );
    const device = await client.query<{ id: string }>(
      'INSERT INTO devices (user_id, client_id, name) VALUES ($1, $2, $3) RETURNING id',
      [user.id, clientId, deviceName],
    );
    const deviceId = device.rows[0]?.id as string;
    await audit(client, user.id, 'device-added', deviceName);
    return { ...(await issue(client, deviceId)), userId: user.id, username: user.username, deviceId };
  });
}

/** Rotates the refresh token. An old one coming back means it was copied: the device is revoked. */
export async function refresh(pool: pg.Pool, token: string): Promise<Tokens | null> {
  const presented = hash(token);
  return transaction(pool, async (client) => {
    const found = await client.query<{
      id: string;
      user_id: string;
      username: string;
      refresh_hash: string;
      recent: boolean;
      revoked: boolean;
    }>(
      `SELECT d.id, d.user_id, u.username, d.refresh_hash,
         d.rotated_at > now() - make_interval(secs => $2) AS recent,
         (d.revoked_at IS NOT NULL OR u.disabled) AS revoked
       FROM devices d JOIN users u ON u.id = d.user_id
       WHERE d.refresh_hash = $1 OR d.previous_hash = $1 FOR UPDATE OF d`,
      [presented, REUSE_GRACE_SECONDS],
    );
    const device = found.rows[0];
    if (!device || device.revoked) return null;
    if (device.refresh_hash !== presented && !device.recent) {
      await client.query('UPDATE devices SET revoked_at = now() WHERE id = $1', [device.id]);
      await audit(client, device.user_id, 'refresh-reused');
      return null;
    }
    return {
      ...(await issue(client, device.id)),
      userId: device.user_id,
      username: device.username,
      deviceId: device.id,
    };
  });
}

/** Checked on every request, so a revoked device loses access at once. */
export async function session(pool: pg.Pool, accessToken: string): Promise<Session | null> {
  const found = await pool.query<{ user_id: string; device_id: string; client_id: string }>(
    `SELECT d.user_id, d.id AS device_id, d.client_id FROM access_tokens t
     JOIN devices d ON d.id = t.device_id JOIN users u ON u.id = d.user_id
     WHERE t.token_hash = $1 AND t.expires_at > now() AND d.revoked_at IS NULL AND NOT u.disabled`,
    [hash(accessToken)],
  );
  const row = found.rows[0];
  return row ? { userId: row.user_id, deviceId: row.device_id, clientId: row.client_id } : null;
}

export async function devices(pool: pg.Pool, current: Session) {
  const found = await pool.query<{ id: string; name: string; created_at: Date; last_seen_at: Date }>(
    `SELECT id, name, created_at, last_seen_at FROM devices
     WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_seen_at DESC`,
    [current.userId],
  );
  return found.rows.map((d) => ({
    id: d.id,
    name: d.name,
    createdAt: d.created_at.getTime(),
    lastSeenAt: d.last_seen_at.getTime(),
    current: d.id === current.deviceId,
  }));
}

export async function revoke(pool: pg.Pool, userId: string, deviceId: string): Promise<boolean> {
  const found = await pool.query(
    'UPDATE devices SET revoked_at = now() WHERE id::text = $1 AND user_id = $2 AND revoked_at IS NULL',
    [deviceId, userId],
  );
  if (!found.rowCount) return false;
  await audit(pool, userId, 'device-revoked');
  return true;
}

/** Failed attempts wait longer each time, per account and per address. */
export class Throttle {
  private readonly failures = new Map<string, { count: number; until: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  blockedFor(keys: string[]): number {
    return Math.max(0, ...keys.map((k) => (this.failures.get(k)?.until ?? 0) - this.now()));
  }

  failed(keys: string[]): void {
    if (this.failures.size > 10_000) this.failures.clear();
    for (const key of keys) {
      const count = (this.failures.get(key)?.count ?? 0) + 1;
      const wait = count < 5 ? 0 : Math.min(15 * 60_000, 2 ** (count - 5) * 1000);
      this.failures.set(key, { count, until: this.now() + wait });
    }
  }

  succeeded(keys: string[]): void {
    for (const key of keys) this.failures.delete(key);
  }
}
