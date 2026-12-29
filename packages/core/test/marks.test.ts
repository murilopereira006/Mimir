import { describe, expect, it } from 'vitest';
import { toMarkdown } from '../src/markdown.ts';
import {
  bySize,
  expandToParagraphs,
  expandToSentences,
  flatten,
  overlaps,
  remapRanges,
  snapToWords,
} from '../src/marks.ts';
import { splitSentences } from '../src/sentences.ts';

describe('selection limits', () => {
  const text = 'Primeira frase aqui. Segunda frase, maior.\nOutro parágrafo.';

  it('widens to whole words and trims spaces', () => {
    expect(text.slice(...snapToWords(text, 3, 12))).toBe('Primeira fra'.replace('fra', 'frase'));
    expect(text.slice(...snapToWords(text, 8, 15))).toBe('frase');
  });

  it('expands to the sentence and to the paragraph', () => {
    const section = { sentences: splitSentences(text, 'pt-BR') };
    expect(text.slice(...expandToSentences(section, 24, 27))).toBe('Segunda frase, maior.');
    expect(text.slice(...expandToParagraphs(text, 24, 27))).toBe('Primeira frase aqui. Segunda frase, maior.');
    expect(text.slice(...expandToParagraphs(text, 45, 48))).toBe('Outro parágrafo.');
  });
});

describe('overlapping marks', () => {
  it('never adds up backgrounds: the common part takes the most recent and is flagged', () => {
    expect(
      flatten([
        { id: 'old', start: 0, end: 10 },
        { id: 'new', start: 5, end: 15 },
      ]),
    ).toEqual([
      { start: 0, end: 5, id: 'old', count: 1 },
      { start: 5, end: 10, id: 'new', count: 2 },
      { start: 10, end: 15, id: 'new', count: 1 },
    ]);
  });

  it('lists from the smallest to the largest', () => {
    expect(
      bySize([
        { id: 'a', start: 0, end: 50 },
        { id: 'b', start: 10, end: 20 },
      ]).map((s) => s.id),
    ).toEqual(['b', 'a']);
  });

  it('does not treat touching marks as crossing', () => {
    expect(overlaps({ start: 0, end: 5 }, { start: 5, end: 9 })).toBe(false);
    expect(overlaps({ start: 0, end: 6 }, { start: 5, end: 9 })).toBe(true);
  });
});

describe('a new version of the file', () => {
  const make = (text: string) => ({ href: 'c.xhtml', index: 0, text, sentences: splitSentences(text, 'pt-BR') });

  it('keeps read sentences read after text is inserted before them', () => {
    const before = make('Uma frase lida. Outra ainda não.');
    const after = make('Aviso novo. Uma frase lida. Outra ainda não.');
    const [range] = remapRanges([before], [after], [[0, 16]]);
    expect(after.text.slice(...(range as [number, number])).trim()).toBe('Uma frase lida.');
  });
});

it('escapes book text in Markdown', () => {
  const md = toMarkdown([
    { book: '# Livro', authors: '', kind: 'Lápis', quote: '<script>[x](y)', comment: '', createdAt: 0, tags: ['a b'] },
  ]);
  expect(md).toContain('# \\# Livro');
  expect(md).toContain('\\<script\\>\\[x\\](y)');
  expect(md).toContain('#a-b');
});
