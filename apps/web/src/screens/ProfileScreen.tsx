/** Data, trash and the lists that organise post-its. */
import { type Annotation, BackupError, type Category, exportBackup, importBackup, type Named } from '@mimir/database';
import { Button, EmptyState, Icon, IconButton, Segmented, Select, Sheet, TextField } from '@mimir/ui';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { COLOR_NAMES, colorOf, ICONS, iconOf } from '../notes/categories.ts';
import { exportFile } from '../notes/export.ts';
import { type Notes, useNotes } from '../notes/useNotes.ts';
import type { Storage } from '../platform/index.ts';
import { useSync } from '../sync/useSync.ts';
import { ServerSection } from './ServerSection.tsx';

const MAX_BACKUP = 100 * 1024 * 1024;

type Draft = Omit<Category, 'id'> & { id?: string };
type Table = 'people' | 'projects';

function CategoryForm(props: { storage: Storage; categories: Category[]; initial: Draft; onDone: () => void }) {
  const [draft, setDraft] = useState(props.initial);
  const others = props.categories.filter((c) => c.id !== draft.id);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? '');
  const save = async () => {
    if (draft.name.trim()) await props.storage.notebook.saveCategory(draft);
    props.onDone();
  };
  return (
    <Sheet title={draft.id ? t.edit(props.initial.name) : t.newCategory} closeLabel={t.close} onClose={props.onDone}>
      <TextField
        label={t.newName}
        value={draft.name}
        onChange={(name) => setDraft({ ...draft, name })}
        maxLength={40}
      />
      <Select
        label={t.color}
        value={draft.color}
        onChange={(color) => setDraft({ ...draft, color })}
        options={COLOR_NAMES.map((value) => ({ value, label: t.colors[value] }))}
      />
      <Select
        label={t.icon}
        value={draft.icon}
        onChange={(icon) => setDraft({ ...draft, icon })}
        options={ICONS.map((value) => ({ value, label: t.icons[value] }))}
      />
      <p className="badge" style={{ background: colorOf(draft.color) }}>
        <Icon name={iconOf(draft.icon)} size={14} />
        {draft.name}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={draft.favorite}
          onChange={(e) => setDraft({ ...draft, favorite: e.target.checked })}
        />
        {t.inBar}
      </label>
      <div className="actions">
        <Button icon="check" disabled={!draft.name.trim()} onClick={() => void save()}>
          {t.save}
        </Button>
      </div>
      {draft.id && others.length > 0 && (
        <>
          <Select
            label={t.movePostits}
            value={moveTo}
            onChange={setMoveTo}
            options={others.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Button
            kind="danger"
            icon="trash"
            onClick={() => void props.storage.notebook.deleteCategory(draft.id as string, moveTo).then(props.onDone)}
          >
            {t.delete}
          </Button>
        </>
      )}
    </Sheet>
  );
}

function NamedList(props: { storage: Storage; table: Table; title: string; items: Named[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<{ id?: string; name: string; note: string } | null>(null);
  const done = () => {
    setEditing(null);
    props.onChanged();
  };
  const { notebook } = props.storage;
  return (
    <section>
      <h2>{props.title}</h2>
      <ul className="list">
        {props.items.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => setEditing(item)} aria-label={t.edit(item.name)}>
              {item.name}
            </button>
          </li>
        ))}
      </ul>
      <Button kind="outline" icon="plus" onClick={() => setEditing({ name: '', note: '' })}>
        {props.table === 'people' ? t.newPerson : t.newProject}
      </Button>
      {editing && (
        <Sheet title={props.title} closeLabel={t.close} onClose={() => setEditing(null)}>
          <TextField
            label={t.newName}
            value={editing.name}
            onChange={(name) => setEditing({ ...editing, name })}
            maxLength={120}
          />
          <TextField
            label={t.commentField}
            value={editing.note}
            onChange={(note) => setEditing({ ...editing, note })}
            multiline
          />
          <div className="actions">
            {editing.id && (
              <Button
                kind="danger"
                icon="trash"
                onClick={() => void notebook.deleteNamed(props.table, editing.id as string).then(done)}
              >
                {t.delete}
              </Button>
            )}
            <Button
              icon="check"
              disabled={!editing.name.trim()}
              onClick={() => void notebook.saveNamed(props.table, editing).then(done)}
            >
              {t.save}
            </Button>
          </div>
          {editing.id && <p className="count">{t.deleteNamedHint}</p>}
        </Sheet>
      )}
    </section>
  );
}

function Categories({ storage, notes, onChanged }: { storage: Storage; notes: Notes; onChanged: () => void }) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const move = async (index: number, by: number) => {
    const ids = notes.categories.map((c) => c.id);
    const [id] = ids.splice(index, 1);
    if (id) ids.splice(index + by, 0, id);
    await storage.notebook.reorderCategories(ids);
    onChanged();
  };
  return (
    <section>
      <h2>{t.categories}</h2>
      <ul className="list">
        {notes.categories.map((c, i) => (
          <li key={c.id}>
            <button type="button" onClick={() => setEditing(c)} aria-label={t.edit(c.name)}>
              <span className="swatch" style={{ background: colorOf(c.color) }}>
                <Icon name={iconOf(c.icon)} size={18} />
              </span>
              {c.name}
              {c.favorite && <small>{t.inBar}</small>}
            </button>
            <IconButton icon="up" label={t.moveUp(c.name)} disabled={i === 0} onClick={() => void move(i, -1)} />
            <IconButton
              icon="down"
              label={t.moveDown(c.name)}
              disabled={i === notes.categories.length - 1}
              onClick={() => void move(i, 1)}
            />
          </li>
        ))}
      </ul>
      <Button
        kind="outline"
        icon="plus"
        onClick={() => setEditing({ name: '', color: 'orange', icon: 'flag', favorite: false })}
      >
        {t.newCategory}
      </Button>
      {editing && (
        <CategoryForm
          storage={storage}
          categories={notes.categories}
          initial={editing}
          onDone={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function Trash({ storage, revision }: { storage: Storage; revision: number }) {
  const [items, setItems] = useState<Annotation[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const { notebook } = storage;
  const refresh = useCallback(async () => setItems(await notebook.list({ trashed: true })), [notebook]);
  useEffect(() => {
    void revision;
    void refresh();
  }, [refresh, revision]);
  if (!items) return null;
  return (
    <section>
      <h2>{t.trash}</h2>
      <p className="count">{items.length ? t.trashHint : t.trashEmpty}</p>
      <ul className="list">
        {items.map((a) => (
          <li key={a.id}>
            <span>
              <q>{a.anchor.exact}</q>
              <small>{a.bookTitle}</small>
            </span>
            <Button kind="ghost" icon="undo" onClick={() => void notebook.restore(a.id).then(refresh)}>
              {t.restore}
            </Button>
          </li>
        ))}
      </ul>
      {items.length > 0 && (
        <Button kind="danger" icon="trash" onClick={() => setConfirming(true)}>
          {t.emptyTrash}
        </Button>
      )}
      {confirming && (
        <Sheet title={t.emptyTrash} closeLabel={t.close} onClose={() => setConfirming(false)}>
          <p>{t.emptyTrashConfirm(items.length)}</p>
          <div className="actions">
            <Button kind="ghost" onClick={() => setConfirming(false)}>
              {t.cancel}
            </Button>
            <Button
              kind="danger"
              onClick={() => {
                setConfirming(false);
                void notebook.purge(items.map((a) => a.id)).then(refresh);
              }}
            >
              {t.deleteForever}
            </Button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

export function ProfileScreen({ storage }: { storage: Storage }) {
  const { revision } = useSync(storage.sync);
  const { notes, refresh } = useNotes(storage.notebook, undefined, revision);
  const [hand, setHand] = useState<'right' | 'left'>('right');
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { library, database } = storage;

  useEffect(() => {
    library
      .preference('hand')
      .then((value) => setHand(value === 'left' ? 'left' : 'right'))
      .catch((error) => console.warn('Preference not read', error));
  }, [library]);

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP) throw new BackupError('invalid');
      await importBackup(database, await file.text());
      setMessage(t.imported);
      await refresh();
    } catch (error) {
      console.warn('Backup not imported', error);
      setMessage(t.backupErrors[error instanceof BackupError ? error.code : 'invalid']);
    }
  };

  if (!notes) return <EmptyState icon="user" title={t.profile} body="" />;
  return (
    <main className="screen with-nav">
      <h1>{t.profile}</h1>
      <ServerSection storage={storage} />
      <section>
        <h2>{t.data}</h2>
        <p className="count">{t.dataHint}</p>
        <div className="toolbar">
          <Button
            kind="outline"
            icon="download"
            onClick={() =>
              void exportFile('mimir.json', 'application/json', async () =>
                JSON.stringify(await exportBackup(database)),
              ).then(setMessage)
            }
          >
            {t.exportJson}
          </Button>
          <Button kind="ghost" icon="upload" onClick={() => input.current?.click()}>
            {t.importBackup}
          </Button>
          <input
            ref={input}
            data-testid="backup-input"
            type="file"
            accept=".json,application/json"
            hidden
            onChange={restore}
          />
        </div>
        <p role="status">{message}</p>
      </section>
      <Segmented
        label={t.leftHanded}
        value={hand}
        onChange={(value) => {
          setHand(value);
          library.setPreference('hand', value).catch((error) => console.error('Not saved', error));
        }}
        options={[
          { value: 'right', label: 'Destro' },
          { value: 'left', label: 'Canhoto' },
        ]}
      />
      <Categories storage={storage} notes={notes} onChanged={() => void refresh()} />
      <NamedList
        storage={storage}
        table="people"
        title={t.people}
        items={notes.people}
        onChanged={() => void refresh()}
      />
      <NamedList
        storage={storage}
        table="projects"
        title={t.projects}
        items={notes.projects}
        onChanged={() => void refresh()}
      />
      <Trash storage={storage} revision={revision} />
    </main>
  );
}
