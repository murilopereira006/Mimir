/** The server screens against a stand-in API. The real server is exercised by its own repository. */
import { expect, type Page, test } from '@playwright/test';
import { type Library, ROLE_PERMISSIONS } from '../packages/protocol/src/index.ts';
import { epub } from './fixtures.ts';

test.use({ serviceWorkers: 'block' });

const TOKEN = 'convite-de-teste';

async function standIn(page: Page) {
  const file = await epub('Da Família', [{ title: 'Um', body: '<p>Era uma vez.</p>' }]);
  const library: Library = {
    id: 'l1',
    name: 'Estante da família',
    description: '',
    visibility: 'private',
    state: 'active',
    role: 'OWNER',
    permissions: [...ROLE_PERMISSIONS.OWNER],
    createdAt: 0,
    updatedAt: 0,
  };
  const calls: string[] = [];
  const uploads: string[] = [];
  await page.route('**/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const call = `${request.method()} ${path}`;
    calls.push(call);
    if (request.method() === 'PUT') uploads.push(path);
    const json = (body: unknown) => route.fulfill({ json: body });
    const login = { accessToken: 'a', userId: 'u1', username: 'ana', deviceId: 'd1' };
    if (path === '/v1/server') {
      return json({ name: 'mimir', protocol: 1, serverId: 's1', capabilities: ['sync', 'libraries', 'invitations'] });
    }
    if (path.startsWith('/v1/auth/')) return json(login);
    if (path === '/v1/sync/pull') {
      return json({ changes: [], nextCursor: 0, hasMore: false, epoch: 'e', serverTime: Date.now(), clock: 0 });
    }
    if (path === '/v1/sync/push') {
      const { operations } = request.postDataJSON() as { operations: { opId: string }[] };
      return json({ results: operations.map((o) => ({ opId: o.opId, status: 'applied' })), serverTime: Date.now() });
    }
    if (path.startsWith('/v1/blobs/')) return json({ status: 'ok' });
    if (path === '/v1/devices') return json([]);
    if (path === '/v1/me') return json({ userId: 'u1', username: 'ana', serverAdmin: false });
    if (path === '/v1/libraries') return json([library]);
    if (path === '/v1/libraries/l1/entries') {
      const entry = { id: 'n1', libraryId: 'l1', title: 'Da Família', folder: '', sizeBytes: file.length };
      return json([{ ...entry, available: true }]);
    }
    if (path === '/v1/libraries/l1/entries/n1/file') {
      return route.fulfill({ body: file, contentType: 'application/epub+zip' });
    }
    if (path === '/v1/libraries/l1/members') {
      return json([
        { userId: 'u1', username: 'ana', role: 'OWNER', joinedAt: 0 },
        { userId: 'u2', username: 'bia', role: 'READER', joinedAt: 0 },
      ]);
    }
    if (path === '/v1/libraries/l1/invitations') {
      if (request.method() === 'GET') return json([]);
      return json({ id: 'i1', token: TOKEN });
    }
    if (path === '/v1/invitations/preview') {
      return json({ libraryName: library.name, role: 'READER', expiresAt: 0, allowsNewAccount: false });
    }
    if (path === '/v1/invitations/accept') return json(library);
    return route.fulfill({ status: 404, json: { error: 'not-found' } });
  });
  return { calls, uploads };
}

const goTo = (page: Page, screen: string) => page.getByRole('navigation').getByRole('link', { name: screen }).click();

test('a book from a library is added, filtered by origin, and never sent on when notes are not kept there', async ({
  page,
}) => {
  const server = await standIn(page);
  await page.goto('/');
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Adicionar servidor' }).click();
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill('uma-senha-de-teste');
  // The first server is offered for the notes; this one is only a shelf.
  await page.getByLabel('Guardar minhas anotações e meu progresso neste servidor').uncheck();
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir 127.0.0.1' }).click();
  await page.getByRole('button', { name: 'Estante da família' }).click();
  await page.getByRole('button', { name: 'Adicionar Da Família' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Da Família:' })).toBeVisible();

  await page.getByRole('button', { name: 'Criar convite' }).click();
  await expect(page.getByText(TOKEN)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Revogar acesso de bia' })).toBeVisible();
  await page.screenshot({ path: 'test-results/server-detail.png', fullPage: true });

  await goTo(page, 'Biblioteca');
  await page.getByLabel('Mostrar').selectOption({ label: '127.0.0.1' });
  await expect(page.locator('.grid').getByRole('button', { name: 'Da Família' }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/library-origin.png' });
  expect(server.uploads).toEqual([]);
  expect(server.calls.filter((c) => c.includes('/v1/sync/'))).toEqual([]);

  // Removing the connection keeps the book.
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Abrir 127.0.0.1' }).click();
  await page.getByRole('button', { name: 'Remover servidor' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await goTo(page, 'Biblioteca');
  await expect(page.locator('.grid').getByRole('button', { name: 'Da Família' }).first()).toBeVisible();
});

test('an invitation is read before it is accepted', async ({ page }) => {
  const server = await standIn(page);
  await page.goto('/');
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Usar um convite' }).click();
  await page.getByLabel('Código do convite').fill(TOKEN);
  await page.getByRole('button', { name: 'Ver convite' }).click();
  await expect(page.getByText('Convite para "Estante da família" como Leitor.')).toBeVisible();
  expect(server.calls).not.toContain('POST /v1/invitations/accept');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill('uma-senha-de-teste');
  await page.getByRole('button', { name: 'Aceitar' }).click();
  await expect(page.getByText('Você agora tem acesso a "Estante da família".')).toBeVisible();
  // The server of an invitation does not receive the notes.
  expect(server.calls.filter((c) => c.includes('/v1/sync/'))).toEqual([]);
});
