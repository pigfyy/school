/* Saved answers for one course week. One JSON document per (course, week):

     { items: { "<item id>": { kind, title, updatedAt, ...latest state, attempts: [...], events: [...] } } }

   Every change is written to localStorage right away, then sent whole to the site's API
   (PUT /api/state/<course>/<week>) after a short pause. On load the API copy is merged in:
   attempts and events are unioned by id, and the newer snapshot of each item wins.
   Opened from file:// (or if the API is missing, or nobody is signed in) it simply stays in localStorage.
   account() draws the rail's sign-in line. */
import type { MeResponse } from "./api.ts";

export type ItemKind = "quickcheck" | "quiz" | "problem";
/** One answer box of a problem as last checked or typed. */
export type PartState = { raw: string; normalized: string | null; correct: boolean | null; note?: string | null; tag?: string | null };
/* An item's latest state. Quick checks and quiz questions keep raw..message (and revealed for the quiz); problems
   keep parts..solutionViewed (and the practice midterms' shown and examSubmitted). Saved data may predate a field, so
   each is optional. */
export interface ItemFields {
  title?: string;
  raw?: string;
  choice?: string | null;
  normalized?: string | null;
  correct?: boolean | null;
  message?: string | null;
  revealed?: boolean;
  parts?: Record<string, PartState>;
  work?: string;
  hintsRevealed?: number;
  result?: "right" | "wrong" | null;
  selfMark?: "got" | "missed" | null;
  solutionViewed?: boolean;
  shown?: Record<string, boolean>;
  examSubmitted?: string | null;
  /** The student marked a problem "Not sure": their reason, "" if they gave none. Missing or null: not marked. */
  unsure?: string | null;
  /** A timed exam's sitting in progress (CSE 331 midterm): when Start was pressed, and milliseconds spent on each
   *  question page by its id. Kept on the exam's own record, not a question's. */
  clock?: ExamClock | null;
}
export type ExamClock = { startedAt: string; spent: Record<string, number> };
type Stamp = { id: string; at: string };
/** A Check or a self-mark, as the student made it. */
export type AttemptFields = { correct?: boolean; [field: string]: unknown };
export type Attempt = Stamp & AttemptFields;
/** Something the student did besides answering: clear, reveal, hint, solution, exam-submit. */
export type ItemEvent = Stamp & { type: string; [field: string]: unknown };
export type ItemRecord = ItemFields & { kind: ItemKind; updatedAt?: string; attempts: Attempt[]; events: ItemEvent[] };
/** One course week's saved answers: the document PUT /api/state/<course>/<week> stores. */
export type WeekState = { items: Record<string, ItemRecord> };
export type StoreNotice = "save-failed" | "recovered" | "load-failed";

// Saved state comes back from localStorage or the API as JSON. Only this code writes it, so a document with an
// items object is taken as a WeekState.
export const isWeekState = (x: unknown): x is WeekState =>
  typeof x === "object" && x !== null && "items" in x && typeof x.items === "object" && x.items !== null;

const SIGNED_OUT = "study-signed-out"; // set on sign-out; other tabs of this site hear it as a storage event
const now = () => new Date().toISOString();
const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

function unionById<T extends Stamp>(a: T[] = [], b: T[] = [], timeKey: "at"): T[] {
  const seen = new Map<string, T>();
  for (const x of [...a, ...b]) if (x && x.id && !seen.has(x.id)) seen.set(x.id, x);
  return [...seen.values()].sort((x, y) => (x[timeKey] < y[timeKey] ? -1 : x[timeKey] > y[timeKey] ? 1 : 0));
}
function merge(local: WeekState, remote: WeekState): WeekState {
  const out: WeekState = { items: {} };
  const ids = new Set([...Object.keys(local.items || {}), ...Object.keys(remote.items || {})]);
  for (const id of ids) {
    const l = local.items[id], r = remote.items[id];
    if (!l || !r) { out.items[id] = l || r; continue; }
    const newer = (l.updatedAt || "") >= (r.updatedAt || "") ? l : r;
    out.items[id] = { ...newer, attempts: unionById(l.attempts, r.attempts, "at"), events: unionById(l.events, r.events, "at") };
  }
  return out;
}

export type StoreOptions = { course: string; week: string; api?: boolean; onError?: (kind: StoreNotice) => void; onRemote?: () => void };
function create({ course, week, api = true, onError = () => {}, onRemote = () => {} }: StoreOptions) {
  const key = `study:${course}:${week}`;
  const url = `/api/state/${course}/${week}`;
  let useApi = api && typeof location !== "undefined" && /^https?:$/.test(location.protocol) && typeof fetch === "function";
  let state: WeekState = { items: {} };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isWeekState(saved)) state = saved;
  } catch { /* no localStorage */ }

  let timer: ReturnType<typeof setTimeout> | null = null, failing = false, loaded = !useApi;
  function writeLocal() { try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* private mode */ } }
  // Resolves true once the server has everything (or there is no server to save to).
  async function push(): Promise<boolean> {
    timer = null;
    if (!useApi) return true;
    if (!loaded) return false;
    try {
      const res = await fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: state }) });
      if (!res.ok) throw new Error(`save ${res.status}`);
      if (failing) { failing = false; onError("recovered"); }
      return true;
    } catch {
      if (!failing) { failing = true; onError("save-failed"); }
      timer = setTimeout(push, 15000);
      return false;
    }
  }
  // Signing out in another tab: this tab's answers belong to that account, so drop them and show the signed-out page.
  if (useApi && typeof addEventListener === "function") addEventListener("storage", (e: StorageEvent) => { if (e.key === SIGNED_OUT) location.reload(); });
  function changed() {
    writeLocal();
    if (useApi && !timer) timer = setTimeout(push, 800);
  }

  async function load() {
    if (!useApi) return;
    try {
      const res = await fetch(url);
      if (res.status === 404 || res.status === 401) { useApi = false; loaded = true; return; } // no API here, or signed out: localStorage only
      if (!res.ok) throw new Error(`load ${res.status}`);
      const body: unknown = await res.json();
      const remote = typeof body === "object" && body !== null && "data" in body ? body.data : null;
      if (isWeekState(remote)) { state = merge(state, remote); writeLocal(); onRemote(); }
      loaded = true;
      changed(); // send anything made offline or before the load finished
    } catch {
      onError("load-failed");
    }
  }

  const blank = (kind: ItemKind): ItemRecord => ({ kind, attempts: [], events: [] });
  const store = {
    get: (id: string): ItemRecord | null => state.items[id] || null,
    // Replace an item's latest state (attempts and events are kept).
    put(id: string, kind: ItemKind, fields: ItemFields): ItemRecord {
      const old = state.items[id] || blank(kind);
      state.items[id] = { ...old, ...fields, kind, attempts: old.attempts, events: old.events, updatedAt: now() };
      changed();
      return state.items[id];
    },
    attempt(id: string, kind: ItemKind, attempt: AttemptFields) {
      const r = state.items[id] || store.put(id, kind, {});
      r.attempts.push({ id: uid(), at: now(), ...attempt });
      r.updatedAt = now();
      changed();
    },
    event(id: string, kind: ItemKind, type: string, data: Record<string, unknown> = {}) {
      const r = state.items[id] || store.put(id, kind, {});
      r.events.push({ id: uid(), at: now(), type, ...data });
      r.updatedAt = now();
      changed();
    },
    // Start an item over: its latest answers go; its history and its "Not sure" note stay.
    clear(id: string) {
      const r = state.items[id];
      if (!r) return;
      state.items[id] = { kind: r.kind, title: r.title, unsure: r.unsure, attempts: r.attempts, events: [...r.events, { id: uid(), at: now(), type: "clear" }], updatedAt: now() };
      changed();
    },
    load,
    flush: (): Promise<boolean> => { if (timer) { clearTimeout(timer); return push(); } return Promise.resolve(!useApi || (loaded && !failing)); },
    data: () => state,
  };
  return store;
}

// The last line of the rail: "Signed in as <name> · Sign out", or a link to sign in. Nothing when the site has no API.
// Signing out empties this browser's study:* answers, so the next person here doesn't start with them.
// Signing out first saves this tab's answers (beforeSignOut resolves false if it couldn't), ends the session, then
// empties this browser's study:* answers so the next person here doesn't start with them.
export type AccountOptions = { rail: Element | null; root: string; beforeSignOut?: () => Promise<boolean> };
async function account({ rail, root, beforeSignOut = async () => true }: AccountOptions) {
  if (!rail || !/^https?:$/.test(location.protocol)) return;
  let user: MeResponse["user"];
  try {
    const res = await fetch("/api/me");
    if (!res.ok) return;
    const body: unknown = await res.json();
    if (typeof body !== "object" || body === null) return;
    user = "user" in body && typeof body.user === "string" ? body.user : null;
  } catch { return; }
  const line = document.createElement("p");
  line.className = "account";
  if (user) {
    const out = document.createElement("button");
    const problem = document.createElement("span");
    out.type = "button";
    out.textContent = "Sign out";
    const fail = (message: string) => { problem.textContent = ` ${message}`; out.disabled = false; };
    out.addEventListener("click", async () => {
      out.disabled = true;
      problem.textContent = "";
      if (!(await beforeSignOut())) return fail("Your latest answers aren't saved yet, so you're still signed in. Try again in a minute.");
      const res = await fetch("/api/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
      if (!res?.ok) return fail("Couldn't sign out. Check your connection and try again.");
      try {
        Object.keys(localStorage).filter((k) => k.startsWith("study:")).forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(SIGNED_OUT, now());
      } catch { /* no localStorage */ }
      location.reload();
    });
    line.append(`Signed in as ${user} · `, out, problem);
  } else {
    const a = document.createElement("a");
    const toHere = () => { a.href = `${root}login.html?next=${encodeURIComponent(location.pathname + location.hash)}`; };
    toHere();
    addEventListener("hashchange", toHere);
    a.textContent = "Sign in to save your answers";
    line.append(a);
  }
  rail.append(line);
}

export const CourseStore = { create, merge, account };
type CourseStoreApi = typeof CourseStore;
declare global { var CourseStore: CourseStoreApi }
globalThis.CourseStore = CourseStore;
