/**
 * Android 17 blocks the local network until the user allows it. The browser and earlier Android
 * versions have nothing to ask.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { ApiError, isLocalNetwork } from '@mimir/sync-client';

interface MimirNetwork {
  requestLocalNetwork(): Promise<{ granted: boolean }>;
}

const plugin = Capacitor.isNativePlatform() ? registerPlugin<MimirNetwork>('MimirNetwork') : null;

export async function allowLocalNetwork(address: string): Promise<void> {
  if (!plugin || !isLocalNetwork(address)) return;
  if (!(await plugin.requestLocalNetwork()).granted) throw new ApiError(0, 'local-network');
}
