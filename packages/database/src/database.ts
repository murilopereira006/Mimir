/** Contract of local persistence. Adapters: SQLite WASM (web), bundled SQLite plugin (Android). */
export type SqlValue = string | number | null;
export type Row = Record<string, SqlValue>;

export interface Statement {
  sql: string;
  args?: readonly SqlValue[];
}

export interface LocalDatabase {
  query(sql: string, args?: readonly SqlValue[]): Promise<Row[]>;
  /** Runs every statement in one transaction: all or nothing. */
  transaction(statements: readonly Statement[]): Promise<void>;
}
