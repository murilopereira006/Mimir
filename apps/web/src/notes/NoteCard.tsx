import type { Annotation } from '@mimir/database';
import { Icon, IconButton } from '@mimir/ui';
import { t } from '../i18n.ts';
import { openReader } from '../navigation.ts';
import { colorOf, iconOf } from './categories.ts';
import { categoryOf, kindName } from './describe.ts';
import type { Notes } from './useNotes.ts';

export function KindBadge({ notes, note }: { notes: Notes; note: Annotation }) {
  const category = categoryOf(notes, note);
  return (
    <span className="badge" style={category && { background: colorOf(category.color) }}>
      <Icon name={category ? iconOf(category.icon) : note.kind === 'bookmark' ? 'bookmark' : 'pencil'} size={14} />
      {kindName(notes, note)}
    </span>
  );
}

export function NoteCard({ notes, note, onEdit }: { notes: Notes; note: Annotation; onEdit: () => void }) {
  const person = notes.people.find((p) => p.id === note.postit?.personId);
  const project = notes.projects.find((p) => p.id === note.postit?.projectId);
  const status = note.anchor.status === 'unplaced' ? t.unplaced : note.anchor.status === 'confirm' ? t.toConfirm : null;
  return (
    <li className="note">
      <button type="button" className="note-body" onClick={onEdit}>
        <span className="note-head">
          <KindBadge notes={notes} note={note} />
          {note.postit && note.postit.state !== 'pending' && <span>{t.states[note.postit.state]}</span>}
          {status && <span className="warning">{status}</span>}
          {note.conflicts.length > 0 && <span className="warning">{t.conflictBadge}</span>}
        </span>
        {note.postit?.title && <strong>{note.postit.title}</strong>}
        <q>{note.anchor.exact}</q>
        {note.comment && <span className="note-comment">{note.comment}</span>}
        <small>
          {[note.bookTitle, person?.name, project?.name, ...note.tags.map((tag) => `#${tag}`)]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </button>
      {note.bookPresent && (
        <IconButton icon="book" label={t.openPassage} onClick={() => openReader(note.fileId, { mark: note.id })} />
      )}
    </li>
  );
}
