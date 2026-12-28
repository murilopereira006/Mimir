import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { quoteAt, recover } from '../src/anchor.ts';
import { createSanitizer, sanitizeCss } from '../src/sanitize.ts';
import { checkArchive } from '../src/zip-limits.ts';

const text = 'A primeira frase abre o capítulo. A segunda explica a ideia central com calma. A terceira encerra.';
const start = text.indexOf('A segunda');
const quote = quoteAt(text, start, start + 40);

describe('anchor recovery', () => {
  it('uses the stored position when the text is unchanged', () => {
    expect(recover(text, quote)).toMatchObject({ status: 'found', method: 'position', start });
  });
  it('finds the exact passage after an inserted paragraph', () => {
    const changed = `Nota nova da editora. ${text}`;
    expect(recover(changed, quote)).toMatchObject({ status: 'found', method: 'exact', start: start + 22 });
  });
  it('tolerates a corrected word', () => {
    const changed = text.replace('explica', 'explicou');
    const result = recover(changed, quote);
    expect(result.status).not.toBe('lost');
  });
  it('asks before choosing between identical short passages', () => {
    const repeated = 'sim, claro. outra coisa. sim, claro. fim.';
    const q = quoteAt(repeated, 0, 10);
    expect(recover(`x ${repeated}`, q).status).toBe('confirm');
  });
  it('reports a removed passage as lost instead of guessing', () => {
    expect(recover('Um capítulo completamente diferente, sem relação alguma.', quote).status).toBe('lost');
  });
});

describe('zip limits', () => {
  const entry = (name: string, compressedSize = 10, uncompressedSize = 20) => ({
    name,
    compressedSize,
    uncompressedSize,
  });
  it('accepts a normal archive', () => {
    expect(checkArchive(1000, [entry('mimetype'), entry('OEBPS/a.xhtml')])).toEqual([]);
  });
  it('rejects traversal, duplicates, bombs and links', () => {
    const problems = checkArchive(1000, [
      entry('../x'),
      entry('/etc/passwd'),
      entry('a'),
      entry('a'),
      entry('bomb', 1000, 50 * 2 ** 20),
      { ...entry('l'), isSymlink: true },
    ]);
    expect(problems).toHaveLength(5);
  });
});

describe('sanitizer', () => {
  const sanitize = createSanitizer(new JSDOM('').window as unknown as Window & typeof globalThis);
  const page = (body: string) =>
    `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${body}</body></html>`;
  it('removes active content and remote resources', () => {
    const out = sanitize(
      page(
        '<script>x()</script><img src="a.png" onerror="x()"/><img src="https://evil/x.png"/><iframe src="a"></iframe><a href="javascript:x()">l</a><form action="/"><input/></form><p>texto</p>',
      ),
      'application/xhtml+xml',
    );
    expect(out).not.toMatch(/script|onerror|evil|iframe|javascript:|<form/);
    expect(out).toContain('texto');
    expect(out).toContain('src="a.png"');
  });
  it('cleans stylesheets, including escaped forms', () => {
    const out = sanitizeCss(
      '@import "x"; a{background:u\\72l(https://evil/x)} b{position:fixed} c{background:url(blob:1)}',
    );
    expect(out).not.toMatch(/evil|@import|fixed/);
    expect(out).toContain('url(blob:1)');
  });
});
