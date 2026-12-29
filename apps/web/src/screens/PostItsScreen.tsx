/** Post-its answer "what do I still have to do?" (POS-04, POS-05). */
import type { Annotation, PostItState } from '@mimir/database';
import { Button, EmptyState, Segmented } from '@mimir/ui';
import { useState } from 'react';
import { t } from '../i18n.ts';
import { AnnotationSheet } from '../notes/AnnotationSheet.tsx';
import { NoteCard } from '../notes/NoteCard.tsx';
import { type Notes, useNotes } from '../notes/useNotes.ts';
import type { Storage } from '../platform/index.ts';
import { useSync } from '../sync/useSync.ts';

type Group = 'category' | 'person' | 'project';
type State = PostItState | 'all';

interface Section {
  key: string;
  name: string;
  items: Annotation[];
}

const keyOf = (a: Annotation, group: Group): string =>
  (group === 'category' ? a.postit?.categoryId : group === 'person' ? a.postit?.personId : a.postit?.projectId) ?? '';

function sections(notes: Notes, items: Annotation[], group: Group): Section[] {
  const named = group === 'category' ? notes.categories : group === 'person' ? notes.people : notes.projects;
  const rest = group === 'person' ? t.noPerson : t.noProject;
  return [...named, { id: '', name: rest }]
    .map(({ id, name }) => ({ key: id, name, items: items.filter((a) => keyOf(a, group) === id) }))
    .filter((s) => s.items.length > 0);
}

export function PostItsScreen({ storage }: { storage: Storage }) {
  const { revision } = useSync(storage.sync);
  const { notes, refresh } = useNotes(storage.notebook, undefined, revision);
  const [state, setState] = useState<State>('pending');
  const [group, setGroup] = useState<Group>('category');
  /** Everything about one person or project, from every book and in every state. */
  const [only, setOnly] = useState<{ group: Group; key: string; name: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  if (!notes) return null;

  const all = notes.annotations.filter((a) => a.postit).reverse();
  const items = all.filter(
    (a) => (state === 'all' || a.postit?.state === state) && (!only || keyOf(a, only.group) === only.key),
  );
  const edited = notes.annotations.find((a) => a.id === editing);
  const shownGroup: Group = only ? 'category' : group;

  const toggle = async (a: Annotation) => {
    await storage.notebook.updatePostIt(a.id, { state: a.postit?.state === 'pending' ? 'resolved' : 'pending' });
    await refresh();
  };

  return (
    <main className="screen with-nav">
      <h1>{only ? only.name : t.postits}</h1>
      {only && (
        <Button
          kind="ghost"
          icon="back"
          onClick={() => {
            setOnly(null);
            setState('pending');
          }}
        >
          {t.seeAll}
        </Button>
      )}
      <Segmented
        label={t.state}
        value={state}
        onChange={setState}
        options={[
          ...(['pending', 'resolved', 'archived'] as const).map((v) => ({ value: v as State, label: t.states[v] })),
          { value: 'all' as State, label: t.statesAll },
        ]}
      />
      {!only && (
        <Segmented
          label={t.groupBy}
          value={group}
          onChange={setGroup}
          options={(['category', 'person', 'project'] as const).map((v) => ({ value: v, label: t.groups[v] }))}
        />
      )}
      {items.length === 0 && <EmptyState icon="postit" title={t.postitsEmpty} body={t.postitsEmptyBody} />}
      {sections(notes, items, shownGroup).map((section) => (
        <section key={section.key}>
          <div className="toolbar">
            <h2>{section.name}</h2>
            {!only && shownGroup !== 'category' && section.key && (
              <Button
                kind="ghost"
                onClick={() => {
                  setOnly({ group: shownGroup, key: section.key, name: section.name });
                  setState('all');
                }}
              >
                {t.everythingOf(section.name)}
              </Button>
            )}
          </div>
          <ul className="notes">
            {section.items.map((note) => (
              <li key={note.id} className="postit-item">
                <ul className="notes">
                  <NoteCard notes={notes} note={note} onEdit={() => setEditing(note.id)} />
                </ul>
                <Button
                  kind="ghost"
                  icon={note.postit?.state === 'pending' ? 'check' : 'undo'}
                  onClick={() => void toggle(note)}
                >
                  {note.postit?.state === 'pending' ? t.resolve : t.reopen}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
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
