// The one database interface the app uses: { query(text, params) → Promise<row[]> }.
// Neon in production, PGlite (a directory, or in memory when dir is omitted) for local dev and tests. Same SQL on both.
import { neon } from "@neondatabase/serverless";
import { mkdirSync, readFileSync } from "node:fs";

export type Row = Record<string, unknown>;
// The caller names the columns its SQL selects: query<{ name: string }>("SELECT name FROM users", []).
export interface Db {
  query<R extends Row = Row>(text: string, params?: unknown[]): Promise<R[]>;
  close?(): Promise<void>;
}

export async function applySchema(db: Db) {
  const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").map((s) => s.trim()).filter(Boolean)) await db.query(statement, []);
}

export function neonDb(url: string): Db {
  const sql = neon(url);
  // Rows come back as Record<string, any>; the caller's R names their columns, as with PGlite's query<R>.
  return { query: <R extends Row>(text: string, params: unknown[] = []) => sql.query(text, params) as Promise<R[]> };
}

// PGlite is a dev dependency, so production never loads it.
export async function pgliteDb(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  const db: Db = { query: async <R extends Row>(text: string, params: unknown[] = []) => (await pg.query<R>(text, params)).rows, close: () => pg.close() };
  await applySchema(db);
  return db;
}
