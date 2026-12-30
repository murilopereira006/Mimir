import { t } from '../../i18n.ts';
import type { SyncState } from '../../sync/controller.ts';

/** One sentence about where the changes are (SYNC_PROTOCOL 9). */
export function syncText({ phase, status }: SyncState): string {
  if (phase === 'signed-out') return t.syncSignedOut;
  if (phase === 'syncing') return t.syncing;
  if (phase === 'error') return t.syncFailed;
  if (status.problems) return t.syncProblems(status.problems);
  if (status.conflicts) return t.syncConflicts(status.conflicts);
  if (phase === 'offline' || status.pending) return t.syncPending(status.pending);
  return t.syncDone;
}
