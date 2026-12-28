// Passive logger for test 2: reads media session, battery and the app's AUDIO log over adb. It never controls playback.
// Usage: node tools/audio-log.mjs [out/audio-log.jsonl] [--seconds=N]. Stop with Ctrl+C.
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const APP = 'dev.mimir.phase0';
const INTERVAL_MS = 5000;
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) ?? 'out/audio-log.jsonl';
const seconds = Number(args.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? Number.POSITIVE_INFINITY);
const shell = (...command) => execFileSync('adb', ['shell', ...command], { encoding: 'utf8' });
const write = (type, data) =>
  appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), type, ...data })}\n`);

/** The app's playback state. Only its own block of the dump is read, so other apps' sessions are not recorded. */
function mediaSession() {
  const lines = shell('dumpsys', 'media_session').split('\n');
  const start = lines.findIndex((line) => line.trim() === `package=${APP}`);
  if (start < 0) return null;
  const next = lines.findIndex((line, i) => i > start && line.trim().startsWith('package='));
  const block = lines.slice(start, next < 0 ? undefined : next);
  const raw = block.find((line) => line.includes('PlaybackState {'))?.trim() ?? null;
  const match = raw?.match(/state=(\d+), position=(-?\d+),.*?speed=([\d.]+), updated=(\d+)/);
  if (!match) return { raw };
  const [, state, position, speed, updated] = match.map(Number);
  const uptimeMs = Number(shell('cat', '/proc/uptime').split(' ')[0]) * 1000;
  // State 3 is "playing": the reported position is as old as `updated`, so advance it to now.
  const positionNowMs = state === 3 ? Math.round(position + (uptimeMs - updated) * speed) : position;
  return { state, positionMs: position, positionNowMs, speed, raw };
}

function battery() {
  const dump = shell('dumpsys', 'battery');
  return {
    level: Number(dump.match(/level: (\d+)/)?.[1]),
    powered: /powered: true/.test(dump),
    lowPowerMode: shell('settings', 'get', 'global', 'low_power').trim() === '1',
  };
}

mkdirSync(dirname(file), { recursive: true });
// -T 1 starts at the newest line, without clearing the phone's log buffer.
const logcat = spawn('adb', ['logcat', '-T', '1', '-v', 'epoch', 'Capacitor/Console:I', '*:S']);
let pending = '';
logcat.stdout.on('data', (chunk) => {
  const lines = (pending + chunk).split('\n');
  pending = lines.pop();
  for (const line of lines) {
    const message = line.match(/Msg: (AUDIO .*)$/)?.[1];
    if (message) write('app', { deviceTime: Number(line.trim().split(/\s+/)[0]), message });
  }
});

let samples = 0;
const sample = () => {
  try {
    write('sample', { battery: battery(), session: mediaSession() });
    samples++;
  } catch (error) {
    // A pulled cable must not end a 60-minute run.
    write('error', { message: error instanceof Error ? error.message : String(error) });
  }
};
const stop = () => {
  logcat.kill();
  console.log(`${samples} samples written to ${file}`);
  process.exit(0);
};
process.on('SIGINT', stop);
sample();
setInterval(sample, INTERVAL_MS);
if (Number.isFinite(seconds)) setTimeout(stop, seconds * 1000);
