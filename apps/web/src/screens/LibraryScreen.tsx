import type { Book, Library } from '@mimir/database';
import { Button, EmptyState, Icon, IconButton, ProgressBar, Sheet } from '@mimir/ui';
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { type ImportResult, importFiles } from '../importer.ts';
import { openReader } from '../navigation.ts';
import { readFile, removeFile } from '../platform/files.ts';
import { isNative } from '../platform/index.ts';

const canPickFolders =
  !isNative && 'webkitdirectory' in HTMLInputElement.prototype && matchMedia('(pointer: fine)').matches;

function Cover({ book }: { book: Book }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!book.hasCover) return;
    let made: string | null = null;
    let gone = false;
    readFile('covers', book.sha256)
      .then((file) => {
        if (!file || gone) return;
        made = URL.createObjectURL(file);
        setUrl(made);
      })
      .catch((error) => console.warn('Cover not read', error));
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [book.sha256, book.hasCover]);
  if (url) return <img className="cover" src={url} alt="" />;
  // A book without cover art shows its title on one of the design gradients.
  const tone = Number.parseInt(book.sha256.slice(0, 2), 16) % 8;
  return (
    <span className={`cover cover-${tone}`} aria-hidden="true">
      {book.title}
    </span>
  );
}

const status = (book: Book) => (book.status === 'finished' ? t.finished : t.percentRead(book.percentage));

export function LibraryScreen({ library }: { library: Library }) {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<{ file: string; step: string } | null>(null);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [selected, setSelected] = useState<Book | null>(null);
  const [dragging, setDragging] = useState(false);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => setBooks(await library.list()), [library]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async (files: File[]) => {
    if (busy || files.length === 0) return;
    const done = await importFiles(library, files, (file, step) => setBusy({ file, step }));
    setBusy(null);
    await refresh();
    // A single book that went in needs no summary.
    if (done.length > 1 || done.some((r) => !r.ok || r.message !== t.added)) setResults(done);
  };
  const picked = (event: ChangeEvent<HTMLInputElement>, onlyEpub: boolean) => {
    const files = [...(event.target.files ?? [])].filter((f) => !onlyEpub || /\.epub$/i.test(f.name));
    event.target.value = '';
    void add(files);
  };
  const dropped = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void add([...event.dataTransfer.files]);
  };

  const remove = async (book: Book) => {
    setSelected(null);
    await library.remove(book);
    // Only the copy on this device goes; the original file the user imported is untouched.
    await Promise.all([
      removeFile('books', book.sha256),
      removeFile('maps', book.sha256),
      removeFile('covers', book.sha256),
    ]);
    await refresh();
  };

  if (!books) return null;
  const needle = query.trim().toLocaleLowerCase();
  const shown = books.filter((b) => `${b.title} ${b.authors}`.toLocaleLowerCase().includes(needle));
  const current = books.find((b) => b.lastReadAt !== null && b.status !== 'finished');

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping files is a shortcut; the import button does the same.
    <main
      className="library"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => event.currentTarget === event.target && setDragging(false)}
      onDrop={dropped}
    >
      <header className="library-header">
        <img src="./mimir-logo.svg" alt="Mimir" height="36" />
        <div className="library-actions">
          {canPickFolders && books.length > 0 && (
            <Button kind="outline" onClick={() => folderInput.current?.click()} disabled={busy !== null}>
              {t.importFolder}
            </Button>
          )}
          {books.length > 0 && (
            <Button icon="plus" onClick={() => filesInput.current?.click()} disabled={busy !== null}>
              {t.import}
            </Button>
          )}
        </div>
      </header>
      <input
        ref={filesInput}
        data-testid="import-input"
        type="file"
        accept=".epub,application/epub+zip"
        multiple
        hidden
        onChange={(e) => picked(e, false)}
      />
      {canPickFolders && (
        <input
          ref={folderInput}
          type="file"
          hidden
          multiple
          {...{ webkitdirectory: '' }}
          onChange={(e) => picked(e, true)}
        />
      )}

      {busy && (
        <div className="busy" role="status">
          <strong>
            {t.importing}: {busy.file}
          </strong>
          <span>{busy.step}</span>
        </div>
      )}

      {books.length === 0 ? (
        <EmptyState icon="book" title={t.emptyTitle} body={t.emptyBody}>
          <Button icon="upload" onClick={() => filesInput.current?.click()} disabled={busy !== null}>
            {t.import}
          </Button>
          {canPickFolders && (
            <Button kind="outline" onClick={() => folderInput.current?.click()} disabled={busy !== null}>
              {t.importFolder}
            </Button>
          )}
        </EmptyState>
      ) : (
        <>
          {current && !needle && (
            <section aria-labelledby="continue">
              <h2 id="continue">{t.continueReading}</h2>
              <button type="button" className="continue" onClick={() => openReader(current.fileId)}>
                <Cover book={current} />
                <span>
                  <strong>{current.title}</strong>
                  <small>{current.authors || t.unknownAuthor}</small>
                  <ProgressBar value={current.percentage} label={current.title} />
                  <small>{status(current)}</small>
                </span>
              </button>
            </section>
          )}
          <h1>{t.library}</h1>
          <label className="search-field">
            <Icon name="search" size={18} />
            <span className="visually-hidden">{t.searchLibrary}</span>
            <input
              type="search"
              value={query}
              placeholder={t.searchLibrary}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <p className="count">{shown.length === 0 ? t.noMatch : t.books(shown.length)}</p>
          <ul className="grid">
            {shown.map((book) => (
              <li key={book.fileId}>
                <button type="button" className="card" onClick={() => openReader(book.fileId)}>
                  <Cover book={book} />
                  <strong>{book.title}</strong>
                  <small>{book.authors || t.unknownAuthor}</small>
                  <ProgressBar value={book.percentage} label={book.title} />
                  <small>{status(book)}</small>
                </button>
                <IconButton icon="more" label={t.bookOptions(book.title)} onClick={() => setSelected(book)} />
              </li>
            ))}
          </ul>
        </>
      )}

      {dragging && <div className="drop">{t.dropHint}</div>}

      {selected && (
        <Sheet title={selected.title} closeLabel={t.close} onClose={() => setSelected(null)}>
          <p>{t.removeConfirm}</p>
          <div className="actions">
            <Button kind="ghost" onClick={() => setSelected(null)}>
              {t.cancel}
            </Button>
            <Button kind="danger" icon="trash" onClick={() => void remove(selected)}>
              {t.remove}
            </Button>
          </div>
        </Sheet>
      )}

      {results && (
        <Sheet title={t.importResult} closeLabel={t.close} onClose={() => setResults(null)}>
          <ul className="results">
            {results.map((r, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list; two files can share a name.
              <li key={i}>
                <Icon name={r.ok ? 'check' : 'alert'} size={18} />
                <span>
                  <strong>{r.name}</strong>
                  <small>{r.message}</small>
                </span>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </main>
  );
}
