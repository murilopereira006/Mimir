import { mkdir, stat } from 'node:fs/promises';
import { createApp, newMetrics } from './app.ts';
import { config, METRICS_PORT, PORT, pool } from './config.ts';
import { migrate } from './schema.ts';

const db = pool();
await migrate(db);
await mkdir(config.blobDir, { recursive: true });

const metrics = newMetrics();
createApp(db, config, metrics).listen(PORT);

// A second port that the reverse proxy does not publish (SECURITY 4).
Bun.serve({
  port: METRICS_PORT,
  async fetch(request) {
    if (new URL(request.url).pathname !== '/metrics') return new Response('Not found', { status: 404 });
    const [counts] = (
      await db.query(`SELECT (SELECT count(*) FROM users WHERE NOT disabled) AS users,
        (SELECT count(*) FROM devices WHERE revoked_at IS NULL) AS devices,
        (SELECT coalesce(sum(size_bytes), 0) FROM blobs) AS blob_bytes`)
    ).rows;
    const backup = process.env.BACKUP_HEARTBEAT ? await stat(process.env.BACKUP_HEARTBEAT).catch(() => null) : null;
    const values = {
      mimir_requests_total: metrics.requests,
      mimir_errors_total: metrics.errors,
      mimir_sync_operations_total: metrics.operations,
      mimir_sync_conflicts_total: metrics.conflicts,
      mimir_login_failures_total: metrics.loginFailures,
      mimir_users: counts.users,
      mimir_devices: counts.devices,
      mimir_blob_bytes: counts.blob_bytes,
      mimir_backup_age_seconds: backup ? Math.round((Date.now() - backup.mtimeMs) / 1000) : -1,
    };
    const body = Object.entries(values)
      .map(([name, value]) => `${name} ${value}`)
      .join('\n');
    return new Response(`${body}\n`, { headers: { 'content-type': 'text/plain; version=0.0.4' } });
  },
});
console.log(`Mimir server on port ${PORT}`);
