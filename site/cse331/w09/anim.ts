/* CSE 331 week 9: Lecture 22's animated pages (window.W9Anim). Each div.anim[data-anim=<id>] gets one of the scenes
   below: browser tabs (code that calls the server) and server functions, joined by two parallel wires per call, the
   request on one and the reply on the other. A label chip rides each wire into the box it's sent to, then stays
   docked on its line. Steps play one at a time (Back, Next, Replay, dots); a step's frames play in order:
     { s: state }                draw this state (a step's first frame is where it starts)
     { s, type: id }             draw it, then type in node id's added and changed lines
     { call: wire, hit }         the request travels, the target shows hit (a node and its new look), the reply returns
     { req: wire } / { res: wire }   one half of a call, for a call that makes another call in between
   A state: n (each visible node's look), wires (calls that stay drawn), ledger (a table's rows), punch (the
   takeaway), say (one short line under the step's title; a step's say applies to every state that names none).
   Code lines may start with a mark: "+|" added, "-|" removed, "~|" changed, "!|" throws or breaks, "*|" the line a
   request just reached, "?|" missing, "^|" an invisible line that only holds space.
   Layouts are grids, [column, row, column span, row span] per node, one for desktop and one for phones; every box
   keeps its size from step to step (the tallest step's stage, table and takeaway are reserved), so nothing jumps. */

import type { StudyApi } from "../../core/app.ts";

type Tag = string[];
type Look = {
  name: string; route?: string; page?: string;
  code?: string; narrow?: string; focus?: boolean;
  call?: string; reply?: string[]; screen?: string[][] | null;
  files?: string; tags?: Tag[]; off?: boolean; bad?: boolean; enter?: boolean;
};
type Wire = { from: string; to: string; look: string; q: string; r: string; qn?: string; line?: number };
type Row = { text: string; cur: boolean; cells: (Tag | null)[] };
type State = { n: Record<string, Look>; wires?: Wire[]; ledger?: Row[]; punch?: string[] | null; say?: string };
type Frame = { s?: State; type?: string; call?: Wire; hit?: [string, Look] | null; req?: Wire; res?: Wire };
type Step = { title: string; say?: string; frames: Frame[] };
type Grid = { cols: string; colGap?: string; rowGap?: string; at: Record<string, number[]> };
type Scene = { layout: Grid; phone: Grid; steps: Step[]; head?: string[]; cw?: string; pcols?: string };

/* ---------- code: a small TypeScript highlighter, one line at a time ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const KW = new Set(["function", "return", "if", "else", "throw", "const", "for", "of", "new", "await"]);
const TY = new Set(["string", "number", "Response"]);
const PAR = new Set(["user", "limit", "line", "lines", "path"]);
function hl(line: string, plain = false) {
  if (plain) return esc(line);
  const re = /\/\/.*|\/\*.*?\*\/|"[^"]*"|[A-Za-z_]\w*|\d+|\s+|./g;
  let out = "", m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const t = m[0];
    let c = "";
    if (t.startsWith("//") || t.startsWith("/*")) c = "tk-com";
    else if (t[0] === '"') c = "tk-str";
    else if (/^\d/.test(t)) c = "tk-num";
    else if (KW.has(t)) c = "tk-kw";
    else if (TY.has(t)) c = "tk-type";
    else if (/^[A-Za-z_]/.test(t)) c = line[re.lastIndex] === "(" ? "tk-fn" : PAR.has(t) ? "tk-par" : "";
    out += c ? `<span class="${c}">${esc(t)}</span>` : esc(t);
  }
  return out;
}
const MARK: Record<string, string> = { "+|": "add", "-|": "del", "~|": "chg", "!|": "throw", "*|": "hit", "?|": "miss", "^|": "hide" };
const parse = (src: string) => src.split("\n").map((l) => (MARK[l.slice(0, 2)] ? { mark: MARK[l.slice(0, 2)], text: l.slice(2) } : { mark: "", text: l }));
/** src with line n's mark replaced by m */
const mark = (src: string, n: number, m: string) => parse(src).map((l, i) => (i === n ? m : l.mark ? Object.keys(MARK).find((k) => MARK[k] === l.mark)! : "") + l.text).join("\n");
const added = (src: string) => src.split("\n").map((l) => "+|" + l).join("\n");
/* reveal: how many characters of the added and changed lines are typed so far; the rest is drawn invisible, so the
   box is its final size from the start and nothing below it moves */
function codeHtml(src: string, { plain = false, reveal = Infinity } = {}) {
  let left = reveal, out = "";
  for (const { mark, text } of parse(src)) {
    let body = hl(text, plain);
    if ((mark === "add" || mark === "chg") && left < text.length) {
      const k = Math.max(0, left);
      body = left <= 0 ? `<span class="ghost">${esc(text)}</span>` : `${hl(text.slice(0, k), plain)}<span class="caret"></span><span class="ghost">${esc(text.slice(k))}</span>`;
    }
    if (mark === "add" || mark === "chg") left -= text.length;
    out += `<span class="ln ${mark}">${body || " "}</span>`;
  }
  return out;
}
const typedLength = (src: string) => parse(src).filter((l) => l.mark === "add" || l.mark === "chg").reduce((n, l) => n + l.text.length, 0);

/* ================================================================ the scenes */
const w = (from: string, to: string, look: string, q: string, r: string, opt: Partial<Wire> = {}): Wire => ({ from, to, look, q, r, ...opt });
const SCENES: Record<string, Scene> = {};
const V1 = "function getMessages(): string[] {\n  return messages;\n}";

/* Old pages keep running: after a deploy, a tab opened earlier still makes the old call, and it breaks. */
{
  const V2 = "function getMessages(user: string): string[] {\n  if (!user) throw 400;\n  return books[user];\n}";
  const V2n = "function getMessages(\n  user: string\n): string[] {\n  if (!user) throw 400;\n  return books[user];\n}";
  const s1: Look = { name: "Server v1", route: "GET /api/messages", code: V1 };
  const s2: Look = { name: "Server v2", route: "GET /api/messages?user=…", code: V2, narrow: V2n, focus: true, tags: [["new", "messages stored per user"]] };
  const ada: Look = { name: "Ada's tab", page: "v1 page", call: "getMessages()" };
  const adaOld: Look = { ...ada, tags: [["warn", "never reloaded"]] };
  const bob: Look = { name: "Bob's tab", page: "v2 page", call: 'getMessages("bob")' };
  const off: Look = { ...s1, off: true };
  const W1 = w("c1", "s1", "ok", "GET", "200"), W2 = w("c2", "s2", "ok", "GET ?user=bob", "200", { qn: "GET" }), W3 = w("c1", "s2", "bad", "GET", "400");
  const thrown: Look = { ...s2, code: mark(V2, 1, "!|"), narrow: mark(V2n, 3, "!|") };
  SCENES.old = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.95fr)", at: { c1: [1, 1], c2: [1, 2], s1: [2, 1], s2: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { c1: [1, 1], c2: [2, 1], s1: [1, 2], s2: [2, 2] } },
    steps: [
      { title: "v1", say: "Ada's tab asks v1 for the messages.", frames: [
        { s: { n: { c1: ada, s1 } } },
        { call: W1 },
        { s: { n: { c1: { ...ada, reply: ["ok", '["hi", "yo"]'] }, s1 }, wires: [W1] } } ] },
      { title: "deploy v2", say: "v2 keeps messages per user, so getMessages() now needs one.", frames: [
        { s: { n: { c1: adaOld, s1: off, s2: { ...s2, code: added(V2), narrow: added(V2n), tags: [] } } }, type: "s2" },
        { s: { n: { c1: adaOld, s1: off, s2 } } } ] },
      { title: "a new tab", say: "Bob opens the site now. His v2 page passes his name.", frames: [
        { s: { n: { c1: adaOld, s1: off, s2, c2: { ...bob, enter: true } } } },
        { call: W2 },
        { s: { n: { c1: adaOld, s1: off, s2, c2: { ...bob, reply: ["ok", '["yo"]'] } }, wires: [W2] } } ] },
      { title: "the old tab", say: "Ada never reloaded. Her v1 page still calls getMessages() with no user.", frames: [
        { s: { n: { c1: adaOld, s1: off, s2, c2: { ...bob, reply: ["ok", '["yo"]'] } } } },
        { call: W3, hit: ["s2", thrown] },
        { s: { n: { c1: { ...adaOld, bad: true, reply: ["bad", "400 Bad Request"] }, s1: off, s2: thrown, c2: { ...bob, reply: ["ok", '["yo"]'] } }, wires: [W3],
               punch: ["The server changed. Her tab didn't."] } } ] },
    ],
  };
}

/* A stronger spec is a safe upgrade. Each change fills a table row: what v2 accepts and promises next to v1, so
   whether its spec is stronger, before the old tab calls; then whether the old tab survived. */
{
  const tab: Look = { name: "Ada's tab", page: "v1 page", call: 'getMessages()\n// expects ["hi", "yo"]', tags: [["warn", "never reloaded"]] };
  const W = (look: string, r: string) => w("c1", "s", look, "GET", r);
  const v1s: Look = { name: "Server v1", route: "GET /api/messages", code: V1 };
  const MORE = ["ok", "more"], SAME = ["same", "same"], LESS = ["bad", "less"], NONE = ["bad", "nothing"];
  const STRONGER = ["ok", "stronger"], NOT = ["bad", "not stronger"], SAFE = ["ok", "safe"], BREAKS = ["bad", "breaks"];
  const CHANGES = [
    { title: "add a function", say: "A new call. Every old call works as before: stronger.", code: V1 + "\n+|function getStats(): number {\n+|  return messages.length;\n+|}", look: "ok", r: "200", reply: ["ok", '["hi", "yo"]'], spec: [MORE, SAME, STRONGER], tab: SAFE },
    { title: "add an optional parameter", say: "getMessages() with no limit still returns everything: stronger.", code: "~|function getMessages(limit?: number): string[] {\n~|  return limit ? messages.slice(-limit) : messages;\n}", look: "ok", r: "200", reply: ["ok", '["hi", "yo"]'], spec: [MORE, SAME, STRONGER], tab: SAFE },
    { title: "require a parameter", say: "A call with no user is now refused. It accepts less, so it's not stronger.", code: "~|function getMessages(user: string): string[] {\n+|  if (!user) throw 400;\n  return messages;\n}", look: "bad", r: "400", reply: ["bad", "400 Bad Request"], spec: [LESS, SAME, NOT], tab: BREAKS, hit: 1 },
    { title: "return less", say: "The same call now returns only the newest message. It promises less, so it's not stronger.", code: "function getMessages(): string[] {\n~|  return messages.slice(-1);\n}", look: "ok", r: "200", reply: ["bad", '["yo"]   "hi" is missing'], spec: [SAME, LESS, NOT], tab: BREAKS, hit: 1 },
    { title: "remove the function", say: "The call Ada's tab makes is gone: not stronger.", code: "-|function getMessages(): string[] {\n-|  return messages;\n-|}", look: "bad", r: "404", reply: ["bad", "404 Not Found"], spec: [LESS, NONE, NOT], tab: BREAKS },
  ];
  /* rows before k are full; row k shows its spec once phase >= 1 and the old tab once phase is 2 */
  const ledger = (k: number, phase: number): Row[] => CHANGES.map((c, i) => ({ text: c.title, cur: i === k,
    cells: i < k || (i === k && phase === 2) ? [...c.spec, c.tab] : i === k && phase === 1 ? [...c.spec, null] : [null, null, null, null] }));
  const steps: Step[] = [{ title: "v1", say: "Ada's tab expects both messages. We try five different v2s on it.", frames: [
    { s: { n: { c1: tab, s: v1s }, ledger: ledger(-1, 0) } },
    { call: W("ok", "200") },
    { s: { n: { c1: { ...tab, reply: ["ok", '["hi", "yo"]'] }, s: v1s }, wires: [W("ok", "200")], ledger: ledger(-1, 0) } } ] }];
  for (const [k, c] of CHANGES.entries()) {
    const s: Look = { name: "Server v2", route: "", code: c.code };
    const hitS: Look | null = c.hit !== undefined ? { ...s, code: mark(c.code, c.hit, "!|") } : null;
    steps.push({ title: c.title, say: c.say, frames: [
      { s: { n: { c1: tab, s }, ledger: ledger(k, 0) }, type: "s" },
      { s: { n: { c1: tab, s }, ledger: ledger(k, 1) } },
      { call: W(c.look, c.r), hit: hitS ? ["s", hitS] : null },
      { s: { n: { c1: { ...tab, bad: c.tab === BREAKS, reply: c.reply }, s: hitS || s },
             wires: [W(c.look, c.r)], ledger: ledger(k, 2),
             punch: k === CHANGES.length - 1 ? ["Accept no less, promise no less: v2's spec is stronger, so old tabs stay safe.", "331's terms: accepting more is a weaker precondition; promising more is a stronger postcondition. The same counts as stronger."] : null } } ] });
  }
  SCENES.stronger = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.95fr)", at: { c1: [1, 1], s: [2, 1] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2] } },
    head: ["accepts", "promises", "v2's spec", "old tab"], cw: "6.6rem", pcols: "minmax(0, .8fr) minmax(0, .95fr) minmax(0, 1.4fr) minmax(0, .85fr)",
    steps,
  };
}

/* Hyrum's Law: v2 lists newest first, the spec never promised an order, and the old tab's conversation flips. */
{
  const SPEC = "/** @returns the messages posted so far */";
  const body1 = "function getMessages(): string[] {\n  return messages;\n}";
  const body2 = "function getMessages(): string[] {\n  return [...messages].reverse();\n}";
  const tab: Look = { name: "Ada's tab", page: "v1 page", call: "getMessages().forEach(show)", screen: null };
  const q = [["ada", "anyone here?"], ["bob", "yes! hi ada"]], flipped = [q[1], q[0]];
  const W1 = w("c1", "s", "ok", "GET", "200", { line: 1 });
  const v1s: Look = { name: "Server v1", route: "GET /api/messages", code: `${SPEC}\n${body1}` };
  const v2s: Look = { name: "Server v2", route: "GET /api/messages", code: `${SPEC}\n${body2}` };
  const v2typed: Look = { ...v2s, code: `${SPEC}\n${body2.replace("  return", "~|  return")}` };
  const v2same: Look = { ...v2s, code: `*|${SPEC}\n${body2}`, tags: [["ok", "spec unchanged"]] };
  const promised = (end: string) => `/** @returns the messages posted so far, ${end} */`;
  const v1p: Look = { name: "Server v1", route: "", code: `~|${promised("oldest first")}\n${body1}`, tags: [["ok", "promises the order"]] };
  const v2p: Look = { name: "Server v2", route: "proposed", code: `!|${promised("newest first")}\n${body2}`, tags: [["bad", "not stronger than v1: not safe"]] };
  SCENES.hyrum = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.95fr)", at: { c1: [1, 1], s: [2, 1], s2: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2], s2: [1, 3] } },
    steps: [
      { title: "v1", say: "v1's spec promises the messages. It never says in what order.", frames: [
        { s: { n: { c1: tab, s: v1s } } },
        { call: W1 },
        { s: { n: { c1: { ...tab, screen: q }, s: v1s }, wires: [W1] } } ] },
      { title: "v2: newest first", say: "v2 lists newest first. Every word of the spec still holds.", frames: [
        { s: { n: { c1: { ...tab, screen: q }, s: v2typed } }, type: "s" },
        { s: { n: { c1: { ...tab, screen: q }, s: v2same } } } ] },
      { title: "the old tab", say: "Ada's page shows messages in the order they arrive.", frames: [
        { s: { n: { c1: { ...tab, screen: q }, s: v2same } } },
        { call: W1 },
        { s: { n: { c1: { ...tab, bad: true, screen: flipped, tags: [["bad", "the answer is above the question"]] }, s: v2same }, wires: [W1],
               punch: ["Hyrum's Law: with enough clients, someone relies on every behavior they can see, promised or not.", "The spec never promised the order, so a stronger-or-same spec couldn't protect Ada's page."] } } ] },
      { title: "if v1 had promised the order", say: "Suppose v1's spec had said \"oldest first\".", frames: [
        { s: { n: { s: { ...v1p, tags: [] } } }, type: "s" },
        { s: { n: { s: v1p } } },
        { s: { n: { s: v1p, s2: { ...v2p, enter: true } },
               punch: ["Promise what clients rely on, and comparing specs catches v2 before it ships."] } } ] },
    ],
  };
}

/* A client's requirement: the part of the spec it uses. Ada's tab asks for the page once, at load, then only calls
   getMessages(). v2 changes the page, so v2 is not stronger than v1's whole spec, yet it is stronger than (here, the
   same as) Ada's requirement, and her tab is safe. */
{
  const ada: Look = { name: "Ada's tab", page: "v1 page", call: "getPage()      // once, at load\ngetMessages()  // from then on" };
  const once = ["warn", "Ada: once, at load"], gone = ["bad", "no longer sends the page"];
  const page = (v: string, tags: Tag[] = []): Look => ({ name: `Server ${v}`, route: "GET /", code: v === "v1" ? 'function getPage(): Response {\n  return file("index.html");\n}' : 'function getPage(): Response {\n~|  return redirect(303, "/my-book");\n}', tags });
  const msgs = (v: string, tags: Tag[] = []): Look => ({ name: `Server ${v}`, route: "GET /api/messages", code: "function getMessages(): string[] {\n  return messages;\n}", tags });
  const mine = [["new", "Ada's requirement"]];
  const Wp = w("c1", "sp", "ok", "GET /", "200"), W = w("c1", "sm", "ok", "GET", "200");
  const rows = (a: Tag | null, b: Tag | null): Row[] => [{ text: "v2 vs v1's whole spec", cur: false, cells: [a] }, { text: "v2 vs Ada's requirement", cur: false, cells: [b] }];
  const NOT = ["bad", "not stronger"], YES = ["ok", "stronger (same)"];
  const msgsOk: Look = { ...ada, reply: ["ok", '["hi", "yo"]'] };
  SCENES.requirement = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.6fr)", at: { c1: [1, 1], sm: [2, 1], sp: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], sm: [1, 2], sp: [1, 3] } },
    head: ["v2's spec is"], cw: "8.5rem",
    steps: [
      { title: "v1", say: "Ada's tab asks for the page once, when it loads. From then on it only calls getMessages().", frames: [
        { s: { n: { c1: ada, sm: msgs("v1"), sp: page("v1") }, ledger: rows(null, null) } },
        { call: Wp },
        { s: { n: { c1: { ...ada, reply: ["ok", "v1 page loaded"] }, sm: msgs("v1"), sp: page("v1", [once]) }, wires: [Wp], ledger: rows(null, null) } },
        { call: W },
        { s: { n: { c1: msgsOk, sm: msgs("v1", mine), sp: page("v1", [once]) }, wires: [W], ledger: rows(null, null) } } ] },
      { title: "v2 changes the page", say: "v2 redirects GET /. That breaks a v1 promise, but not one in Ada's requirement.", frames: [
        { s: { n: { c1: ada, sm: msgs("v2", mine), sp: page("v2", [once]) }, ledger: rows(null, null) }, type: "sp" },
        { s: { n: { c1: ada, sm: msgs("v2", mine), sp: page("v2", [once, gone]) }, ledger: rows(NOT, null) } },
        { s: { n: { c1: ada, sm: msgs("v2", mine), sp: page("v2", [once, gone]) }, ledger: rows(NOT, YES) } } ] },
      { title: "Ada's tab", say: "Her tab calls getMessages(), which v2 keeps as it was.", frames: [
        { s: { n: { c1: ada, sm: msgs("v2", mine), sp: page("v2", [once, gone]) }, ledger: rows(NOT, YES) } },
        { call: W },
        { s: { n: { c1: msgsOk, sm: msgs("v2", mine), sp: page("v2", [once, gone]) }, wires: [W], ledger: rows(NOT, YES),
               punch: ["v2 only has to be stronger than what Ada's tab still uses: her requirement.", "A spec counts as stronger than itself, so an unchanged getMessages() passes."] } } ] },
    ],
  };
}

/* Two routes, for removing one: expand, move, contract, and when to contract. Each route is its own card, so a call
   visibly lands on the one it uses. */
const ROUTE_OLD = "function getMessages(): string[] {\n  return messages;\n}";
const ROUTE_NEW = "function getBook(user: string): string[] {\n  return books[user];\n}";
const routeOld = (tags?: Tag[], more: Partial<Look> = {}): Look => ({ name: "Route", route: "GET /api/messages", code: ROUTE_OLD, tags, ...more });
const routeNew = (tags?: Tag[], more: Partial<Look> = {}): Look => ({ name: "Route", route: "GET /api/v2/books/:user", code: ROUTE_NEW, tags, ...more });
const routeGone = (tag: string) => routeOld([["gone", tag]], { off: true, code: ROUTE_OLD.split("\n").map((l) => "-|" + l).join("\n") });

/* Expand, move, contract, as it should go: every tab ends up on the new route, then the old one goes and nothing
   breaks. */
{
  const ada: Look = { name: "Ada's tab", page: "old page", call: "getMessages()" };
  const adaNew: Look = { name: "Ada's tab", page: "new page", call: 'getBook("ada")', tags: [["new", "reloaded"]] };
  const bob: Look = { name: "Bob's tab", page: "new page", call: 'getBook("bob")' };
  const Wa = w("c1", "so", "ok", "GET", "200"), Wb = w("c2", "sn", "ok", "GET", "200"), Wa2 = w("c1", "sn", "ok", "GET", "200");
  const by = (who: string) => [[who === "nobody" ? "warn" : "new", `required by ${who}`]];
  const adaOk: Look = { ...ada, reply: ["ok", '["hi"]'] }, bobOk: Look = { ...bob, reply: ["ok", '["yo"]'] }, adaNewOk: Look = { ...adaNew, reply: ["ok", '["hi"]'] };
  SCENES.order = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.5fr)", at: { c1: [1, 1], c2: [1, 2], so: [2, 1], sn: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { c1: [1, 1], c2: [2, 1], so: [1, 2], sn: [2, 2] } },
    steps: [
      { title: "today", say: "Ada's page uses the old route. We want to remove it.", frames: [
        { s: { n: { c1: ada, so: routeOld() } } },
        { call: Wa },
        { s: { n: { c1: adaOk, so: routeOld(by("Ada")) }, wires: [Wa] } } ] },
      { title: "expand: add the new route", say: "Add the new route and keep the old one. New pages use the new one.", frames: [
        { s: { n: { c1: ada, so: routeOld(by("Ada")), sn: routeNew([], { code: added(ROUTE_NEW), enter: true }), c2: { ...bob, enter: true } } }, type: "sn" },
        { s: { n: { c1: ada, c2: bob, so: routeOld(by("Ada")), sn: routeNew() } } },
        { call: Wb },
        { s: { n: { c1: ada, c2: bobOk, so: routeOld(by("Ada")), sn: routeNew(by("Bob")) }, wires: [Wb] } },
        { call: Wa },
        { s: { n: { c1: adaOk, c2: bobOk, so: routeOld(by("Ada")), sn: routeNew(by("Bob")) }, wires: [Wa, Wb] } } ] },
      { title: "move: every tab switches", say: "Ada reloads and gets the new page. No tab needs the old route now.", frames: [
        { s: { n: { c1: adaNew, c2: bobOk, so: routeOld(by("nobody")), sn: routeNew(by("Ada and Bob")) } } },
        { call: Wa2 },
        { s: { n: { c1: adaNewOk, c2: bobOk, so: routeOld(by("nobody")), sn: routeNew(by("Ada and Bob")) }, wires: [Wa2] } } ] },
      { title: "contract: remove the old route", say: "Removing a promise makes the spec weaker. It's safe now: no client's requirement includes it.", frames: [
        { s: { n: { c1: adaNewOk, c2: bobOk, so: routeOld(by("nobody")), sn: routeNew(by("Ada and Bob")) }, wires: [Wa2] } },
        { s: { n: { c1: adaNewOk, c2: bobOk, so: routeGone("removed"), sn: routeNew(by("Ada and Bob")) }, wires: [Wa2],
               punch: ["Remove the old route once no client's requirement includes it. No tab breaks."] } } ] },
    ],
  };
}

/* When to contract, its own story: the log says nobody calls the old route, yet one idle tab still does. */
{
  const cy: Look = { name: "Cy's tab", page: "old page", call: "getMessages()", tags: [["warn", "idle since Friday"]] };
  const Wc = w("c1", "so", "bad", "GET", "410");
  const quiet = routeOld([["warn", "log: no calls this week"]]);
  const dated = routeOld([["warn", "log: no calls this week"], ["warn", "ends Monday"]]);
  const removed = routeGone("removed Monday: answers 410");
  SCENES.when = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.5fr)", at: { c1: [1, 1], so: [2, 1], sn: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], so: [1, 2], sn: [1, 3] } },
    steps: [
      { title: "the log is quiet", say: "The old route's log shows no calls all week.", frames: [
        { s: { n: { c1: cy, so: routeOld(), sn: routeNew() } } },
        { s: { n: { c1: cy, so: quiet, sn: routeNew() } } } ] },
      { title: "announce a date", say: "So we deprecate it: the old route ends Monday.", frames: [
        { s: { n: { c1: cy, so: dated, sn: routeNew() } } } ] },
      { title: "contract on Monday", say: "Monday comes, and the route is removed.", frames: [
        { s: { n: { c1: cy, so: dated, sn: routeNew() } } },
        { s: { n: { c1: cy, so: removed, sn: routeNew() } } } ] },
      { title: "Cy's tab wakes up", say: "Cy's tab has been open since Friday, still on the old page.", frames: [
        { s: { n: { c1: cy, so: removed, sn: routeNew() } } },
        { call: Wc },
        { s: { n: { c1: { ...cy, bad: true, reply: ["bad", "410 Gone"] }, so: removed, sn: routeNew() }, wires: [Wc],
               punch: ["A log can't show every client's requirement. Pick a date, and accept the tabs it breaks."] } } ] },
    ],
  };
}

/* Old data is an old client: v2 reads a new file, v1's file is still on disk, and a migration copies it over. */
{
  const sv1: Look = { name: "Server v1", route: "", code: 'function getMessages(): string[] {\n  const lines = read("book.txt");\n  return lines;\n}' };
  const v2src = 'function getMessages(): string[] {\n  const posts = readJson("posts.json") ?? [];\n  return posts.map(toLine);\n}';
  const sv2: Look = { name: "Server v2", route: "", code: v2src };
  const sv2chg: Look = { ...sv2, code: v2src.split("\n").map((l, i) => (i === 1 || i === 2 ? "~|" + l : l)).join("\n") };
  const BOOK = "book.txt\n  ada: hi\n  bob: hey ada";
  const POSTS = 'posts.json\n  [{"from": "ada", "text": "hi"},\n   {"from": "bob", "text": "hey ada"}]';
  const disk = (files: string, tags?: Tag[]): Look => ({ name: "Disk", route: "", files, tags });
  const MIG = '// migrate, once\nfor (const line of read("book.txt"))\n  add("posts.json", toPost(line));';
  const mig: Look = { name: "Migration", route: "a script", code: MIG };
  const ada: Look = { name: "Ada's tab", page: "", call: "getMessages()" };
  const Wt = w("c1", "s", "ok", "GET", "200"), Wd = w("s", "d", "ok", "read book.txt", "2 lines");
  const Wd2 = w("s", "d", "bad", "read posts.json", "no file"), Wm = w("m", "d", "ok", "write posts.json", "done");
  const Wd3 = w("s", "d", "ok", "read posts.json", "2 posts");
  const noPosts = "?|posts.json   (no such file)\n^| \n^| ";
  const lit = (src: string, from: number, to: number) => src.split("\n").map((l, i) => (i >= from && i <= to ? "*|" + l : l)).join("\n");
  const oldTag = [["warn", "written by v1, never read by v2"]];
  SCENES.data = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.4fr)", rowGap: "4.5rem", at: { c1: [1, 1], s: [2, 1], m: [1, 2], d: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2], d: [1, 3], m: [1, 4] } },
    steps: [
      { title: "v1 keeps posts in book.txt", say: "v1 reads the posts from book.txt.", frames: [
        { s: { n: { c1: ada, s: sv1, d: disk(BOOK) } } },
        { req: Wt }, { call: Wd, hit: ["d", disk(lit(BOOK, 0, 2))] }, { res: Wt },
        { s: { n: { c1: { ...ada, reply: ["ok", '["ada: hi", "bob: hey ada"]'] }, s: sv1, d: disk(BOOK) }, wires: [Wt, Wd] } } ] },
      { title: "deploy v2: posts in posts.json", say: "v2 reads posts.json instead, a new format. book.txt stays on disk.", frames: [
        { s: { n: { c1: ada, s: sv2chg, d: disk(BOOK + "\n" + noPosts) } }, type: "s" },
        { s: { n: { c1: ada, s: sv2chg, d: disk(BOOK + "\n" + noPosts) } } } ] },
      { title: "v2 reads", say: "posts.json doesn't exist yet, so Ada gets no posts.", frames: [
        { s: { n: { c1: ada, s: sv2, d: disk(BOOK + "\n" + noPosts) } } },
        { req: Wt }, { call: Wd2, hit: ["s", { ...sv2, code: v2src.replace("  const", "*|  const") }] }, { res: Wt },
        { s: { n: { c1: { ...ada, bad: true, reply: ["bad", "[]"], tags: [["bad", "her posts are gone?"]] }, s: sv2, d: disk(BOOK + "\n" + noPosts, oldTag) }, wires: [Wt, Wd2] } } ] },
      { title: "migrate the old data, once", say: "A one-time script copies book.txt into posts.json.", frames: [
        { s: { n: { c1: ada, s: sv2, m: { ...mig, code: added(MIG) }, d: disk(BOOK + "\n" + noPosts) } }, type: "m" },
        { s: { n: { c1: ada, s: sv2, m: mig, d: disk(BOOK + "\n" + noPosts) } } },
        { call: Wm, hit: ["d", disk(BOOK + "\n" + added(POSTS))] },
        { s: { n: { c1: ada, s: sv2, m: mig, d: disk(BOOK + "\n" + added(POSTS)) }, wires: [Wm] } } ] },
      { title: "v2 reads again", say: "Same call. Now v2 finds both posts.", frames: [
        { s: { n: { c1: ada, s: sv2, m: mig, d: disk(BOOK + "\n" + POSTS) } } },
        { req: Wt }, { call: Wd3, hit: ["d", disk(lit(BOOK + "\n" + POSTS, 3, 5))] }, { res: Wt },
        { s: { n: { c1: { ...ada, reply: ["ok", '["ada: hi", "bob: hey ada"]'] }, s: sv2, m: mig, d: disk(BOOK + "\n" + POSTS) }, wires: [Wt, Wd3],
               punch: ["Read the old data as it is, or migrate it before v2 starts.", "331's terms: v2's reader must accept every file v1 could have left, and give back what v1 gave."] } } ] },
    ],
  };
}

/* Who reads the server's words? A later server answers old paths with 410 and a reason; only a page that versioned
   its requests and shows errors can pass the reason on. */
{
  const SRV = 'function handle(path: string): Response {\n  if (!path.startsWith("/api/v3/"))\n    return send(410, "this page is out of date; reload it");\n  // ... v3\'s own routes\n}';
  const srv: Look = { name: "Server v3", route: "", code: SRV };
  const hitS: Look = { ...srv, code: SRV.replace("    return send", "!|    return send") };
  const ada: Look = { name: "Ada's tab", page: "v1 page", call: 'const r = await fetch("/api/messages");\nshow(await r.json());\n ' };
  const bob: Look = { name: "Bob's tab", page: "v2 page", call: 'const r = await fetch("/api/v2/messages");\nif (r.ok) show(await r.json());\nelse status(await r.text());' };
  const Wa = w("c1", "s", "bad", "GET", "410"), Wb = w("c2", "s", "bad", "GET", "410");
  const adaBroke: Look = { ...ada, bad: true, reply: ["bad", "SyntaxError: not JSON"], tags: [["bad", "her page shows nothing"]] };
  const bobRead: Look = { ...bob, reply: ["bad", "this page is out of date; reload it"], tags: [["ok", "Bob reads why"]] };
  SCENES.errors = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1fr)", colGap: "1.5rem", rowGap: "4.5rem", at: { c1: [1, 1], c2: [2, 1], s: [1, 2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2], c2: [1, 3] } },
    steps: [
      { title: "the newest server", say: "v3 answers only paths that start /api/v3/. Any other /api/ path gets 410 and a reason.", frames: [
        { s: { n: { c1: ada, c2: bob, s: { ...srv, code: added(SRV) } } }, type: "s" },
        { s: { n: { c1: ada, c2: bob, s: srv } } } ] },
      { title: "Ada's v1 tab", say: "v1's page has no code for errors. r.json() throws on the words, and Ada sees nothing.", frames: [
        { s: { n: { c1: ada, c2: bob, s: srv } } },
        { call: Wa, hit: ["s", hitS] },
        { s: { n: { c1: adaBroke, c2: bob, s: hitS }, wires: [Wa] } } ] },
      { title: "Bob's v2 tab", say: "Bob's page sent a version and shows any error it gets. So he reads what to do.", frames: [
        { s: { n: { c1: adaBroke, c2: bob, s: srv } } },
        { call: Wb, hit: ["s", hitS] },
        { s: { n: { c1: adaBroke, c2: bobRead, s: hitS }, wires: [Wb],
               punch: ["Version every request and show the server's errors, from the first release.", "v1's page had neither, so no later server can make it explain anything."] } } ] },
    ],
  };
}

/* A file needs a version too. After a rollback, v1 reads a file v2 wrote: without a version check it shows the
   version line as a message; with one, it refuses the file. */
{
  const R1 = 'function getMessages(): string[] {\n  return read("book.txt");\n}\n^| \n^| \n^| '; // as tall as the checked reader, so the disk stays put
  const R2 = 'function getMessages(): string[] {\n~|  const [first, ...rest] = read("book.txt");\n~|  if (first !== "version 1")\n~|    throw "unknown file version";\n~|  return rest;\n}';
  const s1: Look = { name: "Server v1", route: "rolled back", code: R1 };
  const s2: Look = { name: "Server v1", route: "if it had checked", code: R2 };
  const s2hit: Look = { ...s2, code: R2.replace("~|    throw", "!|    throw") };
  const FILE = "book.txt\n  version 2\n  ada@example.com: hello";
  const disk = (files: string): Look => ({ name: "Disk", route: "", files, tags: [["warn", "written by v2"]] });
  const lit = FILE.split("\n").map((l, i) => (i ? "*|" + l : l)).join("\n");
  const ada: Look = { name: "Ada's tab", page: "v1 page", call: "getMessages()" };
  const Wt = w("c1", "s", "ok", "GET", "200"), Wt2 = w("c1", "s", "bad", "GET", "500"), Wd = w("s", "d", "ok", "read book.txt", "2 lines");
  const shown: Look = { ...ada, bad: true, reply: ["bad", '["version 2", "ada@example.com: hello"]'], tags: [["bad", "a version line shown as a message"]] };
  SCENES.fileversion = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.6fr)", rowGap: "4.5rem", at: { c1: [1, 1], s: [2, 1], d: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2], d: [1, 3] } },
    steps: [
      { title: "roll back to v1", say: "v2 wrote book.txt with a version line first. Then v2 broke, so we started v1 again.", frames: [
        { s: { n: { c1: ada, s: s1, d: disk(FILE) } } } ] },
      { title: "v1 reads v2's file", say: "v1 takes every line for a message, the version line too.", frames: [
        { s: { n: { c1: ada, s: s1, d: disk(FILE) } } },
        { req: Wt }, { call: Wd, hit: ["d", disk(lit)] }, { res: Wt },
        { s: { n: { c1: shown, s: s1, d: disk(FILE) }, wires: [Wt, Wd] } } ] },
      { title: "if v1 had checked", say: "A v1 that checked the first line would refuse the file instead of showing it wrong.", frames: [
        { s: { n: { c1: ada, s: s2, d: disk(FILE) } }, type: "s" },
        { s: { n: { c1: ada, s: s2, d: disk(FILE) } } },
        { req: Wt2 }, { call: Wd, hit: ["d", disk(lit)] }, { res: Wt2 },
        { s: { n: { c1: { ...ada, bad: true, reply: ["bad", "500 unknown file version"], tags: [["ok", "refused, not shown wrong"]] }, s: s2hit, d: disk(FILE) }, wires: [Wt2, Wd],
               punch: ["Put a version in every file from the first release, so an old reader can refuse what it can't read.", "And keep the old form readable until nobody wants a rollback."] } } ] },
    ],
  };
}

/* Semantic versioning: the number records the comparison of two specs. Each change starts from 1.4.2. */
{
  const DOC = "/** @returns every message, oldest first */";
  const BASE = `${DOC}\nfunction getMessages(): string[] {\n  return messages;\n}`;
  const CH: { title: string; say: string; code: string; cells: Tag[]; tags?: Tag[] }[] = [
    { title: "add getCount()", say: "A new function, and every old call works as before. Stronger, so MINOR.",
      code: BASE + "\n+|function getCount(): number {\n+|  return messages.length;\n+|}", cells: [["ok", "stronger"], ["ok", "1.5.0 · MINOR"]] },
    { title: "keep only the 50 newest", say: "Past 50 messages, old clients get fewer than promised. Not stronger, so MAJOR.",
      code: "~|/** @returns the 50 newest messages */\nfunction getMessages(): string[] {\n~|  return messages.slice(-50);\n}", cells: [["bad", "not stronger"], ["bad", "2.0.0 · MAJOR"]] },
    { title: "fix a bug", say: "1.4.2 split a message at its line breaks. The fix keeps the spec, so PATCH.",
      code: `${DOC}\nfunction getMessages(): string[] {\n-|  return messages.flatMap((m) => m.split("\\n"));\n+|  return messages;\n}`, cells: [["same", "the same"], ["same", "1.4.3 · PATCH"]],
      tags: [["warn", "someone may rely on the bug (Hyrum's Law)"]] },
  ];
  const rows = (k: number, phase: number): Row[] => CH.map((c, i) => ({ text: c.title, cur: i === k,
    cells: i < k || (i === k && phase === 2) ? c.cells : i === k && phase === 1 ? [c.cells[0], null] : [null, null] }));
  const base: Look = { name: "1.4.2", route: "", code: BASE };
  const steps: Step[] = [{ title: "1.4.2", say: "Each release gets MAJOR.MINOR.PATCH. Each change below starts from 1.4.2: which number goes up?", frames: [
    { s: { n: { s: base }, ledger: rows(-1, 0) } } ] }];
  for (const [k, c] of CH.entries()) {
    const node: Look = { name: "next release", route: "", code: c.code };
    steps.push({ title: c.title, say: c.say, frames: [
      { s: { n: { s: node }, ledger: rows(k, 0) }, type: "s" },
      { s: { n: { s: node }, ledger: rows(k, 1) } },
      { s: { n: { s: { ...node, tags: c.tags } }, ledger: rows(k, 2),
             punch: k === CH.length - 1 ? ["MAJOR: not stronger. MINOR: stronger. PATCH: the same spec.", "The number records a person's comparison of two specs. No tool checks it."] : null } } ] });
  }
  SCENES.semver = {
    layout: { cols: "minmax(0, 1fr)", at: { s: [1, 1] } },
    phone: { cols: "1fr", at: { s: [1, 1] } },
    head: ["spec vs 1.4.2", "next release"], cw: "8.5rem",
    steps,
  };
}

/* ================================================================ the engine */
/** One scene on its page: the scene, its elements, and where it is. run counts plays (a newer play stops an older
    one); state is what's drawn; first and seen keep a hidden node at the size it has when shown. */
type Live = Scene & {
  id: string; el: HTMLElement; stage: HTMLElement; at: number; run: number; state: State | null; grid: Grid;
  first: Record<string, Look>; seen: Record<string, Look>; shownLedger: Row[];
};
const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode): T => root.querySelector<T>(sel)!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const narrow = () => matchMedia("(max-width: 640px)").matches;
const ids = (P: Live) => Object.keys(P.layout.at);
const nodeEl = (P: Live, id: string) => one(`.node[data-id="${id}"]`, P.stage);
const boxEl = (P: Live, id: string) => one(`.node[data-id="${id}"] .box`, P.stage);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mount(el: HTMLElement, id: string, S: Scene): Live {
  const markers = ["req", "ok", "bad"].map((n) =>
    `<marker id="m-${id}-${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--${n === "req" ? "accent" : n === "ok" ? "right" : "wrong"})"/></marker>`).join("");
  el.innerHTML = `<div class="anim-head"><span class="n"></span><span class="t"></span></div>
    <div class="say" aria-live="polite"></div>
    <div class="stage"><svg class="wires" aria-hidden="true"><defs>${markers}</defs><g></g></svg>
      ${Object.keys(S.layout.at).map((n) => `<div class="node gone" data-id="${n}"><div class="box"></div><div class="tags"></div></div>`).join("")}</div>
    <div class="ledger"></div>
    <div class="punch"></div>
    <div class="anim-bar"><button class="btn quiet back" type="button">← Back</button><button class="btn primary next" type="button">Next →</button><button class="btn quiet replay" type="button">Replay</button><span class="dots"></span></div>`;
  const P: Live = { ...S, id, el, stage: one(".stage", el), at: 0, run: 0, state: null, grid: S.layout, first: {}, seen: {}, shownLedger: [] };
  for (const st of P.steps) for (const f of st.frames) {
    if (f.s && st.say && f.s.say === undefined) f.s.say = st.say;
    for (const [n, look] of Object.entries(f.s?.n || {})) P.first[n] ??= { ...look, enter: false };
  }
  one(".next", el).onclick = () => { if (P.at < P.steps.length - 1) play(P, P.at + 1); };
  one(".back", el).onclick = () => { if (P.at > 0) play(P, P.at - 1); };
  one(".replay", el).onclick = () => play(P, P.at);
  return P;
}

/* the grid for this width: [column, row, column span, row span] per node */
function applyLayout(P: Live) {
  const L = narrow() ? P.phone : P.layout;
  P.grid = L;
  Object.assign(P.stage.style, { gridTemplateColumns: L.cols, columnGap: narrow() ? "14px" : L.colGap || "150px", rowGap: narrow() ? "2.8rem" : L.rowGap || "1.1rem", minHeight: "" });
  for (const id of ids(P)) {
    const [c, r, cs = 1, rs = 1] = L.at[id];
    Object.assign(nodeEl(P, id).style, { gridColumn: `${c} / span ${cs}`, gridRow: `${r} / span ${rs}` });
  }
}

function boxHtml(look: Look, opt: { pop?: string[]; reveal?: number } = {}) {
  const hd = `<div class="hd"><b>${look.name}</b>${look.page || look.route ? `<span class="route">${look.page || look.route}</span>` : ""}</div>`;
  if (look.call !== undefined) {
    const screen = look.screen !== undefined
      ? `<div class="screen${opt.pop?.includes("screen") ? " pop" : ""}">${(look.screen || [["", ""], ["", ""]]).map(([who, t]) => `<div class="msg"><b>${who}</b><span>${esc(t)}</span></div>`).join("")}</div>`
      : "";
    const reply = look.screen !== undefined ? "" : look.reply
      ? `<div class="reply ${look.reply[0]}${opt.pop?.includes("reply") ? " pop" : ""}">${esc(look.reply[1])}</div>`
      : `<div class="reply empty">&nbsp;</div>`;
    return `${hd}<pre>${codeHtml(look.call)}</pre>${screen}${reply}`;
  }
  if (look.files !== undefined) return `${hd}<pre>${codeHtml(look.files, { plain: true })}</pre>`;
  const src = narrow() && look.narrow ? look.narrow : look.code || "";
  return `${hd}<pre class="${look.focus ? "focus" : ""}">${codeHtml(src, { reveal: opt.reveal ?? Infinity })}</pre>`;
}
const boxClass = (look: Look | undefined) => "box" + (look?.files !== undefined ? " disk" : "") + (look?.off ? " off" : "") + (look?.bad ? " bad" : "");
const tagsHtml = (tags: Tag[] | undefined, pop = false) => (tags || []).map(([k, t]) => `<span class="tag ${k}${pop ? " pop" : ""}">${t}</span>`).join("");

function renderNode(P: Live, id: string, look: Look | undefined, opt: { anim?: boolean; pop?: string[]; popTags?: boolean; reveal?: number } = {}) {
  const node = nodeEl(P, id), box = boxEl(P, id);
  if (!look) { // hidden, at the size it has when shown, so the grid doesn't change
    const f = P.seen[id] || P.first[id];
    node.className = "node gone"; box.innerHTML = f ? boxHtml(f) : ""; box.className = "box" + (f?.files !== undefined ? " disk" : "");
    one(".tags", node).innerHTML = tagsHtml(f?.tags);
    return;
  }
  P.seen[id] = look;
  box.innerHTML = boxHtml(look, opt);
  box.className = boxClass(look);
  node.className = "node" + (opt.anim && look.enter ? " enter" : "");
  one(".tags", node).innerHTML = tagsHtml(look.tags, opt.popTags);
}

function render(P: Live, S: State, { anim = false, reveal = {} as Record<string, number> } = {}) {
  const prev = P.state;
  for (const id of ids(P)) {
    const look = S.n[id], was = prev?.n[id];
    const pop: string[] = [];
    if (look?.reply && !same(look.reply, was?.reply)) pop.push("reply");
    if (look?.screen && !same(look.screen, was?.screen)) pop.push("screen");
    renderNode(P, id, look, { anim, pop: anim && prev ? pop : [], popTags: anim && !!prev && !same(look?.tags, was?.tags), reveal: reveal[id] });
  }
  one(".wires g", P.el).innerHTML = "";
  P.el.querySelectorAll(".packet").forEach((p) => p.remove());
  for (const W of S.wires || []) wire(P, W);
  /* a ledger is a table: P.head names its columns, and a row's cells fill in (and pop) as the steps reach them */
  const led = S.ledger || [], was = P.shownLedger, L = one(".ledger", P.el);
  P.shownLedger = led;
  L.style.setProperty("--cols", String(P.head ? P.head.length : 1));
  if (P.cw) L.style.setProperty("--cw", P.cw);
  if (P.pcols) L.style.setProperty("--pcols", P.pcols);
  L.innerHTML = (led.length && P.head ? `<div class="row head"><span></span>${P.head.map((h) => `<span>${h}</span>`).join("")}</div>` : "") + led.map((r, i) => {
    const cells = r.cells.map((c, j) => (c ? `<span class="tag ${c[0]}${anim && !same(c, was[i]?.cells[j]) ? " pop" : ""}">${c[1]}</span>` : `<span class="gap"></span>`)).join("");
    return `<div class="row${r.cur ? " cur" : ""}"><span>${r.text}</span>${cells}</div>`;
  }).join("");
  const pu = S.punch;
  if (!anim || !prev || !same(pu, prev.punch)) one(".punch", P.el).innerHTML = pu ? `<div class="${anim ? "pop" : ""}"><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
  /* one short line under the step's title: what this moment shows */
  const say = one(".say", P.el), line = S.say || "";
  if (say.textContent !== line) { say.textContent = line; say.classList.remove("pop"); if (anim && line) { void say.offsetWidth; say.classList.add("pop"); } }
  P.state = S;
}

/* ---------- wires: a call is two parallel lines, the request on one side and the reply on the other ----------
   The centre line runs from box to box: straight across when the boxes sit side by side, straight down when one is
   above the other, with right-angle bends otherwise. Each line is that centre line moved GAP to its left. */
const GAP = 11;
type Pt = number[];
function rel(P: Live, el: Element) {
  const s = P.stage.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { l: r.left - s.left, r: r.right - s.left, t: r.top - s.top, b: r.bottom - s.top, w: r.width, h: r.height };
}
function lineY(P: Live, id: string, n: number) {
  const lines = boxEl(P, id).querySelectorAll("pre .ln"), el = lines[Math.min(n, lines.length - 1)] || boxEl(P, id);
  const r = rel(P, el);
  return r.t + Math.min(r.h, 22) / 2;
}
function centre(P: Live, W: Wire): { pts: Pt[]; side?: boolean } {
  const A = rel(P, boxEl(P, W.from)), B = rel(P, boxEl(P, W.to));
  if (!narrow() && B.l - A.r >= 40) {
    const x1 = A.r + 2, x2 = B.l - 2;
    let ya = lineY(P, W.from, 0);
    const yb = lineY(P, W.to, W.line ?? 0);
    if (Math.abs(ya - yb) > 1 && yb - GAP > A.t + 4 && yb + GAP < A.b - 4) ya = yb;
    if (Math.abs(ya - yb) <= 1) return { pts: [[x1, yb], [x2, yb]] };
    const mx = Math.round((x1 + x2) / 2);
    return { pts: [[x1, ya], [mx, ya], [mx, yb], [x2, yb]] };
  }
  const down = B.t >= A.b - 1;
  const under = (id: string, R: { b: number }) => (one(".tags", nodeEl(P, id)).children.length ? rel(P, nodeEl(P, id)).b : R.b);
  const y1 = down ? under(W.from, A) + 2 : A.t - 2, y2 = down ? B.t - 2 : under(W.to, B) + 2;
  const lo = Math.max(A.l, B.l), hi = Math.min(A.r, B.r);
  if (hi - lo > 40) {
    const S = rel(P, P.stage), f = (lo + hi) / 2 > S.w * 0.55 ? 0.4 : 0.62;
    const x = Math.round(lo + (hi - lo) * f);
    return { pts: [[x, y1], [x, y2]], side: true };
  }
  const xa = Math.round(A.l + A.w * 0.62), xb = Math.round(B.l + Math.min(B.w * 0.3, 90)), my = Math.round((y1 + y2) / 2);
  return { pts: [[xa, y1], [xa, my], [xb, my], [xb, y2]] };
}
function offset(pts: Pt[], g: number): Pt[] {
  const seg = pts.slice(1).map((p, i) => { const dx = Math.sign(p[0] - pts[i][0]), dy = Math.sign(p[1] - pts[i][1]); return [dy * g, -dx * g]; });
  const out = [[pts[0][0] + seg[0][0], pts[0][1] + seg[0][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = seg[i - 1], b = seg[i];
    out.push([pts[i][0] + (a[0] || b[0]), pts[i][1] + (a[1] || b[1])]);
  }
  const L = seg[seg.length - 1], E = pts[pts.length - 1];
  out.push([E[0] + L[0], E[1] + L[1]]);
  return out;
}
const d = (pts: Pt[]) => "M" + pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(",")).join(" L");
function paths(P: Live, W: Wire) {
  const { pts, side } = centre(P, W);
  const a = offset(pts, GAP), b = offset(pts, -GAP);
  /* on a straight vertical pair, each label sits beside its own line, outward, so the two never overlap */
  const out = (q: Pt[]) => (side ? (q[0][0] > pts[0][0] ? "r" : "l") : null);
  return { req: d(a), res: d(b.reverse()), reqSide: out(a), resSide: out(b) };
}
function path(P: Live, dd: string, cls: string, marker?: string) {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", dd); p.setAttribute("class", cls); p.setAttribute("pathLength", "1");
  if (marker) p.setAttribute("marker-end", `url(#m-${P.id}-${marker})`);
  one(".wires g", P.el).appendChild(p);
  return p;
}
function chip(P: Live, dd: string, cls: string, label: string, at: number, pop: boolean, side: string | null) {
  const c = document.createElement("div");
  c.className = "packet " + cls + (pop ? " pop" : ""); c.textContent = label;
  c.style.offsetPath = `path("${dd}")`; c.style.offsetDistance = at * 100 + "%";
  if (side) c.style.offsetAnchor = side === "r" ? "-6px 50%" : "calc(100% + 6px) 50%";
  P.stage.appendChild(c);
  return c;
}
/* a label that stays: near the end its line arrives at, half its width plus the arrowhead back from it */
function dock(P: Live, line: SVGPathElement, dd: string, cls: string, label: string, pop: boolean, side: string | null) {
  const c = chip(P, dd, cls, label, 0, pop, side);
  const L = line.getTotalLength(), half = c.offsetWidth / 2;
  c.style.offsetDistance = (side ? L / 2 : Math.max(half + 4, L - half - 16)) + "px";
}
function wire(P: Live, W: Wire) {
  const D = paths(P, W);
  dock(P, path(P, D.req, "req", "req"), D.req, "req", narrow() && W.qn ? W.qn : W.q, false, D.reqSide);
  dock(P, path(P, D.res, W.look, W.look), D.res, W.look, W.r, false, D.resSide);
}
/* the label rides all the way into the box it's sent to, then a copy settles on the line */
async function travel(P: Live, my: number, dd: string, cls: string, label: string, side: string | null) {
  const p = path(P, dd, cls + " draw");
  const c = chip(P, dd, cls, label, 0, false, side);
  const opts: KeyframeAnimationOptions = { duration: study.reduceMotion() ? 10 : 950, easing: "ease-in-out", fill: "forwards" };
  p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], opts);
  await c.animate([{ offsetDistance: "0%", opacity: 1 }, { offsetDistance: "88%", opacity: 1, offset: 0.88 }, { offsetDistance: "100%", opacity: 0 }], opts).finished.catch(() => {});
  c.remove();
  if (my !== P.run) return;
  p.setAttribute("class", cls); p.setAttribute("marker-end", `url(#m-${P.id}-${cls})`);
  dock(P, p, dd, cls, label, true, side);
}

/* ---------- playing a step: its frames in order ---------- */
async function play(P: Live, k: number) {
  const my = ++P.run;
  P.at = k; bar(P);
  const step = P.steps[k];
  one(".anim-head .n", P.el).textContent = String(k + 1).padStart(2, "0");
  one(".anim-head .t", P.el).textContent = step.title;
  P.state = null;
  let first = true;
  for (const f of step.frames) {
    if (my !== P.run) return;
    if (f.s) {
      if (!first) { await sleep(120); if (my !== P.run) return; }
      render(P, f.s, { anim: true, reveal: f.type ? { [f.type]: 0 } : {} });
      if (first) { await sleep(500); if (my !== P.run) return; }
      first = false;
      if (f.type) await typeIn(P, my, f.type, f.s.n[f.type]);
    }
    else if (f.call) await call(P, my, f.call, f.hit);
    else if (f.req) { const D = paths(P, f.req); await travel(P, my, D.req, "req", f.req.q, D.reqSide); await sleep(200); }
    else if (f.res) { const D = paths(P, f.res); await travel(P, my, D.res, f.res.look, f.res.r, D.resSide); await sleep(120); }
  }
}
async function call(P: Live, my: number, W: Wire, hit?: [string, Look] | null) {
  const D = paths(P, W);
  await travel(P, my, D.req, "req", narrow() && W.qn ? W.qn : W.q, D.reqSide);
  if (my !== P.run) return;
  if (hit) { const [id, look] = hit; boxEl(P, id).innerHTML = boxHtml(look); boxEl(P, id).className = "box" + (look.files !== undefined ? " disk" : ""); }
  await sleep(hit ? 650 : 250);
  if (my !== P.run) return;
  await travel(P, my, D.res, W.look, W.r, D.resSide);
  await sleep(150);
}
async function typeIn(P: Live, my: number, id: string, look: Look) {
  const src = narrow() && look.narrow ? look.narrow : look.code || "";
  const total = typedLength(src), by = Math.max(2, Math.round(total / 45));
  for (let n = 0; n <= total; n += by) {
    if (my !== P.run) return;
    boxEl(P, id).innerHTML = boxHtml(look, { reveal: n });
    await sleep(22);
  }
  if (my === P.run) boxEl(P, id).innerHTML = boxHtml(look);
}
function bar(P: Live) {
  one<HTMLButtonElement>(".back", P.el).disabled = P.at === 0;
  one<HTMLButtonElement>(".next", P.el).disabled = P.at === P.steps.length - 1;
  const dots = one(".dots", P.el);
  dots.innerHTML = P.steps.map((_, k) => `<button class="dot${k < P.at ? " done" : ""}" type="button" aria-current="${k === P.at}" data-k="${k}" aria-label="step ${k + 1}"></button>`).join("");
  dots.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.onclick = () => play(P, Number(b.dataset.k)));
}
const lastState = (P: Live, k: number) => [...P.steps[k].frames].reverse().find((f) => f.s)!.s!;
/* the scene's height never changes within a page: reserve the tallest step's say line, stage, table and takeaway */
function reserve(P: Live) {
  const say = one(".say", P.el), parts = [P.stage, one(".ledger", P.el), one(".punch", P.el)];
  for (const el of [say, ...parts]) el.style.minHeight = "";
  let sy = 0;
  for (const step of P.steps) for (const f of step.frames) if (f.s) { say.textContent = f.s.say || ""; sy = Math.max(sy, say.offsetHeight); }
  const tall = parts.map(() => 0);
  for (let k = 0; k < P.steps.length; k++) {
    P.state = null; render(P, lastState(P, k));
    parts.forEach((el, i) => { tall[i] = Math.max(tall[i], el.offsetHeight); });
  }
  say.style.minHeight = sy + "px";
  parts.forEach((el, i) => { el.style.minHeight = tall[i] + "px"; });
}
/* stop whatever plays and draw the current step's end */
function settle(P: Live) {
  P.run++;
  P.state = null; render(P, lastState(P, P.at));
}

/* ---------- the pages: a scene starts when its page opens and stops when it closes ---------- */
/* measure only with the real fonts in: the takeaway's italic wraps differently in the fallback */
const fontsIn = Promise.all(["italic 600 1em Fraunces", "700 1em Fraunces", "400 1em 'JetBrains Mono'", "600 1em 'JetBrains Mono'", "400 1em 'Public Sans'", "700 1em 'Public Sans'"]
  .map((f) => document.fonts.load(f))).then(() => document.fonts.ready).catch(() => {});

let study: StudyApi;
function start(api: StudyApi) {
  study = api;
  const live = [...document.querySelectorAll<HTMLElement>(".anim[data-anim]")].map((el) => {
    const id = el.dataset.anim!;
    if (!SCENES[id]) throw new Error(`no scene ${id}`);
    return { P: mount(el, id, SCENES[id]), page: el.closest(".page")!.id };
  });
  let open: Live | null = null, width = innerWidth, timer = 0;
  const open1 = (pid: string) => {
    const hit = live.find((x) => x.page === pid)?.P ?? null;
    if (hit === open) return; // the same page again (a resize): the resize handler below has it
    if (open) open.run++;
    open = hit;
    if (!hit) return;
    fontsIn.then(() => { if (open !== hit) return; applyLayout(hit); reserve(hit); play(hit, 0); });
  };
  api.REDRAW.add(open1);
  open1(api.currentId());
  addEventListener("resize", () => {
    if (innerWidth === width || !open) return;
    width = innerWidth;
    const P = open;
    P.stage.classList.add("resizing"); applyLayout(P);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (open !== P) return;
      settle(P); applyLayout(P); reserve(P);
      P.stage.classList.remove("resizing");
      play(P, P.at);
    }, 150);
  });
}

export const W9Anim = { SCENES, start };
type W9AnimApi = typeof W9Anim;
declare global { var W9Anim: W9AnimApi }
globalThis.W9Anim = W9Anim;
