/** The HTTP API (SYNC_PROTOCOL 3, SECURITY 4). */
import { stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { type Operation, PROTOCOL_VERSION, PUSH_LIMIT, SyncService } from '@mimir/sync';
import { Elysia, t } from 'elysia';
import type pg from 'pg';
import { devices, login, refresh, revoke, type Session, session, Throttle, type Tokens } from './auth.ts';
import { BadFile, blobPath, catalog, MAX_FILE_BYTES, SHA256, storeBlob } from './files.ts';
import { postgresStore } from './store.ts';

export interface Config {
  blobDir: string;
  libraryDir: string;
  webDir: string;
  /** Origins other than the server's own that may call it: the Android app. */
  origins: string[];
  /** True behind the reverse proxy, which reports the address of the caller. */
  trustProxy: boolean;
}

export interface Metrics {
  requests: number;
  errors: number;
  operations: number;
  conflicts: number;
  loginFailures: number;
}

export const newMetrics = (): Metrics => ({ requests: 0, errors: 0, operations: 0, conflicts: 0, loginFailures: 0 });

const COOKIE = 'mimir_refresh';

const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline' blob:",
  "img-src 'self' blob: data:",
  "font-src 'self' blob: data:",
  "media-src 'self' blob:",
  'frame-src blob:',
  // The web app only ever talks to the server that serves it.
  "connect-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const cookie = (request: Request): string | null =>
  request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1] ?? null;

const refreshCookie = (value: string, secure: boolean, maxAge: number) =>
  `${COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/v1/auth; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

/** "bytes=0-99" or "bytes=100-"; anything else is served whole. */
function range(header: string | null, size: number): [number, number] | null {
  const match = /^bytes=(\d+)-(\d*)$/.exec(header ?? '');
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end ? [start, end] : null;
}

async function sendFile(path: string, request: Request, type: string, extra: Record<string, string> = {}) {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) throw new HttpError(404, 'not-found');
  const headers: Record<string, string> = { 'content-type': type, 'x-content-type-options': 'nosniff', ...extra };
  if (request.method === 'HEAD') {
    return new Response(null, { headers: { ...headers, 'content-length': String(info.size) } });
  }
  const part = range(request.headers.get('range'), info.size);
  if (!part) return new Response(Bun.file(path), { headers });
  const [start, end] = part;
  return new Response(Bun.file(path).slice(start, end + 1), {
    status: 206,
    headers: { ...headers, 'content-range': `bytes ${start}-${end}/${info.size}` },
  });
}

const id = t.String({ minLength: 1, maxLength: 256 });

const operation = t.Object({
  opId: id,
  entity: t.String({ maxLength: 64 }),
  key: t.String({ maxLength: 512 }),
  baseRev: t.Integer({ minimum: 0 }),
  row: t.Union([
    t.Null(),
    t.Record(t.String({ maxLength: 64 }), t.Union([t.String({ maxLength: 100_000 }), t.Number(), t.Null()])),
  ]),
  changed: t.Record(t.String({ maxLength: 64 }), t.String({ maxLength: 96 })),
});

export function createApp(pool: pg.Pool, config: Config, metrics: Metrics = newMetrics()) {
  const sync = new SyncService(postgresStore(pool));
  const throttle = new Throttle();

  const authenticate = async (request: Request): Promise<Session> => {
    const header = request.headers.get('authorization') ?? '';
    const found = header.startsWith('Bearer ') ? await session(pool, header.slice(7)) : null;
    if (!found) throw new HttpError(401, 'unauthorized');
    return found;
  };

  const signedIn = (request: Request, tokens: Tokens, web: boolean) => {
    const { refreshToken, ...rest } = tokens;
    if (!web) return json(200, { ...rest, refreshToken });
    const secure = !/^(localhost|127\.0\.0\.1)$/.test(new URL(request.url).hostname);
    return json(200, rest, { 'set-cookie': refreshCookie(refreshToken, secure, 90 * 86400) });
  };

  const staticFile = async (request: Request) => {
    const path = new URL(request.url).pathname;
    const wanted = normalize(path === '/' ? '/index.html' : path);
    if (!TYPES[extname(wanted)]) throw new HttpError(404, 'not-found');
    return sendFile(join(config.webDir, wanted), request, TYPES[extname(wanted)] as string, {
      'content-security-policy': CSP,
      'referrer-policy': 'no-referrer',
      'cache-control': wanted.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
  };

  return new Elysia({ serve: { maxRequestBodySize: MAX_FILE_BYTES + 1024 } })
    .onRequest(({ request, set }) => {
      metrics.requests++;
      const origin = request.headers.get('origin');
      if (origin && config.origins.includes(origin)) {
        set.headers['access-control-allow-origin'] = origin;
        set.headers.vary = 'origin';
        if (request.method === 'OPTIONS') {
          return new Response(null, {
            status: 204,
            headers: {
              'access-control-allow-origin': origin,
              'access-control-allow-methods': 'GET, HEAD, POST, PUT, DELETE',
              'access-control-allow-headers': 'authorization, content-type, range',
              'access-control-max-age': '600',
            },
          });
        }
      }
    })
    .onError(({ error, code, request, set }) => {
      const origin = request.headers.get('origin');
      const headers: Record<string, string> =
        origin && config.origins.includes(origin) ? { 'access-control-allow-origin': origin } : {};
      if (error instanceof HttpError) return json(error.status, { error: error.code }, headers);
      if (code === 'VALIDATION' || code === 'PARSE') return json(400, { error: 'invalid' }, headers);
      if (code === 'NOT_FOUND') return json(404, { error: 'not-found' }, headers);
      metrics.errors++;
      // The message only: request bodies may hold notes (SECURITY 4).
      console.error(request.method, new URL(request.url).pathname, error instanceof Error ? error.message : code);
      set.status = 500;
      return json(500, { error: 'internal' }, headers);
    })
    .get('/v1/server', () => ({ name: 'mimir', protocol: PROTOCOL_VERSION }))
    .get('/health/live', () => ({ status: 'ok' }))
    .get('/health/ready', async () => {
      await pool.query('SELECT 1');
      const files = await stat(config.blobDir).catch(() => null);
      if (!files?.isDirectory()) throw new HttpError(503, 'files-unavailable');
      return { status: 'ok' };
    })
    .post(
      '/v1/auth/login',
      async ({ body, request, server }) => {
        // The proxy appends the real address last; anything before it was sent by the caller.
        const forwarded = config.trustProxy ? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() : null;
        const address = forwarded || server?.requestIP(request)?.address || '';
        const keys = [`user:${body.username.toLocaleLowerCase()}`, `ip:${address}`];
        if (throttle.blockedFor(keys) > 0) throw new HttpError(429, 'too-many-attempts');
        const tokens = await login(pool, body.username, body.password, body.deviceName, body.deviceId);
        if (!tokens) {
          metrics.loginFailures++;
          throttle.failed(keys);
          throw new HttpError(401, 'bad-credentials');
        }
        throttle.succeeded(keys);
        return signedIn(request, tokens, body.web === true);
      },
      {
        body: t.Object({
          username: t.String({ minLength: 1, maxLength: 64 }),
          password: t.String({ minLength: 1, maxLength: 256 }),
          deviceName: t.String({ minLength: 1, maxLength: 80 }),
          deviceId: id,
          web: t.Optional(t.Boolean()),
        }),
      },
    )
    .post(
      '/v1/auth/refresh',
      async ({ body, request }) => {
        const token = body.refreshToken ?? cookie(request);
        const tokens = token ? await refresh(pool, token) : null;
        if (!tokens) throw new HttpError(401, 'signed-out');
        return signedIn(request, tokens, body.refreshToken === undefined);
      },
      { body: t.Object({ refreshToken: t.Optional(t.String({ maxLength: 128 })) }) },
    )
    .post('/v1/auth/logout', async ({ request }) => {
      const current = await authenticate(request);
      await revoke(pool, current.userId, current.deviceId);
      return json(200, { status: 'ok' }, { 'set-cookie': refreshCookie('', false, 0) });
    })
    .get('/v1/devices', async ({ request }) => devices(pool, await authenticate(request)))
    .delete('/v1/devices/:id', async ({ request, params }) => {
      const current = await authenticate(request);
      if (!(await revoke(pool, current.userId, params.id))) throw new HttpError(404, 'not-found');
      return { status: 'ok' };
    })
    .post(
      '/v1/sync/push',
      async ({ request, body }) => {
        const current = await authenticate(request);
        const response = await sync.push(current.userId, current.clientId, body.operations as Operation[]);
        metrics.operations += response.results.length;
        metrics.conflicts += response.results.filter((r) => r.status === 'conflict_saved').length;
        return response;
      },
      { body: t.Object({ operations: t.Array(operation, { maxItems: PUSH_LIMIT }) }) },
    )
    .get(
      '/v1/sync/pull',
      async ({ request, query }) => sync.pull((await authenticate(request)).userId, query.cursor, query.limit),
      {
        query: t.Object({
          cursor: t.Numeric({ minimum: 0, default: 0 }),
          limit: t.Numeric({ minimum: 1, maximum: 500, default: 200 }),
        }),
      },
    )
    .route('HEAD', '/v1/blobs/:sha', async ({ request, params }) =>
      ownedBlob(await authenticate(request), params.sha, request),
    )
    .get('/v1/blobs/:sha', async ({ request, params }) => ownedBlob(await authenticate(request), params.sha, request))
    .put(
      '/v1/blobs/:sha',
      async ({ request, params }) => {
        const current = await authenticate(request);
        if (!SHA256.test(params.sha) || !request.body) throw new HttpError(400, 'invalid');
        try {
          const size = await storeBlob(config.blobDir, params.sha, request.body);
          await pool.query(
            'INSERT INTO blobs (user_id, sha256, size_bytes) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
            [current.userId, params.sha, size],
          );
        } catch (error) {
          if (error instanceof BadFile) throw new HttpError(error.code === 'too-large' ? 413 : 422, error.code);
          if ((error as NodeJS.ErrnoException).code) throw new HttpError(503, 'files-unavailable');
          throw error;
        }
        return { status: 'ok' };
      },
      { parse: 'none' },
    )
    .get('/v1/catalog', async ({ request }) => {
      await authenticate(request);
      return (await catalog(config.libraryDir)).map(({ path: _, ...entry }) => entry);
    })
    .get('/v1/catalog/:id', async ({ request, params }) => {
      await authenticate(request);
      const entry = (await catalog(config.libraryDir)).find((e) => e.id === params.id);
      if (!entry) throw new HttpError(404, 'not-found');
      return sendFile(entry.path, request, 'application/epub+zip', { 'content-disposition': 'attachment' });
    })
    .get('/*', ({ request }) => staticFile(request));

  /** A file is only served to a user who uploaded it. */
  async function ownedBlob(current: Session, sha: string, request: Request) {
    const found = SHA256.test(sha)
      ? await pool.query('SELECT 1 FROM blobs WHERE user_id = $1 AND sha256 = $2', [current.userId, sha])
      : null;
    if (!found?.rowCount) throw new HttpError(404, 'not-found');
    return sendFile(blobPath(config.blobDir, sha), request, 'application/epub+zip', {
      'content-disposition': 'attachment',
    });
  }
}
