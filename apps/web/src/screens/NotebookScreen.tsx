/** The Caderno: every mark of every book (CAD-01 to CAD-06). */
import { toMarkdown } from '@mimir/core';
import { type Annotation, exportBackup } from '@mimir/database';
import { Button, EmptyState, Icon, Segmented, Select, Sheet } from '@mimir/ui';
import { useMemo, useState } from 'react';
import { t } from '../i18n.ts';
import { AnnotationSheet } from '../notes/AnnotationSheet.tsx';
import { kindName, toExport } from '../notes/describe.ts';
import { exportFile } from '../notes/export.ts';
import { NoteCard } from '../notes/NoteCard.tsx';
import { type Notes, useNotes } from '../notes/useNotes.ts';
import type { Storage } from '../platform/index.ts';
import { useSync } from '../sync/useSync.ts';

const PAGE = 100;
const DAYS = { all: 0, week: 7, month: 30, year: 365 } as const;
type Sort = 'created' | 'updated' | 'position';

interface Filters {
  book: string;
  author: string;
  category: string;
  project: string;
  tag: string;
  period: keyof typeof DAYS;
}

const NO_FILTERS: Filters = { book: '', author: '', category: '', project: '', tag: '', period: 'all' };

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase();

const SORTS: Record<Sort, (a: Annotation, b: Annotation) => number> = {
  created: (a, b) => b.createdAt - a.createdAt,
  updated: (a, b) => b.updatedAt - a.updatedAt,
  position: (a, b) =>
    a.bookTitle.localeCompare(b.bookTitle) || a.anchor.section - b.anchor.section || a.anchor.start - b.anchor.start,
};

function select(notes: Notes, query: string, filters: Filters, sort: Sort): Annotation[] {
  const needle = fold(query.trim());
  const since = DAYS[filters.period] ? Date.now() - DAYS[filters.period] * 86_400_000 : 0;
  return notes.annotations
    .filter(
      (a) =>
        (!filters.book || a.editionId === filters.book) &&
        (!filters.author || a.authors === filters.author) &&
        (!filters.category || (a.postit?.categoryId ?? a.kind) === filters.category) &&
        (!filters.project || a.postit?.projectId === filters.project) &&
        (!filters.tag || a.tags.includes(filters.tag)) &&
        a.createdAt >= since &&
        (!needle || fold(`${a.anchor.exact} ${a.comment} ${a.postit?.title ?? ''}`).includes(needle)),
    )
    .sort(SORTS[sort]);
}

const unique = (values: [value: string, label: string][]) => [
  { value: '', label: t.any },
  ...[...new Map(values.filter(([value]) => value))]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([value, label]) => ({ value, label })),
];

export function NotebookScreen({ storage }: { storage: Storage }) {
  const { revision } = useSync(storage.sync);
  const { notes, refresh } = useNotes(storage.notebook, undefined, revision);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<Sort>('created');
  const [filtering, setFiltering] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [message, setMessage] = useState('');
  const found = useMemo(() => (notes ? select(notes, query, filters, sort) : []), [notes, query, filters, sort]);
  if (!notes) return null;

  const change = (patch: Partial<Filters>) => {
    setFilters({ ...filters, ...patch });
    setShown(PAGE);
  };
  const save = async (name: string, mime: string, content: () => Promise<string> | string) =>
    setMessage(await exportFile(name, mime, content));
  const edited = notes.annotations.find((a) => a.id === editing);
  const active = Object.entries(filters).some(([key, value]) => value !== NO_FILTERS[key as keyof Filters]);

  return (
    <main className="screen with-nav">
      <h1>{t.notebook}</h1>
      {notes.annotations.length === 0 ? (
        <EmptyState icon="notebook" title={t.notebookEmpty} body={t.notebookEmptyBody} />
      ) : (
        <>
          <label className="search-field">
            <Icon name="search" size={18} />
            <span className="visually-hidden">{t.searchNotes}</span>
            <input type="search" value={query} placeholder={t.searchNotes} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="toolbar">
            <Button kind="outline" icon="filter" onClick={() => setFiltering(true)}>
              {t.filters}
            </Button>
            {active && (
              <Button kind="ghost" onClick={() => change(NO_FILTERS)}>
                {t.clearFilters}
              </Button>
            )}
            <Button
              kind="ghost"
              icon="download"
              onClick={() =>
                void save('mimir-notas.md', 'text/markdown', () => toMarkdown(found.map((a) => toExport(notes, a))))
              }
            >
              {t.exportMarkdown}
            </Button>
            <Button
              kind="ghost"
              icon="download"
              onClick={() =>
                void save('mimir.json', 'application/json', async () =>
                  JSON.stringify(await exportBackup(storage.database)),
                )
              }
            >
              {t.exportJson}
            </Button>
          </div>
          <p className="count" role="status">
            {message || (found.length === 0 ? t.noNotes : t.notes(found.length))}
          </p>
          <ul className="notes">
            {found.slice(0, shown).map((note) => (
              <NoteCard key={note.id} notes={notes} note={note} onEdit={() => setEditing(note.id)} />
            ))}
          </ul>
          {found.length > shown && (
            <Button kind="outline" onClick={() => setShown(shown + PAGE)}>
              {t.showMore}
            </Button>
          )}
        </>
      )}

      {filtering && (
        <Sheet title={t.filters} closeLabel={t.close} onClose={() => setFiltering(false)}>
          <Select
            label={t.book}
            value={filters.book}
            onChange={(book) => change({ book })}
            options={unique(notes.annotations.map((a) => [a.editionId, a.bookTitle]))}
          />
          <Select
            label={t.author}
            value={filters.author}
            onChange={(author) => change({ author })}
            options={unique(notes.annotations.map((a) => [a.authors, a.authors]))}
          />
          <Select
            label={t.kind}
            value={filters.category}
            onChange={(category) => change({ category })}
            options={unique(notes.annotations.map((a) => [a.postit?.categoryId ?? a.kind, kindName(notes, a)]))}
          />
          <Select
            label={t.project}
            value={filters.project}
            onChange={(project) => change({ project })}
            options={unique(notes.projects.map((p) => [p.id, p.name]))}
          />
          <Select
            label={t.tag}
            value={filters.tag}
            onChange={(tag) => change({ tag })}
            options={unique(notes.annotations.flatMap((a) => a.tags.map((tag): [string, string] => [tag, tag])))}
          />
          <Segmented
            label={t.since}
            value={filters.period}
            onChange={(period) => change({ period })}
            options={(['all', 'week', 'month', 'year'] as const).map((v) => ({ value: v, label: t.periods[v] }))}
          />
          <Segmented
            label={t.sort}
            value={sort}
            onChange={setSort}
            options={(['created', 'updated', 'position'] as const).map((v) => ({ value: v, label: t.sorts[v] }))}
          />
        </Sheet>
      )}

      {edited && (
        <AnnotationSheet
          key={edited.id}
          storage={storage}
          notes={notes}
          note={edited}
          canOpen
          onChanged={() => void refresh()}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}
