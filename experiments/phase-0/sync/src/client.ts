import { randomUUID } from 'node:crypto';
import { HybridClock } from './hlc.ts';
import type { Annotation, Fields, Operation, OpResult, OpType, Transport } from './types.ts';

/** A simulated device: a server snapshot plus an outbox. The view is the snapshot with the outbox replayed. */
export class Device {
  private readonly snapshot = new Map<string, Annotation>();
  private outbox: Operation[] = [];
  private cursor = 0;
  private clockOffset = 0;
  private readonly clock: HybridClock;
  /** Text of items the server had already purged; offered back to the user. */
  readonly recovered: { annotationId: string; body: string }[] = [];
  readonly results: OpResult[] = [];

  constructor(
    readonly id: string,
    private readonly wallClock: () => number,
  ) {
    this.clock = new HybridClock(id, () => this.wallClock() + this.clockOffset);
  }

  get pending(): number {
    return this.outbox.length;
  }

  get(annotationId: string): Annotation | undefined {
    let item = this.snapshot.get(annotationId);
    for (const op of this.outbox) {
      if (op.annotationId !== annotationId) continue;
      const next: Annotation = item
        ? { ...item, fields: { ...item.fields }, revisions: [...item.revisions] }
        : {
            id: annotationId,
            rev: 0,
            fields: {},
            fieldVersions: {},
            currentRevisionId: null,
            deleted: false,
            revisions: [],
          };
      if (op.type === 'delete') next.deleted = true;
      if (op.type === 'restore') next.deleted = false;
      Object.assign(next.fields, op.fields);
      if (op.comment) {
        next.revisions.push({
          id: op.comment.revisionId,
          body: op.comment.body,
          parentId: op.comment.parentRevisionId,
          deviceId: this.id,
          isConflict: false,
        });
        next.currentRevisionId = op.comment.revisionId;
      }
      item = next;
    }
    return item;
  }

  list(): Annotation[] {
    const ids = new Set([...this.snapshot.keys(), ...this.outbox.map((op) => op.annotationId)]);
    return [...ids].sort().map((id) => this.get(id)!);
  }

  edit(annotationId: string, change: { fields?: Fields; comment?: string }, type: OpType = 'upsert'): void {
    const current = this.get(annotationId);
    this.outbox.push({
      opId: randomUUID(),
      deviceId: this.id,
      annotationId,
      type,
      baseRev: this.snapshot.get(annotationId)?.rev ?? 0,
      hlc: this.clock.tick(),
      fields: change.fields,
      comment:
        change.comment === undefined
          ? undefined
          : { revisionId: randomUUID(), parentRevisionId: current?.currentRevisionId ?? null, body: change.comment },
    });
  }

  remove(annotationId: string): void {
    this.edit(annotationId, {}, 'delete');
  }

  async sync(transport: Transport): Promise<void> {
    await this.pull(transport);
    await this.push(transport);
    await this.pull(transport);
  }

  async pull(transport: Transport): Promise<void> {
    for (;;) {
      const page = await transport.pull(this.cursor, 100);
      for (const change of page.changes) {
        if (change.annotation) {
          this.snapshot.set(change.annotationId, change.annotation);
          for (const version of Object.values(change.annotation.fieldVersions)) this.clock.observe(version.hlc);
        } else {
          this.dropPurged(change.annotationId);
        }
      }
      this.cursor = page.nextCursor;
      if (!page.hasMore) return;
    }
  }

  async push(transport: Transport): Promise<void> {
    while (this.outbox.length > 0) {
      const batch = this.outbox.slice(0, 200);
      const response = await transport.push(batch);
      this.results.push(...response.results);
      for (const result of response.results) {
        if (result.status === 'rejected') {
          this.correctClock(response.serverTime);
          continue;
        }
        const op = this.outbox.find((o) => o.opId === result.opId)!;
        this.outbox = this.outbox.filter((o) => o !== op);
        if (result.status === 'gone') this.recover(op);
      }
    }
  }

  private correctClock(serverTime: number): void {
    this.clockOffset = serverTime - this.wallClock();
    this.clock.reset();
    // Re-stamping in queue order keeps the causal order of this device's edits.
    this.outbox = this.outbox.map((op) => ({ ...op, hlc: this.clock.tick() }));
  }

  private dropPurged(annotationId: string): void {
    this.snapshot.delete(annotationId);
    for (const op of this.outbox.filter((o) => o.annotationId === annotationId)) this.recover(op);
    this.outbox = this.outbox.filter((o) => o.annotationId !== annotationId);
  }

  private recover(op: Operation): void {
    if (op.comment) this.recovered.push({ annotationId: op.annotationId, body: op.comment.body });
  }
}
