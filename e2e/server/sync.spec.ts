/**
 * Against a real Mimir-server (see playwright.server.config.ts). Two browser contexts are the phone and
 * the tablet of one account, or two people.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { epub } from '../fixtures.ts';

const PASSWORD = `test-${Date.now()}-password`;
const PROJECT = process.env.COMPOSE_PROJECT_NAME ?? 'mimir-validate';
const SERVER = process.env.MIMIR_SERVER_DIR ?? '../Mimir-server';
const URL = process.env.MIMIR_URL ?? 'http://127.0.0.1:3999';

const compose = (args: string[], input?: string) =>
  execFileSync(
    'docker',
    ['compose', '-p', PROJECT, '-f', `${SERVER}/infrastructure/docker/compose.yaml`]
      .concat(
        (process.env.COMPOSE_OVERRIDE ?? '')
          .split(' ')
          .filter(Boolean)
          .flatMap((f) => ['-f', `${SERVER}/infrastructure/docker/${f}`]),
      )
      .concat(args),
    { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  );

const cli = (args: string[], input?: string) => compose(['exec', '-T', 'api', 'bun', 'src/cli.ts', ...args], input);
const createUser = (name: string) => cli(['create-user', name], `${PASSWORD}\n`);

const SENTENCES = [
  'O vizinho pretendia erguer outra cerca antes das chuvas.',
  'Ninguém falava sobre a seca, mas todos olhavam o céu.',
  'Meu pai voltou tarde e não quis comer nada naquela noite.',
];
const book = () => epub('Cercas', [{ title: 'Capítulo 1', body: SENTENCES.map((s) => `<p>${s}</p>`).join('') }]);

const goTo = (page: Page, screen: string) => page.getByRole('navigation').getByRole('link', { name: screen }).click();

async function device(browser: Browser, user: string, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Adicionar servidor' }).click();
  await page.getByLabel('Usuário').fill(user);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByLabel('Nome deste aparelho').fill(name);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Guarda suas anotações')).toBeVisible();
  await goTo(page, 'Biblioteca');
  return { context, page };
}

const card = (page: Page) => page.locator('.grid').getByRole('button', { name: 'Cercas' }).first();

const addBook = async (page: Page) => {
  await page
    .getByTestId('import-input')
    .setInputFiles({ name: 'cercas.epub', mimeType: 'application/epub+zip', buffer: await book() });
  // Importing goes on after the files are chosen; leaving the page before it ends would cancel it.
  await expect(card(page)).toBeVisible();
};

const openBook = async (page: Page) => {
  await card(page).click();
  await expect(page.getByRole('button', { name: 'Próxima página' })).toBeVisible();
};

async function mark(page: Page, text: string) {
  await expect.poll(() => page.frames().length).toBeGreaterThan(1);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  await frame?.evaluate((wanted) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf(wanted) ?? -1;
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      return;
    }
    throw new Error(`text not found: ${wanted}`);
  }, text);
  await page
    .getByRole('toolbar', { name: 'Marcar o trecho selecionado' })
    .getByRole('button', { name: 'Lápis' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Sublinhado a lápis' })).toBeVisible();
}

const leaveReader = async (page: Page) => {
  const back = page.getByRole('button', { name: 'Voltar', exact: true });
  if (!(await back.isVisible())) await page.keyboard.press('Escape');
  await back.click();
};

const openServer = async (page: Page) => {
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: /^Abrir / }).click();
};

const syncNow = async (page: Page) => {
  await openServer(page);
  await page.getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect(page.locator('.sync-status')).toHaveText('Tudo salvo e sincronizado');
};

const note = (page: Page, text: string) => page.locator('.note').filter({ hasText: text });

const writeComment = async (page: Page, passage: string, comment: string) => {
  await note(page, passage).locator('.note-body').click();
  await page.getByRole('dialog').getByLabel('Comentário').fill(comment);
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};

test('the book and an offline mark reach the other device; conflicts ask; revocation cuts access', async ({
  browser,
}) => {
  const user = `ana${Date.now()}`;
  createUser(user);
  const phone = await device(browser, user, 'Celular');
  await addBook(phone.page);
  await syncNow(phone.page);

  const tablet = await device(browser, user, 'Tablet');
  await goTo(tablet.page, 'Biblioteca');
  await expect(card(tablet.page)).toContainText('No servidor', { timeout: 15_000 });
  await openBook(tablet.page);
  await leaveReader(tablet.page);
  await expect(card(tablet.page)).not.toContainText('No servidor');
  await goTo(tablet.page, 'Caderno');

  // Acceptance: a mark made offline reaches the other device within 10 s of reconnecting.
  await goTo(phone.page, 'Biblioteca');
  await openBook(phone.page);
  await phone.context.setOffline(true);
  await mark(phone.page, 'pretendia erguer outra cerca');
  await leaveReader(phone.page);
  await goTo(phone.page, 'Perfil');
  await expect(phone.page.locator('.sync-status')).toContainText('para enviar', { timeout: 15_000 });
  const reconnected = Date.now();
  await phone.context.setOffline(false);
  await expect(note(tablet.page, 'pretendia erguer outra cerca')).toBeVisible({ timeout: 10_000 });
  console.log(`offline mark on the other device after ${Date.now() - reconnected} ms`);

  // Two comments written apart: nothing is lost and the user chooses.
  await phone.context.setOffline(true);
  await goTo(phone.page, 'Caderno');
  await writeComment(phone.page, 'pretendia', 'escrito no celular');
  await writeComment(tablet.page, 'pretendia', 'escrito no tablet');
  await phone.context.setOffline(false);
  await expect(note(phone.page, 'pretendia')).toContainText('Escolher versão', { timeout: 15_000 });
  await expect(note(tablet.page, 'pretendia')).toContainText('Escolher versão', { timeout: 15_000 });
  await note(tablet.page, 'pretendia').locator('.note-body').click();
  await tablet.page.getByRole('button', { name: 'Juntar as duas' }).click();
  for (const page of [tablet.page, phone.page]) {
    await expect(note(page, 'pretendia')).not.toContainText('Escolher versão', { timeout: 15_000 });
    await expect(note(page, 'pretendia')).toContainText('escrito no celular');
    await expect(note(page, 'pretendia')).toContainText('escrito no tablet');
  }

  // Acceptance: a revoked device loses access; what it has stays.
  await openServer(tablet.page);
  await tablet.page.locator('.list li').filter({ hasText: 'Celular' }).getByRole('button', { name: 'Revogar' }).click();
  await goTo(phone.page, 'Perfil');
  await expect(phone.page.locator('.sync-status')).toContainText('O acesso deste aparelho foi encerrado', {
    timeout: 15_000,
  });
  await goTo(phone.page, 'Caderno');
  await expect(note(phone.page, 'pretendia')).toContainText('escrito no tablet');
  await phone.context.close();
  await tablet.context.close();
});

test('a stopped server changes nothing about reading, and the queue goes when it returns', async ({ browser }) => {
  const user = `bia${Date.now()}`;
  createUser(user);
  const phone = await device(browser, user, 'Celular');
  await addBook(phone.page);
  await syncNow(phone.page);
  // As installed: once visited, the app itself does not need the server either.
  await phone.page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await phone.page.reload();
  compose(['stop', 'api']);
  try {
    await goTo(phone.page, 'Biblioteca');
    await phone.page.reload();
    await openBook(phone.page);
    await mark(phone.page, 'todos olhavam o céu');
    await leaveReader(phone.page);
    await openBook(phone.page);
    await leaveReader(phone.page);
    await goTo(phone.page, 'Perfil');
    await expect(phone.page.locator('.sync-status')).toContainText('para enviar', { timeout: 15_000 });
  } finally {
    compose(['start', 'api']);
  }
  await expect(phone.page.locator('.sync-status')).toHaveText('Tudo salvo e sincronizado', { timeout: 90_000 });
  await phone.context.close();
});

/** Puts a book in a library through the API, as the owner would with a client that uploads. */
async function upload(user: string, library: string, file: Buffer): Promise<void> {
  const login = await fetch(`${URL}/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: user, password: PASSWORD, deviceName: 'teste', deviceId: 'teste-upload' }),
  });
  const { accessToken } = (await login.json()) as { accessToken: string };
  const hash = createHash('sha256').update(file).digest('hex');
  const saved = await fetch(`${URL}/v1/libraries/${library}/files/${hash}?name=cercas.epub`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${accessToken}` },
    body: new Uint8Array(file),
  });
  expect(saved.ok).toBe(true);
}

test('an invited reader gets the books of one library and loses them when removed', async ({ browser }) => {
  const owner = `dona${Date.now()}`;
  const guest = `bento${Date.now()}`;
  createUser(owner);
  createUser(guest);
  const library = /Library (\S+) created/.exec(cli(['create-library', 'Estante', owner]))?.[1] ?? '';
  await upload(owner, library, await book());

  const host = await device(browser, owner, 'Dona');
  const openLibrary = async (page: Page) => {
    await openServer(page);
    await page.getByRole('button', { name: 'Estante' }).click();
  };
  await openLibrary(host.page);
  await host.page.getByRole('button', { name: 'Criar convite' }).click();
  const token = (await host.page.locator('.code code').textContent()) ?? '';

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Usar um convite' }).click();
  await page.getByLabel('Código do convite').fill(token);
  await page.getByRole('button', { name: 'Ver convite' }).click();
  await page.getByLabel('Usuário').fill(guest);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Aceitar' }).click();
  await expect(page.getByText('Você agora tem acesso a "Estante".')).toBeVisible();

  await goTo(page, 'Biblioteca');
  await openLibrary(page);
  await page.getByRole('button', { name: /^Adicionar / }).click();
  await expect(page.getByRole('status').filter({ hasText: ':' })).toBeVisible();
  // A reader manages nothing.
  await expect(page.getByRole('button', { name: 'Criar convite' })).toHaveCount(0);

  await goTo(host.page, 'Biblioteca');
  await openLibrary(host.page);
  await host.page.getByRole('button', { name: `Revogar acesso de ${guest}` }).click();
  await host.page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(host.page.getByRole('button', { name: `Revogar acesso de ${guest}` })).toHaveCount(0);

  await goTo(page, 'Biblioteca');
  await openServer(page);
  await expect(page.getByText('Você ainda não tem acesso a nenhuma biblioteca neste servidor.')).toBeVisible();
  // What was already downloaded is still there to read.
  await goTo(page, 'Biblioteca');
  await openBook(page);
  await context.close();
  await host.context.close();
});
