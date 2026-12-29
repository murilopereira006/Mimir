/**
 * The five properties of SYNC_PROTOCOL 10 over random histories of two devices. `SEQUENCES=10000`
 * runs the acceptance length (ROADMAP, phase 3).
 */
import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import type { Operation, Transport } from '../src/protocol.ts';
import { BOOK, type Device, device, quote, Server, state } from './devices.ts';

const RUNS = Number(process.env.SEQUENCES ?? 60);
const YEAR = 365 * 86_400_000;

type Kind = 'create' | 'comment' | 'edit' | 'tags' | 'trash' | 'restore' | 'purge' | 'sync' | 'lost';
const step = fc.record({
  who: fc.nat(1),
  kind: fc.constantFrom<Kind>(
    'create',
    'comment',
    'comment',
    'edit',
    'tags',
    'trash',
    'restore',
    'purge',
    'sync',
    'sync',
    'lost',
  ),
  target: fc.nat(3),
  choice: fc.nat(3),
});
type Step = typeof step extends fc.Arbitrary<infer S> ? S : never;

/** The server applies the batch and the answer never arrives. */
const losing = (transport: Transport): Transport => ({
  pull: transport.pull,
  push: async (operations) => {
    await transport.push(operations);
    throw new Error('connection lost');
  },
});

async function run(skews: [number, number], steps: Step[]) {
  const server = new Server();
  let clock = Date.parse('2026-06-01');
  const now = (skew: number) => () => ++clock + skew;
  const devices = [await device('phone', server, now(skews[0])), await device('tablet', server, now(skews[1]))];
  const sent: [string, Operation[]][] = [];
  for (const d of devices) {
    const real = d.transport;
    d.transport = {
      pull: real.pull,
      push: (operations) => {
        sent.push([d.name, structuredClone(operations) as Operation[]]);
        return real.push(operations);
      },
    };
  }
  const sync = (d: Device) => d.client.sync(d.transport);

  const [phone, tablet] = devices as [Device, Device];
  const { fileId } = await phone.library.add(BOOK);
  await sync(phone);
  await sync(tablet);
  const book = await phone.library.get(fileId);
  if (!book) throw new Error('no book');

  const typed = new Set<string>();
  const destroyedOnPurpose = new Set<string>();
  const trashed = new Set<string>();
  const restored = new Set<string>();
  let text = 0;

  for (const { who, kind, target, choice } of steps) {
    const d = devices[who] as Device;
    if (kind === 'sync') {
      await sync(d);
      continue;
    }
    if (kind === 'lost') {
      await d.client.push(losing(d.transport)).catch((error: Error) => expect(error.message).toBe('connection lost'));
      continue;
    }
    if (kind === 'create') {
      await d.notebook.create({
        editionId: book.editionId,
        fileId,
        kind: choice % 2 ? 'postit' : 'pencil',
        quote: quote(),
        cfi: null,
        textIndexVersion: 1,
        categoryId: 'retomar',
      });
      continue;
    }
    const live = await d.notebook.list();
    const trash = await d.notebook.list({ trashed: true });
    const from = kind === 'restore' || kind === 'purge' ? trash : live;
    const mark = from[target % Math.max(1, from.length)];
    if (!mark) continue;
    if (kind === 'comment') {
      const body = `texto ${++text}`;
      typed.add(body);
      await d.notebook.setComment(mark.id, body);
    } else if (kind === 'edit' && mark.postit) {
      await d.notebook.updatePostIt(
        mark.id,
        choice % 2 ? { title: `título ${choice}` } : { state: choice ? 'resolved' : 'pending' },
      );
    } else if (kind === 'tags') await d.notebook.setTags(mark.id, ['a', 'b', 'c'].slice(0, choice));
    else if (kind === 'trash') {
      trashed.add(mark.id);
      await d.notebook.remove(mark.id);
    } else if (kind === 'restore') {
      restored.add(mark.id);
      await d.notebook.restore(mark.id);
    } else if (kind === 'purge') {
      // The user saw these and chose to delete them.
      for (const r of await d.notebook.revisions(mark.id)) destroyedOnPurpose.add(r.body);
      await d.notebook.purge([mark.id]);
    }
  }

  for (let round = 0; round < 3; round++) for (const d of devices) await sync(d);

  // 1. Same state after exchanging everything.
  const agreed = await state(phone);
  expect(await state(tablet)).toBe(agreed);
  for (const d of devices) expect((await d.client.status()).pending).toBe(0);

  // 2. Sending any of it again changes nothing.
  for (const [name, operations] of [...sent]) await server.transport(name).push(operations);
  for (const d of devices) await sync(d);
  expect(await state(phone)).toBe(agreed);

  // 3. No typed text ceases to exist, except what the user deleted for good.
  const kept = new Set<string>();
  for (const d of devices) {
    for (const row of await d.db.query('SELECT body FROM annotation_revisions')) kept.add(String(row.body));
    for (const r of await d.client.recovered()) kept.add(r.body);
  }
  expect([...typed].filter((body) => !kept.has(body) && !destroyedOnPurpose.has(body))).toEqual([]);

  // 4. A removed mark does not come back by itself.
  const alive = (await phone.notebook.list()).map((m) => m.id);
  expect(alive.filter((id) => trashed.has(id) && !restored.has(id))).toEqual([]);
  // SQLite memory is outside the JavaScript heap: thousands of open databases exhaust the machine.
  for (const d of devices) d.db.close();
}

// 5. Device clocks wrong by up to a year are part of every history.
const skew = fc.oneof(fc.constant(0), fc.integer({ min: -YEAR, max: YEAR }));

it(`keeps the five properties of the protocol in ${RUNS} histories`, { timeout: 3_600_000 }, async () => {
  await fc.assert(fc.asyncProperty(fc.tuple(skew, skew), fc.array(step, { minLength: 4, maxLength: 30 }), run), {
    numRuns: RUNS,
  });
});
