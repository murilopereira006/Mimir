import '../vendor/foliate-js/view.js';
import { quoteAt, recover } from '../src/anchor.ts';
import { disposeView } from '../src/dispose.ts';
import { createSanitizer } from '../src/sanitize.ts';

/* Test harness for tests 1 and 6. foliate-js is untyped, so the page uses `any` at that boundary only. */
type Any = any;
interface Options {
  flow: string;
  margin: number;
  gap: number;
  mis: number;
  fs: number;
  lh: number;
  ff: string;
  theme?: string;
}
interface Mark {
  i: number;
  cfi: string;
  x: string;
  multi: boolean;
}

let seed = 7;
const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x80000000;
let view: Any;

const textNodes = (doc: Document) => {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node: Text | null; (node = walker.nextNode() as Text | null); )
    if (node.data.trim().length > 3) nodes.push(node);
  return nodes;
};
const block = (node: Node) => node.parentElement?.closest('p,li,h1,h2,h3,h4,td,div,blockquote');
const docOf = (index: number): Document | undefined =>
  view.renderer.getContents().find((c: Any) => c.index === index)?.doc;
const bodyText = async (index: number) => (await view.book.sections[index].createDocument()).body.textContent as string;

const api = {
  /** `release: false` only removes the element, which is the defect the reopen test guards against. */
  discard(release: boolean) {
    if (release) disposeView(view);
    else view?.remove();
  },

  async open(url: string, o: Options, sanitize: boolean) {
    const file = new File([await (await fetch(url)).blob()], 'book.epub');
    view = document.createElement('foliate-view');
    document.body.append(view);
    await view.open(file);
    if (sanitize) {
      const clean = createSanitizer(window);
      view.book.transformTarget?.addEventListener('data', ({ detail }: Any) => {
        if (/html|svg|css/.test(detail.type)) {
          detail.data = Promise.resolve(detail.data).then((d: unknown) =>
            typeof d === 'string' ? clean(d, detail.type) : d,
          );
        }
      });
    }
    const r = view.renderer;
    for (const [name, value] of Object.entries({
      flow: o.flow,
      margin: `${o.margin}px`,
      gap: `${o.gap}%`,
      'max-inline-size': `${o.mis}px`,
    })) {
      r.setAttribute(name, value);
    }
    const theme = o.theme === 'dark' ? 'html{background:#111!important;color:#ddd!important}' : '';
    r.setStyles?.(
      `${theme} html{font-size:${o.fs}px!important} html,p{line-height:${o.lh}!important;font-family:${o.ff}!important} pre{white-space:pre-wrap!important;overflow-wrap:anywhere}`,
    );
    return view.book.sections.length;
  },

  /** Random ranges; `multiWanted` of them must cross a paragraph boundary. */
  async mark(count: number, multiWanted: number) {
    const out: Mark[] = [];
    const sections = view.book.sections
      .map((s: Any, i: number) => ({ s, i }))
      .filter(({ s }: Any) => s.linear !== 'no' && s.size > 3000)
      .map(({ i }: Any) => i);
    let multiCount = 0;
    for (let attempt = 0; out.length < count && attempt < count * 20; attempt++) {
      const i = sections[Math.floor(random() * sections.length)]!;
      await view.renderer.goTo({ index: i, anchor: 0 });
      const doc = docOf(i);
      if (!doc) continue;
      const nodes = textNodes(doc);
      if (nodes.length < 3) continue;
      for (let k = 0; k < 4 && out.length < count; k++) {
        const multi = multiCount < multiWanted;
        const a = Math.floor(random() * nodes.length);
        let b = a;
        if (multi) while (b < nodes.length - 1 && block(nodes[b]!) === block(nodes[a]!)) b++;
        if (multi && block(nodes[b]!) === block(nodes[a]!)) continue;
        const range = doc.createRange();
        const from = Math.floor(random() * (nodes[a]!.length - 2));
        range.setStart(nodes[a]!, from);
        range.setEnd(
          nodes[b]!,
          multi
            ? 1 + Math.floor(random() * (nodes[b]!.length - 1))
            : Math.min(nodes[a]!.length, from + 2 + Math.floor(random() * 150)),
        );
        const x = range.toString();
        if (x.trim().length < 2) continue;
        out.push({ i, cfi: view.getCFI(i, range), x, multi });
        if (multi) multiCount++;
      }
    }
    return out;
  },

  async check(marks: Mark[]) {
    const results = [];
    for (const m of marks) {
      try {
        const target = view.resolveNavigation(m.cfi);
        await view.goTo(m.cfi);
        await new Promise((resolve) => setTimeout(resolve, 30));
        const doc = docOf(target.index)!;
        const range: Range = target.anchor(doc);
        const frame = doc.defaultView!.frameElement!.getBoundingClientRect();
        const rect = [...range.getClientRects()].find((r) => r.width > 0);
        const left = rect ? frame.left + rect.left : -1;
        const top = rect ? frame.top + rect.top : -1;
        results.push({
          same: range.toString() === m.x && target.index === m.i,
          visible: !!rect && left >= -1 && left < innerWidth && top >= -1 && top < innerHeight,
        });
      } catch {
        results.push({ same: false, visible: false });
      }
    }
    return results;
  },

  /** For an altered copy of the book: does the CFI still hold, and what does recovery do when it does not? */
  async recoverAll(originalTexts: Record<number, string>, marks: (Mark & { start: number })[]) {
    const tally = { total: marks.length, cfiHeld: 0, found: 0, foundWrong: 0, confirm: 0, lost: 0 };
    for (const m of marks) {
      const doc = await view.book.sections[m.i].createDocument();
      let resolved = '';
      try {
        resolved = view.resolveNavigation(m.cfi).anchor(doc).toString();
      } catch {
        /* unresolvable CFI */
      }
      if (resolved === m.x) {
        tally.cfiHeld++;
        continue;
      }
      const text = doc.body.textContent as string;
      const result = recover(text, quoteAt(originalTexts[m.i]!, m.start, m.start + m.x.length));
      if (result.status === 'found') {
        if (text.slice(result.start, result.start + m.x.length) === m.x) tally.found++;
        else tally.foundWrong++;
      } else tally[result.status]++;
    }
    return tally;
  },

  /** Character offset of each mark inside its chapter text. */
  async offsets(marks: Mark[]) {
    const texts: Record<number, string> = {};
    const out = [];
    for (const m of marks) {
      texts[m.i] ??= await bodyText(m.i);
      const doc = await view.book.sections[m.i].createDocument();
      const range: Range = view.resolveNavigation(m.cfi).anchor(doc);
      const before = doc.createRange();
      before.setStart(doc.body, 0);
      before.setEnd(range.startContainer, range.startOffset);
      out.push({ ...m, start: before.toString().length });
    }
    return { texts, marks: out };
  },

  async visit() {
    for (let i = 0; i < view.book.sections.length; i++) {
      await view.renderer.goTo({ index: i, anchor: 0 });
      const doc = docOf(i);
      doc?.querySelectorAll<HTMLElement>('a,button,p').forEach((el) => {
        el.click();
      });
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  },
};

Object.assign(window, { harness: api });
