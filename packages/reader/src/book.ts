/** Opening a validated EPUB, its metadata and its ContentMap. */
import { type ContentMap, type ContentSection, splitSentences, TEXT_INDEX_VERSION } from '@mimir/core';
import { makeBook } from '../vendor/foliate-js/view.js';
import { extractText } from './extract.ts';
import type { Contributor, FoliateBook, FoliateSection } from './foliate-shapes.ts';
import { installGroupBy } from './group-by.ts';
import { createSanitizer } from './sanitize.ts';

installGroupBy();

/** Opens the book with every resource sanitized before a document is made from it. */
export async function openBook(file: Blob): Promise<FoliateBook> {
  const book = await makeBook(new File([file], 'book.epub', { type: 'application/epub+zip' }));
  const clean = createSanitizer(window);
  book.transformTarget?.addEventListener('data', (event) => {
    const { detail } = event as CustomEvent<{ data: unknown; type: string }>;
    if (!/html|svg|css/.test(detail.type)) return;
    detail.data = Promise.resolve(detail.data).then(async (data) => {
      const source = data instanceof Blob ? await data.text() : data;
      // Fail closed: content that cannot be inspected is not shown.
      return typeof source === 'string' ? clean(source, detail.type) : '';
    });
  });
  return book;
}

export interface BookInfo {
  title: string;
  authors: string[];
  language: string;
  publisher: string;
  cover: Blob | null;
}

const nameOf = (value: Contributor | undefined): string => {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if ('name' in value && value.name !== undefined) return nameOf(value.name as Contributor);
  return String(Object.values(value)[0] ?? '').trim();
};
const namesOf = (value: Contributor | Contributor[] | undefined): string[] =>
  (Array.isArray(value) ? value : [value]).map(nameOf).filter(Boolean);

export async function readBookInfo(book: FoliateBook, fallbackTitle: string): Promise<BookInfo> {
  const meta = book.metadata ?? {};
  const language = [meta.language].flat()[0] ?? '';
  let cover: Blob | null = null;
  try {
    cover = await book.getCover();
  } catch (error) {
    console.warn('The cover could not be read', error);
  }
  return {
    title: nameOf(meta.title) || fallbackTitle,
    authors: namesOf(meta.author),
    language,
    publisher: namesOf(meta.publisher)[0] ?? '',
    // Only raster covers are kept: an SVG could carry active content into the app itself.
    cover: cover && /^image\/(png|jpe?g|gif|webp)$/i.test(cover.type) ? cover : null,
  };
}

const APPARATUS = new Set(['cover', 'toc', 'index', 'bibliography', 'footnotes', 'rearnotes', 'endnotes']);
const APPARATUS_FILE = /^(cover|capa|toc|nav|sumario|bibliography|bibliografia|footnotes|endnotes|rearnotes)\b/i;

/** Cover, contents, index, bibliography and notes do not count for progress (READER_SPECIFICATION 6.1). */
function countsForProgress(section: FoliateSection, doc: Document, apparatus: Set<number>, index: number): boolean {
  if (section.linear === 'no' || apparatus.has(index)) return false;
  if (APPARATUS_FILE.test(section.id.split('/').pop() ?? '')) return false;
  const body = doc.querySelector('body');
  const types = [body, body?.firstElementChild].flatMap((el) =>
    (el?.getAttributeNS('http://www.idpf.org/2007/ops', 'type') ?? el?.getAttribute('epub:type') ?? '').split(/\s+/),
  );
  return !types.some((type) => APPARATUS.has(type));
}

export async function buildContentMap(
  book: FoliateBook,
  fileSha256: string,
  onProgress?: (done: number, total: number) => void,
): Promise<ContentMap> {
  const lang = String([book.metadata?.language].flat()[0] ?? '');
  const apparatus = new Set(
    (book.landmarks ?? [])
      .filter((mark) => mark.type?.some((type) => APPARATUS.has(type)))
      .map((mark) => (mark.href ? book.resolveHref(mark.href)?.index : undefined))
      .filter((index): index is number => index !== undefined),
  );
  const sections: ContentSection[] = [];
  for (const [index, section] of book.sections.entries()) {
    let text = '';
    let counts = false;
    try {
      const doc = await section.createDocument();
      text = extractText(doc.querySelector('body') ?? doc.documentElement).text;
      counts = countsForProgress(section, doc, apparatus, index);
    } catch (error) {
      console.warn(`Chapter ${index} could not be indexed`, error);
    }
    sections.push({ index, href: section.id, text, sentences: splitSentences(text, lang), countsForProgress: counts });
    onProgress?.(index + 1, book.sections.length);
    // Leave the screen responsive: DOMParser is not available in a worker.
    await new Promise((resolve) => setTimeout(resolve));
  }
  return { textIndexVersion: TEXT_INDEX_VERSION, fileSha256, lang, sections };
}
