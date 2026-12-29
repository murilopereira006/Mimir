/** Acceptance criteria of phase 2 on the built web app (ROADMAP 4). */
import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { epub } from './fixtures.ts';

const SENTENCES = [
  'O vizinho pretendia erguer outra cerca antes das chuvas.',
  'Ninguém falava sobre a seca, mas todos olhavam o céu.',
  'Meu pai voltou tarde e não quis comer nada naquela noite.',
  'A professora emprestou um dicionário encadernado em couro verde.',
];

const book = (title: string, sentences = SENTENCES) =>
  epub(title, [{ title: 'Capítulo 1', body: sentences.map((s) => `<p>${s}</p>`).join('') }]);

const addBook = async (page: Page, buffer: Buffer, name: string) => {
  await page.getByTestId('import-input').setInputFiles({ name, mimeType: 'application/epub+zip', buffer });
};

const openBook = async (page: Page, title: string) => {
  await page.locator('.grid').getByRole('button', { name: title }).first().click();
  await expect(page.getByRole('button', { name: 'Próxima página' })).toBeVisible();
};

const bookFrame = async (page: Page) => {
  await expect.poll(() => page.frames().length).toBeGreaterThan(1);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  if (!frame) throw new Error('no book frame');
  return frame;
};

/** What a long press or a mouse drag leaves behind: a selection inside the book. */
async function selectText(page: Page, text: string) {
  const frame = await bookFrame(page);
  await frame.evaluate((wanted) => {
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
  await expect(page.getByRole('toolbar', { name: 'Marcar o trecho selecionado' })).toBeVisible();
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Marcar o trecho selecionado' });
const goTo = async (page: Page, screen: string) =>
  page.getByRole('navigation').getByRole('link', { name: screen }).click();
const leaveReader = async (page: Page) => {
  const back = page.getByRole('button', { name: 'Voltar', exact: true });
  // The bars hide while text is selected; Escape brings them back.
  if (!(await back.isVisible())) await page.keyboard.press('Escape');
  await back.click();
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('one tap after selecting saves a mark that survives the app being killed', async ({ page, context }) => {
  await addBook(page, await book('Marcas'), 'm.epub');
  await openBook(page, 'Marcas');
  await selectText(page, 'pretendia erguer outra cerca');
  await bar(page).getByRole('button', { name: 'Lápis' }).click();
  await expect(page.getByRole('status')).toContainText('Sublinhado a lápis');

  const session = await context.newCDPSession(page);
  session.send('Page.crash').catch(() => {});
  await page.waitForEvent('crash');
  await page.close();

  const again = await context.newPage();
  await again.goto('/#/notebook');
  await expect(again.locator('.note q')).toHaveText('pretendia erguer outra cerca');
});

test('keeps the overlap rules: no duplicates, merge of pencils, list of marks', async ({ page }) => {
  await addBook(page, await book('Sobreposição'), 's.epub');
  await openBook(page, 'Sobreposição');
  await selectText(page, 'pretendia erguer outra');
  await bar(page).getByRole('button', { name: 'Lápis' }).click();
  await selectText(page, 'pretendia erguer outra');
  await bar(page).getByRole('button', { name: 'Lápis' }).click();
  // The same passage again opens the mark that exists.
  await expect(page.getByRole('dialog')).toContainText('pretendia erguer outra');
  await page.getByRole('button', { name: 'Fechar' }).click();

  await selectText(page, 'outra cerca antes');
  await bar(page).getByRole('button', { name: 'Lápis' }).click();
  await page.getByRole('button', { name: 'Unir' }).click();

  await selectText(page, 'erguer outra cerca');
  await bar(page).getByRole('button', { name: 'Conversar' }).click();
  await selectText(page, 'cerca antes das chuvas');
  await bar(page).getByRole('button', { name: 'Retomar' }).click();
  // Two post-its that start on the same line share one tab with a counter.
  await page.getByRole('button', { name: 'Abrir 2 post-its' }).click();
  await expect(page.getByRole('dialog')).toContainText('2 marcas');
  await page.getByRole('button', { name: 'Fechar' }).click();

  // A tap on the words marked by all of them lists them from the smallest to the largest.
  const frame = await bookFrame(page);
  await frame.evaluate(() => getSelection()?.removeAllRanges());
  const spot = await frame.evaluate(() => {
    const node = document.querySelector('p')?.firstChild as Text;
    const range = document.createRange();
    const at = node.data.indexOf('cerca');
    range.setStart(node, at);
    range.setEnd(node, at + 5);
    const r = range.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const box = await (await frame.frameElement()).boundingBox();
  await page.waitForTimeout(500);
  await page.mouse.click((box?.x ?? 0) + spot.x, (box?.y ?? 0) + spot.y);
  await expect(page.getByRole('dialog').locator('li')).toHaveCount(3);
  await expect(page.getByRole('dialog').locator('li').first()).toContainText('erguer outra cerca');

  await page.getByRole('button', { name: 'Fechar' }).click();
  await leaveReader(page);
  await goTo(page, 'Caderno');
  await expect(page.locator('.note')).toHaveCount(3);
  await expect(page.locator('.notes')).toContainText('pretendia erguer outra cerca antes');
});

test('shows everything about one person, from several books, on one screen', async ({ page }) => {
  for (const [title, passage] of [
    ['Primeiro', 'todos olhavam o céu'],
    ['Segundo', 'um dicionário encadernado'],
  ] as const) {
    await goTo(page, 'Biblioteca');
    await addBook(page, await book(title, [...SENTENCES, `Este é o ${title}.`]), `${title}.epub`);
    await openBook(page, title);
    await selectText(page, passage);
    await bar(page).getByRole('button', { name: 'Conversar' }).click();
    await page.getByRole('button', { name: 'Comentar' }).click();
    const sheet = page.getByRole('dialog');
    const person = sheet.getByLabel('Pessoa');
    if (title === 'Primeiro') {
      await person.selectOption({ label: 'Nova pessoa…' });
      await sheet.getByLabel('Nome').fill('Bia');
    } else await person.selectOption({ label: 'Bia' });
    await sheet.getByLabel('Comentário').fill(`Falar sobre ${title}`);
    await sheet.getByRole('button', { name: 'Salvar' }).click();
    await expect(sheet).toBeHidden();
    await leaveReader(page);
  }
  await goTo(page, 'Post-its');
  await page.getByText('Pessoa', { exact: true }).click();
  await page.getByRole('button', { name: 'Ver tudo de Bia' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bia');
  await expect(page.locator('.note-body')).toHaveCount(2);
  await expect(page.locator('main')).toContainText('Primeiro');
  await expect(page.locator('main')).toContainText('Segundo');
});

test('exports to JSON and imports into an empty device with the same data', async ({ page, browser }) => {
  await addBook(page, await book('Cópia'), 'c.epub');
  await openBook(page, 'Cópia');
  await selectText(page, 'não quis comer nada');
  await bar(page).getByRole('button', { name: 'Retomar' }).click();
  await leaveReader(page);
  await goTo(page, 'Perfil');
  const save = async (target: Page) => {
    const download = target.waitForEvent('download');
    await target.getByRole('button', { name: 'Exportar todos os dados (JSON)' }).click();
    return readFile(await (await download).path(), 'utf8');
  };
  const exported = await save(page);

  const other = await (await browser.newContext()).newPage();
  await other.goto(new URL('/#/profile', page.url()).href);
  await other.getByTestId('backup-input').setInputFiles({
    name: 'mimir.json',
    mimeType: 'application/json',
    buffer: Buffer.from(exported),
  });
  await expect(other.getByRole('status').filter({ hasText: 'Cópia importada' })).toBeVisible();
  expect(JSON.parse(await save(other)).tables).toEqual(JSON.parse(exported).tables);
  await goTo(other, 'Caderno');
  await expect(other.locator('.note q')).toHaveText('não quis comer nada');
});

test('an altered EPUB repositions, asks or keeps without position, losing nothing', async ({ page }) => {
  await addBook(page, await book('Versões'), 'v1.epub');
  await openBook(page, 'Versões');
  for (const passage of [
    'todos olhavam o céu',
    'não quis comer nada naquela noite',
    'dicionário encadernado em couro verde',
  ]) {
    await selectText(page, passage);
    await bar(page).getByRole('button', { name: 'Lápis' }).click();
    await expect(bar(page)).toBeHidden();
  }
  await leaveReader(page);

  const altered = [
    'Nota do editor incluída na segunda tiragem.',
    SENTENCES[0] as string,
    SENTENCES[1] as string,
    'Meu pai voltou cedo e não quis provar nada naquele dia.',
  ];
  await page.getByRole('button', { name: 'Opções de Versões' }).click();
  await page.getByRole('button', { name: 'Trocar o arquivo (outra versão)' }).click();
  await page.getByTestId('version-input').setInputFiles({
    name: 'v2.epub',
    mimeType: 'application/epub+zip',
    buffer: await book('Versões', altered),
  });
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('1 reposicionadas');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.locator('.grid li')).toHaveCount(1);
  await goTo(page, 'Caderno');
  await expect(page.locator('.note')).toHaveCount(3);
  await expect(page.locator('.notes')).toContainText('Sem posição');
  await expect(page.locator('.notes')).toContainText('dicionário encadernado em couro verde');

  // The placed mark opens in the new file.
  await page.locator('.note', { hasText: 'todos olhavam' }).getByRole('button', { name: 'Abrir no livro' }).click();
  await expect((await bookFrame(page)).locator('body')).toContainText('Nota do editor');
});

test('a removed mark waits in the trash and comes back', async ({ page }) => {
  await addBook(page, await book('Lixeira'), 'l.epub');
  await openBook(page, 'Lixeira');
  await selectText(page, 'outra cerca');
  await bar(page).getByRole('button', { name: 'Lápis' }).click();
  await leaveReader(page);
  await goTo(page, 'Caderno');
  await page.locator('.note-body').click();
  await page.getByRole('button', { name: 'Mover para a lixeira' }).click();
  await expect(page.getByText('Nenhuma marcação ainda')).toBeVisible();
  await goTo(page, 'Perfil');
  await page.getByRole('button', { name: 'Restaurar' }).click();
  await goTo(page, 'Caderno');
  await expect(page.locator('.note q')).toHaveText('outra cerca');
});
