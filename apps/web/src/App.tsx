import { Button, EmptyState } from '@mimir/ui';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { t } from './i18n.ts';
import { claimTab, openStorage, type Storage } from './platform/index.ts';
import { LibraryScreen } from './screens/LibraryScreen.tsx';
import { ReaderScreen } from './screens/ReaderScreen.tsx';

interface Updates {
  subscribe(onChange: () => void): () => void;
  get(): (() => void) | null;
}

type State = { kind: 'loading' } | { kind: 'ready'; storage: Storage } | { kind: 'other-tab' } | { kind: 'failed' };

let opened: Promise<Storage> | null = null;

const route = () => /^#\/read\/([\w-]+)$/.exec(location.hash)?.[1] ?? null;
const subscribeToRoute = (onChange: () => void) => {
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
};

export function App({ updates }: { updates: Updates }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const fileId = useSyncExternalStore(subscribeToRoute, route);
  const update = useSyncExternalStore(updates.subscribe, updates.get);

  const start = useCallback(async (steal: boolean) => {
    try {
      // StrictMode runs effects twice: the storage and the tab lock are claimed once.
      opened ??= claimTab(steal, () => {
        opened?.then((storage) => storage.close()).catch(() => {});
        opened = null;
        setState({ kind: 'other-tab' });
      }).then((mine) => {
        if (!mine) throw new OtherTab();
        return openStorage();
      });
      setState({ kind: 'ready', storage: await opened });
    } catch (error) {
      opened = null;
      if (!(error instanceof OtherTab)) console.error('Mimir could not start', error);
      setState({ kind: error instanceof OtherTab ? 'other-tab' : 'failed' });
    }
  }, []);
  useEffect(() => {
    void start(false);
  }, [start]);

  if (state.kind === 'loading') return null;
  if (state.kind === 'failed') return <EmptyState icon="alert" title={t.startFailed} body="" />;
  if (state.kind === 'other-tab') {
    return (
      <EmptyState icon="book" title={t.otherTab} body={t.otherTabBody}>
        <Button onClick={() => void start(true)}>{t.useHere}</Button>
      </EmptyState>
    );
  }
  const { library } = state.storage;
  if (fileId) return <ReaderScreen key={fileId} library={library} fileId={fileId} />;
  return (
    <>
      {update && (
        <div className="update" role="status">
          <span>{t.update}</span>
          <Button kind="secondary" onClick={update}>
            {t.reload}
          </Button>
        </div>
      )}
      <LibraryScreen library={library} />
    </>
  );
}

class OtherTab extends Error {}
