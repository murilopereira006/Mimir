import type { Library, Progress } from '@mimir/database';
import { describe, expect, it, vi } from 'vitest';
import { ReadingSessionController } from '../src/reader/session.ts';

const text = 'palavra '.repeat(1000);
const map = {
  fileSha256: 'sha',
  textIndexVersion: 1,
  lang: 'pt',
  sections: [{ index: 0, href: 'um.xhtml', text, countsForProgress: true, sentences: [] }],
};
const start: Progress = {
  cycleId: 'c1',
  cfi: null,
  offset: 0,
  furthestOffset: 0,
  readRanges: [],
  percentage: 0,
  askedFinished: false,
};

/** A database that confirms a write only when told to: a slow disk. */
function slowLibrary() {
  const written: number[] = [];
  const unconfirmed: (() => void)[] = [];
  const library = {
    saveProgress: (p: Progress) => {
      written.push(p.offset);
      return new Promise<void>((resolve) => unconfirmed.push(resolve));
    },
    addSession: async () => {},
  } as unknown as Library;
  const confirm = async () => {
    unconfirmed.shift()?.();
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { library, written, confirm };
}

function open(library: Library) {
  const session = new ReadingSessionController(library, map, start, 'd1', () => {});
  const show = (offset: number) =>
    session.location({
      cfi: `cfi-${offset}`,
      range: [offset, offset + 100],
      section: 0,
      sectionStart: 0,
      href: 'um.xhtml',
      chapter: text,
      reflowed: false,
    });
  return { session, show };
}

describe('saving the reading position on a slow disk', () => {
  it('does not build a backlog: the newest position replaces the ones still waiting', async () => {
    const { library, written, confirm } = slowLibrary();
    const { show } = open(library);
    for (let page = 0; page < 8; page++) show(page * 100);
    await confirm();
    await confirm();
    expect(written).toEqual([0, 700]);
  });

  it('hands over the newest position at once when the book is closed or the app leaves', () => {
    const { library, written } = slowLibrary();
    const { session, show } = open(library);
    for (let page = 0; page < 8; page++) show(page * 100);
    session.pause();
    // Nothing was confirmed yet, and the last page is already on its way to the database.
    expect(written).toEqual([0, 700]);
  });

  it('keeps saving after a write fails', async () => {
    // The failure is meant; its report would read as a real one in the log.
    const reported = vi.spyOn(console, 'error').mockImplementation(() => {});
    const written: number[] = [];
    const library = {
      saveProgress: async (p: Progress) => {
        written.push(p.offset);
        throw new Error('disk full');
      },
    } as unknown as Library;
    const { show } = open(library);
    show(0);
    await new Promise((resolve) => setTimeout(resolve));
    show(100);
    expect(written).toEqual([0, 100]);
    expect(reported).toHaveBeenCalledWith('Progress was not saved', expect.any(Error));
    reported.mockRestore();
  });
});
