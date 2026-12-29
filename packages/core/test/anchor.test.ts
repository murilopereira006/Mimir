import { describe, expect, it } from 'vitest';
import { type AnchorSection, quoteAt, resolveQuote } from '../src/anchor.ts';

const chapter = [
  'A leitora abriu o livro na varanda enquanto a chuva começava a cair sobre o telhado antigo.',
  'Ninguém falava sobre a seca, mas todos olhavam o céu de tempos em tempos.',
  'O vizinho pretendia erguer outra cerca. Fiquei calada.',
  'Meu pai voltou tarde e não quis comer nada naquela noite comprida.',
].join('\n');

const section = (text: string, index = 1, href = 'c1.xhtml'): AnchorSection => ({ index, href, text });
const quoteOf = (text: string, part: string) => {
  const start = text.indexOf(part);
  return quoteAt(section(text), start, start + part.length);
};
const textAt = (sections: AnchorSection[], r: { section: number; start: number; end: number }) =>
  sections.find((s) => s.index === r.section)?.text.slice(r.start, r.end);

describe('resolveQuote on an altered book', () => {
  const sentence = 'todos olhavam o céu de tempos em tempos';

  it('finds the passage after a paragraph was added before it', () => {
    const next = [section(`Uma nota nova do editor foi incluída aqui.\n${chapter}`)];
    const result = resolveQuote(quoteOf(chapter, sentence), next);
    expect(result.status).toBe('placed');
    if (result.status === 'placed') expect(textAt(next, result)).toBe(sentence);
  });

  it('finds a slightly edited passage by approximation', () => {
    const next = [section(chapter.replace('o céu de tempos', 'o ceu de tempos'))];
    const result = resolveQuote(quoteOf(chapter, sentence), next);
    expect(result).toMatchObject({ status: 'placed', method: 'fuzzy' });
    if (result.status === 'placed') expect(textAt(next, result)).toBe('todos olhavam o ceu de tempos em tempos');
  });

  it('asks for confirmation when the passage changed a lot', () => {
    const next = [section(chapter.replace(sentence, 'todos espiavam o alto de tempos em tempos'))];
    expect(resolveQuote(quoteOf(chapter, sentence), next).status).toBe('confirm');
  });

  it('keeps it without position when the text is gone, never guessing', () => {
    const next = [section('Um capítulo inteiramente diferente, sobre outro assunto qualquer e sem relação.')];
    expect(resolveQuote(quoteOf(chapter, sentence), next).status).toBe('unplaced');
  });

  it('asks when a short repeated phrase has more than one place', () => {
    const next = [section(`${chapter}\n${chapter}`)];
    const result = resolveQuote(quoteOf(chapter, 'Fiquei calada.'), next);
    expect(result.status).toBe('confirm');
    if (result.status === 'confirm') expect(result.candidates.length).toBe(2);
  });

  it('follows a passage that moved to the next chapter', () => {
    const next = [section('Abertura nova.'), section(chapter, 2, 'c2.xhtml')];
    const result = resolveQuote(quoteOf(chapter, sentence), next);
    expect(result).toMatchObject({ status: 'placed', section: 2 });
  });

  it('follows the chapter file when chapters are renumbered', () => {
    const next = [section('Prefácio novo.', 1, 'pre.xhtml'), section(chapter, 2, 'c1.xhtml')];
    expect(resolveQuote(quoteOf(chapter, sentence), next)).toMatchObject({ status: 'placed', section: 2 });
  });
});
