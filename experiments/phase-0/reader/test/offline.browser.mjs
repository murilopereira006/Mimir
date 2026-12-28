// Phase 0, test 5 (web part): kill the whole browser while it is writing, reopen offline, compare.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, serve } from './browser.mjs';

const out = process.env.OUT ?? 'out';
const rounds = Number(process.env.ROUNDS ?? 30);
await mkdir(out, { recursive: true });
const server = await serve({});
const profile = await mkdtemp(join(tmpdir(), 'mimir-offline-'));
const confirmed = new Set();

const start = async () => {
  const browser = await launch({ userDataDir: profile });
  const page = await browser.newPage();
  await page.exposeFunction('confirmed', (id) => confirmed.add(id));
  await page.goto(`${server.url}/offline.html`);
  await page.waitForFunction('window.db');
  const info = await page.evaluate(() => db.call('open'));
  return { browser, page, info };
};

const report = { environment: 'headless Chrome in a cloud development container', rounds, failures: [] };
for (let round = 0; round < rounds; round++) {
  const { browser, page, info } = await start();
  report.sqlite = info.sqlite;
  report.browser = await browser.version();
  const state = await page.evaluate(() => db.call('dump'));
  const lost = [...confirmed].filter((id) => !state.ids.includes(id));
  if (lost.length || state.integrity !== 'ok' || state.orphans !== 0) {
    report.failures.push({ round, lost, integrity: state.integrity, orphans: state.orphans });
  }
  await page.evaluate((p) => void db.writeForever(p), `r${round}`);
  await new Promise((resolve) => setTimeout(resolve, 150 + Math.random() * 500));
  const child = browser.process();
  const exited = new Promise((resolve) => child.once('exit', resolve));
  // Kills this test's own browser process group, renderer and storage service included.
  process.kill(-child.pid, 'SIGKILL');
  await exited;
}

const { browser, page } = await start();
const final = await page.evaluate(() => db.call('dump'));
report.confirmedMarks = confirmed.size;
report.storedMarks = final.ids.length;
report.lostConfirmed = [...confirmed].filter((id) => !final.ids.includes(id)).length;
report.integrity = final.integrity;
report.orphans = final.orphans;

// Full storage: the write must fail loudly and keep what was already there.
const session = await page.createCDPSession();
await session.send('Storage.overrideQuotaForOrigin', { origin: server.url, quotaSize: 8 * 2 ** 20 });
const failure = await page.evaluate(() => db.call('fill', { size: 2 ** 20 }).then(String, (e) => e.message));
const after = await page.evaluate(() => db.call('dump'));
report.quota = {
  error: failure.slice(0, 200),
  integrity: after.integrity,
  marksKept: after.ids.length === final.ids.length,
};
await browser.close();
server.close();
await rm(profile, { recursive: true, force: true });
await writeFile(`${out}/test5-offline-web.json`, JSON.stringify(report, null, 1));
console.log(report);
process.exit(report.failures.length === 0 && report.lostConfirmed === 0 && report.integrity === 'ok' ? 0 : 1);
