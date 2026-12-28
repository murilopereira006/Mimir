// Phase 0, test 1. Usage: EPUBS="a.epub,b.epub,c.epub" npm run test:anchors

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { launch, serve } from './browser.mjs';

const books = process.env.EPUBS.split(',');
const out = process.env.OUT ?? 'out';
await mkdir(out, { recursive: true });

// Altered copies, as a new edition or a narrated EPUB would produce them.
const alter = (source, kind, target) => {
  const entries = unzipSync(new Uint8Array(readFileSync(source)));
  let n = 0;
  for (const name of Object.keys(entries)) {
    if (!/\.x?html?$/i.test(name)) continue;
    let text = strFromU8(entries[name]);
    text =
      kind === 'paragraph'
        ? text.replace(/(<body[^>]*>)/, '$1<p>Nota nova da editora nesta edição.</p>')
        : text.replace(/>([^<]{20,}?[.!?…])/g, (_, sentence) => `><span id="s${n++}">${sentence}</span>`);
    entries[name] = strToU8(text);
  }
  writeFileSync(target, zipSync(entries, { level: 1 }));
};

const files = {};
books.forEach((path, i) => {
  files[`book${i}.epub`] = path;
  for (const kind of ['paragraph', 'span']) {
    alter(path, kind, `${out}/book${i}-${kind}.epub`);
    files[`book${i}-${kind}.epub`] = `${out}/book${i}-${kind}.epub`;
  }
});

const base = { w: 412, h: 915, fs: 16, lh: 1.4, margin: 24, gap: 5, mis: 720, flow: 'paginated', ff: 'serif' };
const configs = {
  phone: base,
  largeFont: { ...base, fs: 28 },
  wideMargins: { ...base, margin: 96, gap: 14 },
  narrowMargins: { ...base, margin: 4, gap: 1 },
  darkTheme: { ...base, theme: 'dark' },
  phoneLandscape: { ...base, w: 915, h: 412, fs: 18 },
  tabletPortrait: { ...base, w: 800, h: 1280, fs: 20, margin: 48, ff: 'sans-serif' },
  tabletTwoColumns: { ...base, w: 1280, h: 800, fs: 18, margin: 48, mis: 560 },
  scrolled: { ...base, flow: 'scrolled', fs: 20 },
};
// 200 marks over the books, at least 30 across paragraphs.
const perBook = books.map((_, i) => Math.floor(200 / books.length) + (i < 200 % books.length ? 1 : 0));

const server = await serve(files);
const browser = await launch();
const open = async (book, config) => {
  const page = await browser.newPage();
  await page.setViewport({ width: config.w, height: config.h });
  await page.goto(`${server.url}/page.html`);
  await page.waitForFunction('window.harness');
  const started = Date.now();
  await page.evaluate((u, c) => harness.open(u, c, true), `/${book}`, config);
  return { page, openMs: Date.now() - started };
};

const report = {
  environment: 'headless Chrome in a cloud development container',
  browser: await browser.version(),
  books: [],
};
for (let i = 0; i < books.length; i++) {
  const first = await open(`book${i}.epub`, base);
  const marks = await first.page.evaluate((n, m) => harness.mark(n, m), perBook[i], 12);
  const located = await first.page.evaluate((m) => harness.offsets(m), marks);
  await first.page.close();
  // The export is only the marks; every check below starts from a fresh page, as on a second device.
  writeFileSync(`${out}/marks-book${i}.json`, JSON.stringify(marks));
  const entry = {
    book: i,
    bytes: readFileSync(books[i]).length,
    marks: marks.length,
    crossParagraph: marks.filter((m) => m.multi).length,
    openMs: first.openMs,
    layouts: {},
    altered: {},
  };
  for (const [name, config] of Object.entries(configs)) {
    const { page } = await open(`book${i}.epub`, config);
    const results = await page.evaluate(
      (m) => harness.check(m),
      JSON.parse(readFileSync(`${out}/marks-book${i}.json`, 'utf8')),
    );
    entry.layouts[name] = {
      sameText: results.filter((r) => r.same).length,
      visible: results.filter((r) => r.visible).length,
    };
    await page.close();
  }
  for (const kind of ['paragraph', 'span']) {
    const { page } = await open(`book${i}-${kind}.epub`, base);
    entry.altered[kind] = await page.evaluate((t, m) => harness.recoverAll(t, m), located.texts, located.marks);
    await page.close();
  }
  report.books.push(entry);
  console.log(JSON.stringify(entry));
}
await browser.close();
server.close();
await writeFile(`${out}/test1-anchors.json`, JSON.stringify(report, null, 1));
execFileSync('rm', [
  '-f',
  ...books.flatMap((_, i) => [
    `${out}/book${i}-paragraph.epub`,
    `${out}/book${i}-span.epub`,
    `${out}/marks-book${i}.json`,
  ]),
]);
