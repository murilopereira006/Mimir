import { describe, expect, it } from 'vitest';
import { normalizeAddress } from '../src/http.ts';
import { BOOK, type Device, device, quote, Server, state } from './devices.ts';

/** Two devices that already share a book. */
async function pair(now?: () => number) {
  const server = new Server();
  const phone = await device('phone', server, now);
  const tablet = await device('tablet', server, now);
  const { fileId } = await phone.library.add(BOOK);
  await phone.sync();
  await tablet.sync();
  const book = await phone.library.get(fileId);
  if (!book) throw new Error('no book');
  const mark = (d: Device, kind: 'pencil' | 'postit' = 'pencil', exact?: string) =>
    d.notebook.create({
      editionId: book.editionId,
      fileId,
      kind,
      quote: quote(exact),
      cfi: null,
      textIndexVersion: 1,
      categoryId: 'retomar',
    });
  return { server, phone, tablet, book, fileId, mark };
}

const converge = async (...devices: Device[]) => {
  for (let round = 0; round < 2; round++) for (const d of devices) await d.sync();
};
const one = async (d: Device, id: string) => {
  const found = await d.notebook.get(id);
  if (!found) throw new Error(`no annotation on ${d.name}`);
  return found;
};

describe('synchronization between two devices', () => {
  it('gets a mark back whole when the refused deletion was answered into a lost connection', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await converge(phone, tablet);
    await tablet.notebook.setComment(id, 'escrito sem o outro ver');
    await tablet.sync();
    await phone.notebook.remove(id);
    await phone.notebook.purge([id]);
    // The server applies the batch; the answer never arrives.
    const lost = {
      pull: phone.transport.pull,
      push: async (operations: Parameters<typeof phone.transport.push>[0]) => {
        await phone.transport.push(operations);
        throw new Error('connection lost');
      },
    };
    await expect(phone.client.push(lost)).rejects.toThrow('connection lost');
    await converge(phone, tablet);
    expect((await one(phone, id)).anchor.exact).toBe(quote().exact);
    expect(await state(phone)).toBe(await state(tablet));
  });

  it('carries a mark made offline, with its post-it, tags and person', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone, 'postit');
    const person = await phone.notebook.saveNamed('people', { name: 'Bia' });
    await phone.notebook.updatePostIt(id, { personId: person, title: 'Perguntar' });
    await phone.notebook.setTags(id, ['Ética']);
    await converge(phone, tablet);
    const seen = await one(tablet, id);
    expect(seen.postit).toMatchObject({ title: 'Perguntar', personId: person });
    expect(seen.tags).toEqual(['Ética']);
    expect(await state(tablet)).toBe(await state(phone));
    expect((await phone.client.status()).pending).toBe(0);
  });

  it('treats the same file imported on both as one book', async () => {
    const server = new Server();
    const phone = await device('phone', server);
    const tablet = await device('tablet', server);
    await phone.library.add(BOOK);
    await tablet.library.add(BOOK);
    await converge(phone, tablet);
    expect(await phone.library.list()).toHaveLength(1);
    expect(await state(tablet)).toBe(await state(phone));
  });

  it('keeps both comments when written at the same time, until the user chooses', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await converge(phone, tablet);
    await phone.notebook.setComment(id, 'no celular');
    await tablet.notebook.setComment(id, 'no tablet');
    await converge(phone, tablet);
    for (const d of [phone, tablet]) {
      const seen = await one(d, id);
      expect([seen.comment, ...seen.conflicts.map((c) => c.body)].sort()).toEqual(['no celular', 'no tablet']);
      expect((await d.client.status()).conflicts).toBe(1);
    }
    await phone.notebook.resolveConflicts(id, 'os dois juntos');
    await converge(phone, tablet);
    expect(await one(tablet, id)).toMatchObject({ comment: 'os dois juntos', conflicts: [] });
    expect((await tablet.notebook.revisions(id)).map((r) => r.body)).toContain('no tablet');
  });

  it('follows a chain of offline edits without calling it a conflict', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await phone.notebook.setComment(id, 'um');
    await converge(phone, tablet);
    await tablet.notebook.setComment(id, 'dois');
    await tablet.notebook.setComment(id, 'três');
    await converge(tablet, phone);
    expect(await one(phone, id)).toMatchObject({ comment: 'três', conflicts: [] });
  });

  it('keeps fields edited in parallel, and the latest write of the same field', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone, 'postit');
    await converge(phone, tablet);
    await phone.notebook.updatePostIt(id, { title: 'título' });
    await phone.notebook.updatePostIt(id, { categoryId: 'ideia' });
    await tablet.notebook.updatePostIt(id, { state: 'resolved' });
    await tablet.notebook.updatePostIt(id, { categoryId: 'pesquisar' });
    await converge(phone, tablet);
    expect((await one(phone, id)).postit).toMatchObject({
      title: 'título',
      state: 'resolved',
      categoryId: 'pesquisar',
    });
    expect(await state(tablet)).toBe(await state(phone));
  });

  it('does not bring back a mark deleted for good, and keeps the text written meanwhile', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await converge(phone, tablet);
    await phone.notebook.remove(id);
    await phone.notebook.purge([id]);
    await tablet.notebook.setComment(id, 'escrito sem rede');
    await converge(phone, tablet);
    expect(await tablet.notebook.get(id)).toBeNull();
    expect(await phone.notebook.get(id)).toBeNull();
    expect((await tablet.client.recovered()).map((r) => r.body)).toEqual(['escrito sem rede']);
  });

  it('removes a tag on the other device and lets it be added again', async () => {
    const { phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await phone.notebook.setTags(id, ['a', 'b']);
    await converge(phone, tablet);
    await tablet.notebook.setTags(id, ['b']);
    await converge(tablet, phone);
    expect((await one(phone, id)).tags).toEqual(['b']);
    await phone.notebook.setTags(id, ['a', 'b']);
    await converge(phone, tablet);
    expect((await one(tablet, id)).tags).toEqual(['a', 'b']);
  });

  it('joins what was read on each device', async () => {
    const { phone, tablet, fileId } = await pair();
    const read = async (d: Device, from: number, to: number) => {
      const progress = await d.library.progress(fileId);
      await d.library.saveProgress({
        ...progress,
        offset: from,
        furthestOffset: to,
        readRanges: [[from, to]],
        percentage: (to - from) / 10,
      });
    };
    await read(phone, 0, 100);
    await read(tablet, 500, 800);
    await converge(phone, tablet);
    for (const d of [phone, tablet]) {
      expect(await d.library.progress(fileId)).toMatchObject({
        readRanges: [
          [0, 100],
          [500, 800],
        ],
        percentage: 40,
        furthestOffset: 800,
      });
    }
  });

  it('corrects a clock that is a year ahead', async () => {
    const server = new Server();
    const phone = await device('phone', server, () => Date.now() + 365 * 86_400_000);
    const tablet = await device('tablet', server);
    await phone.library.add(BOOK);
    await phone.sync();
    await tablet.sync();
    expect(await tablet.library.list()).toHaveLength(1);
    expect((await phone.client.status()).pending).toBe(0);
  });

  it('gives the server back what it lost in a restore from an old backup', async () => {
    const { server, phone, tablet, mark } = await pair();
    const id = await mark(phone);
    await converge(phone, tablet);
    const restored = new Server();
    restored.store.epochValue = 'epoch-2';
    Object.assign(server, restored);
    const again = restored.transport('phone');
    await phone.client.sync(again);
    await tablet.client.sync(restored.transport('tablet'));
    expect((await one(tablet, id)).anchor.exact).toBe(quote().exact);
  });

  it('refuses columns and entities it does not know', async () => {
    const server = new Server();
    const forged = await server.service.push('user', 'phone', [
      {
        opId: '1',
        entity: 'preferences',
        key: '["a"]',
        baseRev: 0,
        row: {},
        changed: { '*': '000000000000001-phone' },
      },
      {
        opId: '2',
        entity: 'people',
        key: '["a"]',
        baseRev: 0,
        row: { id: 'a', password: 'x' },
        changed: { '*': '000000000000001-phone' },
      },
    ]);
    expect(forged.results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  });
});

describe('server address', () => {
  it('accepts HTTPS, assumes it, and allows plain HTTP only on this machine', () => {
    expect(normalizeAddress(' mimir.casa:8443/ ')).toBe('https://mimir.casa:8443');
    expect(normalizeAddress('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000');
    expect(normalizeAddress('http://192.168.0.10')).toBeNull();
    expect(normalizeAddress('não é endereço')).toBeNull();
  });
});
