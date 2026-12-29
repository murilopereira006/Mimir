/** The wire contract (SYNC_PROTOCOL 3). One operation carries one entity. */
export const PROTOCOL_VERSION = 1;
export const PUSH_LIMIT = 200;
/** A clock further ahead than this is refused and corrected (SYNC_PROTOCOL 1). */
export const MAX_CLOCK_AHEAD_MS = 5 * 60_000;

export type Value = string | number | null;
export type Data = Record<string, Value>;

export interface Operation {
  opId: string;
  entity: string;
  /** JSON array with the values of the key columns. */
  key: string;
  /** Revision this device had seen. */
  baseRev: number;
  /** The whole row, key columns included; null when it was deleted. */
  row: Data | null;
  /** When each changed field was written. `*` means every field; `!` the deletion. */
  changed: Record<string, string>;
}

export type OpStatus = 'applied' | 'duplicate' | 'conflict_saved' | 'gone' | 'rejected';

export interface OpResult {
  opId: string;
  status: OpStatus;
  reason?: 'clock_ahead' | 'invalid';
}

export interface Change {
  seq: number;
  entity: string;
  key: string;
  rev: number;
  /** null when the row was removed. */
  data: Data | null;
  /** Deleted for good: nothing with this identity comes back. */
  gone: boolean;
}

export interface PushResponse {
  results: OpResult[];
  serverTime: number;
}

export interface PullResponse {
  changes: Change[];
  nextCursor: number;
  hasMore: boolean;
  /** Changes when the server database is restored from a backup. */
  epoch: string;
  serverTime: number;
  /** Highest write time the server has seen for this user. */
  clock: number;
}

export interface Transport {
  push(operations: readonly Operation[]): Promise<PushResponse>;
  pull(cursor: number, limit: number): Promise<PullResponse>;
}

export const stamp = (millis: number, deviceId: string): string => `${String(millis).padStart(15, '0')}-${deviceId}`;
export const millisOf = (hlc: string): number => Number(hlc.slice(0, 15));
