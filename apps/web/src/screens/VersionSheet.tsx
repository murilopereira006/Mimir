/** Versions of the file of one book: add another, or go back to an earlier one. */
import type { Book, BookFile } from '@mimir/database';
import { Button, Sheet } from '@mimir/ui';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { addVersion, importError } from '../importer.ts';
import type { Storage } from '../platform/index.ts';
import { switchVersion } from '../versions.ts';

export function VersionSheet(props: { storage: Storage; book: Book; onChanged: () => void; onClose: () => void }) {
  const { storage, book } = props;
  const [files, setFiles] = useState<BookFile[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const refresh = useCallback(
    async () => setFiles(await storage.library.files(book.editionId)),
    [storage, book.editionId],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setMessage(t.relocating);
    try {
      const fileId = await task();
      const result = await switchVersion(storage, book, fileId);
      setMessage(t.relocated(result.placed, result.confirm, result.unplaced));
      await refresh();
      props.onChanged();
    } catch (error) {
      console.warn('The version was not changed', error);
      setMessage(error instanceof Error && error.message.includes('another book') ? t.otherBook : importError(error));
    } finally {
      setBusy(false);
    }
  };

  const picked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void run(() => addVersion(storage.library, book, file));
  };

  return (
    <Sheet title={t.replaceFile} closeLabel={t.close} onClose={props.onClose}>
      <p>{t.replaceFileHint}</p>
      <Button icon="upload" disabled={busy} onClick={() => input.current?.click()}>
        {t.chooseFile}
      </Button>
      <input
        ref={input}
        data-testid="version-input"
        type="file"
        accept=".epub,application/epub+zip"
        hidden
        onChange={picked}
      />
      <p role="status">{message}</p>
      <h3>{t.fileVersions}</h3>
      <ul className="list">
        {files.map((file) => (
          <li key={file.fileId}>
            <span>
              {file.originalName}
              <small>{new Date(file.importedAt).toLocaleDateString('pt-BR')}</small>
            </span>
            {file.current ? (
              <small>{t.currentFile}</small>
            ) : (
              <Button kind="ghost" disabled={busy} onClick={() => void run(async () => file.fileId)}>
                {t.useFile}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
