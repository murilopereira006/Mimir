/**
 * The refresh token: an HttpOnly cookie in the browser, the Android Keystore in the app. It is never
 * kept in the database or in web storage (SECURITY 3).
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { TokenStore } from '@mimir/sync-client';

interface MimirSecrets {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string | null }): Promise<void>;
}

const plugin = Capacitor.isNativePlatform() ? registerPlugin<MimirSecrets>('MimirSecrets') : null;

/** One slot per server: a session is only ever read by the client of the server that issued it. */
export function tokenStore(key: string): TokenStore {
  if (!plugin) return { web: true, get: async () => null, set: async () => {} };
  return {
    web: false,
    get: async () => (await plugin.get({ key })).value,
    set: (value) => plugin.set({ key, value }),
  };
}
