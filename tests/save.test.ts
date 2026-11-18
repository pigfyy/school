// The API signs people in and merges each PUT into their stored week, so two clients can't erase each other's answers.
// bun test
import { afterAll, beforeEach, expect, test } from "bun:test";
import { addUser, createApp, createInvite } from "../server/app.ts";
import { pgliteDb, type Db, type Row } from "../server/db.ts";
import { importWeeks } from "../tools/db.ts";
import { CourseStore, type Attempt, type ItemEvent, type ItemRecord, type WeekState } from "../site/core/store.ts";

// The fetch standard's duplex, which a streamed request body needs; Bun supports it, the DOM types don't list it.
declare global { interface RequestInit { duplex?: "half" } }

const db = await pgliteDb();
afterAll(() => db.close?.());

// After race(n), the next n reads of a stored week are held until all n have happened, so n PUTs read the same old state.
let held: (() => void)[] = [], racing = 0;
const race = (n: number) => { held = []; racing = n; };
const racingDb: Db = {
  async query<R extends Row>(text: string, params?: unknown[]) {
    const rows = await db.query<R>(text, params);
    if (text.startsWith("SELECT data") && held.length < racing) await new Promise<void>((go) => { held.push(go); if (held.length === racing) held.forEach((f) => f()); });
    return rows;
  },
};
const app = createApp(racingDb);

beforeEach(async () => {
  race(0);
  await db.query("TRUNCATE users, invites CASCADE", []);
  await addUser(db, "u1", "pw1");
  await addUser(db, "u2", "pw2");
});

const origin = "http://local";
const url = `${origin}/api/state/cse332/w02`;
type SendOptions = { method?: string; body?: BodyInit; cookie?: string; type?: string };
const send = (path: string, { method = "GET", body, cookie, type = "application/json" }: SendOptions = {}) =>
  app.fetch(new Request(origin + path, { method, body, headers: { ...(body !== undefined && { "content-type": type }), ...(cookie && { cookie }) } }));

async function login(name = "u1", password = name.replace("u", "pw")) {
  const res = await send("/api/login", { method: "POST", body: JSON.stringify({ name, password }) });
  expect(res.status).toBe(200);
  return res.headers.get("set-cookie")!.split(";")[0]!;
}
let u1: string;
beforeEach(async () => { u1 = await login(); });

async function put(data: unknown, path = url, cookie = u1) {
  const res = await app.fetch(new Request(path, { method: "PUT", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ data }) }));
  expect(res.status).toBe(200);
  return res.json();
}
// A stored week, as GET /api/state answers it; these tests only store weeks shaped like the site's.
async function get<T = WeekState>(path = url, cookie = u1): Promise<T> {
  const res = await app.fetch(new Request(path, { headers: { cookie } }));
  expect(res.status).toBe(200);
  return (await res.json()).data;
}
const item = (updatedAt: string, work: string, attempts: Attempt[] = [], events: ItemEvent[] = []): ItemRecord => ({ kind: "problem", updatedAt, work, attempts, events });
const attempt = (id: string, at: string): Attempt => ({ id, at, answer: id });

const base: WeekState = { items: { a: item("2026-11-01T00:00:00.000Z", "a0"), b: item("2026-11-01T00:00:00.000Z", "b0") } };

test("two clients that changed different items both survive", async () => {
  await put(base);
  const tab1 = structuredClone(base), tab2 = structuredClone(base);
  tab1.items.a = item("2026-11-02T00:00:00.000Z", "a1");
  tab2.items.b = item("2026-11-02T00:00:01.000Z", "b2");
  tab2.items.c = item("2026-11-02T00:00:01.000Z", "c2");
  await put(tab1);
  await put(tab2);
  const saved = await get();
  expect(saved.items.a.work).toBe("a1");
  expect(saved.items.b.work).toBe("b2");
  expect(saved.items.c.work).toBe("c2");
  expect(saved).toEqual(CourseStore.merge(tab2, tab1));
});

test("the same item edited by both keeps the newer snapshot and every attempt", async () => {
  await put({ items: { a: item("2026-11-02T00:00:05.000Z", "newer", [attempt("x", "2026-11-02T00:00:05.000Z")], [{ id: "e1", at: "2026-11-02T00:00:05.000Z", type: "hint" }]) } });
  await put({ items: { a: item("2026-11-02T00:00:03.000Z", "older", [attempt("y", "2026-11-02T00:00:03.000Z")]) } });
  const a = (await get()).items.a;
  expect(a.work).toBe("newer");
  expect(a.updatedAt).toBe("2026-11-02T00:00:05.000Z");
  expect(a.attempts.map((t) => t.id)).toEqual(["y", "x"]);
  expect(a.events.map((e) => e.id)).toEqual(["e1"]);
});

test("a stale client can't revert a newer item", async () => {
  await put(base);
  const fresh = structuredClone(base);
  fresh.items.a = item("2026-11-03T00:00:00.000Z", "fresh");
  await put(fresh);
  await put(base);
  expect((await get()).items.a.work).toBe("fresh");
});

test("a cleared work field stays cleared when a stale client saves", async () => {
  await put(base);
  const cleared = structuredClone(base);
  cleared.items.a = { ...cleared.items.a, work: "", updatedAt: "2026-11-03T00:00:00.000Z" };
  await put(cleared);
  await put(base);
  const a = (await get()).items.a;
  expect(a.work).toBe("");
  expect(a.updatedAt).toBe("2026-11-03T00:00:00.000Z");
});

test("data not shaped like {items} is replaced, as the test/w00 check expects", async () => {
  const path = `${origin}/api/state/test/w00`;
  await put({ check: "one" }, path);
  const { updatedAt } = await put({ check: "two" }, path);
  expect(await get<unknown>(path)).toEqual({ check: "two" });
  const res = await app.fetch(new Request(path, { headers: { cookie: u1 } }));
  expect((await res.json()).updatedAt).toBe(updatedAt);
});

for (const seeded of [true, false]) {
  test(`concurrent PUTs don't lose a write (${seeded ? "row exists" : "first save"})`, async () => {
    if (seeded) await put(base);
    race(2);
    const tab1 = { items: { a: item("2026-11-04T00:00:00.000Z", "from tab 1") } };
    const tab2 = { items: { b: item("2026-11-04T00:00:00.000Z", "from tab 2") } };
    await Promise.all([put(tab1), put(tab2)]);
    expect(held.length).toBe(2);
    const saved = await get();
    expect(saved.items.a.work).toBe("from tab 1");
    expect(saved.items.b.work).toBe("from tab 2");
  });
}

test("saved answers need a session", async () => {
  expect((await send("/api/state/cse332/w02")).status).toBe(401);
  expect((await send("/api/state/cse332/w02", { method: "PUT", body: JSON.stringify({ data: base }) })).status).toBe(401);
  expect((await send("/api/state/cse332/w02", { cookie: `sid=${"0".repeat(64)}` })).status).toBe(401);
  expect(await (await send("/api/me")).json()).toEqual({ user: null });
});

test("a wrong password and an unknown name get the same 401", async () => {
  for (const [name, password] of [["u1", "nope"], ["nobody", "pw1"], ["u1", ""], ["", ""]]) {
    const res = await send("/api/login", { method: "POST", body: JSON.stringify({ name, password }) });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Wrong name or password" });
    expect(res.headers.get("set-cookie")).toBeNull();
  }
});

test("login sets a session cookie that works for GET and PUT", async () => {
  const res = await send("/api/login", { method: "POST", body: JSON.stringify({ name: " U1 ", password: "pw1" }) });
  expect(await res.json()).toEqual({ user: "u1" });
  const cookie = res.headers.get("set-cookie");
  expect(cookie).toMatch(/^sid=[0-9a-f]{64}; HttpOnly; SameSite=Lax; Path=\/; Max-Age=31536000$/);
  const sid = cookie!.split(";")[0]!;
  expect(await (await send("/api/me", { cookie: sid })).json()).toEqual({ user: "u1" });
  await put(base, url, sid);
  expect(await get(url, sid)).toEqual(base);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
});

test("the cookie is Secure on https", async () => {
  const res = await app.fetch(new Request("https://site.example/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "u1", password: "pw1" }) }));
  expect(res.headers.get("set-cookie")).toEndWith("; Secure");
});

test("two users' answers are kept apart", async () => {
  const u2 = await login("u2");
  await put(base, url, u1);
  expect(await get(url, u2)).toBeNull();
  await put({ items: { z: item("2026-11-05T00:00:00.000Z", "u2's") } }, url, u2);
  expect(Object.keys((await get(url, u1)).items)).toEqual(["a", "b"]);
  expect(Object.keys((await get(url, u2)).items)).toEqual(["z"]);
});

test("logout ends the session and clears the cookie", async () => {
  const res = await send("/api/logout", { method: "POST", body: "{}", cookie: u1 });
  expect(res.status).toBe(200);
  expect(res.headers.get("set-cookie")).toStartWith("sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  expect((await send("/api/state/cse332/w02", { cookie: u1 })).status).toBe(401);
  expect(await (await send("/api/me", { cookie: u1 })).json()).toEqual({ user: null });
});

test("resetting a password signs out that user's sessions", async () => {
  await addUser(db, "u1", "new password");
  expect((await send("/api/state/cse332/w02", { cookie: u1 })).status).toBe(401);
  await login("u1", "new password");
});

test("an invite link lets that person choose a password once, and signs them in", async () => {
  const token = await createInvite(db, "friend");
  expect(await (await send(`/api/invite/${token}`)).json()).toEqual({ name: "friend" });
  expect((await send(`/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "short" }) })).status).toBe(400);
  const res = await send(`/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "long enough" }) });
  expect(await res.json()).toEqual({ user: "friend" });
  const sid = res.headers.get("set-cookie")!.split(";")[0]!;
  expect(await (await send("/api/me", { cookie: sid })).json()).toEqual({ user: "friend" });
  expect((await send(`/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "another one" }) })).status).toBe(404);
  expect((await send(`/api/invite/${token}`)).status).toBe(404);
  await login("friend", "long enough");
});

test("an invite for an existing user resets their password and signs out their sessions", async () => {
  const token = await createInvite(db, "u1");
  expect((await send(`/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "brand new pw" }) })).status).toBe(200);
  expect((await send("/api/state/cse332/w02", { cookie: u1 })).status).toBe(401);
  await login("u1", "brand new pw");
});

test("an invite that expires while its request is in flight is refused", async () => {
  const token = await createInvite(db, "slow");
  const body = new ReadableStream({
    async pull(c) {
      await db.query("UPDATE invites SET created_at = now() - interval '8 days'", []);
      c.enqueue(new TextEncoder().encode(JSON.stringify({ password: "long enough" })));
      c.close();
    },
  }, { highWaterMark: 0 });
  const res = await app.fetch(new Request(`${origin}/api/invite/${token}`, { method: "POST", body, duplex: "half", headers: { "content-type": "application/json" } }));
  expect(res.status).toBe(404);
  expect((await db.query("SELECT 1 FROM users WHERE name = 'slow'", [])).length).toBe(0);
});

test("an invite survives a failed account write, so the link can be retried", async () => {
  const token = await createInvite(db, "retry");
  const flaky = createApp({ query: <R extends Row>(text: string, params?: unknown[]) => (text.startsWith("INSERT INTO users") ? Promise.reject(new Error("network")) : db.query<R>(text, params)) });
  const post = (a: ReturnType<typeof createApp>) => a.fetch(new Request(`${origin}/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "long enough" }), headers: { "content-type": "application/json" } }));
  await expect(post(flaky)).rejects.toThrow("network");
  expect((await post(app)).status).toBe(200);
  await login("retry", "long enough");
});

test("an invite older than a week no longer works", async () => {
  const token = await createInvite(db, "late");
  await db.query("UPDATE invites SET created_at = now() - interval '8 days'", []);
  expect((await send(`/api/invite/${token}`)).status).toBe(404);
  expect((await send(`/api/invite/${token}`, { method: "POST", body: JSON.stringify({ password: "long enough" }) })).status).toBe(404);
});

test("POST and PUT without a JSON content type get 415", async () => {
  expect((await send("/api/login", { method: "POST", body: JSON.stringify({ name: "u1", password: "pw1" }), type: "text/plain" })).status).toBe(415);
  expect((await send("/api/logout", { method: "POST", body: "{}", type: "application/x-www-form-urlencoded", cookie: u1 })).status).toBe(415);
  expect((await send("/api/state/cse332/w02", { method: "PUT", body: JSON.stringify({ data: base }), type: "text/plain", cookie: u1 })).status).toBe(415);
  expect((await send("/api/state/cse332/w02", { cookie: u1 })).status).toBe(200);
});

test("bodies over 1 MiB get 413, with or without a content-length", async () => {
  const big = JSON.stringify({ data: { blob: "x".repeat(1024 * 1024) } });
  expect((await send("/api/state/cse332/w02", { method: "PUT", body: big, cookie: u1 })).status).toBe(413);
  const stream = new Blob([big]).stream();
  const res = await app.fetch(new Request(url, { method: "PUT", headers: { "content-type": "application/json", cookie: u1 }, body: stream, duplex: "half" }));
  expect(res.status).toBe(413);
  expect(await get()).toBeNull();
});

test("bad paths and methods", async () => {
  expect((await send("/api/nope")).status).toBe(404);
  expect((await send("/api/state/CSE332/w02", { cookie: u1 })).status).toBe(404);
  expect((await send("/api/state/cse332/w02/x", { cookie: u1 })).status).toBe(404);
  expect((await send("/api/state/cse332", { cookie: u1 })).status).toBe(404);
  expect((await send("/api/login")).status).toBe(405);
  expect((await send("/api/state/cse332/w02", { method: "DELETE", cookie: u1 })).status).toBe(405);
  expect((await send("/api/state/cse332/w02", { method: "PUT", body: "{not json", cookie: u1 })).status).toBe(400);
  expect((await send("/api/state/cse332/w02", { method: "PUT", body: "[]", cookie: u1 })).status).toBe(400);
});

test("import merges into stored weeks without reverting newer items", async () => {
  const fresh = structuredClone(base);
  fresh.items.a = item("2026-11-03T00:00:00.000Z", "fresh", [attempt("x", "2026-11-03T00:00:00.000Z")]);
  await put(fresh);
  const old = structuredClone(base);
  old.items.a = item("2026-11-01T00:00:00.000Z", "old", [attempt("y", "2026-11-01T00:00:00.000Z")]);
  old.items.d = item("2026-11-01T00:00:00.000Z", "only in the import");
  await importWeeks(db, "u1", [
    { course: "cse332", week: "w02", data: old, updatedAt: "2026-11-01T00:00:00.000Z" },
    { course: "cse331", week: "w03", data: { items: { q: item("2026-10-20T00:00:00.000Z", "q") } }, updatedAt: "2026-10-20T00:00:00.000Z" },
  ]);
  const saved = await get();
  expect(saved.items.a.work).toBe("fresh");
  expect(saved.items.a.attempts.map((t) => t.id)).toEqual(["y", "x"]);
  expect(saved.items.d.work).toBe("only in the import");
  expect((await get(`${origin}/api/state/cse331/w03`)).items.q.work).toBe("q");
  expect(await get(url, await login("u2"))).toBeNull();
  expect(importWeeks(db, "nobody", [])).rejects.toThrow();
});
