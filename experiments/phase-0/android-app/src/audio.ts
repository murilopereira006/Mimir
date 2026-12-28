/* Phase 0, test 2: background playback. About 66 minutes: the 22-minute chapter three times. Disposable. */
import { NativeAudio } from '@capgo/capacitor-native-audio';

const $ = (id: string) => document.getElementById(id)!;
const IDS = ['parte1', 'parte2', 'parte3'];
const log: string[] = [];
let current = IDS[0]!;
let playing = false;

const add = (message: string) => {
  log.push(`${new Date().toISOString()} ${message}`);
  console.log(`AUDIO ${message}`);
  $('log').textContent = log.slice(-60).join('\n');
};
const position = async () => (await NativeAudio.getPlaybackState()).currentTime ?? 0;
const attempt = (work: () => Promise<unknown>) => async () => {
  try {
    await work();
  } catch (error) {
    add(`erro: ${error instanceof Error ? error.message : String(error)}`);
  }
};

void NativeAudio.addListener('playbackState', (e) => {
  playing = !!e.isPlaying;
  add(`estado ${e.state} (${e.reason}) em ${(e.currentTime ?? 0).toFixed(2)}s`);
});
void NativeAudio.addListener('queueChange', (e) => {
  current = e.assetId ?? current;
  add(`faixa ${e.index + 1}: ${e.reason}`);
});

$('start').onclick = attempt(async () => {
  await NativeAudio.configure({
    backgroundPlayback: true,
    showNotification: true,
    focus: true,
    progressInterval: 1,
    seekBackwardSeconds: 15,
    seekForwardSeconds: 15,
  });
  add('início');
  await NativeAudio.setQueue({
    autoPlay: true,
    items: IDS.map((assetId, i) => ({
      assetId,
      assetPath: 'audio/capitulo-20min-dora.m4a',
      notificationMetadata: { title: `Capítulo, parte ${i + 1}`, artist: 'Mimir', album: 'Teste de áudio' },
    })),
  });
});
$('toggle').onclick = attempt(() =>
  playing ? NativeAudio.pause({ assetId: current }) : NativeAudio.resume({ assetId: current }),
);
$('back').onclick = attempt(async () =>
  NativeAudio.setCurrentTime({ assetId: current, time: Math.max(0, (await position()) - 15) }),
);
$('forward').onclick = attempt(async () =>
  NativeAudio.setCurrentTime({ assetId: current, time: (await position()) + 15 }),
);
$('rate').onclick = attempt(async () => {
  await NativeAudio.setRate({ assetId: current, rate: 1.5 });
  add('velocidade 1,5x');
});
$('note').onclick = attempt(async () => add(`posição informada: ${(await position()).toFixed(2)}s`));
$('copy').onclick = attempt(() => navigator.clipboard.writeText(log.join('\n')));
document.addEventListener('visibilitychange', () => add(document.hidden ? 'tela oculta' : 'tela visível'));
