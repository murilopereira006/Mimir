/** Phase 0 prototype of SYNC_PROTOCOL: annotations only. */
export type Visibility = 'private' | 'summary' | 'public';

export const VISIBILITY_RANK: Record<Visibility, number> = { private: 0, summary: 1, public: 2 };

export interface Fields {
  title?: string;
  category?: string;
  visibility?: Visibility;
}

export type OpType = 'upsert' | 'delete' | 'restore';

export interface Operation {
  opId: string;
  deviceId: string;
  annotationId: string;
  type: OpType;
  baseRev: number;
  hlc: string;
  fields?: Fields;
  comment?: { revisionId: string; parentRevisionId: string | null; body: string };
}

export type OpStatus = 'applied' | 'duplicate' | 'conflict_saved' | 'gone' | 'rejected';

export interface OpResult {
  opId: string;
  status: OpStatus;
  reason?: 'clock_ahead';
}

export interface Revision {
  id: string;
  body: string;
  parentId: string | null;
  deviceId: string;
  isConflict: boolean;
}

export interface FieldVersion {
  hlc: string;
  rev: number;
  deviceId: string;
}

export interface Annotation {
  id: string;
  rev: number;
  fields: Fields;
  fieldVersions: Partial<Record<keyof Fields, FieldVersion>>;
  currentRevisionId: string | null;
  deleted: boolean;
  revisions: Revision[];
}

export interface Change {
  seq: number;
  annotationId: string;
  /** null once the content was purged; the deletion record never expires. */
  annotation: Annotation | null;
}

export interface PushResponse {
  results: OpResult[];
  serverTime: number;
}

export interface PullResponse {
  changes: Change[];
  nextCursor: number;
  hasMore: boolean;
}

export interface Transport {
  push(operations: readonly Operation[]): Promise<PushResponse>;
  pull(cursor: number, limit: number): Promise<PullResponse>;
}
