// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { hasDrm } from '../src/archive.ts';
import { disposeView } from '../src/dispose.ts';
import { extractText } from '../src/extract.ts';
import { createSanitizer, sanitizeCss } from '../src/sanitize.ts';

const body = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;

describe('text extraction', () => {
  it('normalizes spaces and block breaks and skips hidden content', () => {
    const chapter = extractText(
      body('<h1>Um   título</h1>\n<p>Primeira <em>frase</em>.</p><script>x()</script><p hidden>não</p><p>Fim</p>'),
    );
    expect(chapter.text).toBe('Um título\nPrimeira frase.\nFim');
  });

  it('maps DOM positions to offsets and back', () => {
    const root = body('<p>Olá <b>mundo</b></p><p>  outra linha</p>');
    const chapter = extractText(root);
    const bold = root.querySelector('b')!.firstChild as Text;
    expect(chapter.offsetOf(bold, 0)).toBe(4);
    // Leading spaces of a block sit on the break before it.
    expect(chapter.offsetOf(root, 1)).toBe(chapter.text.indexOf('outra') - 1);
    expect(chapter.offsetOf(root, 2)).toBe(chapter.text.length);
    const position = chapter.positionOf(chapter.text.indexOf('linha'))!;
    expect(position.node.data.slice(position.offset)).toBe('linha');
  });

  it('keeps offsets aligned with composed characters', () => {
    const root = body('<p>café bom</p>');
    const chapter = extractText(root);
    const node = root.querySelector('p')!.firstChild as Text;
    expect(chapter.text).toBe('café bom');
    expect(chapter.offsetOf(node, node.data.indexOf('bom'))).toBe(5);
  });
});

describe('sanitisation', () => {
  const clean = createSanitizer(window as unknown as Window & typeof globalThis);

  it('removes active content and remote resources', () => {
    const out = clean(
      `<html xmlns="http://www.w3.org/1999/xhtml"><head><meta http-equiv="refresh" content="0;url=https://x.test"/></head>
       <body onload="steal()"><script>steal()</script><iframe srcdoc="x"></iframe><img src="https://x.test/a.png"/>
       <a href="javascript:steal()">a</a><form action="https://x.test"><input/></form><map><area href="other.xhtml"/></map>
       </body></html>`,
      'application/xhtml+xml',
    );
    expect(out).not.toMatch(/script|onload|srcdoc|x\.test|refresh|<form|other\.xhtml/i);
  });

  it('turns an SVG link into one the reader intercepts', () => {
    const out = clean(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="c2.xhtml"><text>x</text></a></svg>`,
      'image/svg+xml',
    );
    expect(out).toContain('href="c2.xhtml"');
    expect(out).not.toContain('xlink:href');
  });

  it('decodes CSS escapes before filtering', () => {
    expect(sanitizeCss('p{background:u\\72l(https://x.test/a)}')).not.toContain('x.test');
    expect(sanitizeCss('@\\69mport "https://x.test/a.css";')).not.toContain('x.test');
  });
});

describe('archive', () => {
  const data = (algorithm: string) =>
    `<encryption><EncryptedData><EncryptionMethod Algorithm="${algorithm}"/></EncryptedData></encryption>`;
  it('tells font obfuscation from DRM', () => {
    expect(hasDrm(data('http://www.idpf.org/2008/embedding'))).toBe(false);
    expect(hasDrm(data('http://www.w3.org/2001/04/xmlenc#aes128-cbc'))).toBe(true);
    expect(hasDrm('<encryption><EncryptedData></EncryptedData></encryption>')).toBe(true);
    expect(hasDrm('<encryption/>')).toBe(false);
  });
});

describe('dispose', () => {
  it('closes the previous view before removing it, even if closing fails', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calls: string[] = [];
    disposeView({
      close: () => {
        calls.push('close');
        throw new Error('not opened');
      },
      remove: () => calls.push('remove'),
    });
    expect(calls).toEqual(['close', 'remove']);
  });
});
