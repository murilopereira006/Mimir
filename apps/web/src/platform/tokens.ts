/**
 * The refresh token: an HttpOnly cookie in the browser, the Android Keystore in the app. It is never
 * kept in the database or in web storage (SECURITY 3).
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { TokenStore } from '@mimir/sync';

interface MimirSecrets {
  get(): Promise<{ value: string | null }>;
  set(options: { value: string | null }): Promise<void>;
}

export function tokenStore(): TokenStore {
  if (!Capacitor.isNativePlatform()) return { web: true, get: async () => null, set: async () => {} };
  const plugin = registerPlugin<MimirSecrets>('MimirSecrets');
  return {
    web: false,
    get: async () => (await plugin.get()).value,
    set: (value) => plugin.set({ value }),
  };
}
