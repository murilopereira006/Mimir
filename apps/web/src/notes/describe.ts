import type { NoteExport } from '@mimir/core';
import type { Annotation } from '@mimir/database';
import { t } from '../i18n.ts';
import type { Notes } from './useNotes.ts';

export const categoryOf = (notes: Notes, a: Annotation) => notes.categories.find((c) => c.id === a.postit?.categoryId);

/** The name of what a mark is: its category, or the kind of mark. */
export const kindName = (notes: Notes, a: Annotation): string =>
  categoryOf(notes, a)?.name ?? (a.kind === 'postit' ? t.postit : a.kind === 'pencil' ? t.pencil : t.bookmark);

const nameIn = (list: { id: string; name: string }[], id: string | null | undefined) =>
  list.find((x) => x.id === id)?.name;

export const toExport = (notes: Notes, a: Annotation): NoteExport => ({
  book: a.bookTitle,
  authors: a.authors,
  kind: kindName(notes, a),
  quote: a.anchor.exact,
  comment: a.comment,
  createdAt: a.createdAt,
  title: a.postit?.title,
  category: categoryOf(notes, a)?.name,
  person: nameIn(notes.people, a.postit?.personId),
  project: nameIn(notes.projects, a.postit?.projectId),
  state: a.postit ? t.states[a.postit.state] : undefined,
  tags: a.tags,
});
