/**
 * The server rules (SYNC_PROTOCOL 4 and 5), independent of the database that keeps them. The API runs
 * them over PostgreSQL and the property tests over memory.
 */
import {
  type Data,
  MAX_CLOCK_AHEAD_MS,
  millisOf,
  type Operation,
  type OpResult,
  type OpStatus,
  type PullResponse,
  type PushResponse,
  syncEntity,
  type Value,
} from '@mimir/protocol';
import { mergeRanges, parseRanges } from './ranges.ts';

export interface FieldVersion {
  hlc: string;
  rev: number;
  device: string;
}

export interface Item {
  entity: string;
  key: string;
  data: Data | null;
  versions: Record<string, FieldVersion>;
  rev: number;
  seq: number;
  gone: boolean;
}

/** One user's data, inside a transaction that no other writer of that user can overlap. */
export interface Tx {
  get(entity: string, key: string): Promise<Item | null>;
  /** Saves the item and gives it the next sequence number of the user. */
  put(item: Omit<Item, 'seq'>): Promise<void>;
  /** Every item whose data belongs to an annotation. */
  childrenOf(annotationId: string): Promise<Item[]>;
  applied(opId: string): Promise<boolean>;
  remember(opId: string): Promise<void>;
  changes(cursor: number, limit: number): Promise<Item[]>;
  observe(millis: number): Promise<void>;
  clock(): Promise<number>;
}

export interface Store {
  transaction<T>(userId: string, work: (tx: Tx) => Promise<T>): Promise<T>;
  epoch(): Promise<string>;
}

const PRIVACY: Record<string, number> = { private: 0, public: 1 };
const APPEND_ONLY = new Set(['reading_sessions', 'postit_events', 'annotation_revisions']);

const keyValues = (key: string): Value[] => JSON.parse(key) as Value[];

/** The annotation an item belongs to, if any. */
const ownerOf = (op: Operation, item: Item | null): string | null => {
  if (op.entity === 'annotations') return String(keyValues(op.key)[0]);
  const data = op.row ?? item?.data;
  const owner = data?.annotation_id;
  if (typeof owner === 'string') return owner;
  const entity = syncEntity(op.entity);
  const index = entity?.keys.indexOf('annotation_id') ?? -1;
  return index < 0 ? null : String(keyValues(op.key)[index]);
};

export class SyncService {
  constructor(
    private readonly store: Store,
    private readonly now: () => number = Date.now,
  ) {}

  async push(userId: string, deviceId: string, operations: readonly Operation[]): Promise<PushResponse> {
    const results: OpResult[] = [];
    for (const op of operations) {
      const times = Object.values(op.changed).map(millisOf);
      // Later operations were stamped by the same wrong clock, so the batch stops here.
      if (times.some((t) => t > this.now() + MAX_CLOCK_AHEAD_MS)) {
        results.push({ opId: op.opId, status: 'rejected', reason: 'clock_ahead' });
        break;
      }
      if (!valid(op, deviceId, times)) {
        results.push({ opId: op.opId, status: 'rejected', reason: 'invalid' });
        continue;
      }
      const status = await this.store.transaction(userId, async (tx) => {
        if (await tx.applied(op.opId)) {
          // Sent again: hand the current state back so the device ends up with it.
          const item = await tx.get(op.entity, op.key);
          if (item) await tx.put(item);
          // A refused deletion that is asked again: the sender dropped the parts, and may have read
          // past them while the answer was still missing.
          if (item && !item.gone && op.row === null && op.entity === 'annotations') {
            for (const child of await tx.childrenOf(String(keyValues(op.key)[0]))) await tx.put(child);
          }
          return 'duplicate';
        }
        await tx.observe(Math.max(...times));
        const result = await apply(tx, op, deviceId);
        await tx.remember(op.opId);
        return result;
      });
      results.push({ opId: op.opId, status });
    }
    return { results, serverTime: this.now() };
  }

  async pull(userId: string, cursor: number, limit: number): Promise<PullResponse> {
    const epoch = await this.store.epoch();
    return this.store.transaction(userId, async (tx) => {
      const rows = await tx.changes(cursor, limit + 1);
      const page = rows.slice(0, limit);
      return {
        changes: page.map(({ seq, entity, key, rev, data, gone }) => ({ seq, entity, key, rev, data, gone })),
        nextCursor: page.at(-1)?.seq ?? cursor,
        hasMore: rows.length > limit,
        epoch,
        serverTime: this.now(),
        clock: await tx.clock(),
      };
    });
  }
}

/** The operation is untrusted: only known entities and columns, and only scalar values. */
function valid(op: Operation, deviceId: string, times: number[]): boolean {
  const entity = syncEntity(op.entity);
  if (!entity || times.length === 0 || times.some((t) => !Number.isSafeInteger(t))) return false;
  if (Object.values(op.changed).some((hlc) => hlc.slice(16) !== deviceId)) return false;
  let key: unknown;
  try {
    key = JSON.parse(op.key);
  } catch {
    return false;
  }
  if (!Array.isArray(key) || key.length !== entity.keys.length || key.some((k) => typeof k !== 'string')) return false;
  if (op.row === null) return op.changed['!'] !== undefined;
  const columns = [...entity.keys, ...entity.fields];
  return (
    Object.entries(op.row).every(
      ([column, value]) =>
        columns.includes(column) && (value === null || typeof value === 'string' || Number.isFinite(value)),
    ) &&
    columns.every((column) => column in (op.row as Data)) &&
    entity.keys.every((column, i) => op.row?.[column] === (key as string[])[i]) &&
    Object.keys(op.changed).every((field) => field === '*' || entity.fields.includes(field))
  );
}

async function apply(tx: Tx, op: Operation, device: string): Promise<OpStatus> {
  const entity = syncEntity(op.entity);
  if (!entity) return 'rejected';
  const item = await tx.get(op.entity, op.key);

  const owner = ownerOf(op, item);
  const annotation =
    owner === null ? null : op.entity === 'annotations' ? item : await tx.get('annotations', JSON.stringify([owner]));
  if (item?.gone || annotation?.gone) {
    // Bump the tombstone so the sender learns about the deletion.
    const tombstone = annotation?.gone ? annotation : item;
    if (tombstone) await tx.put(tombstone);
    return 'gone';
  }

  const rev = (item?.rev ?? 0) + 1;
  const versions = { ...item?.versions };
  const base = { entity: op.entity, key: op.key, rev, versions, gone: false };

  if (op.row === null) {
    const hlc = op.changed['!'] as string;
    if (op.entity === 'annotations') {
      const children = await tx.childrenOf(String(keyValues(op.key)[0]));
      // Written or restored elsewhere and not seen by whoever deletes: it goes back to the trash
      // instead of being destroyed.
      const unseen = (field: string) => {
        const last = versions[field];
        return last !== undefined && last.device !== device && last.rev > op.baseRev;
      };
      if (item?.data && ['comment', 'deleted_at', 'conflict'].some(unseen)) {
        const data = { ...item.data };
        if (data.deleted_at === null && !unseen('deleted_at')) {
          data.deleted_at = millisOf(hlc);
          versions.deleted_at = { hlc, rev, device };
        }
        await tx.put({ ...base, data });
        // The device that asked already dropped them.
        for (const child of children) await tx.put(child);
        return 'conflict_saved';
      }
      for (const child of children) {
        await tx.put({ ...child, data: null, gone: true, rev: child.rev + 1 });
      }
      await tx.put({ ...base, data: null, versions: {}, gone: true });
      return 'applied';
    }
    // A link between two things: removal and inclusion compete by time.
    if (op.entity !== 'annotation_tags') return 'applied';
    if (hlc > (versions['!']?.hlc ?? '')) {
      versions['!'] = { hlc, rev, device };
      await tx.put({ ...base, data: null });
    } else if (item) await tx.put(item);
    return 'applied';
  }

  const incoming = op.row;
  const timeOf = (field: string) => op.changed[field] ?? op.changed['*'];

  if (!item?.data) {
    const written = Object.values(op.changed).sort().at(-1) as string;
    if (op.entity === 'annotation_tags') {
      // Removed after this inclusion was made: stays removed.
      if (versions['!'] && versions['!'].hlc > written) {
        if (item) await tx.put(item);
        return 'applied';
      }
    }
    for (const field of entity.fields) versions[field] = { hlc: timeOf(field) ?? written, rev, device };
    await tx.put({ ...base, data: { ...incoming } });
    return 'applied';
  }

  const data = { ...item.data };
  let status: OpStatus = 'applied';
  const fields = entity.fields.filter((field) => timeOf(field) !== undefined);

  const wins = (field: string): boolean => {
    const last = versions[field];
    return !last || (timeOf(field) as string) > last.hlc;
  };
  const take = (field: string, value: Value = incoming[field] as Value) => {
    data[field] = value;
    const hlc = timeOf(field) as string;
    versions[field] = { hlc: hlc > (versions[field]?.hlc ?? '') ? hlc : (versions[field]?.hlc as string), rev, device };
  };

  if (entity.atomic) {
    if (fields.length > 0 && fields.every((field) => wins(field) || timeOf(field) === versions[field]?.hlc)) {
      for (const field of entity.fields) {
        data[field] = incoming[field] as Value;
        versions[field] = { hlc: timeOf(fields[0] as string) as string, rev, device };
      }
    }
    await tx.put({ ...base, data });
    return status;
  }

  if (op.entity === 'annotations' && fields.includes('current_revision_id')) {
    const verdict = await compareComment(tx, data.current_revision_id, incoming.current_revision_id);
    if (verdict === 'conflict') {
      await flagRevision(tx, String(incoming.current_revision_id), device, timeOf('current_revision_id') as string);
      versions.conflict = { hlc: timeOf('current_revision_id') as string, rev, device };
      status = 'conflict_saved';
    }
    if (verdict === 'newer') {
      take('current_revision_id');
      take('comment');
    }
  }

  for (const field of fields) {
    const value = incoming[field] as Value;
    const current = data[field] as Value;
    if (op.entity === 'annotations' && (field === 'current_revision_id' || field === 'comment')) {
      continue;
    }
    if (APPEND_ONLY.has(op.entity)) {
      // Only the marks about a conflict change, and they never go back.
      if (field === 'is_conflict' && Number(value) > Number(current)) take(field);
      if (field === 'resolved_at' && value !== null && wins(field)) take(field);
      continue;
    }
    if (field.endsWith('_visibility')) {
      const last = versions[field];
      const concurrent = last !== undefined && last.device !== device && op.baseRev < last.rev;
      // Security exception: on concurrent edits the more private option wins.
      if (concurrent ? (PRIVACY[String(value)] ?? 0) < (PRIVACY[String(current)] ?? 0) : wins(field)) take(field);
      continue;
    }
    if (op.entity === 'reading_progress') {
      if (field === 'read_ranges') {
        take(field, JSON.stringify(mergeRanges([...parseRanges(String(current)), ...parseRanges(String(value))])));
        continue;
      }
      if (['furthest_offset', 'reading_percentage', 'last_read_at', 'asked_finished'].includes(field)) {
        if (value !== null && (current === null || Number(value) > Number(current))) take(field);
        continue;
      }
    }
    // Reading on another device does not undo a finished book.
    const unfinishes = op.entity === 'works' && field === 'status' && current === 'finished' && value === 'reading';
    if (!unfinishes && wins(field)) take(field);
  }

  if (op.entity === 'reading_progress') await coverage(tx, data);
  await tx.put({ ...base, data });
  return status;
}

/** The percentage never falls below what the union of both devices covers. */
async function coverage(tx: Tx, data: Data): Promise<void> {
  const file = await tx.get('book_files', JSON.stringify([data.file_id]));
  const length = Number(file?.data?.text_length ?? 0);
  if (length <= 0) return;
  const read = parseRanges(String(data.read_ranges)).reduce((sum, [start, end]) => sum + end - start, 0);
  data.reading_percentage = Math.max(Number(data.reading_percentage), Math.min(100, (read / length) * 100));
}

/** Where the incoming comment version stands in relation to the current one. */
async function compareComment(tx: Tx, current: Value | undefined, next: Value | undefined) {
  if (next === null || next === undefined) return 'older';
  if (current === null || current === undefined || current === next) return 'newer';
  if (await descends(tx, String(next), String(current))) return 'newer';
  if (await descends(tx, String(current), String(next))) return 'older';
  return 'conflict';
}

async function descends(tx: Tx, from: string, ancestor: string): Promise<boolean> {
  const seen = new Set<string>();
  for (let id: Value | undefined = from; typeof id === 'string' && !seen.has(id); ) {
    if (id === ancestor) return true;
    seen.add(id);
    id = (await tx.get('annotation_revisions', JSON.stringify([id])))?.data?.parent_revision_id;
  }
  return false;
}

async function flagRevision(tx: Tx, id: string, device: string, hlc: string): Promise<void> {
  const item = await tx.get('annotation_revisions', JSON.stringify([id]));
  if (!item?.data) return;
  const rev = item.rev + 1;
  await tx.put({
    ...item,
    rev,
    data: { ...item.data, is_conflict: 1 },
    versions: { ...item.versions, is_conflict: { hlc, rev, device } },
  });
}
