// Shared helpers: a static server and a headless Chrome.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';

const TYPES = { js: 'text/javascript', html: 'text/html', wasm: 'application/wasm' };

export async function serve(files, csp) {
  const server = createServer(async (request, response) => {
    const name = new URL(request.url, 'http://x').pathname.slice(1);
    const meta = csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}">` : '';
    try {
      let body;
      if (name === '' || name === 'page.html') {
        body = `<!doctype html><meta charset="utf-8">${meta}<style>html,body{margin:0;height:100%}foliate-view{display:block;height:100vh;width:100vw}</style><body><script type="module" src="/reader.js"></script>`;
      } else if (name === 'offline.html') {
        body = '<!doctype html><meta charset="utf-8"><body><script type="module" src="/offline.js"></script>';
      } else if (files[name]) body = await readFile(files[name]);
      else if (/^[\w.-]+\.(js|wasm)$/.test(name)) body = await readFile(new URL(`../dist/${name}`, import.meta.url));
      else throw new Error('not found');
      response.setHeader(
        'content-type',
        TYPES[name.split('.').pop() || 'html'] ?? (name ? 'application/octet-stream' : 'text/html'),
      );
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

export const launch = (options = {}) =>
  puppeteer.launch({
    executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--no-proxy-server'],
    protocolTimeout: 900_000,
    ...options,
  });
