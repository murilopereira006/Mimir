import * as fc from 'fast-check';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Device } from '../src/client.ts';
import { migrate, SyncServer } from '../src/server.ts';
import type { Annotation, Operation, Transport } from '../src/types.ts';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const YEAR = 365 * 24 * 3600 * 1000;
let users = 0;

/** Each scenario uses its own user, so scenarios never see each other's rows. */
const setup = (skewA = 0, skewB = 0) => {
  const server = new SyncServer(pool, `u-${process.pid}-${Date.now()}-${users++}`);
  const a = new Device('a', () => Date.now() + skewA);
  const b = new Device('b', () => Date.now() + skewB);
  return { server, a, b };
};

const converge = async (server: SyncServer, ...devices: Device[]) => {
  for (const device of devices) await device.sync(server);
  for (const device of devices) await device.sync(server);
};

const texts = (item: Annotation | undefined) => item?.revisions.map((r) => r.body) ?? [];

/** Delivers the request, then loses the answer. */
const losesResponse = (server: SyncServer): Transport => ({
  pull: (cursor, limit) => server.pull(cursor, limit),
  push: async (ops) => {
    await server.push(ops);
    throw new Error('connection lost');
  },
});

beforeAll(async () => migrate(pool));
afterAll(async () => pool.end());

describe('phase 0, test 7: synchronisation conflicts', () => {
  it('keeps both versions of a comment edited on two devices', async () => {
    const { server, a, b } = setup();
    a.edit('n1', { comment: 'base' });
    await converge(server, a, b);
    a.edit('n1', { comment: 'from phone' });
    b.edit('n1', { comment: 'from tablet' });
    await converge(server, a, b);
    expect(a.get('n1')).toEqual(b.get('n1'));
    expect(texts(a.get('n1'))).toEqual(['base', 'from phone', 'from tablet']);
    expect(
      a
        .get('n1')!
        .revisions.filter((r) => r.isConflict)
        .map((r) => r.body),
    ).toEqual(['from tablet']);
  });

  it('delete on one device and edit on the other leaves it in the trash with the new text', async () => {
    const { server, a, b } = setup();
    a.edit('n1', { comment: 'base' });
    await converge(server, a, b);
    a.remove('n1');
    b.edit('n1', { comment: 'edited meanwhile' });
    await converge(server, a, b);
    for (const device of [a, b]) {
      expect(device.get('n1')!.deleted).toBe(true);
      expect(texts(device.get('n1'))).toContain('edited meanwhile');
    }
  });

  it('same final state when every batch is sent three times', async () => {
    const { server, a, b } = setup();
    const thrice: Transport = {
      pull: (c, l) => server.pull(c, l),
      push: async (ops) => {
        const first = await server.push(ops);
        await server.push(ops);
        await server.push(ops);
        return first;
      },
    };
    a.edit('n1', { comment: 'one', fields: { title: 'x' } });
    a.edit('n1', { comment: 'two' });
    await a.sync(thrice);
    await converge(server, a, b);
    expect(texts(b.get('n1'))).toEqual(['one', 'two']);
    expect(b.get('n1')!.rev).toBe(2);
  });

  it('corrects a clock one year ahead and loses nothing from a clock one year behind', async () => {
    const { server, a, b } = setup(YEAR, -YEAR);
    a.edit('n1', { comment: 'ahead' });
    await a.sync(server);
    expect(a.results.map((r) => r.status)).toEqual(['rejected', 'applied']);
    await b.sync(server);
    b.edit('n1', { comment: 'behind, but after reading', fields: { title: 'later edit' } });
    await converge(server, b, a);
    expect(a.get('n1')).toEqual(b.get('n1'));
    expect(a.get('n1')!.fields.title).toBe('later edit');
    expect(texts(a.get('n1'))).toEqual(['ahead', 'behind, but after reading']);
  });

  it('does not duplicate when the response is lost after the write', async () => {
    const { server, a, b } = setup();
    a.edit('n1', { comment: 'only once' });
    await expect(a.push(losesResponse(server))).rejects.toThrow('connection lost');
    expect(a.pending).toBe(1);
    await converge(server, a, b);
    expect(a.results.map((r) => r.status)).toEqual(['duplicate']);
    expect(texts(b.get('n1'))).toEqual(['only once']);
  });

  it('a device offline past the trash retention does not bring removed items back', async () => {
    const { server, a, b } = setup();
    a.edit('n1', { comment: 'base' });
    await converge(server, a, b);
    b.edit('n1', { comment: 'written offline' });
    a.remove('n1');
    await a.sync(server);
    await server.purge();
    await converge(server, b, a);
    expect(a.list()).toEqual([]);
    expect(b.list()).toEqual([]);
    expect(b.recovered).toEqual([{ annotationId: 'n1', body: 'written offline' }]);
  });

  it('keeps the more private visibility on concurrent edits and merges other fields', async () => {
    const { server, a, b } = setup();
    a.edit('n1', { fields: { visibility: 'public' } });
    await converge(server, a, b);
    a.edit('n1', { fields: { visibility: 'private', title: 'from a' } });
    b.edit('n1', { fields: { visibility: 'summary', category: 'from b' } });
    await converge(server, b, a);
    expect(b.get('n1')!.fields).toEqual({ visibility: 'private', title: 'from a', category: 'from b' });
  });
});

type Step =
  | { kind: 'comment' | 'title' | 'visibility' | 'delete'; device: 0 | 1; note: number }
  | { kind: 'sync' | 'lost'; device: 0 | 1 }
  | { kind: 'purge' };

const device = fc.constantFrom(0 as const, 1 as const);
const step: fc.Arbitrary<Step> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.record({
      kind: fc.constantFrom('comment' as const, 'title' as const, 'visibility' as const),
      device,
      note: fc.nat(2),
    }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('delete' as const), device, note: fc.nat(2) }) },
  { weight: 4, arbitrary: fc.record({ kind: fc.constantFrom('sync' as const, 'lost' as const), device }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('purge' as const) }) },
);
const skew = fc.constantFrom(-YEAR, -60_000, 0, 60_000, YEAR);

describe('phase 0, test 7: the five protocol properties on random sequences', () => {
  const runs = Number(process.env.SYNC_RUNS ?? 1000);
  it(`holds on ${runs} random sequences`, async () => {
    const counts = { sequences: 0, operations: 0 };
    await fc.assert(
      fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 25 }), skew, skew, async (steps, sa, sb) => {
        const { server, a, b } = setup(sa, sb);
        const devices = [a, b] as const;
        const typed: { annotationId: string; body: string }[] = [];
        const removed = new Set<string>();
        const purged = new Set<string>();
        const sent: Operation[] = [];
        const recording: Transport = {
          pull: (c, l) => server.pull(c, l),
          push: (ops) => {
            sent.push(...ops);
            return server.push(ops);
          },
        };
        const everything = async () => {
          const page = await server.pull(0, 1000);
          return page.changes.flatMap((c) => (c.annotation ? [c.annotation] : []));
        };
        for (const s of steps) {
          if (s.kind === 'purge') {
            for (const item of await everything()) if (item.deleted) purged.add(item.id);
            await server.purge();
          } else if (s.kind === 'sync') {
            await devices[s.device].sync(recording);
          } else if (s.kind === 'lost') {
            await devices[s.device].push(losesResponse(server)).catch(() => undefined);
          } else {
            if (!('note' in s)) continue;
            const d = devices[s.device];
            const id = `n${s.note}`;
            if (d.get(id)?.deleted) continue; // the UI cannot edit what it shows as trash
            counts.operations++;
            if (s.kind === 'delete') {
              d.remove(id);
              removed.add(id);
            } else if (s.kind === 'comment') {
              const body = `text ${counts.operations}`;
              typed.push({ annotationId: id, body });
              d.edit(id, { comment: body });
            } else if (s.kind === 'title') d.edit(id, { fields: { title: `title ${counts.operations}` } });
            else
              d.edit(id, {
                fields: { visibility: (['private', 'summary', 'public'] as const)[counts.operations % 3]! },
              });
          }
        }
        await converge(server, a, b);
        counts.sequences++;

        // 1. convergence
        expect(a.list()).toEqual(b.list());
        // 2. resending any subset changes nothing
        const before = await everything();
        await server.push(sent.filter((_, i) => i % 2 === 0));
        await server.push([...sent].reverse());
        expect(await everything()).toEqual(before);
        // 3. no typed comment ceases to exist (except in items the user emptied from the trash)
        for (const { annotationId, body } of typed) {
          const kept =
            texts(a.get(annotationId)).includes(body) ||
            [...a.recovered, ...b.recovered].some((r) => r.body === body) ||
            purged.has(annotationId);
          expect(kept, `${annotationId}: ${body}`).toBe(true);
        }
        // 4. a removed item never comes back without a user action
        for (const id of removed) expect(a.get(id)?.deleted ?? true).toBe(true);
        // 5. is covered by drawing clock skews of up to one year above
      }),
      { numRuns: runs, seed: 20261228 },
    );
    console.log(JSON.stringify(counts));
  });
});
