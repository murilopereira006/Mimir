// Loads the built app in Chrome with a fake native bridge. Proves the screen logic only, not Android.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import puppeteer from '../../reader/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const server = createServer(async (req, res) => {
  const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
  try {
    const body = await readFile(new URL(`../www/${name}`, import.meta.url));
    res.setHeader('content-type', name.endsWith('.js') ? 'text/javascript' : 'text/html');
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--no-proxy-server'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && errors.push(m.text().slice(0, 200)));
await page.evaluateOnNewDocument(() => {
  window.androidBridge = { postMessage() {} };
  const marks = [];
  window.saved = marks;
  window.Capacitor = {
    PluginHeaders: [
      {
        name: 'Phase0Sqlite',
        methods: [
          { name: 'run', rtype: 'promise' },
          { name: 'query', rtype: 'promise' },
        ],
      },
    ],
    nativePromise: async (_plugin, method, { statements, sql, args }) => {
      if (method === 'run') {
        for (const s of statements) {
          if (s.sql.startsWith('INSERT INTO annotation')) {
            const [id, book, kind, category, section, cfi, exact] = s.args;
            marks.push({ id, book, kind, category, section, cfi, exact });
          }
        }
        return {};
      }
      if (sql.startsWith('PRAGMA')) return { rows: [{ integrity_check: 'ok' }] };
      if (sql.startsWith('SELECT *')) return { rows: marks.filter((m) => m.book === args[0]) };
      return { rows: [{ marks: String(marks.length), orphans: '0', version: 'fake' }] };
    },
  };
});
await page.setViewport({ width: 412, height: 915 });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await (await page.$('#file')).uploadFile(process.env.EPUB);
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Livro aberto'));
const select = () =>
  page.evaluate(async () => {
    const view = document.querySelector('foliate-view');
    for (let i = 0; i < 40; i++) {
      const { doc } = view.renderer.getContents()[0];
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && node.data.trim().length <= 30) node = walker.nextNode();
      if (node) {
        const range = doc.createRange();
        range.setStart(node, 0);
        range.setEnd(node, 20);
        doc.getSelection().removeAllRanges();
        doc.getSelection().addRange(range);
        return true;
      }
      await view.renderer.next();
    }
    return false;
  });
const results = {};
for (const [name, button] of [
  ['pencil', '#pencil'],
  ['postit', '#postit'],
]) {
  await select();
  await page.waitForSelector('#bar:not([hidden])');
  await page.click(button);
  await page.waitForFunction(() => document.getElementById('bar').hidden);
  results[name] = 'one tap';
}
await select();
await page.waitForSelector('#bar:not([hidden])');
await page.click('#more');
await page.click('#categories button');
await page.waitForFunction(() => document.getElementById('bar').hidden);
results.category = 'two taps';
await page.click('#verify');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('marcas'));
results.status = await page.$eval('#status', (e) => e.textContent);
results.saved = await page.evaluate(() => window.saved.map((m) => `${m.kind}:${m.category}`));
results.errors = errors;
console.log(JSON.stringify(results));
await browser.close();
server.close();
