/** LocalDatabase over SQLite WASM in a worker (ARCHITECTURE 3). */
import type { LocalDatabase, Row, SqlValue, Statement } from '@mimir/database';

export type DbRequest =
  | { id: number; op: 'query'; sql: string; args: readonly SqlValue[] }
  | { id: number; op: 'transaction'; statements: readonly Statement[] };
export type DbResponse = { id: number; rows?: Row[]; error?: string };

export function webDatabase(): LocalDatabase & { close(): void } {
  const worker = new Worker(new URL('./db-worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve(rows: Row[]): void; reject(error: Error): void }>();
  let nextId = 0;
  const failAll = (message: string) => {
    for (const { reject } of waiting.values()) reject(new Error(message));
    waiting.clear();
  };
  worker.onmessage = ({ data }: MessageEvent<DbResponse>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error !== undefined) request?.reject(new Error(data.error));
    else request?.resolve(data.rows ?? []);
  };
  worker.onerror = (event) => failAll(event.message || 'The database worker failed');

  const send = (request: Omit<DbRequest, 'id'>) =>
    new Promise<Row[]>((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ ...request, id });
    });

  return {
    query: (sql, args = []) => send({ op: 'query', sql, args } as Omit<DbRequest, 'id'>),
    async transaction(statements) {
      await send({ op: 'transaction', statements } as Omit<DbRequest, 'id'>);
    },
    close() {
      failAll('The database was closed');
      worker.terminate();
    },
  };
}
