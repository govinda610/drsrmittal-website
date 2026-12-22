// Tiny DB interface so the same handlers run on D1 (Cloudflare) and node:sqlite (local dev).
export interface RunResult { id: number | null; changes: number }
export interface Db {
  all<T = any>(sql: string, params?: any[]): Promise<T[]>;
  first<T = any>(sql: string, params?: any[]): Promise<T | null>;
  run(sql: string, params?: any[]): Promise<RunResult>;
}
const nn = (p: any[] = []) => p.map((v) => (v === undefined ? null : v));

export function d1Db(d1: any): Db {
  const st = (sql: string, p?: any[]) => d1.prepare(sql).bind(...nn(p));
  return {
    all: async (sql, p) => (await st(sql, p).all()).results,
    first: async (sql, p) => (await st(sql, p).first()) ?? null,
    run: async (sql, p) => {
      const r = await st(sql, p).run();
      return { id: r.meta?.last_row_id ?? null, changes: r.meta?.changes ?? 0 };
    },
  };
}

export function nodeSqliteDb(sqlite: any): Db {
  return {
    all: async (sql, p) => sqlite.prepare(sql).all(...nn(p)),
    first: async (sql, p) => sqlite.prepare(sql).get(...nn(p)) ?? null,
    run: async (sql, p) => {
      const r = sqlite.prepare(sql).run(...nn(p));
      return { id: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
  };
}
