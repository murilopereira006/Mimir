/** Hash routes. The reader is a history entry, so the browser and Android back buttons leave it. */
import { useSyncExternalStore } from 'react';

export type Tab = 'library' | 'notebook' | 'postits' | 'profile';
export type Route = { screen: Tab } | { screen: 'read'; fileId: string; mark: string | null; place: string | null };

let cameFromApp = false;

const subscribe = (onChange: () => void) => {
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
};

export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [head, id] = path.split('/');
  if (head === 'read' && id && /^[\w:-]+$/.test(id)) {
    const params = new URLSearchParams(query);
    return { screen: 'read', fileId: id, mark: params.get('mark'), place: params.get('place') };
  }
  return { screen: head === 'notebook' || head === 'postits' || head === 'profile' ? head : 'library' };
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return parseRoute(hash);
}

export function openReader(fileId: string, at: { mark?: string; place?: string } = {}): void {
  cameFromApp = true;
  const query = new URLSearchParams(at).toString();
  location.hash = `#/read/${fileId}${query ? `?${query}` : ''}`;
}

export function closeReader(): void {
  if (cameFromApp) {
    cameFromApp = false;
    history.back();
  } else {
    // Opened directly on a book: there is no earlier entry to go back to.
    history.replaceState(null, '', location.pathname + location.search);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }
}
