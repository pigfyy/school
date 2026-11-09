// The database's users and saved answers, from this machine.
//   bun tools/db.mjs [--local] setup | invite <name> | add-user <name> | list-users | import <name> <file.json>
// Targets Neon through DATABASE_URL (Bun loads .env.local), or with --local the dev database in .scratch/pglite
// (stop `bun dev` first: only one process may open it). invite prints a one-time link, good for a week, where that
// person chooses their own password (a new account, or a reset); send it to them. add-user reads the password from stdin and resets it if the
// user exists. import takes [{course, week, data, updatedAt}] and merges each week like a save, never reverting newer items.
import { join, resolve } from "node:path";
import { addUser, createInvite, saveWeek } from "../server/app.mjs";
import { applySchema, neonDb, pgliteDb } from "../server/db.mjs";

const SITE = process.env.SITE_URL || "https://cse-study-pigfy.vercel.app";
export const LOCAL_DIR = join(resolve(import.meta.dir, ".."), ".scratch/pglite");

export async function importWeeks(db, name, rows) {
  if (!(await db.query("SELECT 1 FROM users WHERE name = $1", [name])).length) throw new Error(`No user "${name}". Add them first.`);
  for (const { course, week, data } of rows) {
    if (!(await saveWeek(db, name, course, week, data))) throw new Error(`${course}/${week}: busy, try again`);
  }
}

async function readPassword() {
  if (!process.stdin.isTTY) return (await Bun.stdin.text()).split(/\r?\n/)[0];
  process.stderr.write("Password (hidden): ");
  process.stdin.setRawMode(true);
  let password = "";
  for await (const chunk of process.stdin) {
    for (const ch of chunk.toString("utf8")) {
      if (ch === "\u0003") process.exit(130);
      if (ch === "\r" || ch === "\n") { process.stdin.setRawMode(false); process.stdin.pause(); process.stderr.write("\n"); return password; }
      password = ch === "\u007f" ? password.slice(0, -1) : password + ch;
    }
  }
  return password;
}

async function main(args) {
  const local = args[0] === "--local";
  const [command, ...rest] = local ? args.slice(1) : args;
  const usage = "Usage: bun tools/db.mjs [--local] setup | invite <name> | add-user <name> | list-users | import <name> <file.json>";
  if (!["setup", "invite", "add-user", "list-users", "import"].includes(command)) throw new Error(usage);
  if (!local && !process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (put it in .env.local), or pass --local");
  console.error(local ? `Target: local PGlite in ${LOCAL_DIR}` : `Target: Neon at ${new URL(process.env.DATABASE_URL).host}`);
  const db = local ? await pgliteDb(LOCAL_DIR) : neonDb(process.env.DATABASE_URL);
  try {
    if (command === "setup") {
      await applySchema(db);
      console.log("Schema applied.");
    } else if (command === "invite") {
      if (!rest[0]) throw new Error(usage);
      const site = local ? "http://localhost:8400" : SITE;
      console.log(`${site}/login.html?invite=${await createInvite(db, rest[0])}`);
    } else if (command === "add-user") {
      if (!rest[0]) throw new Error(usage);
      await addUser(db, rest[0], await readPassword());
      console.log(`User ${rest[0]} saved.`);
    } else if (command === "list-users") {
      const rows = await db.query("SELECT u.name, u.created_at, count(s.week)::int AS weeks FROM users u LEFT JOIN state s ON s.user_name = u.name GROUP BY u.name ORDER BY u.name", []);
      for (const r of rows) console.log(`${r.name}\t${new Date(r.created_at).toISOString().slice(0, 10)}\t${r.weeks} saved week(s)`);
      if (!rows.length) console.log("No users yet.");
    } else {
      if (!rest[0] || !rest[1]) throw new Error(usage);
      const rows = await Bun.file(rest[1]).json();
      if (!Array.isArray(rows)) throw new Error(`${rest[1]} should hold [{course, week, data, updatedAt}]`);
      await importWeeks(db, rest[0], rows);
      console.log(`Imported ${rows.length} week(s) into ${rest[0]}.`);
    }
  } finally {
    await db.close?.();
  }
}

if (import.meta.main) {
  await main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
