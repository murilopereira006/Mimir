import { copyFile, cp, mkdir, readdir } from 'node:fs/promises';
import { build } from 'esbuild';

await mkdir('www/audio', { recursive: true });
await build({
  entryPoints: { app: 'src/app.ts', audio: 'src/audio.ts' },
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: 'www',
  logLevel: 'warning',
  nodePaths: ['node_modules'],
  plugins: [
    {
      name: 'no-pdf',
      setup(b) {
        b.onResolve({ filter: /\/pdf\.js$/ }, () => ({ path: 'pdf', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: 'export const makePDF = () => { throw new Error("PDF not supported"); };',
        }));
      },
    },
  ],
});
await cp('pages', 'www', { recursive: true });
// Narration audio is not versioned: drop capitulo-20min-dora.m4a into ./audio.
for (const name of await readdir('audio').catch(() => [])) {
  if (name.endsWith('.m4a')) await copyFile(`audio/${name}`, `www/audio/${name}`);
}
