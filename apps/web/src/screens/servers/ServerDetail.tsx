/** One server: connection, session, what it keeps and what it shares. */
import type { ServerSource } from '@mimir/database';
import type { Library } from '@mimir/protocol';
import type { CatalogEntry, Device } from '@mimir/sync-client';
import { isUnencrypted } from '@mimir/sync-client';
import { Button, Icon, TextField } from '@mimir/ui';
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../i18n.ts';
import { importFiles } from '../../importer.ts';
import type { Storage } from '../../platform/index.ts';
import type { SyncState } from '../../sync/controller.ts';
import { ConfirmButton } from './fields.tsx';
import { LibraryPanel } from './LibraryPanel.tsx';
import { SignInForm } from './SignInForm.tsx';
import { syncText } from './syncText.ts';
import { useAction } from './useAction.ts';

interface Props {
  storage: Storage;
  server: ServerSource;
  state: SyncState;
  onBack: () => void;
}

/** A server with libraries, or an older one with a single shared folder. */
type Shelf = { libraries: Library[] } | { folder: CatalogEntry[] };

export function ServerDetail({ storage, server, state, onBack }: Props) {
  const { sync } = storage;
  const keeps = state.connection?.id === server.id;
  const [name, setName] = useState(server.name);
  const [devices, setDevices] = useState<Device[]>([]);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const { message, busy, run } = useAction();

  const load = useCallback(async () => {
    const api = storage.sync.clientFor(server);
    try {
      const info = await storage.sync.test(server.url);
      setDevices(await api.devices());
      setShelf(
        info.capabilities?.includes('libraries')
          ? { libraries: await api.libraries() }
          : { folder: await api.catalog() },
      );
      setSignedOut(false);
    } catch (error) {
      setSignedOut((error as { status?: number }).status === 401);
      throw error;
    }
  }, [storage, server]);
  const refresh = (done = '') =>
    run(async () => {
      await load();
      return done;
    });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `run` is new on each render; only the server matters.
  useEffect(() => {
    void refresh();
  }, [load]);

  const addFromFolder = (entry: CatalogEntry) =>
    run(async () => {
      const blob = await sync.clientFor(server).catalogFile(entry.id);
      const file = new File([blob], `${entry.name}.epub`);
      const from = { sourceId: server.id, libraryId: '', remoteId: entry.id };
      const [result] = await importFiles(storage, [file], () => {}, from);
      void sync.now();
      return result ? `${entry.name}: ${result.message}` : '';
    });

  return (
    <div>
      <Button kind="ghost" onClick={onBack}>
        {t.back}
      </Button>
      <h3>{server.name}</h3>
      <p>
        {t.connectedAs(server.username)}
        <br />
        <small>{server.url}</small>
      </p>
      {isUnencrypted(server.url) && (
        <p className="warning">
          <Icon name="alert" size={18} /> {t.unencrypted}
        </p>
      )}
      {keeps && (
        <p className="sync-status" role="status">
          {syncText(state)}
        </p>
      )}
      <div className="toolbar">
        {keeps && (
          <Button kind="outline" disabled={state.phase === 'syncing'} onClick={() => void sync.now()}>
            {t.syncNow}
          </Button>
        )}
        <Button kind="outline" disabled={busy} onClick={() => void refresh(t.serverFound)}>
          {t.testConnection}
        </Button>
        <Button
          kind="ghost"
          onClick={() =>
            void run(async () => {
              await sync.keepNotesOn(keeps ? null : server.id);
              return '';
            })
          }
        >
          {keeps ? t.stopKeepingNotes : t.keepNotes}
        </Button>
      </div>
      <p role="status">{message}</p>

      {signedOut ? (
        <SignInForm storage={storage} address={server.url} username={server.username} onDone={() => void refresh()} />
      ) : (
        <Button
          kind="ghost"
          onClick={() =>
            void run(async () => {
              await sync.signOut(server);
              setSignedOut(true);
              setShelf(null);
              setDevices([]);
              return '';
            })
          }
        >
          {t.signOut}
        </Button>
      )}

      {shelf && 'libraries' in shelf && (
        <>
          <h3>{t.libraries}</h3>
          {shelf.libraries.length === 0 && <p className="count">{t.noLibraries}</p>}
          <ul className="list">
            {shelf.libraries.map((library) => (
              <li key={library.id} className="stacked">
                <button
                  type="button"
                  className="row"
                  aria-expanded={open === library.id}
                  onClick={() => setOpen(open === library.id ? null : library.id)}
                >
                  {library.name}
                  <small>{t.roles[library.role]}</small>
                </button>
                {open === library.id && (
                  <LibraryPanel
                    storage={storage}
                    server={server}
                    library={library}
                    onLeft={() => {
                      setOpen(null);
                      void refresh();
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {shelf && 'folder' in shelf && (
        <>
          <h3>{t.serverBooks}</h3>
          {shelf.folder.length === 0 && <p className="count">{t.noServerBooks}</p>}
          <ul className="list">
            {shelf.folder.map((b) => (
              <li key={b.id}>
                <span>
                  {b.name}
                  <small>{[b.folder, `${(b.sizeBytes / 2 ** 20).toFixed(1)} MB`].filter(Boolean).join(' · ')}</small>
                </span>
                <Button
                  kind="ghost"
                  icon="download"
                  disabled={busy}
                  aria-label={t.addServerBook(b.name)}
                  onClick={() => void addFromFolder(b)}
                >
                  {t.add}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {devices.length > 0 && (
        <>
          <h3>{t.devices}</h3>
          <ul className="list">
            {devices.map((d) => (
              <li key={d.id}>
                <span>
                  {d.name}
                  <small>{d.current ? t.thisDevice : t.lastSeen(new Date(d.lastSeenAt).toLocaleString('pt-BR'))}</small>
                </span>
                {!d.current && (
                  <Button
                    kind="ghost"
                    onClick={() =>
                      void run(async () => {
                        await sync.clientFor(server).revoke(d.id);
                        await load();
                        return '';
                      })
                    }
                  >
                    {t.revoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>{t.rename}</h3>
      <TextField label={t.serverName} value={name} onChange={setName} maxLength={80} />
      <Button kind="outline" disabled={!name.trim()} onClick={() => void sync.rename(server, name.trim())}>
        {t.rename}
      </Button>
      <p className="count">{t.removeServerHint}</p>
      <ConfirmButton label={t.removeServer} onConfirm={() => void sync.remove(server).then(onBack)} />
    </div>
  );
}
