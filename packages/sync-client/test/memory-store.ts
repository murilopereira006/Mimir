/** The server store in memory, so the properties run over the same server rules as production. */
import type { Item, Store, Tx } from './server/index.ts';

export class MemoryStore implements Store {
  private items = new Map<string, Item>();
  private ops = new Set<string>();
  private seq = 0;
  private clock = 0;
  epochValue = 'epoch-1';

  async epoch() {
    return this.epochValue;
  }

  async transaction<T>(_userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    const copy = <V>(value: V): V => structuredClone(value);
    const id = (entity: string, key: string) => `${entity} ${key}`;
    return work({
      get: async (entity, key) => copy(this.items.get(id(entity, key)) ?? null),
      put: async (item) => {
        this.items.set(id(item.entity, item.key), copy({ ...item, seq: ++this.seq }));
      },
      childrenOf: async (annotationId) =>
        copy([...this.items.values()].filter((i) => i.data?.annotation_id === annotationId)),
      applied: async (opId) => this.ops.has(opId),
      remember: async (opId) => {
        this.ops.add(opId);
      },
      changes: async (cursor, limit) =>
        copy(
          [...this.items.values()]
            .filter((i) => i.seq > cursor)
            .sort((a, b) => a.seq - b.seq)
            .slice(0, limit),
        ),
      observe: async (millis) => {
        this.clock = Math.max(this.clock, millis);
      },
      clock: async () => this.clock,
    });
  }
}
