/** Everything about one mark. Closing saves what was typed: nothing written here is discarded. */
import { type Candidate, type ContentMap, quoteAt } from '@mimir/core';
import type { Annotation, PostItState, Revision } from '@mimir/database';
import { Button, Icon, Segmented, Select, Sheet, TextField } from '@mimir/ui';
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { openReader } from '../navigation.ts';
import type { Storage } from '../platform/index.ts';
import { loadMap } from '../reader/load-map.ts';
import { colorOf, iconOf } from './categories.ts';
import type { Notes } from './useNotes.ts';

const NEW = 'new';

/** Where the passage may be in the current file, for the user to choose. */
function Relocate({ storage, note, onDone }: { storage: Storage; note: Annotation; onDone: () => void }) {
  const [map, setMap] = useState<ContentMap | null>(null);
  useEffect(() => {
    if (note.anchor.status !== 'confirm') return;
    const load = async () => {
      const files = await storage.library.files(note.editionId);
      const current = files.find((f) => f.fileId === note.fileId);
      if (current) setMap(await loadMap(current.sha256));
    };
    load().catch((error) => console.warn('Candidates could not be shown', error));
  }, [storage, note]);

  const choose = async (candidate: Candidate) => {
    const section = map?.sections[candidate.section];
    if (!map || !section) return;
    await storage.notebook.place(
      note.id,
      note.fileId,
      quoteAt(section, candidate.start, candidate.end),
      map.textIndexVersion,
    );
    onDone();
  };

  return (
    <div className="relocate">
      <p className="warning">
        <Icon name="alert" size={18} />
        {note.anchor.status === 'confirm' ? t.toConfirmHint : t.unplacedHint}
      </p>
      {map && (
        <ul className="hits">
          {note.anchor.candidates.map((c) => {
            const text = map.sections[c.section]?.text ?? '';
            return (
              <li key={`${c.section}:${c.start}`}>
                <button type="button" onClick={() => void choose(c)}>
                  {text.slice(Math.max(0, c.start - 60), c.start)}
                  <mark>{text.slice(c.start, c.end)}</mark>
                  {text.slice(c.end, c.end + 60)}
                  <small>{t.useThis}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {note.bookPresent && (
        <Button kind="outline" onClick={() => openReader(note.fileId, { place: note.id })}>
          {t.pickManually}
        </Button>
      )}
    </div>
  );
}

export function AnnotationSheet(props: {
  storage: Storage;
  notes: Notes;
  note: Annotation;
  /** Absent in the reader, where the passage is already on screen. */
  canOpen?: boolean;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { storage, notes, note } = props;
  const { notebook } = storage;
  const [comment, setComment] = useState(note.comment);
  const [title, setTitle] = useState(note.postit?.title ?? '');
  const [categoryId, setCategory] = useState(note.postit?.categoryId ?? '');
  const [personId, setPerson] = useState(note.postit?.personId ?? '');
  const [projectId, setProject] = useState(note.postit?.projectId ?? '');
  const [personName, setPersonName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [state, setState] = useState<PostItState>(note.postit?.state ?? 'pending');
  const [tags, setTags] = useState(note.tags.join(', '));
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    notebook
      .revisions(note.id)
      .then(setRevisions)
      .catch((error) => console.warn('Versions not read', error));
  }, [notebook, note.id]);

  const save = async () => {
    await notebook.setComment(note.id, comment);
    const names = tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (names.join('\n') !== note.tags.join('\n')) await notebook.setTags(note.id, names);
    if (note.postit) {
      const resolve = async (table: 'people' | 'projects', id: string, name: string) => {
        if (id !== NEW) return id || null;
        return name.trim() ? notebook.saveNamed(table, { name }) : null;
      };
      await notebook.updatePostIt(note.id, {
        title: title.trim(),
        categoryId,
        state,
        personId: await resolve('people', personId, personName),
        projectId: await resolve('projects', projectId, projectName),
      });
    }
  };

  // Escape or a second tap while saving must not save twice: a new person would be created twice.
  const closing = useRef(false);
  const close = async (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    try {
      await save();
    } catch (error) {
      console.error('The mark was not saved', error);
      closing.current = false;
      setFailed(true);
      return;
    }
    props.onChanged();
    props.onClose();
    then?.();
  };

  const choices = (list: { id: string; name: string }[], newLabel: string) => [
    { value: '', label: t.none },
    ...list.map((x) => ({ value: x.id, label: x.name })),
    { value: NEW, label: newLabel },
  ];

  return (
    <Sheet title={note.postit ? t.editPostit : t.editMark} closeLabel={t.close} onClose={() => void close()}>
      <blockquote>
        {note.anchor.exact}
        <small>{note.bookTitle}</small>
      </blockquote>
      {note.anchor.status !== 'placed' && (
        <Relocate
          storage={storage}
          note={note}
          onDone={() => {
            props.onChanged();
            props.onClose();
          }}
        />
      )}
      {note.postit && (
        <>
          <fieldset className="choices">
            <legend>{t.category}</legend>
            {notes.categories.map((c) => (
              <label key={c.id} style={{ background: c.id === categoryId ? colorOf(c.color) : undefined }}>
                <input type="radio" name="category" checked={c.id === categoryId} onChange={() => setCategory(c.id)} />
                <Icon name={iconOf(c.icon)} size={18} />
                {c.name}
              </label>
            ))}
          </fieldset>
          <TextField label={t.title} value={title} onChange={setTitle} maxLength={200} />
        </>
      )}
      <TextField label={t.commentField} value={comment} onChange={setComment} multiline maxLength={20000} />
      {note.postit && (
        <>
          <Select label={t.person} value={personId} onChange={setPerson} options={choices(notes.people, t.newPerson)} />
          {personId === NEW && <TextField label={t.newName} value={personName} onChange={setPersonName} />}
          <Select
            label={t.project}
            value={projectId}
            onChange={setProject}
            options={choices(notes.projects, t.newProject)}
          />
          {projectId === NEW && <TextField label={t.newName} value={projectName} onChange={setProjectName} />}
          <Segmented
            label={t.state}
            value={state}
            onChange={setState}
            options={(['pending', 'resolved', 'archived'] as const).map((v) => ({ value: v, label: t.states[v] }))}
          />
        </>
      )}
      <TextField label={t.tags} value={tags} onChange={setTags} maxLength={400} />
      <p className="count">{t.privateHint}</p>
      {revisions.length > 1 && (
        <details>
          <summary>{t.versions(revisions.length - 1)}</summary>
          <ul className="revisions">
            {revisions.slice(1).map((r) => (
              <li key={r.id}>
                <small>{new Date(r.createdAt).toLocaleString('pt-BR')}</small>
                <span>{r.body || t.emptyComment}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {failed && (
        <p className="warning" role="alert">
          {t.notSaved}
        </p>
      )}
      <div className="actions">
        <Button
          kind="danger"
          icon="trash"
          onClick={() => void close(() => notebook.remove(note.id).then(props.onChanged))}
        >
          {t.toTrash}
        </Button>
        {props.canOpen && note.bookPresent && (
          <Button
            kind="outline"
            icon="book"
            onClick={() => void close(() => openReader(note.fileId, { mark: note.id }))}
          >
            {t.openPassage}
          </Button>
        )}
        <Button icon="check" onClick={() => void close()}>
          {t.save}
        </Button>
      </div>
    </Sheet>
  );
}
