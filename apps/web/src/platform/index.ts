import { Capacitor } from '@capacitor/core';
import { Library, migrate } from '@mimir/database';
import { androidDatabase } from './database-android.ts';
import { webDatabase } from './database-web.ts';

export const isNative = Capacitor.isNativePlatform();

export interface Storage {
  library: Library;
  close(): void;
}

export async function openStorage(): Promise<Storage> {
  const web = isNative ? null : webDatabase();
  const database = web ?? androidDatabase();
  await migrate(database);
  // Ask the browser not to evict the books when space runs low.
  await navigator.storage.persist?.().catch(() => false);
  return { library: new Library(database), close: () => web?.close() };
}

/** Only one tab writes to the database; the Android app has a single window. */
export function claimTab(steal: boolean, onLost: () => void): Promise<boolean> {
  if (isNative || !navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks
      .request('mimir-database', steal ? { steal: true } : { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // Held until the tab closes or another one takes it.
        return lock ? new Promise<void>(() => {}) : undefined;
      })
      .catch(onLost);
  });
}
