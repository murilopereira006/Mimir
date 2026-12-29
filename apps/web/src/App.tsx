import { Button, EmptyState, Icon, type IconName } from '@mimir/ui';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { t } from './i18n.ts';
import { type Tab, useRoute } from './navigation.ts';
import { claimTab, openStorage, type Storage } from './platform/index.ts';
import { LibraryScreen } from './screens/LibraryScreen.tsx';
import { NotebookScreen } from './screens/NotebookScreen.tsx';
import { PostItsScreen } from './screens/PostItsScreen.tsx';
import { ProfileScreen } from './screens/ProfileScreen.tsx';
import { ReaderScreen } from './screens/ReaderScreen.tsx';

interface Updates {
  subscribe(onChange: () => void): () => void;
  get(): (() => void) | null;
}

type State = { kind: 'loading' } | { kind: 'ready'; storage: Storage } | { kind: 'other-tab' } | { kind: 'failed' };

let opened: Promise<Storage> | null = null;

const TABS: [Tab, IconName][] = [
  ['library', 'library'],
  ['notebook', 'notebook'],
  ['postits', 'postit'],
  ['profile', 'user'],
];

const SCREENS = { library: LibraryScreen, notebook: NotebookScreen, postits: PostItsScreen, profile: ProfileScreen };

function Nav({ current }: { current: Tab }) {
  return (
    <nav className="nav" aria-label={t.navLabel}>
      {TABS.map(([tab, icon]) => (
        <a key={tab} href={`#/${tab}`} aria-current={tab === current ? 'page' : undefined}>
          <Icon name={icon} />
          {t.nav[tab]}
        </a>
      ))}
    </nav>
  );
}

export function App({ updates }: { updates: Updates }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const route = useRoute();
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
  if (route.screen === 'read') {
    return (
      <ReaderScreen
        key={`${route.fileId}:${route.mark}:${route.place}`}
        storage={state.storage}
        fileId={route.fileId}
        focus={route.mark}
        place={route.place}
      />
    );
  }
  const Screen = SCREENS[route.screen];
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
      <Screen storage={state.storage} />
      <Nav current={route.screen} />
    </>
  );
}

class OtherTab extends Error {}
