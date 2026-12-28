/** Disposable HTTP wrapper around the prototype, used to prove the container setup. No authentication. */
import { Elysia, t } from 'elysia';
import pg from 'pg';
import { migrate, SyncServer } from './server.ts';
import type { Operation } from './types.ts';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await migrate(pool);
const server = new SyncServer(pool, 'phase0-user');

const operation = t.Object({
  opId: t.String({ minLength: 1, maxLength: 64 }),
  deviceId: t.String({ minLength: 1, maxLength: 64 }),
  annotationId: t.String({ minLength: 1, maxLength: 64 }),
  type: t.Union([t.Literal('upsert'), t.Literal('delete'), t.Literal('restore')]),
  baseRev: t.Integer({ minimum: 0 }),
  hlc: t.String({ pattern: '^\\d{15}-\\d{6}-.{1,64}$' }),
  fields: t.Optional(
    t.Object({
      title: t.Optional(t.String({ maxLength: 500 })),
      category: t.Optional(t.String({ maxLength: 64 })),
      visibility: t.Optional(t.Union([t.Literal('private'), t.Literal('summary'), t.Literal('public')])),
    }),
  ),
  comment: t.Optional(
    t.Object({
      revisionId: t.String({ maxLength: 64 }),
      parentRevisionId: t.Union([t.String({ maxLength: 64 }), t.Null()]),
      body: t.String({ maxLength: 20000 }),
    }),
  ),
});

new Elysia()
  .get('/health', async () => {
    await pool.query('SELECT 1');
    return { status: 'ok' };
  })
  .post('/v1/sync/push', ({ body }) => server.push(body.operations as Operation[]), {
    body: t.Object({ operations: t.Array(operation, { maxItems: 200 }) }),
  })
  .get('/v1/sync/pull', ({ query }) => server.pull(query.cursor, query.limit), {
    query: t.Object({
      cursor: t.Numeric({ minimum: 0, default: 0 }),
      limit: t.Numeric({ minimum: 1, maximum: 200, default: 100 }),
    }),
  })
  .listen(Number(process.env.PORT ?? 3000));
