import { copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

await mkdir('dist', { recursive: true });
await build({
  entryPoints: { reader: 'web/reader.ts', offline: 'web/offline.ts', 'db-worker': 'web/db-worker.ts' },
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: 'dist',
  logLevel: 'warning',
  // PDF support is out of scope for v1: replace the PDF module with a stub.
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
await copyFile('node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm', 'dist/sqlite3.wasm');
