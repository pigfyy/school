/* Saved answers for one course week. One JSON document per (course, week):

     { items: { "<item id>": { kind, title, updatedAt, ...latest state, attempts: [...], events: [...] } } }

   Every change is written to localStorage right away, then sent whole to the site's API
   (PUT /api/state/<course>/<week>) after a short pause. On load the API copy is merged in:
   attempts and events are unioned by id, and the newer snapshot of each item wins.
   Opened from file:// (or if the API is missing, or nobody is signed in) it simply stays in localStorage.
   account() draws the rail's sign-in line. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CourseStore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SIGNED_OUT = "study-signed-out"; // set on sign-out; other tabs of this site hear it as a storage event
  const now = () => new Date().toISOString();
  const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

  function unionById(a = [], b = [], timeKey) {
    const seen = new Map();
    for (const x of [...a, ...b]) if (x && x.id && !seen.has(x.id)) seen.set(x.id, x);
    return [...seen.values()].sort((x, y) => (x[timeKey] < y[timeKey] ? -1 : x[timeKey] > y[timeKey] ? 1 : 0));
  }
  function merge(local, remote) {
    const out = { items: {} };
    const ids = new Set([...Object.keys(local.items || {}), ...Object.keys(remote.items || {})]);
    for (const id of ids) {
      const l = local.items[id], r = remote.items[id];
      if (!l || !r) { out.items[id] = l || r; continue; }
      const newer = (l.updatedAt || "") >= (r.updatedAt || "") ? l : r;
      out.items[id] = { ...newer, attempts: unionById(l.attempts, r.attempts, "at"), events: unionById(l.events, r.events, "at") };
    }
    return out;
  }

  // opts: { course, week, api = true, onError(kind), onRemote() }
  function create({ course, week, api = true, onError = () => {}, onRemote = () => {} }) {
    const key = `study:${course}:${week}`;
    const url = `/api/state/${course}/${week}`;
    let useApi = api && typeof location !== "undefined" && /^https?:$/.test(location.protocol) && typeof fetch === "function";
    let state = { items: {} };
    try { state = JSON.parse(localStorage.getItem(key)) || state; } catch { /* no localStorage */ }
    if (!state.items) state = { items: {} };

    let timer = null, failing = false, loaded = !useApi;
    function writeLocal() { try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* private mode */ } }
    // Resolves true once the server has everything (or there is no server to save to).
    async function push() {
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
    if (useApi && typeof addEventListener === "function") addEventListener("storage", (e) => { if (e.key === SIGNED_OUT) location.reload(); });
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
        const body = await res.json();
        if (body && body.data && body.data.items) { state = merge(state, body.data); writeLocal(); onRemote(); }
        loaded = true;
        changed(); // send anything made offline or before the load finished
      } catch {
        onError("load-failed");
      }
    }

    const blank = (kind) => ({ kind, attempts: [], events: [] });
    const store = {
      get: (id) => state.items[id] || null,
      // Replace an item's latest state (attempts and events are kept).
      put(id, kind, fields) {
        const old = state.items[id] || blank(kind);
        state.items[id] = { ...old, ...fields, kind, attempts: old.attempts, events: old.events, updatedAt: now() };
        changed();
        return state.items[id];
      },
      attempt(id, kind, attempt) {
        const r = state.items[id] || store.put(id, kind, {});
        r.attempts.push({ id: uid(), at: now(), ...attempt });
        r.updatedAt = now();
        changed();
      },
      event(id, kind, type, data = {}) {
        const r = state.items[id] || store.put(id, kind, {});
        r.events.push({ id: uid(), at: now(), type, ...data });
        r.updatedAt = now();
        changed();
      },
      // Start an item over: its latest state goes, its history stays.
      clear(id) {
        const r = state.items[id];
        if (!r) return;
        state.items[id] = { kind: r.kind, title: r.title, attempts: r.attempts, events: [...r.events, { id: uid(), at: now(), type: "clear" }], updatedAt: now() };
        changed();
      },
      load,
      flush: () => { if (timer) { clearTimeout(timer); return push(); } return Promise.resolve(!useApi || (loaded && !failing)); },
      data: () => state,
    };
    return store;
  }

  // The last line of the rail: "Signed in as <name> · Sign out", or a link to sign in. Nothing when the site has no API.
  // Signing out empties this browser's study:* answers, so the next person here doesn't start with them.
  // Signing out first saves this tab's answers (beforeSignOut resolves false if it couldn't), ends the session, then
  // empties this browser's study:* answers so the next person here doesn't start with them.
  async function account({ rail, root, beforeSignOut = async () => true }) {
    if (!rail || !/^https?:$/.test(location.protocol)) return;
    let user;
    try {
      const res = await fetch("/api/me");
      if (!res.ok) return;
      ({ user } = await res.json());
    } catch { return; }
    const line = document.createElement("p");
    line.className = "account";
    if (user) {
      const out = document.createElement("button");
      const problem = document.createElement("span");
      out.type = "button";
      out.textContent = "Sign out";
      const fail = (message) => { problem.textContent = ` ${message}`; out.disabled = false; };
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

  return { create, merge, account };
});
