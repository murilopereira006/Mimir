import { Capacitor } from '@capacitor/core';
import { uuidv7 } from '@mimir/core';
import { Library, type LocalDatabase, migrate, Notebook } from '@mimir/database';
import { androidDatabase } from './database-android.ts';
import { webDatabase } from './database-web.ts';

export const isNative = Capacitor.isNativePlatform();

export interface Storage {
  database: LocalDatabase;
  library: Library;
  notebook: Notebook;
  deviceId: string;
  close(): void;
}

export async function openStorage(): Promise<Storage> {
  const web = isNative ? null : webDatabase();
  const database = web ?? androidDatabase();
  await migrate(database);
  // Ask the browser not to evict the books when space runs low.
  await navigator.storage.persist?.().catch(() => false);
  const library = new Library(database);
  let deviceId = await library.preference('device-id');
  if (!deviceId) {
    deviceId = uuidv7();
    await library.setPreference('device-id', deviceId);
  }
  const notebook = new Notebook(database, deviceId);
  await notebook.purgeExpired().catch((error) => console.warn('The trash was not cleaned', error));
  return { database, library, notebook, deviceId, close: () => web?.close() };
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
