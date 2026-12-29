import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { Config } from './app.ts';

const env = (name: string, fallback: string) => process.env[name] || fallback;

/** Secrets come from files mounted in the container, not from the image or the repository. */
function password(): string | undefined {
  const file = process.env.DATABASE_PASSWORD_FILE;
  return file ? readFileSync(file, 'utf8').trim() : process.env.DATABASE_PASSWORD;
}

export function pool(): pg.Pool {
  // Inside the URL: pg lets the URL override a separate password option, even when it has none.
  const url = new URL(env('DATABASE_URL', 'postgres://mimir@localhost:5432/mimir'));
  const secret = password();
  if (secret) url.password = encodeURIComponent(secret);
  return new pg.Pool({ connectionString: url.href });
}

export const config: Config = {
  blobDir: env('BLOB_DIR', './data/blobs'),
  libraryDir: env('LIBRARY_DIR', './data/library'),
  webDir: env('WEB_DIR', './apps/web/dist'),
  origins: env('ALLOWED_ORIGINS', 'https://localhost').split(','),
  trustProxy: env('TRUST_PROXY', '0') === '1',
};

export const PORT = Number(env('PORT', '3000'));
export const METRICS_PORT = Number(env('METRICS_PORT', '9100'));
