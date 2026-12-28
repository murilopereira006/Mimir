// Regression: opening a second book must not leave a ResizeObserver loop behind (found on a Galaxy S8).

import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { launch, serve } from './browser.mjs';

const paragraphs = Array.from({ length: 60 }, (_, i) => `<p>Parágrafo sintético ${i} do livro de teste.</p>`).join('');
const xhtml = (body) =>
  `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>t</title></head><body>${body}</body></html>`;
const epub = zipSync({
  mimetype: [strToU8('application/epub+zip'), { level: 0 }],
  'META-INF/container.xml': strToU8(
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="p.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  ),
  'p.opf': strToU8(
    '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">reopen</dc:identifier><dc:title>reopen</dc:title><dc:language>pt</dc:language></metadata><manifest><item id="c" href="c.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c"/></spine></package>',
  ),
  'c.xhtml': strToU8(xhtml(paragraphs)),
});
const file = join(await mkdtemp(join(tmpdir(), 'mimir-reopen-')), 'book.epub');
await writeFile(file, epub);

const server = await serve({ 'book.epub': file });
const browser = await launch();
const config = { flow: 'paginated', margin: 8, gap: 5, mis: 720, fs: 16, lh: 1.4, ff: 'serif' };

/** Opens the book, discards the view, opens it again and counts window errors for one second. */
async function errorsAfterReopen(release) {
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height: 640 });
  await page.goto(`${server.url}/page.html`);
  await page.waitForFunction('window.harness');
  const open = () =>
    page.evaluate(async (c) => {
      await harness.open('/book.epub', c, false);
      await document.querySelector('foliate-view').renderer.next();
    }, config);
  await open();
  await page.evaluate((r) => harness.discard(r), release);
  await open();
  const errors = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let count = 0;
        addEventListener('error', () => count++);
        setTimeout(() => resolve(count), 1000);
      }),
  );
  await page.close();
  return errors;
}

const removedOnly = await errorsAfterReopen(false);
const disposed = await errorsAfterReopen(true);
await browser.close();
server.close();
console.log(JSON.stringify({ errorsPerSecond: { removedOnly, disposed } }));
const ok = removedOnly > 10 && disposed === 0;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
