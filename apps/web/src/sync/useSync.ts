import { useSyncExternalStore } from 'react';
import type { SyncController, SyncState } from './controller.ts';

export const useSync = (sync: SyncController): SyncState => useSyncExternalStore(sync.subscribe, sync.snapshot);
