/** The connection to the user's own server: address, sign-in, state, devices and its books. */
import type { CatalogEntry, Device } from '@mimir/sync';
import { Button, TextField } from '@mimir/ui';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { t } from '../i18n.ts';
import { importFiles } from '../importer.ts';
import { isNative, type Storage } from '../platform/index.ts';
import { connectError, type SyncState } from '../sync/controller.ts';
import { useSync } from '../sync/useSync.ts';

/** One sentence about where the changes are (SYNC_PROTOCOL 9). */
export function syncText({ phase, status }: SyncState): string {
  if (phase === 'signed-out') return t.syncSignedOut;
  if (phase === 'syncing') return t.syncing;
  if (phase === 'error') return t.syncFailed;
  if (status.problems) return t.syncProblems(status.problems);
  if (status.conflicts) return t.syncConflicts(status.conflicts);
  if (phase === 'offline' || status.pending) return t.syncPending(status.pending);
  return t.syncDone;
}

function SignIn({ storage }: { storage: Storage }) {
  const [address, setAddress] = useState(isNative ? '' : location.origin);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [device, setDevice] = useState(isNative ? t.deviceAndroid : t.deviceWeb);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await work());
    } catch (error) {
      console.warn('The server did not accept the connection', error);
      setMessage(t.connectErrors[connectError(error)]);
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await storage.sync.connect(address, username.trim(), password, device.trim() || t.deviceWeb);
      return '';
    });
  };

  return (
    <form onSubmit={submit}>
      <p className="count">{isNative ? t.serverHint : t.serverHintWeb}</p>
      {isNative && <TextField label={t.address} value={address} onChange={setAddress} maxLength={200} />}
      <TextField label={t.username} value={username} onChange={setUsername} maxLength={64} />
      <div className="field">
        <label htmlFor="server-password">{t.password}</label>
        <input
          id="server-password"
          type="password"
          autoComplete="current-password"
          value={password}
          maxLength={256}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <TextField label={t.deviceName} value={device} onChange={setDevice} maxLength={80} />
      <div className="toolbar">
        <Button
          kind="outline"
          disabled={busy || !address.trim()}
          onClick={() =>
            void run(async () => {
              await storage.sync.test(address);
              return t.serverFound;
            })
          }
        >
          {t.testServer}
        </Button>
        <Button
          disabled={busy || !address.trim() || !username.trim() || !password}
          onClick={(e) => e.currentTarget.form?.requestSubmit()}
        >
          {t.signIn}
        </Button>
      </div>
      <p role="status">{message}</p>
    </form>
  );
}

function Connected({ storage, state }: { storage: Storage; state: SyncState }) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [books, setBooks] = useState<CatalogEntry[] | null>(null);
  const [recovered, setRecovered] = useState<{ id: string; excerpt: string; body: string }[]>([]);
  const [message, setMessage] = useState('');
  const { sync, library } = storage;
  const server = sync.server;

  const refresh = useCallback(async () => {
    setRecovered(await sync.recovered());
    try {
      setDevices((await sync.server?.devices()) ?? null);
    } catch (error) {
      console.warn('Devices not listed', error);
      setDevices(null);
    }
  }, [sync]);
  useEffect(() => {
    void state.revision;
    void refresh();
  }, [refresh, state.revision]);

  const run = async (work: () => Promise<unknown>) => {
    setMessage('');
    try {
      await work();
    } catch (error) {
      console.warn('The server did not answer', error);
      setMessage(t.connectErrors[connectError(error)]);
    }
  };

  const add = (entry: CatalogEntry) =>
    run(async () => {
      if (!server) return;
      setMessage(t.downloading);
      const blob = await server.catalogFile(entry.id);
      const [result] = await importFiles(library, [new File([blob], `${entry.name}.epub`)], () => {});
      setMessage(result ? `${entry.name}: ${result.message}` : '');
      void sync.now();
    });

  return (
    <>
      <p>
        {t.connectedAs(state.connection?.username ?? '')}
        <br />
        <small>{state.connection?.url}</small>
      </p>
      <p className="sync-status" role="status">
        {syncText(state)}
      </p>
      <div className="toolbar">
        <Button kind="outline" disabled={state.phase === 'syncing'} onClick={() => void sync.now().then(refresh)}>
          {t.syncNow}
        </Button>
        <Button kind="ghost" onClick={() => void run(() => sync.disconnect())}>
          {state.phase === 'signed-out' ? t.signInAgain : t.signOut}
        </Button>
      </div>
      <p role="status">{message}</p>

      {recovered.length > 0 && (
        <>
          <h3>{t.recovered}</h3>
          <p className="count">{t.recoveredHint}</p>
          <ul className="list">
            {recovered.map((r) => (
              <li key={r.id}>
                <span>
                  {r.body}
                  <small>
                    <q>{r.excerpt}</q>
                  </small>
                </span>
                <Button kind="ghost" onClick={() => void sync.discardRecovered(r.id).then(refresh)}>
                  {t.discard}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {devices && (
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
                    onClick={() => void run(() => sync.server?.revoke(d.id).then(refresh) ?? refresh())}
                  >
                    {t.revoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>{t.serverBooks}</h3>
      {books === null ? (
        <Button kind="outline" onClick={() => void run(async () => setBooks((await server?.catalog()) ?? []))}>
          {t.showServerBooks}
        </Button>
      ) : books.length === 0 ? (
        <p className="count">{t.noServerBooks}</p>
      ) : (
        <ul className="list">
          {books.map((b) => (
            <li key={b.id}>
              <span>
                {b.name}
                <small>{[b.folder, `${(b.sizeBytes / 2 ** 20).toFixed(1)} MB`].filter(Boolean).join(' · ')}</small>
              </span>
              <Button kind="ghost" icon="download" aria-label={t.addServerBook(b.name)} onClick={() => void add(b)}>
                {t.add}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ServerSection({ storage }: { storage: Storage }) {
  const state = useSync(storage.sync);
  return (
    <section>
      <h2>{t.server}</h2>
      {state.connection ? <Connected storage={storage} state={state} /> : <SignIn storage={storage} />}
    </section>
  );
}
