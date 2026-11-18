// The study site's API: sign-in and saved answers. db is { query(text, params) → Promise<row[]> } (server/db.ts).
//   POST /api/login {name, password}   POST /api/logout   GET /api/me   GET|PUT /api/state/<course>/<week>
//   GET /api/invite/<token> → {name}   POST /api/invite/<token> {password}: the link from `bun tools/db.ts invite`
// The payloads are typed in site/core/api.ts, which the browser's side shares.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { ApiError, InviteResponse, MeResponse, SaveResponse, SessionResponse, StateResponse } from "../site/core/api.ts";
import type { ItemRecord, WeekState } from "../site/core/store.ts";
import type { Db } from "./db.ts";

// promisify(scrypt), typed: scrypt's overloads leave promisify's result unknown.
const scryptAsync = (password: string, salt: Buffer, keylen: number) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, keylen, (err, key) => (err ? reject(err) : resolve(key))));
const MAX_BODY = 1024 * 1024;
const NAME = /^[a-z0-9_-]{1,32}$/;
const SLUG = /^[a-z0-9-]{1,40}$/;
const YEAR = 60 * 60 * 24 * 365;

type Payload = ApiError | MeResponse | SessionResponse | InviteResponse | StateResponse | SaveResponse;
const json = (data: Payload, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

// The same merge as site/core/store.ts: per item the newer snapshot wins, attempts and events are unioned by id.
// Data not shaped like {items: {...}} (such as test/w00's) is replaced.
// Stored data is JSON this API (or tools/db.ts import) wrote, so a document with an items object is a WeekState.
const isWeek = (d: unknown): d is WeekState =>
  typeof d === "object" && d !== null && "items" in d && typeof d.items === "object" && d.items !== null && !Array.isArray(d.items);
function unionById<T extends { id: string; at: string }>(a: T[] | undefined, b: T[] | undefined): T[] {
  const seen = new Map<string, T>();
  for (const x of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) if (x?.id && !seen.has(x.id)) seen.set(x.id, x);
  return [...seen.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
}
export function mergeWeek(incoming: unknown, stored: unknown): unknown {
  if (!isWeek(incoming) || !isWeek(stored)) return incoming;
  const items: Record<string, ItemRecord> = {};
  for (const id of new Set([...Object.keys(stored.items), ...Object.keys(incoming.items)])) {
    const n = incoming.items[id], s = stored.items[id];
    if (!n || !s) { items[id] = n || s; continue; }
    const newer = (n.updatedAt || "") >= (s.updatedAt || "") ? n : s;
    items[id] = { ...newer, attempts: unionById(n.attempts, s.attempts), events: unionById(n.events, s.events) };
  }
  return { items };
}

// Merges data into the user's stored week. Compare-and-swap on updated_at, which every write moves strictly forward,
// so a save that raced another rereads and merges again. Returns the new updatedAt, or null after five lost races.
type StateRow = { data: unknown; updated_at: string };
export async function saveWeek(db: Db, user: string, course: string, week: string, data: unknown): Promise<string | null> {
  for (let tries = 0; tries < 5; tries++) {
    const [row] = await db.query<StateRow>("SELECT data, updated_at FROM state WHERE user_name = $1 AND course = $2 AND week = $3", [user, course, week]);
    let updatedAt = new Date().toISOString();
    if (row && updatedAt <= row.updated_at) updatedAt = new Date(Date.parse(row.updated_at) + 1).toISOString();
    const next = JSON.stringify(row ? mergeWeek(data, row.data) : data);
    const written = row
      ? await db.query("UPDATE state SET data = $1, updated_at = $2 WHERE user_name = $3 AND course = $4 AND week = $5 AND updated_at = $6 RETURNING 1", [next, updatedAt, user, course, week, row.updated_at])
      : await db.query("INSERT INTO state (user_name, course, week, data, updated_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING 1", [user, course, week, next, updatedAt]);
    if (written.length === 1) return updatedAt;
  }
  return null;
}

async function hashPassword(password: string, salt = randomBytes(16)) {
  return `scrypt$${salt.toString("hex")}$${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}
async function passwordMatches(password: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(await scryptAsync(password, Buffer.from(salt, "hex"), expected.length), expected);
}
// An unknown name still costs one scrypt, so the response time doesn't say which names exist.
const NO_USER = hashPassword("", Buffer.alloc(16));

// Creates the user, or resets the password (and signs out every session) of one who exists.
export async function addUser(db: Db, name: string, password: string) {
  if (!NAME.test(name)) throw new Error("A name is 1-32 of a-z, 0-9, _ and -");
  if (!password) throw new Error("The password is empty");
  await db.query("INSERT INTO users (name, pass_hash) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET pass_hash = EXCLUDED.pass_hash", [name, await hashPassword(password)]);
  await db.query("DELETE FROM sessions WHERE user_name = $1", [name]);
}

// A one-time link, good for a week, that lets <name> choose their own password: a new user, or a reset.
export async function createInvite(db: Db, name: string) {
  if (!NAME.test(name)) throw new Error("A name is 1-32 of a-z, 0-9, _ and -");
  const token = randomBytes(32).toString("hex");
  await db.query("INSERT INTO invites (token_hash, user_name) VALUES ($1, $2)", [sha256(token), name]);
  return token;
}

// A field of a parsed JSON body, read the way body?.[key] reads it.
const field = (body: unknown, key: string): unknown => (typeof body === "object" && body !== null ? Reflect.get(body, key) : undefined);

async function readJson(request: Request): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") || "")) throw json({ error: "Expected application/json" }, 415);
  const tooLarge = () => json({ error: "Body too large" }, 413);
  if (Number(request.headers.get("content-length")) > MAX_BODY) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY) throw tooLarge();
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw json({ error: "Invalid JSON" }, 400); }
}

const sidOf = (request: Request) => /(?:^|;\s*)sid=([0-9a-f]{64})(?:;|$)/.exec(request.headers.get("cookie") || "")?.[1];
const sidCookie = (url: URL, token: string, maxAge: number) => `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${url.protocol === "https:" ? "; Secure" : ""}`;

export function createApp(db: Db) {
  async function userOf(request: Request): Promise<string | null> {
    const token = sidOf(request);
    if (!token) return null;
    const [row] = await db.query<{ user_name: string }>("SELECT user_name FROM sessions WHERE token_hash = $1 AND created_at > now() - interval '1 year'", [sha256(token)]);
    return row?.user_name ?? null;
  }

  async function login(request: Request, url: URL) {
    const body = await readJson(request);
    const name = String(field(body, "name") ?? "").trim().toLowerCase();
    const [row] = NAME.test(name) ? await db.query<{ pass_hash: string }>("SELECT pass_hash FROM users WHERE name = $1", [name]) : [];
    const ok = await passwordMatches(String(field(body, "password") ?? ""), row?.pass_hash ?? (await NO_USER));
    if (!row || !ok) return json({ error: "Wrong name or password" }, 401);
    return startSession(url, name);
  }

  async function startSession(url: URL, name: string) {
    const token = randomBytes(32).toString("hex");
    await db.query("INSERT INTO sessions (token_hash, user_name) VALUES ($1, $2)", [sha256(token), name]);
    return json({ user: name }, 200, { "Set-Cookie": sidCookie(url, token, YEAR) });
  }

  async function invite(request: Request, url: URL, token: string) {
    const gone = () => json({ error: "This link has expired or was already used. Ask for a new one." }, 404);
    const [row] = await db.query<{ user_name: string }>("SELECT user_name FROM invites WHERE token_hash = $1 AND created_at > now() - interval '7 days'", [sha256(token)]);
    if (!row) return gone();
    if (request.method === "GET") return json({ name: row.user_name });
    const password = String(field(await readJson(request), "password") ?? "");
    if (password.length < 8) return json({ error: "Use at least 8 characters." }, 400);
    // Taking the invite and checking it is still fresh is one statement, so it works once and never late. If the
    // account can't be written, the invite goes back so the link can be retried.
    const [taken] = await db.query<{ user_name: string; created_at: unknown }>("DELETE FROM invites WHERE token_hash = $1 AND created_at > now() - interval '7 days' RETURNING user_name, created_at", [sha256(token)]);
    if (!taken) return gone();
    try {
      await addUser(db, taken.user_name, password);
    } catch (e) {
      await db.query("INSERT INTO invites (token_hash, user_name, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [sha256(token), taken.user_name, taken.created_at]).catch(() => {});
      throw e;
    }
    return startSession(url, taken.user_name);
  }

  async function logout(request: Request, url: URL) {
    await readJson(request);
    const token = sidOf(request);
    if (token) await db.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
    return json({ user: null }, 200, { "Set-Cookie": sidCookie(url, "", 0) });
  }

  async function state(request: Request, course: string, week: string) {
    const user = await userOf(request);
    if (!user) return json({ error: "Not signed in" }, 401);
    if (request.method === "GET") {
      // data is whatever was saved: a WeekState from the site, anything from other clients (test/w00).
      const [row] = await db.query<{ data: WeekState | null; updated_at: string }>("SELECT data, updated_at FROM state WHERE user_name = $1 AND course = $2 AND week = $3", [user, course, week]);
      return json({ data: row?.data ?? null, updatedAt: row?.updated_at ?? null });
    }
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body) || !Object.hasOwn(body, "data")) return json({ error: "Expected {data: ...}" }, 400);
    const updatedAt = await saveWeek(db, user, course, week, field(body, "data"));
    return updatedAt ? json({ updatedAt }) : json({ error: "Busy, try again" }, 409);
  }

  async function route(request: Request) {
    const url = new URL(request.url);
    const method = request.method;
    const allow = (...methods: string[]) => { if (!methods.includes(method)) throw json({ error: "Method not allowed" }, 405, { Allow: methods.join(", ") }); };
    if (url.pathname === "/api/login") { allow("POST"); return login(request, url); }
    if (url.pathname === "/api/logout") { allow("POST"); return logout(request, url); }
    if (url.pathname === "/api/me") { allow("GET"); return json({ user: await userOf(request) }); }
    const invited = /^\/api\/invite\/([0-9a-f]{64})$/.exec(url.pathname);
    if (invited) { allow("GET", "POST"); return invite(request, url, invited[1]); }
    const match = /^\/api\/state\/([^/]+)\/([^/]+)$/.exec(url.pathname);
    if (match && SLUG.test(match[1]) && SLUG.test(match[2])) { allow("GET", "PUT"); return state(request, match[1], match[2]); }
    return json({ error: "Not found" }, 404);
  }

  return {
    async fetch(request: Request) {
      try { return await route(request); } catch (e) { if (e instanceof Response) return e; throw e; }
    },
  };
}
