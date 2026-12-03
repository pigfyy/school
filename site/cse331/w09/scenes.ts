/* CSE 331 week 9: Lecture 22's animated scenes (window.W9Scenes), one per idea page, drawn by core/anim.ts. Each scene
   is browser tabs (code that calls the server) and server functions; see core/anim.ts for frames, states and marks. */
import type { Look, Row, Scene, Step, Tag } from "../../core/anim.ts";

const { w, mark, added } = window.Anim;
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


export const W9Scenes = SCENES;
declare global { var W9Scenes: Record<string, Scene> }
globalThis.W9Scenes = W9Scenes;
