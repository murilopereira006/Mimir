// Phase 0, test 6: hostile EPUB against each defence layer. The run without any layer is the control.

import { writeFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { launch, serve } from './browser.mjs';
import { hostileEpub } from './hostile.mjs';

const out = process.env.OUT ?? 'out';
await mkdir(out, { recursive: true });
let requests = [];
const canary = createServer((request, response) => {
  requests.push(request.url.slice(1));
  response.writeHead(200, { 'access-control-allow-origin': '*' }).end();
});
await new Promise((resolve) => canary.listen(0, '127.0.0.1', resolve));
const epub = `${out}/hostile.epub`;
writeFileSync(epub, hostileEpub(`http://127.0.0.1:${canary.address().port}`));

const CSP =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' blob:; img-src 'self' blob: data:; font-src 'self' blob: data:; media-src 'self' blob:; frame-src blob:; connect-src 'self' blob:; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const modes = { control: [null, false], cspOnly: [CSP, false], sanitizerOnly: [null, true], both: [CSP, true] };
const report = { environment: 'headless Chrome in a cloud development container', csp: CSP, modes: {} };
const browser = await launch();
report.browser = await browser.version();
for (const [mode, [csp, sanitize]] of Object.entries(modes)) {
  requests = [];
  const server = await serve({ 'hostile.epub': epub }, csp);
  const page = await browser.newPage();
  const navigations = [];
  page.on('framenavigated', (frame) => navigations.push(frame.url()));
  await page.goto(`${server.url}/page.html`);
  await page.waitForFunction('window.harness');
  await page.evaluate(() => localStorage.setItem('secret', 'token-123'));
  await page.evaluate(
    (s) =>
      harness.open('/hostile.epub', { flow: 'scrolled', margin: 8, gap: 5, mis: 720, fs: 16, lh: 1.4, ff: 'serif' }, s),
    sanitize,
  );
  await page.evaluate(() => harness.visit());
  const state = await page.evaluate(() => ({
    pwned: [...new Set(window.__pwned ?? [])],
    stolen: window.__stolen ?? null,
  }));
  report.modes[mode] = {
    scriptsThatRan: state.pwned.sort(),
    stolenStorage: state.stolen !== null,
    externalRequests: [...new Set(requests)].sort(),
    topNavigatedAway: !page.url().startsWith(server.url),
  };
  console.log(mode, JSON.stringify(report.modes[mode]));
  await page.close();
  server.close();
}
await browser.close();
canary.close();
await writeFile(`${out}/test6-security.json`, JSON.stringify(report, null, 1));
const clean = (m) => m.scriptsThatRan.length === 0 && !m.stolenStorage && !m.topNavigatedAway;
const ok =
  report.modes.control.scriptsThatRan.length > 0 &&
  clean(report.modes.cspOnly) &&
  clean(report.modes.sanitizerOnly) &&
  clean(report.modes.both) &&
  report.modes.both.externalRequests.length === 0;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
