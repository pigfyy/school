// The site on this machine, like the live one: site/ straight from disk, and /api/* through server/app.ts.
// A .ts a page asks for is compiled on each request (tools/build.ts), so an edit shows on the next reload.
// bun dev [port]           → http://localhost:8400/ on the real Neon database (DATABASE_URL, which Bun loads from .env.local)
// bun dev --local [port]   → the same on a scratch PGlite database in .scratch/pglite; a first run adds the user dev / dev
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { addUser, createApp } from "../server/app.ts";
import { neonDb, pgliteDb, type Db } from "../server/db.ts";
import { compile, SITE } from "./build.ts";
import { LOCAL_DIR } from "./db.ts";

async function staticFile(site: string, url: URL) {
  let path: string;
  try { path = join(site, decodeURIComponent(url.pathname)); } catch { return new Response("bad path", { status: 400 }); }
  if (path !== site && !path.startsWith(site + "/")) return new Response("forbidden", { status: 403 });
  if (existsSync(path) && statSync(path).isDirectory()) {
    if (!url.pathname.endsWith("/")) return Response.redirect(url.pathname + "/" + url.search, 301);
    path = join(path, "index.html");
  }
  if (!existsSync(path)) return new Response("not found", { status: 404 });
  const headers = { "cache-control": "no-store" };
  if (path.endsWith(".ts")) return new Response(await compile(path), { headers: { ...headers, "content-type": "text/javascript; charset=utf-8" } });
  return new Response(Bun.file(path), { headers });
}

// root: the folder to serve, site/ (sources) or dist/ (the build).
// db: a database from server/db.ts to serve the API; null for no API (the store then keeps answers in localStorage only).
export function serve({ port = 8400, root = SITE, db = null }: { port?: number; root?: string; db?: Db | null } = {}) {
  const app = db && createApp(db);
  return Bun.serve({
    port,
    hostname: "127.0.0.1",
    fetch(req) {
      const url = new URL(req.url);
      if (!url.pathname.startsWith("/api/")) return staticFile(root, url);
      if (!app) return new Response("not found", { status: 404 });
      return app.fetch(req);
    },
  });
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const port = Number(args.find((a) => a !== "--local")) || 8400;
  const url = process.env.DATABASE_URL;
  const local = args.includes("--local") || !url;
  if (local && !args.includes("--local")) console.log("DATABASE_URL is not set (it lives in .env.local), so this uses the local PGlite database.");
  const db = local ? await pgliteDb(LOCAL_DIR) : neonDb(url);
  const seeded = local && !(await db.query("SELECT 1 FROM users", [])).length;
  if (seeded) await addUser(db, "dev", "dev");
  const server = serve({ port, db });
  console.log(local
    ? `http://localhost:${server.port}/   answers in local PGlite (${LOCAL_DIR})${seeded ? "; sign in as dev / dev" : ""}; to add a user, stop this and run bun tools/db.ts --local add-user <name>`
    : `http://localhost:${server.port}/   answers in the REAL Neon database (${new URL(url).host}), the one the live site and Dot use; bun dev --local for a scratch one`);
}
