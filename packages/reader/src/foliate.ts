/** ReaderEngine over foliate-js. */
import { type ContentMap, flatten, sectionStarts, snapToWords } from '@mimir/core';
import { Overlayer } from '../vendor/foliate-js/overlayer.js';
import { openBook } from './book.ts';
import { disposeView } from './dispose.ts';
import type { Appearance, Mark, ReaderEngine, ReaderEvents, Tab, TocItem } from './engine.ts';
import { type ChapterText, extractText } from './extract.ts';
import type { FoliateBook, FoliateTocItem } from './foliate-shapes.ts';

interface FoliateView extends HTMLElement {
  open(book: FoliateBook): Promise<void>;
  close(): void;
  init(options: { lastLocation: string | null; showTextStart: boolean }): Promise<void>;
  goTo(target: unknown): Promise<unknown>;
  next(): Promise<void>;
  prev(): Promise<void>;
  history: { back(): void; canGoBack: boolean; pushState(x: unknown): void };
  getCFI(index: number, range: Range): string;
  renderer: HTMLElement & {
    setStyles?(css: string): void;
    goTo(target: { index: number; anchor?: unknown }): Promise<void>;
    getContents(): { index: number; doc: Document; overlayer?: Overlay }[];
  };
}

interface Overlay {
  element: SVGElement;
  add(key: string, range: Range, draw: (rects: DOMRectList, options: object) => SVGElement, options: object): void;
  remove(key: string): void;
}

/** A selection settles for this long before the bar is offered: handles may still be moving. */
const SELECTION_MS = 350;
const TAB_GAP = 52;

const rangeOf = (doc: Document, chapter: ChapterText, start: number, end: number): Range | null => {
  const from = chapter.positionOf(start);
  const to = chapter.positionOf(Math.max(start, end - 1));
  if (!from || !to) return null;
  const range = doc.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, Math.min(to.node.length, to.offset + 1));
  return range;
};

/** Where the marked words are in the rendered chapter, or null when they are not there. */
const locate = (chapter: string, mark: Mark): [number, number] | null => {
  if (chapter.slice(mark.start, mark.end) === mark.exact) return [mark.start, mark.end];
  const after = chapter.indexOf(mark.exact, mark.start);
  const before = chapter.lastIndexOf(mark.exact, mark.start);
  const candidates = [after, before].filter((at) => at >= 0);
  if (!mark.exact || candidates.length === 0) return null;
  const at = candidates.reduce((a, b) => (Math.abs(a - mark.start) <= Math.abs(b - mark.start) ? a : b));
  return [at, at + mark.exact.length];
};

/** Scroll and reflow events that arrive right after a resize or a style change belong to it. */
const REFLOW_MS = 600;

const toToc = (items: FoliateTocItem[] | null | undefined): TocItem[] =>
  (items ?? []).map((item) => ({
    label: item.label?.trim() ?? '',
    href: item.href ?? '',
    items: toToc(item.subitems),
  }));

const css = (a: Appearance): string => `${a.fontFaces}
html { background: ${a.background} !important; color: ${a.foreground} !important; font-size: ${a.fontSize}px !important; }
body, p, li, div, span, h1, h2, h3, h4, h5, h6, blockquote, td { color: ${a.foreground} !important; background-color: transparent !important; }
a:link, a:visited { color: ${a.link} !important; }
html, p, li, blockquote { line-height: ${a.lineHeight} !important; }
${a.fontFamily ? `body, p, li, blockquote, td, h1, h2, h3, h4, h5, h6 { font-family: ${a.fontFamily} !important; }` : ''}
pre { white-space: pre-wrap !important; overflow-wrap: anywhere; }
img, svg, video { max-width: 100%; }`;

export function createFoliateEngine(container: HTMLElement, events: ReaderEvents, initial: Appearance): ReaderEngine {
  let view: FoliateView | null = null;
  let book: FoliateBook | null = null;
  let appearance = initial;
  let starts: number[] = [];
  let toc: TocItem[] = [];
  let section = 0;
  let reflowUntil = 0;
  let closed = false;
  const chapters = new WeakMap<Document, ChapterText>();
  let hrefs: string[] = [];
  let marks: readonly Mark[] = [];
  let drawn: { id: string; range: Range }[] = [];
  let drawnKeys: string[] = [];
  let selectionTimer: ReturnType<typeof setTimeout> | undefined;

  const chapterOf = (doc: Document): ChapterText => {
    let chapter = chapters.get(doc);
    if (!chapter) {
      chapter = extractText(doc.body ?? doc.documentElement);
      chapters.set(doc, chapter);
    }
    return chapter;
  };

  const markReflow = () => {
    reflowUntil = Date.now() + REFLOW_MS;
  };

  const applyAppearance = () => {
    const renderer = view?.renderer;
    if (!renderer) return;
    const attributes: Record<string, string> = {
      flow: appearance.flow,
      margin: '40px',
      gap: `${appearance.margin}%`,
      'max-inline-size': '680px',
      'max-column-count': '2',
    };
    for (const [name, value] of Object.entries(attributes)) {
      if (renderer.getAttribute(name) !== value) renderer.setAttribute(name, value);
    }
    renderer.setStyles?.(css(appearance));
  };

  /**
   * A chapter that sends its frame elsewhere leaves a blank page. Sanitisation removes every known way
   * to do it; this catches what it might miss.
   */
  const watch = (doc: Document, index: number) => {
    doc.defaultView?.addEventListener('pagehide', () => {
      setTimeout(() => {
        const current = view?.renderer.getContents()[0];
        if (!closed && current && current.index === index && current.doc !== doc && !chapters.has(current.doc)) {
          events.onChapterError(index);
        }
      }, 1000);
    });
  };

  const frameOrigin = (doc: Document) => {
    const frame = doc.defaultView?.frameElement?.getBoundingClientRect();
    const area = container.getBoundingClientRect();
    return { x: (frame?.left ?? 0) - area.left, y: (frame?.top ?? 0) - area.top, area };
  };

  /** Draws the marks of the chapter on screen and reports where the margin tabs go. */
  const draw = () => {
    const current = view?.renderer.getContents()[0];
    if (!current?.overlayer) return;
    const { overlayer, doc, index } = current;
    const chapter = chapterOf(doc);
    for (const key of drawnKeys) overlayer.remove(key);
    drawnKeys = [];
    drawn = [];
    overlayer.element.style.mixBlendMode = appearance.blend;
    // The blend mode keeps the words readable, so the category color can be shown in full.
    overlayer.element.style.setProperty('--overlayer-highlight-opacity', '1');

    const here = marks
      .filter((mark) => mark.section === index)
      .flatMap((mark) => {
        const at = locate(chapter.text, mark);
        const range = at && rangeOf(doc, chapter, at[0], at[1]);
        return at && range ? [{ mark, start: at[0], end: at[1], range }] : [];
      });
    drawn = here.map(({ mark, range }) => ({ id: mark.id, range }));

    const add = (key: string, range: Range, paint: (rects: DOMRectList, options: object) => SVGElement, o: object) => {
      overlayer.add(key, range, paint, o);
      drawnKeys.push(key);
    };
    // Overlapping highlights are cut apart, so their backgrounds do not add up.
    const highlights = here.filter((h) => h.mark.kind === 'highlight');
    const colors = new Map(highlights.map((h) => [h.mark.id, h.mark.color]));
    flatten(highlights.map((h) => ({ id: h.mark.id, start: h.start, end: h.end }))).forEach((slice, n) => {
      const range = rangeOf(doc, chapter, slice.start, slice.end);
      if (!range) return;
      add(`h${n}`, range, Overlayer.highlight, { color: colors.get(slice.id) });
      if (slice.count > 1) add(`o${n}`, range, Overlayer.outline, { color: appearance.foreground, width: 1 });
    });
    for (const [n, { mark, range }] of here.entries()) {
      if (mark.kind === 'underline') add(`u${n}`, range, Overlayer.underline, { color: mark.color, width: 1.5 });
      if (mark.kind === 'focus') add(`f${n}`, range, Overlayer.outline, { color: mark.color, width: 2 });
    }

    const origin = frameOrigin(doc);
    const tabs: Tab[] = [];
    const tabbed = here
      .filter((h) => h.mark.tab)
      .flatMap(({ mark, range }) => {
        const first = range.getClientRects()[0];
        if (!first) return [];
        const x = first.left + origin.x;
        const y = first.top + origin.y;
        const visible = x >= -1 && x < origin.area.width && y >= -1 && y < origin.area.height;
        return visible ? [{ id: mark.id, y }] : [];
      })
      .sort((a, b) => a.y - b.y);
    for (const { id, y } of tabbed) {
      const last = tabs.at(-1);
      if (last && y - last.y < TAB_GAP) last.ids.push(id);
      else tabs.push({ y, ids: [id] });
    }
    events.onTabs(tabs);
  };

  const hits = (event: MouseEvent): string[] =>
    drawn
      .filter(({ range }) =>
        Array.from(range.getClientRects()).some(
          (r) =>
            event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom,
        ),
      )
      .map(({ id }) => id);

  const cfiOf = (index: number, range: Range | null): string | null =>
    range && view ? view.getCFI(index, range) : null;

  const watchSelection = (doc: Document, index: number) => {
    let pointerDown = false;
    let last: [number, number] | null = null;
    const report = () => {
      const selection = doc.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) {
        last = null;
        events.onSelection(null);
        return;
      }
      const range = selection.getRangeAt(0);
      const chapter = chapterOf(doc);
      const raw: [number, number] = [
        chapter.offsetOf(range.startContainer, range.startOffset),
        chapter.offsetOf(range.endContainer, range.endOffset),
      ];
      // Moving one handle of an existing selection is a correction: it is kept letter by letter.
      const adjusting = last !== null && (raw[0] === last[0]) !== (raw[1] === last[1]);
      const [start, end] = adjusting ? raw : snapToWords(chapter.text, raw[0], raw[1]);
      last = raw;
      if (end <= start) return events.onSelection(null);
      const origin = frameOrigin(doc);
      const rects = Array.from(range.getClientRects()).filter((r) => {
        const x = r.left + origin.x;
        return x >= -1 && x < origin.area.width;
      });
      const box = rects.length ? rects : [range.getBoundingClientRect()];
      events.onSelection({
        section: index,
        href: hrefs[index] ?? '',
        chapter: chapter.text,
        start,
        end,
        cfi: cfiOf(index, rangeOf(doc, chapter, start, end)),
        box: {
          top: Math.min(...box.map((r) => r.top)) + origin.y,
          bottom: Math.max(...box.map((r) => r.bottom)) + origin.y,
          left: Math.min(...box.map((r) => r.left)) + origin.x,
          right: Math.max(...box.map((r) => r.right)) + origin.x,
        },
      });
    };
    const settle = () => {
      clearTimeout(selectionTimer);
      if (!pointerDown) selectionTimer = setTimeout(report, SELECTION_MS);
    };
    doc.addEventListener('selectionchange', settle);
    doc.addEventListener('pointerdown', () => {
      pointerDown = true;
      clearTimeout(selectionTimer);
    });
    for (const type of ['pointerup', 'pointercancel']) {
      doc.addEventListener(type, () => {
        pointerDown = false;
        if (!doc.getSelection()?.isCollapsed || last) settle();
      });
    }
  };

  const onLoad = ({ doc, index }: { doc: Document; index: number }) => {
    chapterOf(doc);
    watch(doc, index);
    watchSelection(doc, index);
    // A tap that only dismisses a selection must not turn the page.
    let hadSelection = false;
    doc.addEventListener('pointerdown', () => {
      hadSelection = Boolean(doc.getSelection()?.toString());
    });
    doc.addEventListener('click', (event) => {
      const target = event.target as Element | null;
      if (event.defaultPrevented || target?.closest('a') || doc.getSelection()?.toString() || hadSelection) return;
      const marked = hits(event);
      if (marked.length) return events.onMarkTap(marked);
      // In paginated mode the frame is as wide as the whole chapter and scrolls sideways.
      const { x, area } = frameOrigin(doc);
      events.onTap((event.clientX + x) / Math.max(1, area.width));
    });
    doc.addEventListener('keydown', (event) => events.onKey(event.key, event.ctrlKey || event.metaKey));
  };

  const observer = new ResizeObserver(markReflow);

  return {
    get toc() {
      return toc;
    },
    get canGoBack() {
      return view?.history.canGoBack ?? false;
    },

    async open(file: Blob, map: ContentMap, lastCfi: string | null) {
      book = await openBook(file);
      if (closed) return;
      starts = sectionStarts(map);
      hrefs = map.sections.map((s) => s.href);
      toc = toToc(book.toc);
      const element = document.createElement('foliate-view') as FoliateView;
      element.style.cssText = 'display:block;width:100%;height:100%';
      container.replaceChildren(element);
      view = element;
      await element.open(book);
      element.addEventListener('load', (event) => onLoad((event as CustomEvent).detail));
      element.addEventListener('external-link', (event) => {
        event.preventDefault();
        const { a } = (event as CustomEvent<{ a: Element }>).detail;
        events.onExternalLink(a.getAttribute('href') ?? '');
      });
      element.addEventListener('link', () => events.onInternalLink());
      element.addEventListener('relocate', (event) => {
        const detail = (event as CustomEvent<{ cfi: string; range?: Range; section?: { current: number } }>).detail;
        const current = element.renderer.getContents()[0];
        if (!current || !detail.range) return;
        section = current.index;
        const chapter = chapterOf(current.doc);
        const base = starts[section] ?? 0;
        const start = base + chapter.offsetOf(detail.range.startContainer, detail.range.startOffset);
        const end = base + chapter.offsetOf(detail.range.endContainer, detail.range.endOffset);
        // Between chapters the paginator reports the blank sentinel page: an empty range that is not a position.
        if (end <= start && chapter.text.length > 0) return;
        events.onLocation({
          cfi: detail.cfi,
          range: [start, end],
          section,
          sectionStart: base,
          href: hrefs[section] ?? '',
          chapter: chapter.text,
          reflowed: Date.now() < reflowUntil,
        });
        draw();
      });
      applyAppearance();
      observer.observe(container);
      await element.init({ lastLocation: lastCfi, showTextStart: lastCfi === null });
    },

    next: async () => view?.next(),
    previous: async () => view?.prev(),
    async goToHref(href) {
      await view?.goTo(href);
    },
    async goToOffset(index, offset) {
      if (!view) return;
      // A function anchor is resolved against the rendered chapter.
      const anchor = (doc: Document) => {
        const position = chapterOf(doc).positionOf(offset);
        if (!position) return 0;
        const range = doc.createRange();
        range.setStart(position.node, position.offset);
        range.setEnd(position.node, Math.min(position.node.length, position.offset + 1));
        return range;
      };
      view.history.pushState(view.renderer.getContents()[0]?.index ?? index);
      await view.renderer.goTo({ index, anchor });
    },
    async goToSection(index) {
      await view?.renderer.goTo({ index });
    },
    back() {
      view?.history.back();
    },
    setAppearance(next) {
      appearance = next;
      markReflow();
      applyAppearance();
      draw();
    },
    setMarks(next) {
      marks = next;
      draw();
    },
    select(start, end) {
      const current = view?.renderer.getContents()[0];
      if (!current) return;
      const range = rangeOf(current.doc, chapterOf(current.doc), start, end);
      if (!range) return;
      const selection = current.doc.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    },
    clearSelection() {
      view?.renderer.getContents()[0]?.doc.getSelection()?.removeAllRanges();
    },
    close() {
      closed = true;
      clearTimeout(selectionTimer);
      observer.disconnect();
      disposeView(view);
      book?.destroy?.();
      view = null;
      book = null;
    },
  };
}
