/** The user's servers: the one that keeps the notes and any others that share books. */
import { isUnencrypted } from '@mimir/sync-client';
import { Button } from '@mimir/ui';
import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n.ts';
import { isNative, type Storage } from '../platform/index.ts';
import { useSync } from '../sync/useSync.ts';
import { InvitationForm } from './servers/InvitationForm.tsx';
import { ServerDetail } from './servers/ServerDetail.tsx';
import { SignInForm } from './servers/SignInForm.tsx';
import { syncText } from './servers/syncText.ts';

type View = { name: 'list' } | { name: 'add' } | { name: 'invitation' } | { name: 'server'; id: string };

export function ServerSection({ storage }: { storage: Storage }) {
  const { sync } = storage;
  const state = useSync(sync);
  const [view, setView] = useState<View>({ name: 'list' });
  const [recovered, setRecovered] = useState<{ id: string; excerpt: string; body: string }[]>([]);
  const refresh = useCallback(async () => setRecovered(await sync.recovered()), [sync]);
  useEffect(() => {
    void state.revision;
    void refresh();
  }, [refresh, state.revision]);

  const list = () => setView({ name: 'list' });
  const server = view.name === 'server' ? state.servers.find((s) => s.id === view.id) : undefined;
  // The browser has one server, the one that served the app.
  const canAdd = isNative || state.servers.length === 0;

  return (
    <section>
      <h2>{t.server}</h2>
      {server ? (
        <ServerDetail key={server.id} storage={storage} server={server} state={state} onBack={list} />
      ) : view.name === 'add' || view.name === 'invitation' ? (
        <>
          <Button kind="ghost" onClick={list}>
            {t.back}
          </Button>
          {view.name === 'add' ? <SignInForm storage={storage} onDone={list} /> : <InvitationForm storage={storage} />}
        </>
      ) : (
        <>
          {state.connection && (
            <p className="sync-status" role="status">
              {syncText(state)}
            </p>
          )}
          {state.servers.length === 0 && <p className="count">{isNative ? t.serverHint : t.serverHintWeb}</p>}
          <ul className="list">
            {state.servers.map((s) => (
              <li key={s.id}>
                <span>
                  {s.name}
                  <small>
                    {[s.username, s.url, s.sync ? t.keepsNotes : '', isUnencrypted(s.url) ? t.unencrypted : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
                <Button
                  kind="ghost"
                  aria-label={t.openServer(s.name)}
                  onClick={() => setView({ name: 'server', id: s.id })}
                >
                  {t.open}
                </Button>
              </li>
            ))}
          </ul>
          <div className="toolbar">
            {canAdd && (
              <Button kind="outline" icon="plus" onClick={() => setView({ name: 'add' })}>
                {t.addServer}
              </Button>
            )}
            <Button kind="ghost" onClick={() => setView({ name: 'invitation' })}>
              {t.useInvitation}
            </Button>
          </div>
        </>
      )}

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
    </section>
  );
}
