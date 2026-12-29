import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { Config } from './app.ts';

const env = (name: string, fallback: string) => process.env[name] || fallback;

/** Secrets come from files mounted in the container, not from the image or the repository. */
function password(): string | undefined {
  const file = process.env.DATABASE_PASSWORD_FILE;
  return file ? readFileSync(file, 'utf8').trim() : process.env.DATABASE_PASSWORD;
}

export const pool = () =>
  new pg.Pool({
    connectionString: env('DATABASE_URL', 'postgres://mimir@localhost:5432/mimir'),
    password: password(),
  });

export const config: Config = {
  blobDir: env('BLOB_DIR', './data/blobs'),
  libraryDir: env('LIBRARY_DIR', './data/library'),
  webDir: env('WEB_DIR', './apps/web/dist'),
  origins: env('ALLOWED_ORIGINS', 'https://localhost').split(','),
};

export const PORT = Number(env('PORT', '3000'));
export const METRICS_PORT = Number(env('METRICS_PORT', '9100'));
