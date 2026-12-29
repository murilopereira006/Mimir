/** Acceptance criteria of phase 1 on the built web app (ROADMAP 4). */
import { createServer } from 'node:http';
import { expect, type Page, test } from '@playwright/test';
import { epub, hostileBook, longBook } from './fixtures.ts';

const epubFile = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/epub+zip', buffer });

async function addBook(page: Page, buffer: Buffer, name = 'livro.epub') {
  await page.getByTestId('import-input').setInputFiles(epubFile(name, buffer));
}

async function openBook(page: Page, title: string) {
  await page.locator('.grid').getByRole('button', { name: title }).first().click();
  await expect(page.getByRole('button', { name: 'Próxima página' })).toBeVisible();
}

/** Text of the chapter on screen; the book is in a frame inside a closed shadow root. */
const heading = async (page: Page) => {
  const frame = page.frames().find((f) => f !== page.mainFrame());
  return frame
    ? frame
        .locator('h1')
        .innerText({ timeout: 2000 })
        .catch(() => '')
    : '';
};

const percent = (page: Page) => page.getByTestId('percent').innerText();

/** Stays on the page long enough to count, then turns it. */
async function turn(page: Page) {
  const notYet = page.getByRole('button', { name: 'Ainda não' });
  if (await notYet.isVisible()) await notYet.click();
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Próxima página' }).click();
  await page.waitForTimeout(150);
}

async function readUntil(page: Page, done: () => Promise<boolean>) {
  for (let i = 0; i < 150 && !(await done()); i++) await turn(page);
  expect(await done()).toBe(true);
}

/** A new device: the data of the origin is erased and the app starts again. */
async function clearDevice(page: Page) {
  const session = await page.context().newCDPSession(page);
  await page.goto('/mimir-mark.svg');
  await session.send('Storage.clearDataForOrigin', { origin: new URL(page.url()).origin, storageTypes: 'all' });
  await page.goto('/');
}

const tocJump = async (page: Page, chapter: string) => {
  await page.getByRole('button', { name: 'Sumário' }).click();
  await page.getByRole('button', { name: chapter, exact: true }).click();
  await expect.poll(() => heading(page)).toBe(chapter);
};

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
});

test('reads a whole book with the network off and keeps the progress', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await context.setOffline(true);
  await page.reload();
  await addBook(page, await longBook());
  await openBook(page, 'Livro de teste');
  await readUntil(page, async () => (await percent(page)) === '100% lido');
  // The app asks, and never marks the book finished by itself.
  await page.getByRole('button', { name: 'Ainda não' }).click();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await page.reload();
  await expect(page.locator('.grid')).toContainText('100% lido');
});

test('does not duplicate a file imported twice, and keeps progress after removal', async ({ page }) => {
  const book = await longBook();
  await addBook(page, book);
  await expect(page.locator('.grid li')).toHaveCount(1);
  await addBook(page, book, 'copia.epub');
  await expect(page.getByRole('dialog')).toContainText('Já estava na biblioteca');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.locator('.grid li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Opções de Livro de teste' }).click();
  await page.getByRole('button', { name: 'Remover da biblioteca' }).click();
  await expect(page.getByText('Sua biblioteca está vazia')).toBeVisible();
  await addBook(page, book);
  await expect(page.getByRole('dialog')).toContainText('Restaurado');
});

test('a trip to the end and back does not change the recorded progress', async ({ page }) => {
  await addBook(page, await longBook());
  await openBook(page, 'Livro de teste');
  await turn(page);
  await turn(page);
  const before = await percent(page);
  expect(before).not.toBe('0% lido');
  await tocJump(page, 'Capítulo 4');
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Voltar à posição anterior' }).click();
  await expect.poll(() => heading(page)).toBe('Capítulo 1');
  expect(await percent(page)).toBe(before);
});

test('shows the same percentage on two screen sizes at the same position', async ({ page }) => {
  const book = await longBook();
  const values: string[] = [];
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size);
    await addBook(page, book);
    await openBook(page, 'Livro de teste');
    await readUntil(page, async () => (await heading(page)) === 'Capítulo 3');
    values.push(await percent(page));
    await page.getByRole('button', { name: 'Voltar', exact: true }).click();
    // Removing and clearing the progress leaves a clean start for the second screen size.
    if (values.length === 1) await clearDevice(page);
  }
  expect(values[0]).toBe(values[1]);
});

test('finds text and jumps to it without counting it as read', async ({ page }) => {
  await addBook(page, await longBook());
  await openBook(page, 'Livro de teste');
  await page.getByRole('button', { name: 'Buscar no livro' }).click();
  await page.getByRole('searchbox').fill('GIRASSOL');
  await page.locator('.hits button').click();
  await expect.poll(() => heading(page)).toBe('Capítulo 4');
  expect(await percent(page)).toBe('0% lido');
});

test('keeps a hostile book contained', async ({ page }) => {
  const hits: string[] = [];
  const canary = createServer((request, response) => {
    hits.push(request.url ?? '');
    response.writeHead(200, { 'access-control-allow-origin': '*' }).end();
  });
  await new Promise<void>((resolve) => canary.listen(0, '127.0.0.1', resolve));
  try {
    const address = canary.address() as { port: number };
    await page.evaluate(() => localStorage.setItem('secret', 'do-app'));
    await addBook(page, await hostileBook(`http://127.0.0.1:${address.port}`));
    await openBook(page, 'Livro hostil');
    for (const name of ['um', 'dois', 'três', 'quatro', 'cinco', 'seis']) {
      await tocJump(page, name);
      const frame = page.frames().find((f) => f !== page.mainFrame());
      for (const text of ['atalho', 'desenho']) {
        const link = frame?.getByText(text, { exact: true });
        if (link && (await link.count())) await link.click({ force: true }).catch(() => {});
      }
      await page.waitForTimeout(500);
      // A link may have opened the confirmation; nothing is opened without it.
      if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    }
    expect(hits).toEqual([]);
    expect(await page.evaluate(() => (window as { __pwned?: unknown }).__pwned)).toBeUndefined();
    expect(await page.evaluate(() => (window as { __stolen?: unknown }).__stolen)).toBeUndefined();
  } finally {
    canary.close();
  }
});

test('refuses files that are not safe or not EPUB', async ({ page }) => {
  const drm = await epub('Protegido', [{ title: 'um', body: '<p>x</p>' }], {
    'META-INF/encryption.xml':
      '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/></EncryptedData></encryption>',
  });
  const traversal = await epub('Fuga', [{ title: 'um', body: '<p>x</p>' }], { '../../fora.txt': 'x' });
  const bomb = await epub('Bomba', [{ title: 'um', body: `<p>${'a'.repeat(5 * 2 ** 20)}</p>` }]);
  await page
    .getByTestId('import-input')
    .setInputFiles([
      epubFile('drm.epub', drm),
      epubFile('fuga.epub', traversal),
      epubFile('bomba.epub', bomb),
      epubFile('texto.epub', Buffer.from('nada')),
    ]);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('DRM');
  await expect(dialog.getByText('O arquivo foi recusado por segurança.')).toHaveCount(2);
  await expect(dialog).toContainText('Não é um arquivo EPUB.');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText('Sua biblioteca está vazia')).toBeVisible();
});

test('lets only one tab write at a time', async ({ page, context }) => {
  await expect(page.getByText('Sua biblioteca está vazia')).toBeVisible();
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText('já está aberto em outra aba')).toBeVisible();
  await second.getByRole('button', { name: 'Usar aqui' }).click();
  await expect(second.getByText('Sua biblioteca está vazia')).toBeVisible();
  await expect(page.getByText('já está aberto em outra aba')).toBeVisible();
});
