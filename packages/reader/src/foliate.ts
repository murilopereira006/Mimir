/** ReaderEngine over foliate-js. */
import { type ContentMap, sectionStarts } from '@mimir/core';
import { openBook } from './book.ts';
import { disposeView } from './dispose.ts';
import type { Appearance, ReaderEngine, ReaderEvents, TocItem } from './engine.ts';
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
  renderer: HTMLElement & {
    setStyles?(css: string): void;
    goTo(target: { index: number; anchor?: unknown }): Promise<void>;
    getContents(): { index: number; doc: Document }[];
  };
}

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

  const onLoad = ({ doc, index }: { doc: Document; index: number }) => {
    chapterOf(doc);
    watch(doc, index);
    doc.addEventListener('click', (event) => {
      const target = event.target as Element | null;
      if (event.defaultPrevented || target?.closest('a') || doc.getSelection()?.toString()) return;
      const frame = doc.defaultView?.frameElement?.getBoundingClientRect();
      const area = container.getBoundingClientRect();
      // In paginated mode the frame is as wide as the whole chapter and scrolls sideways.
      events.onTap((event.clientX + (frame?.left ?? 0) - area.left) / Math.max(1, area.width));
    });
    doc.addEventListener('keydown', (event) => events.onKey(event.key));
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
        events.onLocation({ cfi: detail.cfi, range: [start, end], section, reflowed: Date.now() < reflowUntil });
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
    },
    close() {
      closed = true;
      observer.disconnect();
      disposeView(view);
      book?.destroy?.();
      view = null;
      book = null;
    },
  };
}
