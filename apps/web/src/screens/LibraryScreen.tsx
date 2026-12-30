import { type Book, LOCAL_SOURCE, type ServerSource } from '@mimir/database';
import { Button, EmptyState, Icon, IconButton, ProgressBar, Sheet } from '@mimir/ui';
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { type ImportResult, importError, importFiles } from '../importer.ts';
import { openReader } from '../navigation.ts';
import { readFile, removeFile } from '../platform/files.ts';
import { isNative, type Storage } from '../platform/index.ts';
import { publications } from '../platform/publications.ts';
import { downloadBook } from '../sync/download.ts';
import { useSync } from '../sync/useSync.ts';
import { VersionSheet } from './VersionSheet.tsx';

const canPickFolders =
  !isNative && 'webkitdirectory' in HTMLInputElement.prototype && matchMedia('(pointer: fine)').matches;

function Cover({ book }: { book: Book }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const cover = book.coverSha256;
    if (!cover) return;
    let made: string | null = null;
    let gone = false;
    readFile('covers', cover)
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
  }, [book.coverSha256]);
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

export function LibraryScreen({ storage }: { storage: Storage }) {
  const { library, notebook, sources } = storage;
  const [books, setBooks] = useState<Book[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<{ file: string; step: string } | null>(null);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [selected, setSelected] = useState<{ book: Book; marks: number } | null>(null);
  const [versions, setVersions] = useState<Book | null>(null);
  const [dragging, setDragging] = useState(false);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  /** Books known from another device whose file is not here yet. */
  const [remote, setRemote] = useState<ReadonlySet<string>>(new Set());
  const [downloadError, setDownloadError] = useState('');
  const { connection, servers, revision } = useSync(storage.sync);
  /** Sources of each file by content hash, and the one the list is narrowed to. */
  const [origins, setOrigins] = useState<ReadonlyMap<string, string[]>>(new Map());
  const [source, setSource] = useState('');

  const refresh = useCallback(async () => {
    const list = await library.list();
    const present = await Promise.all(list.map((b) => publications.has(b.sha256)));
    setRemote(new Set(list.filter((_, i) => !present[i]).map((b) => b.fileId)));
    await sources.reconcileCopies(new Set(list.filter((_, i) => present[i]).map((b) => b.sha256)));
    setOrigins(await sources.origins());
    setBooks(list);
  }, [library, sources]);
  useEffect(() => {
    void revision;
    void refresh();
  }, [refresh, revision]);

  const fetchBook = async (book: Book, from?: ServerSource) => {
    if (busy) return false;
    setDownloadError('');
    setBusy({ file: book.title, step: t.downloading });
    try {
      await downloadBook(storage, book, from);
      await refresh();
      return true;
    } catch (error) {
      console.warn('The book was not downloaded', error);
      setDownloadError(importError(error) === t.errors.unknown ? t.downloadFailed : importError(error));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const open = async (book: Book) => {
    if (!remote.has(book.fileId) || (await fetchBook(book))) openReader(book.fileId);
  };

  /** Frees the space of this copy. The book, its progress and its notes stay. */
  const removeCopy = async (book: Book) => {
    setSelected(null);
    await Promise.all([publications.remove(book.sha256), removeFile('maps', book.sha256)]);
    await refresh();
  };

  const add = async (files: File[]) => {
    if (busy || files.length === 0) return;
    const done = await importFiles(storage, files, (file, step) => setBusy({ file, step }));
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

  const options = async (book: Book) =>
    setSelected({ book, marks: (await notebook.list({ editionId: book.editionId })).length });

  const remove = async (book: Book) => {
    setSelected(null);
    const files = await library.files(book.editionId);
    const covers = book.coverSha256 ? [removeFile('covers', book.coverSha256)] : [];
    await library.remove(book);
    // Only the copy on this device goes; the original file the user imported is untouched.
    await Promise.all(
      files.flatMap(({ sha256 }) => [publications.remove(sha256), removeFile('maps', sha256)]).concat(covers),
    );
    await refresh();
  };

  if (!books) return null;
  const needle = query.trim().toLocaleLowerCase();
  const from = (b: Book) => origins.get(b.sha256) ?? [];
  const shown = books.filter(
    (b) =>
      `${b.title} ${b.authors}`.toLocaleLowerCase().includes(needle) &&
      (!source || (source === LOCAL_SOURCE ? !remote.has(b.fileId) : from(b).includes(source))),
  );
  const current = books.find((b) => b.lastReadAt !== null && b.status !== 'finished');

  return (
    <main
      className="library with-nav"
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
          <strong>{busy.step === t.downloading ? busy.file : `${t.importing}: ${busy.file}`}</strong>
          <span>{busy.step}</span>
        </div>
      )}

      {downloadError && (
        <p className="warning" role="alert">
          {downloadError}
        </p>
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
              <button type="button" className="continue" onClick={() => void open(current)}>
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
          {servers.length > 0 && (
            <div className="field">
              <label htmlFor="library-source">{t.showFrom}</label>
              <select id="library-source" value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">{t.allSources}</option>
                <option value={LOCAL_SOURCE}>{t.onThisDevice}</option>
                {servers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <p className="count">{shown.length === 0 ? t.noMatch : t.books(shown.length)}</p>
          <ul className="grid">
            {shown.map((book) => (
              <li key={book.fileId}>
                <button type="button" className="card" onClick={() => void open(book)}>
                  <Cover book={book} />
                  <strong>{book.title}</strong>
                  <small>{book.authors || t.unknownAuthor}</small>
                  <ProgressBar value={book.percentage} label={book.title} />
                  <small>{remote.has(book.fileId) ? t.onServer : status(book)}</small>
                </button>
                <IconButton icon="more" label={t.bookOptions(book.title)} onClick={() => void options(book)} />
              </li>
            ))}
          </ul>
        </>
      )}

      {dragging && <div className="drop">{t.dropHint}</div>}

      {selected && (
        <Sheet title={selected.book.title} closeLabel={t.close} onClose={() => setSelected(null)}>
          <Button
            kind="outline"
            icon="upload"
            onClick={() => {
              setVersions(selected.book);
              setSelected(null);
            }}
          >
            {t.replaceFile}
          </Button>
          {servers.length > 0 && (
            <p className="count">
              {t.availableAt(
                [
                  ...(remote.has(selected.book.fileId) ? [] : [t.onThisDevice]),
                  ...servers.filter((s) => from(selected.book).includes(s.id)).map((s) => s.name),
                ].join(', ') ||
                  (connection?.name ?? ''),
              )}
            </p>
          )}
          {remote.has(selected.book.fileId) &&
            servers
              .filter((s) => from(selected.book).includes(s.id))
              .map((s) => (
                <Button
                  key={s.id}
                  kind="outline"
                  icon="download"
                  onClick={() => {
                    setSelected(null);
                    void fetchBook(selected.book, s);
                  }}
                >
                  {t.downloadFrom(s.name)}
                </Button>
              ))}
          {!remote.has(selected.book.fileId) &&
            (connection || from(selected.book).some((id) => id !== LOCAL_SOURCE)) && (
              <Button kind="outline" onClick={() => void removeCopy(selected.book)}>
                {t.removeCopy}
              </Button>
            )}
          <p>{connection ? t.removeEverywhere : t.removeConfirm}</p>
          <p>{t.marksKept(selected.marks)}</p>
          <div className="actions">
            <Button kind="ghost" onClick={() => setSelected(null)}>
              {t.cancel}
            </Button>
            <Button kind="danger" icon="trash" onClick={() => void remove(selected.book)}>
              {t.remove}
            </Button>
          </div>
        </Sheet>
      )}

      {versions && (
        <VersionSheet
          storage={storage}
          book={versions}
          onChanged={() => void refresh()}
          onClose={() => setVersions(null)}
        />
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
