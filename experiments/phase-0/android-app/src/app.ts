/* Phase 0 prototype for physical devices: reader with one-tap marks (tests 1, 5 and 6). Disposable. */
import '../../reader/vendor/foliate-js/view.js';
import { disposeView } from '../../reader/src/dispose.ts';
import { createSanitizer } from '../../reader/src/sanitize.ts';
import { Overlayer } from '../../reader/vendor/foliate-js/overlayer.js';
import { health, type Mark, marksOf, migrate, removeMark, saveMark } from './db.ts';

type Any = any; // foliate-js has no types

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const CATEGORIES: Record<string, string> = {
  'Post-it': '#ffd54a',
  Perguntar: '#7ec8ff',
  Pesquisar: '#a5e68a',
  Citar: '#ffab91',
};
const protect = !location.pathname.endsWith('control.html') || new URLSearchParams(location.search).has('sanitize');

let view: Any;
let book = '';
let selection: { index: number; range: Range } | null = null;
let last: Mark | null = null;

const say = (text: string) => ($('status').textContent = text);
const sha256 = async (data: ArrayBuffer) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );

const draw = (mark: Mark) => view.addAnnotation({ value: mark.cfi, kind: mark.kind, category: mark.category });

async function open(file: File) {
  disposeView(view);
  book = await sha256(await file.arrayBuffer());
  view = document.createElement('foliate-view');
  $('book').append(view);
  view.addEventListener('draw-annotation', ({ detail }: Any) => {
    const { draw: paint, annotation } = detail;
    if (annotation.kind === 'pencil') paint(Overlayer.underline, { color: '#555', width: 1.5 });
    else paint(Overlayer.highlight, { color: CATEGORIES[annotation.category ?? 'Post-it'] });
  });
  view.addEventListener('create-overlay', async ({ detail }: Any) => {
    for (const mark of await marksOf(book)) if (mark.section === String(detail.index)) await draw(mark);
  });
  view.addEventListener('load', ({ detail: { doc, index } }: Any) => {
    doc.addEventListener('selectionchange', () => {
      const current = doc.getSelection();
      selection = current && !current.isCollapsed ? { index, range: current.getRangeAt(0).cloneRange() } : null;
      if (selection) $('bar').hidden = false;
    });
  });
  await view.open(file);
  if (protect) {
    const clean = createSanitizer(window);
    view.book.transformTarget?.addEventListener('data', ({ detail }: Any) => {
      if (/html|svg|css/.test(detail.type)) {
        detail.data = Promise.resolve(detail.data).then((d: unknown) =>
          typeof d === 'string' ? clean(d, detail.type) : d,
        );
      }
    });
  }
  view.renderer.setStyles?.('pre{white-space:pre-wrap!important;overflow-wrap:anywhere}');
  await view.renderer.next();
  say('Livro aberto. Selecione um trecho.');
}

/** One tap saves: pencil and the default post-it. Another category takes two taps. */
async function mark(kind: Mark['kind'], category: string | null) {
  if (!selection) return;
  const { index, range } = selection;
  const saved: Mark = {
    id: crypto.randomUUID(),
    book,
    kind,
    category,
    section: String(index),
    cfi: view.getCFI(index, range),
    exact: range.toString(),
  };
  await saveMark(saved);
  await draw(saved);
  last = saved;
  range.startContainer.ownerDocument!.getSelection()!.removeAllRanges();
  $('bar').hidden = true;
  $('categories').hidden = true;
  $('undo').hidden = false;
  say('Salvo.');
  setTimeout(() => ($('undo').hidden = true), 6000);
}

/** Every stored mark of this book must resolve to exactly the saved text. */
async function verify() {
  const marks = await marksOf(book);
  const wrong: string[] = [];
  for (const m of marks) {
    try {
      const target = view.resolveNavigation(m.cfi);
      const doc = await view.book.sections[target.index].createDocument();
      if (target.anchor(doc).toString() !== m.exact) wrong.push(m.id);
    } catch {
      wrong.push(m.id);
    }
  }
  say(`${marks.length - wrong.length} de ${marks.length} marcas com o mesmo texto. ${await health()}`);
}

/** Writes marks without stopping, so the app can be force-stopped in the middle (test 5). */
async function writeForever() {
  for (let i = 0; ; i++) {
    await saveMark({
      id: crypto.randomUUID(),
      book: 'stress',
      kind: 'pencil',
      category: null,
      section: '0',
      cfi: '',
      exact: `stress ${i} `.repeat(100),
    });
    say(`Gravando: ${i + 1}. Force o encerramento agora.`);
  }
}

const exportMarks = async () => {
  const marks = await marksOf(book);
  $<HTMLTextAreaElement>('json').value = JSON.stringify(marks);
  $('transfer').hidden = false;
  await navigator.clipboard.writeText(JSON.stringify(marks)).catch(() => undefined);
  say(`${marks.length} marcas exportadas e copiadas.`);
};

const importMarks = async () => {
  if ($('transfer').hidden) {
    $('transfer').hidden = false;
    say('Cole o JSON e toque em Importar de novo.');
    return;
  }
  const known = new Set((await marksOf(book)).map((m) => m.id));
  const marks = JSON.parse($<HTMLTextAreaElement>('json').value) as Mark[];
  for (const m of marks) if (m.book === book && !known.has(m.id)) await saveMark(m);
  $('transfer').hidden = true;
  await verify();
};

const guard = (work: () => unknown) => async () => {
  try {
    await work();
  } catch (error) {
    say(`Erro: ${error instanceof Error ? error.message : String(error)}`);
  }
};

$<HTMLInputElement>('file').onchange = (event) => guard(() => open((event.target as HTMLInputElement).files![0]!))();
$('pencil').onclick = guard(() => mark('pencil', null));
$('postit').onclick = guard(() => mark('postit', 'Post-it'));
$('more').onclick = () => ($('categories').hidden = !$('categories').hidden);
for (const name of Object.keys(CATEGORIES).slice(1)) {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = guard(() => mark('postit', name));
  $('categories').append(button);
}
$('undo').onclick = guard(async () => {
  if (!last) return;
  await removeMark(last.id);
  await view.deleteAnnotation({ value: last.cfi });
  $('undo').hidden = true;
});
$('prev').onclick = () => view?.goLeft();
$('next').onclick = () => view?.goRight();
$('verify').onclick = guard(verify);
$('stress').onclick = guard(writeForever);
$('export').onclick = guard(exportMarks);
$('import').onclick = guard(importMarks);
$('attacks').onclick = guard(() => {
  const state = window as Any;
  say(
    `Scripts que rodaram: ${[...new Set(state.__pwned ?? [])].join(', ') || 'nenhum'} · armazenamento lido: ${state.__stolen ? 'SIM' : 'não'}`,
  );
});

localStorage.setItem('secret', 'token-123');
guard(async () => {
  await migrate();
  say(await health());
})();
