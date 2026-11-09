// The one database interface the app uses: { query(text, params) → Promise<row[]> }.
// Neon in production, PGlite (a directory, or in memory when dir is omitted) for local dev and tests. Same SQL on both.
import { neon } from "@neondatabase/serverless";
import { mkdirSync, readFileSync } from "node:fs";

export async function applySchema(db) {
  const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").map((s) => s.trim()).filter(Boolean)) await db.query(statement, []);
}

export function neonDb(url) {
  const sql = neon(url);
  return { query: (text, params = []) => sql.query(text, params) };
}

// PGlite is a dev dependency, so production never loads it.
export async function pgliteDb(dir) {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  const db = { query: async (text, params = []) => (await pg.query(text, params)).rows, close: () => pg.close() };
  await applySchema(db);
  return db;
}
