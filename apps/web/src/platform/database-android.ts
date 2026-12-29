/** LocalDatabase over the MimirSqlite plugin (ADR 0002). */
import { registerPlugin } from '@capacitor/core';
import type { LocalDatabase, Row, SqlValue, Statement } from '@mimir/database';

interface MimirSqlite {
  query(options: { sql: string; args: readonly SqlValue[] }): Promise<{ rows: Row[] }>;
  transaction(options: { statements: readonly Statement[] }): Promise<void>;
}

export function androidDatabase(): LocalDatabase {
  const plugin = registerPlugin<MimirSqlite>('MimirSqlite');
  return {
    query: async (sql, args = []) => (await plugin.query({ sql, args })).rows,
    transaction: (statements) => plugin.transaction({ statements }),
  };
}
