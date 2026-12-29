/** Notes as plain Markdown. Book text and notes are untrusted: they are escaped, never interpreted. */
export interface NoteExport {
  book: string;
  authors: string;
  kind: string;
  quote: string;
  comment: string;
  createdAt: number;
  title?: string;
  category?: string;
  person?: string;
  project?: string;
  state?: string;
  tags: readonly string[];
}

const escapeMd = (text: string): string => text.replace(/[\\`*_[\]<>#|]/g, '\\$&');
const line = (text: string): string => escapeMd(text.replace(/\s+/g, ' ').trim());
const block = (text: string): string => escapeMd(text).split('\n').join('\n> ');

export function toMarkdown(notes: readonly NoteExport[]): string {
  const books = new Map<string, NoteExport[]>();
  for (const note of notes) {
    const key = `${note.book}\n${note.authors}`;
    books.set(key, [...(books.get(key) ?? []), note]);
  }
  const out: string[] = [];
  for (const group of books.values()) {
    const [first] = group as [NoteExport];
    out.push(`# ${line(first.book)}`, '');
    if (first.authors) out.push(line(first.authors), '');
    for (const note of group) {
      const heading = [note.category ?? note.kind, note.title].filter(Boolean).join(': ');
      out.push(`## ${line(heading)}`, '', `> ${block(note.quote)}`, '');
      if (note.comment) out.push(escapeMd(note.comment), '');
      const meta = [
        new Date(note.createdAt).toISOString().slice(0, 10),
        note.state,
        note.person,
        note.project,
        ...note.tags.map((tag) => `#${tag.replace(/\s+/g, '-')}`),
      ].filter((v): v is string => Boolean(v));
      out.push(`_${meta.map((v) => (v.startsWith('#') ? v : line(v))).join(' · ')}_`, '');
    }
  }
  return out.join('\n');
}
