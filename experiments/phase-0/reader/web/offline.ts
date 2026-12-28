const worker = new Worker('/db-worker.js', { type: 'module' });
const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
let next = 0;
worker.onmessage = ({ data }) => {
  const entry = waiting.get(data.id)!;
  waiting.delete(data.id);
  if (data.error) entry.reject(new Error(data.error));
  else entry.resolve(data.result);
};
const call = (kind: string, extra: object = {}) =>
  new Promise((resolve, reject) => {
    waiting.set(++next, { resolve, reject });
    worker.postMessage({ id: next, kind, ...extra });
  });

/** Writes marks one after another; each one is reported to the test only after its commit returned. */
const writeForever = async (prefix: string) => {
  for (let i = 0; ; i++) {
    await call('insert', { value: `${prefix}-${i}` });
    void (window as any).confirmed(`${prefix}-${i}`);
  }
};
Object.assign(window, { db: { call, writeForever } });
