/* CSE 331 week 10: Lectures 23 and 24's animated scenes (window.W10Scenes), one per idea page, drawn by core/anim.ts.
   Lecture 23's follow the slides: deploying (CI/CD, where an app runs, the gap, blue/green, rollback), operating (a
   silent failure, monitoring, scaling, statelessness) and maintaining (a bug from the field, a slow post). Lecture 24's
   take its three behavioral patterns one idea at a time, on small made-up programs: the observer (why a decorator
   can't, the list, what javac can't see), the visitor (a chain, overloading, two dispatches, the trade, what javac
   can't see), the iterator. */
import type { Frame, Hit, Look, Row, Scene, Step, Tag } from "../../core/anim.ts";

const { w, mark, added } = window.Anim;
const SCENES: Record<string, Scene> = {};
const ada: Look = { name: "Ada's tab", page: "", call: 'getBook("ada")' };
const reply = (look: Look, kind: string, text: string, more: Partial<Look> = {}): Look => ({ ...look, reply: [kind, text], ...more });

/* ================================================================ deploying */

/* CI/CD: it builds on the laptop; CI, on a clean machine with only the commit, doesn't; once it does, CD deploys. */
{
  const lap = (committed: boolean): Look => ({ name: "Your laptop", route: "", files: `Guestbook.java  committed\nHelper.java     ${committed ? "committed" : "uncommitted"}`, tags: [["ok", "builds, tests pass"]] });
  const CI = "// only the commit's files\njavac *.java\nrun every test";
  const ci = (tags: Tag[] = [], code = CI): Look => ({ name: "CI", route: "", code, tags });
  const srv = (n: number, more: Partial<Look> = {}): Look => ({ name: "Server", route: "", files: `releases/${n}   serving`, ...more });
  const Wp = w("lap", "ci", "bad", "push", "failed"), Wp2 = w("lap", "ci", "ok", "push", "passed"), Wd = w("ci", "srv", "ok", "deploy", "running");
  const failed = ci([["bad", "javac: cannot find symbol Helper"]], CI.replace("javac", "!|javac"));
  SCENES.ci = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, .85fr)", colGap: "80px", at: { lap: [1, 1], ci: [2, 1], srv: [3, 1] } },
    phone: { cols: "1fr", at: { lap: [1, 1], ci: [1, 2], srv: [1, 3] } },
    steps: [
      { title: "on your laptop", say: "On your laptop it builds and every test passes. Helper.java was never committed.", frames: [
        { s: { n: { lap: lap(false), ci: ci(), srv: srv(1) } } } ] },
      { title: "push: CI builds the commit", say: "CI builds the commit on a clean machine. The commit has no Helper.java, so javac fails, and nothing deploys.", frames: [
        { s: { n: { lap: lap(false), ci: ci(), srv: srv(1) } } },
        { call: Wp, hit: ["ci", failed] },
        { s: { n: { lap: lap(false), ci: failed, srv: srv(1, { tags: [["warn", "still release 1"]] }) }, wires: [Wp] } } ] },
      { title: "commit it, push again", say: "With Helper.java committed, CI passes, and CD deploys that build.", frames: [
        { s: { n: { lap: lap(true), ci: ci(), srv: srv(1) } } },
        { call: Wp2, hit: ["ci", ci([["ok", "passed"]])] },
        { call: Wd },
        { s: { n: { lap: lap(true), ci: ci([["ok", "passed"]]), srv: srv(2, { files: "~|releases/2   serving", tags: [["new", "deployed by CD"]] }) }, wires: [Wp2, Wd],
               punch: ["CI builds and tests every commit on a clean machine. CD deploys only what passes.", "\"It works on my machine\" is a claim about one machine. CI checks the commit."] } } ] },
    ],
  };
}

/* Where an app runs: who runs each layer, from our own machine to serverless. */
{
  const APP = "function main() {\n  listen(9331);  // a whole server\n}";
  const FN = "function handle(request) {\n  return getBook(request.user);\n}";
  const box = (name: string, route: string, code = APP, more: Partial<Look> = {}): Look => ({ name, route, code, ...more });
  const laptop = box("Your laptop", "asleep", APP, { off: true });
  const own = box("Our own machine", "always on"), vm = box("A rented VM", "the provider's hardware"), sls = box("Serverless", "the provider runs the rest", FN);
  const US = ["same", "us"], THEM = ["new", "provider"], FUNC = ["ok", "us: a function"];
  const LAYERS: [string, Tag[]][] = [
    ["hardware", [US, THEM, THEM]], ["operating system", [US, US, THEM]], ["web server", [US, US, THEM]], ["app", [US, US, FUNC]], ["store", [US, US, THEM]],
  ];
  const table = (cols: number): Row[] => LAYERS.map(([text, cells]) => ({ text, cur: false, cells: cells.map((c, j) => (j < cols ? c : null)) }));
  const Wno = w("c1", "s", "bad", "GET", "no answer"), Wok = w("c1", "s", "ok", "GET", "200");
  const her = reply(ada, "ok", "200: her book");
  const steps: Step[] = [
    { title: "a laptop sleeps", say: "Serve the site from a laptop, and while it sleeps every request gets no answer.", frames: [
      { s: { n: { c1: ada, s: laptop }, ledger: table(0) } },
      { call: Wno },
      { s: { n: { c1: reply(ada, "bad", "couldn't connect"), s: laptop }, wires: [Wno], ledger: table(0) } } ] },
  ];
  const ON: [string, Look, string][] = [
    ["our own machine", own, "On a machine we own, we run every layer, down to the hardware."],
    ["a rented VM", vm, "Rent a VM, and the provider runs the hardware. Everything on it is still ours."],
    ["serverless", sls, "Serverless: the provider runs everything but the function we write."],
  ];
  for (const [k, [title, s, say]] of ON.entries()) steps.push({ title, say, frames: [
    { s: { n: { c1: ada, s }, ledger: table(k) } },
    { call: Wok },
    { s: { n: { c1: her, s }, wires: [Wok], ledger: table(k + 1),
           punch: k === ON.length - 1 ? ["Each step right hands more of the stack to the provider."] : null } } ] });
  SCENES.where = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.5fr)", at: { c1: [1, 1], s: [2, 1] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2] } },
    head: ["own machine", "rented VM", "serverless"], cw: "7.6rem", pcols: "minmax(0, .8fr) minmax(0, .9fr) minmax(0, 1.3fr)",
    steps,
  };
}

/* The simplest deploy stops the old server, then starts the new one: in between, nothing answers. */
{
  const srv = (n: number, more: Partial<Look> = {}): Look => ({ name: "Server", route: `releases/${n}`, files: "serving", ...more });
  const s1 = srv(1), s1off = srv(1, { off: true, files: "stopped" }), s2 = srv(2, { enter: true });
  const W1 = w("c1", "s1", "ok", "GET", "200"), Wx = w("c1", "s1", "bad", "GET", "no answer"), W2 = w("c1", "s2", "ok", "GET", "200");
  SCENES.gap = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.2fr)", at: { c1: [1, 1], s1: [2, 1], s2: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { c1: [1, 1, 2], s1: [1, 2], s2: [2, 2] } },
    steps: [
      { title: "the old server serves", say: "Release 1 answers Ada's request.", frames: [
        { s: { n: { c1: ada, s1 } } },
        { call: W1 },
        { s: { n: { c1: reply(ada, "ok", "200: her book"), s1 }, wires: [W1] } } ] },
      { title: "stop it", say: "Stop the old server first, and for a while nothing listens. Ada's request fails.", frames: [
        { s: { n: { c1: ada, s1: s1off } } },
        { call: Wx },
        { s: { n: { c1: reply(ada, "bad", "couldn't connect", { bad: true }), s1: s1off }, wires: [Wx] } } ] },
      { title: "start the new one", say: "Once release 2 starts, requests work again.", frames: [
        { s: { n: { c1: ada, s1: s1off, s2 } } },
        { call: W2 },
        { s: { n: { c1: reply(ada, "ok", "200: her book"), s1: s1off, s2: { ...s2, enter: false } }, wires: [W2],
               punch: ["Stop, then start: every request in between fails."] } } ] },
    ],
  };
}

/* Blue/green, and its rollback: the proxy sends visitors only to a release deploy.sh has checked. */
const DEPLOY = 'start("releases/2");\nif (get("/health") == 200) {\n  list("releases/2");\n  stop("releases/1");\n} else stop("releases/2");';
const proxy = (n: number, more: Partial<Look> = {}): Look => ({ name: "Proxy", route: "port 9331", files: `backends.txt\n  releases/${n}`, ...more });
const blue: Look = { name: "Blue", route: "releases/1", files: "serving" };
const green: Look = { name: "Green", route: "releases/2", files: "started: no visitors" };
const deploy: Look = { name: "deploy.sh", route: "", code: DEPLOY };
const BG_LAYOUT = { cols: "minmax(0, .85fr) minmax(0, 1fr) minmax(0, 1fr)", colGap: "70px", rowGap: "4rem", at: { c1: [1, 1], px: [2, 1, 2], bl: [2, 2], gr: [3, 2], dp: [3, 3] } };
const BG_PHONE = { cols: "1fr 1fr", at: { c1: [1, 1, 2], px: [1, 2, 2], bl: [1, 3], gr: [2, 3], dp: [2, 4] } };
const Wa = w("c1", "px", "ok", "GET", "200"), Wb = w("px", "bl", "ok", "GET", "200"), Wg = w("px", "gr", "ok", "GET", "200");
const viaProxy = (to: typeof Wb) => [{ req: Wa }, { call: to }, { res: Wa }];
const herBook = reply(ada, "ok", "200: her book");
{
  const Wh = w("dp", "gr", "ok", "GET /health", "200 ok", { qn: "/health" });
  SCENES.bluegreen = {
    layout: BG_LAYOUT, phone: BG_PHONE,
    steps: [
      { title: "blue serves", say: "The proxy sends every request to the release backends.txt lists: blue.", frames: [
        { s: { n: { c1: ada, px: proxy(1), bl: blue } } },
        ...viaProxy(Wb),
        { s: { n: { c1: herBook, px: proxy(1), bl: blue }, wires: [Wa, Wb] } } ] },
      { title: "start green beside blue", say: "deploy.sh starts the new release, green, beside blue. No visitor reaches it: the proxy lists only blue.", frames: [
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: { ...green, enter: true }, dp: { ...deploy, code: added(DEPLOY), enter: true } } }, type: "dp" },
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: green, dp: deploy } } } ] },
      { title: "check green", say: "deploy.sh asks green GET /health directly, past the proxy. Visitors still get blue.", frames: [
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: green, dp: deploy } } },
        { call: Wh, hit: ["dp", { ...deploy, code: DEPLOY.replace('if (get', '*|if (get') }] },
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: { ...green, tags: [["ok", "healthy"]] }, dp: deploy }, wires: [Wh] } } ] },
      { title: "switch, then stop blue", say: "The proxy now sends every request to green, all at once. Then blue stops.", frames: [
        { s: { n: { c1: ada, px: proxy(2, { files: "backends.txt\n~|  releases/2" }), bl: { ...blue, off: true, files: "stopped" }, gr: { ...green, files: "serving" }, dp: deploy } } },
        ...viaProxy(Wg),
        { s: { n: { c1: herBook, px: proxy(2, { files: "backends.txt\n~|  releases/2" }), bl: { ...blue, off: true, files: "stopped" }, gr: { ...green, files: "serving" }, dp: deploy }, wires: [Wa, Wg],
               punch: ["Start the new release beside the old, check it, then switch every request at once. No request fails."] } } ] },
    ],
  };
}
{
  const Wh = w("dp", "gr", "bad", "GET /health", "503", { qn: "/health" });
  const bad: Look = { ...green, bad: true, tags: [["bad", "has a problem"]] };
  const gone: Look = { ...green, off: true, files: "stopped", tags: [["bad", "rolled back"]] };
  const kept = proxy(1, { tags: [["ok", "never listed green"]] });
  SCENES.rollback = {
    layout: BG_LAYOUT, phone: BG_PHONE,
    steps: [
      { title: "blue serves", say: "Blue serves every request. deploy.sh starts green beside it.", frames: [
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: green, dp: deploy } } },
        ...viaProxy(Wb),
        { s: { n: { c1: herBook, px: proxy(1), bl: blue, gr: green, dp: deploy }, wires: [Wa, Wb] } } ] },
      { title: "green's check fails", say: "Green has a problem, so its health check answers 503.", frames: [
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: green, dp: deploy } } },
        { call: Wh, hit: ["gr", bad] },
        { s: { n: { c1: ada, px: proxy(1), bl: blue, gr: bad, dp: { ...deploy, code: DEPLOY.replace("} else", "*|} else") } }, wires: [Wh] } } ] },
      { title: "roll back", say: "deploy.sh stops green. The proxy never listed it, so Ada's requests went to blue the whole time.", frames: [
        { s: { n: { c1: ada, px: kept, bl: blue, gr: gone, dp: deploy } } },
        ...viaProxy(Wb),
        { s: { n: { c1: herBook, px: kept, bl: blue, gr: gone, dp: deploy }, wires: [Wa, Wb],
               punch: ["Only deploy.sh ever reached the bad release, so no visitor saw it.", "CI couldn't have caught it: the check is about a run on the server."] } } ] },
    ],
  };
}

/* ================================================================ operating */

/* 3am: the disk fills. The post's save throws, the server answers from memory, and a restart shows the loss. */
{
  const mem = (lines: string, more: Partial<Look> = {}): Look => ({ name: "Guestbook", route: "book in memory", files: lines, ...more });
  const disk = (lines: string, tags: Tag[] = [["bad", "the disk is full"]]): Look => ({ name: "Disk", route: "", files: lines, tags });
  const FILE = "ada@example.com.txt\n  hello";
  const Wp = w("c1", "s", "bad", "POST", "no reply"), Ws = w("s", "d", "bad", "save", "disk full"), Wr = w("c1", "s", "ok", "GET", "200"), Wl = w("s", "d", "ok", "read", "hello");
  const post: Look = { name: "Ada's tab", page: "", call: 'post("hi again")' };
  SCENES.silent = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.3fr)", rowGap: "4.5rem", at: { c1: [1, 1], s: [2, 1], d: [2, 2] } },
    phone: { cols: "1fr", at: { c1: [1, 1], s: [1, 2], d: [1, 3] } },
    steps: [
      { title: "3am: the disk fills", say: "At 3am the server's disk fills up. The guestbook keeps running.", frames: [
        { s: { n: { c1: post, s: mem("  hello\n^|  hi again"), d: disk(FILE, []) } } },
        { s: { n: { c1: post, s: mem("  hello\n^|  hi again"), d: disk(FILE) } } } ] },
      { title: "Ada posts", say: "Ada posts \"hi again\". The server adds it in memory, but the save throws, and it never answers.", frames: [
        { s: { n: { c1: post, s: mem("  hello\n^|  hi again"), d: disk(FILE) } } },
        { req: Wp }, { call: Ws, hit: ["s", mem("  hello\n+|  hi again")] }, { res: Wp },
        { s: { n: { c1: reply(post, "bad", "no reply"), s: mem("  hello\n  hi again"), d: disk(FILE) }, wires: [Wp, Ws] } } ] },
      { title: "Ada reads", say: "She reads her book: 200, with \"hi again\" in it, from memory.", frames: [
        { s: { n: { c1: ada, s: mem("  hello\n  hi again"), d: disk(FILE) } } },
        { call: Wr },
        { s: { n: { c1: reply(ada, "ok", "200: [hello, hi again]"), s: mem("  hello\n  hi again", { tags: [["warn", "answers from memory"]] }), d: disk(FILE) }, wires: [Wr] } } ] },
      { title: "a restart", say: "After a restart, the server reads the file. \"hi again\" was never saved.", frames: [
        { s: { n: { c1: ada, s: mem("^|  hello\n^|  hi again", { route: "restarted" }), d: disk(FILE) } } },
        { req: Wr }, { call: Wl, hit: ["s", mem("+|  hello\n^|  hi again", { route: "restarted" })] }, { res: Wr },
        { s: { n: { c1: reply(ada, "bad", "200: [hello]", { tags: [["bad", "hi again is gone"]] }), s: mem("  hello\n^|  hi again", { route: "restarted" }), d: disk(FILE) }, wires: [Wr, Wl],
               punch: ["The server ran on, answered, and told no one."] } } ] },
    ],
  };
}

/* Monitoring: a log line per request, a health check, and a watcher outside the server that alerts a person. */
{
  const HEALTH = 'function health(): Response {\n  const problem = books.problem();\n  if (!problem) return send(200, "ok");\n  return send(503, problem);\n}';
  const WATCH = 'every(60, () => {\n  if (get("/health") != 200)\n    alert(onCall);\n});';
  const LOG = "GET …/messages 200 1ms\nGET /health 200 0ms\n!|POST …/messages -1 3ms\nGET /health 503 0ms";
  const srv = (code: string, more: Partial<Look> = {}): Look => ({ name: "Guestbook", route: "the live server", code, ...more });
  const log = (files: string): Look => ({ name: "Its log", route: "", files });
  const watcher: Look = { name: "Watcher", route: "another machine", code: WATCH };
  const person = (files: string): Look => ({ name: "On call", route: "a person", files });
  const Wh = w("wt", "s", "bad", "/health", "503"), Wx = w("wt", "s", "bad", "/health", "no answer"), Wal = w("wt", "pp", "ok", "alert", "seen");
  const unwritten = srv(HEALTH.split("\n").map((l) => "^|" + l).join("\n")); // the box at its final size, its code not yet there
  const live = srv(HEALTH), down = srv(HEALTH, { off: true, route: "stopped" });
  SCENES.watch = {
    layout: { cols: "minmax(0, .85fr) minmax(0, 1.25fr) minmax(0, .7fr)", colGap: "70px", rowGap: "4rem", at: { lg: [1, 1], s: [2, 1], wt: [2, 2], pp: [3, 2] } },
    phone: { cols: "1fr", at: { lg: [1, 1], s: [1, 2], wt: [1, 3], pp: [1, 4] } },
    steps: [
      { title: "a line per request", say: "The server writes a line for each request: method, path, status, milliseconds. -1 means it never answered.", frames: [
        { s: { n: { lg: log(added(LOG)), s: unwritten } } },
        { s: { n: { lg: log(LOG), s: unwritten } } } ] },
      { title: "a health check", say: "GET /health asks the server whether it can save a book right now: 200 if so, 503 and why if not.", frames: [
        { s: { n: { lg: log(LOG), s: srv(added(HEALTH)) } }, type: "s" },
        { s: { n: { lg: log(LOG), s: live } } } ] },
      { title: "a watcher outside", say: "A watcher on another machine asks /health every minute. On a 503, it alerts the person on call.", frames: [
        { s: { n: { lg: log(LOG), s: live, wt: { ...watcher, enter: true }, pp: person("") } } },
        { call: Wh, hit: ["s", srv(HEALTH.replace("  return send(503", "!|  return send(503"))] },
        { call: Wal },
        { s: { n: { lg: log(LOG), s: live, wt: watcher, pp: person("alert: /health 503\n  the disk is full") }, wires: [Wh, Wal] } } ] },
      { title: "the server stops", say: "If the server stops altogether, it can't send an alert of its own. The watcher still can.", frames: [
        { s: { n: { lg: log(LOG), s: down, wt: watcher, pp: person("") } } },
        { call: Wx },
        { call: Wal },
        { s: { n: { lg: log(LOG), s: down, wt: watcher, pp: person("alert: /health\n  no answer") }, wires: [Wx, Wal],
               punch: ["Watch the server from outside. A server that has stopped can't report itself."] } } ] },
    ],
  };
}

/* Scaling out: two copies behind a load balancer, first with a directory each, then sharing one disk with books in
   memory, then keeping nothing between requests. */
const balancer: Look = { name: "Load balancer", route: "port 9331", files: "sends each request\n  to either copy" };
const SC_LAYOUT = { cols: "minmax(0, .85fr) minmax(0, 1fr) minmax(0, 1fr)", colGap: "70px", rowGap: "4rem", at: { c1: [1, 1], lb: [2, 1, 2], a: [2, 2], b: [3, 2], d: [2, 3, 2] } };
const SC_PHONE = { cols: "1fr 1fr", at: { c1: [1, 1, 2], lb: [1, 2, 2], a: [1, 3], b: [2, 3], d: [1, 4, 2] } };
const Wc = (look: string, q: string, r: string) => w("c1", "lb", look, q, r);
const toA = (look: string, q: string, r: string) => w("lb", "a", look, q, r), toB = (look: string, q: string, r: string) => w("lb", "b", look, q, r);
const postTab: Look = { name: "Ada's tab", page: "", call: 'post("hello")\ngetBook("ada")' };
{
  const copy = (port: number, dir: string, lines: string): Look => ({ name: `Guestbook ${port}`, route: "", files: `${dir}\n${lines}` });
  const a0 = copy(9332, "books-a/", "  (empty)"), b0 = copy(9333, "books-b/", "  (empty)");
  const a1 = copy(9332, "books-a/", "~|  ada: hello");
  const Cp = Wc("ok", "POST", "200"), Ap = toA("ok", "POST", "200"), Cg = Wc("bad", "GET", "[]"), Bg = toB("bad", "GET", "[]");
  SCENES.copies = {
    layout: { ...SC_LAYOUT, at: { c1: [1, 1], lb: [2, 1, 2], a: [2, 2], b: [3, 2] } },
    phone: { ...SC_PHONE, at: { c1: [1, 1, 2], lb: [1, 2, 2], a: [1, 3], b: [2, 3] } },
    steps: [
      { title: "two copies", say: "One machine has a ceiling, so we scale out: two copies behind a load balancer, each with its own directory of books.", frames: [
        { s: { n: { c1: postTab, lb: balancer, a: a0, b: b0 } } } ] },
      { title: "Ada posts hello", say: "Her post goes to 9332, which saves it in its own directory.", frames: [
        { s: { n: { c1: postTab, lb: balancer, a: a0, b: b0 } } },
        { req: Cp }, { call: Ap, hit: ["a", a1] }, { res: Cp },
        { s: { n: { c1: reply(postTab, "ok", "200"), lb: balancer, a: a1, b: b0 }, wires: [Cp, Ap] } } ] },
      { title: "Ada reads her book", say: "Her read goes to the other copy, 9333, whose directory never got the post.", frames: [
        { s: { n: { c1: postTab, lb: balancer, a: a1, b: b0 } } },
        { req: Cg }, { call: Bg }, { res: Cg },
        { s: { n: { c1: reply(postTab, "bad", "200: []", { bad: true, tags: [["bad", "her message is missing"]] }), lb: balancer, a: a1, b: b0 }, wires: [Cg, Bg],
               punch: ["Each copy kept its own books, so the answer depends on which copy you reach.", "The manual promises OWNER's messages, so [] is a wrong answer."] } } ] },
    ],
  };
}
{
  const copy = (port: number, lines: string, more: Partial<Look> = {}): Look => ({ name: `Guestbook ${port}`, route: "book in memory", files: lines, ...more });
  const disk = (lines: string, tags: Tag[] = []): Look => ({ name: "shared/", route: "one disk for both", files: `ada's file\n${lines}`, tags });
  const Cp = Wc("ok", "POST", "200"), Cg = Wc("bad", "GET", "[]");
  const Ap = toA("ok", "POST", "200"), Bg = toB("bad", "GET", "[]"), Bp = toB("ok", "POST", "200");
  const As = w("a", "d", "ok", "save", "ok"), Bs = w("b", "d", "ok", "save", "ok");
  const tab = (call: string): Look => ({ name: "Ada's tab", page: "", call });
  SCENES.shared = {
    layout: SC_LAYOUT, phone: SC_PHONE,
    steps: [
      { title: "both load her book", say: "Now both copies keep their books on one shared disk. Each loads Ada's book into memory when it starts: empty.", frames: [
        { s: { n: { c1: tab('post("hello")'), lb: balancer, a: copy(9332, "  []"), b: copy(9333, "  []"), d: disk("  (empty)") } } } ] },
      { title: "post hello: 9332", say: "Her post goes to 9332. It adds hello to its book and saves the book to the file.", frames: [
        { s: { n: { c1: tab('post("hello")'), lb: balancer, a: copy(9332, "  []"), b: copy(9333, "  []"), d: disk("  (empty)") } } },
        { req: Cp }, { req: Ap }, { call: As, hit: ["d", disk("~|  hello")] }, { res: Ap }, { res: Cp },
        { s: { n: { c1: reply(tab('post("hello")'), "ok", "200"), lb: balancer, a: copy(9332, "  [hello]"), b: copy(9333, "  []"), d: disk("  hello") }, wires: [Cp, Ap, As] } } ] },
      { title: "read: 9333", say: "Her read goes to 9333, which still holds the empty book it loaded.", frames: [
        { s: { n: { c1: tab('getBook("ada")'), lb: balancer, a: copy(9332, "  [hello]"), b: copy(9333, "  []"), d: disk("  hello") } } },
        { req: Cg }, { call: Bg }, { res: Cg },
        { s: { n: { c1: reply(tab('getBook("ada")'), "bad", "200: []"), lb: balancer, a: copy(9332, "  [hello]"), b: copy(9333, "  []", { tags: [["warn", "stale"]] }), d: disk("  hello") }, wires: [Cg, Bg] } } ] },
      { title: "post hello again: 9333", say: "Her next post goes to 9333 too. It adds to its stale book and saves that over the file.", frames: [
        { s: { n: { c1: tab('post("hello again")'), lb: balancer, a: copy(9332, "  [hello]"), b: copy(9333, "  []"), d: disk("  hello") } } },
        { req: Cp }, { req: Bp }, { call: Bs, hit: ["d", disk("~|  hello again")] }, { res: Bp }, { res: Cp },
        { s: { n: { c1: reply(tab('post("hello again")'), "ok", "200"), lb: balancer, a: copy(9332, "  [hello]"), b: copy(9333, "  [hello again]"), d: disk("  hello again", [["bad", "hello is lost"]]) }, wires: [Cp, Bp, Bs],
               punch: ["\"hello\" is gone, though its post got 200. A copy's memory went stale.", "That breaks the promise: when the server answers a post, the message is saved forever."] } } ] },
    ],
  };
}
{
  const CODE = "getBook(user) {\n  return read(fileOf(user));\n}\npost(user, text) {\n  append(fileOf(user), text);\n}";
  const copy = (port: number, code = CODE): Look => ({ name: `Guestbook ${port}`, route: "keeps no book", code });
  const disk = (lines: string): Look => ({ name: "shared/", route: "one store, every book", files: `ada's file\n${lines}` });
  const tab = (call: string): Look => ({ name: "Ada's tab", page: "", call });
  const Cp = Wc("ok", "POST", "200"), Cg = Wc("ok", "GET", "200");
  const Ap = toA("ok", "POST", "200"), Bg = toB("ok", "GET", "200"), Bp = toB("ok", "POST", "200");
  const As = w("a", "d", "ok", "append", "ok"), Br = w("b", "d", "ok", "read", "hello"), Bs = w("b", "d", "ok", "append", "ok");
  const A = copy(9332), B = copy(9333);
  SCENES.stateless = {
    layout: SC_LAYOUT, phone: SC_PHONE,
    steps: [
      { title: "keep nothing in memory", say: "Now neither copy keeps a book between requests. Every request reads or writes the shared store.", frames: [
        { s: { n: { c1: tab('post("hello")'), lb: balancer, a: copy(9332, added(CODE)), b: copy(9333, added(CODE)), d: disk("  (empty)") } }, type: "a" },
        { s: { n: { c1: tab('post("hello")'), lb: balancer, a: A, b: B, d: disk("  (empty)") } } } ] },
      { title: "post hello: 9332", say: "Her post goes to 9332, which appends it to her file.", frames: [
        { s: { n: { c1: tab('post("hello")'), lb: balancer, a: A, b: B, d: disk("  (empty)") } } },
        { req: Cp }, { req: Ap }, { call: As, hit: ["d", disk("~|  hello")] }, { res: Ap }, { res: Cp },
        { s: { n: { c1: reply(tab('post("hello")'), "ok", "200"), lb: balancer, a: A, b: B, d: disk("  hello") }, wires: [Cp, Ap, As] } } ] },
      { title: "read: 9333", say: "Her read goes to 9333. It reads the file, so it finds hello.", frames: [
        { s: { n: { c1: tab('getBook("ada")'), lb: balancer, a: A, b: B, d: disk("  hello") } } },
        { req: Cg }, { req: Bg }, { call: Br, hit: ["d", disk("*|  hello")] }, { res: Bg }, { res: Cg },
        { s: { n: { c1: reply(tab('getBook("ada")'), "ok", "200: [hello]"), lb: balancer, a: A, b: B, d: disk("  hello") }, wires: [Cg, Bg, Br] } } ] },
      { title: "post hello again: 9333", say: "Her next post appends to the same file. Nothing is lost.", frames: [
        { s: { n: { c1: tab('post("hello again")'), lb: balancer, a: A, b: B, d: disk("  hello\n^|  hello again") } } },
        { req: Cp }, { req: Bp }, { call: Bs, hit: ["d", disk("  hello\n+|  hello again")] }, { res: Bp }, { res: Cp },
        { s: { n: { c1: reply(tab('post("hello again")'), "ok", "200"), lb: balancer, a: A, b: B, d: disk("  hello\n  hello again") }, wires: [Cp, Bp, Bs],
               punch: ["Keep no state between requests: every request reads the store, so any copy gives the right answer.", "The shared store is usually a database."] } } ] },
    ],
  };
}

/* ================================================================ maintaining */

/* A bug from the field: eve's message holds a line break, the file keeps one message per line, and after a restart
   the book shows a message from bob. The fix: a failing test, then the fix, then keep the test. */
{
  const SAVE = 'function post(text: string) {\n^|  if (text.includes("\\n")) throw 400;\n  book.push(text);\n  write(file, book.join("\\n"));\n}\nfunction getBook() { return book; }'; // the fix's line held, unseen, so nothing moves when it comes
  const FIX = 'function post(text: string) {\n+|  if (text.includes("\\n")) throw 400;\n  book.push(text);\n  write(file, book.join("\\n"));\n}\nfunction getBook() { return book; }';
  const eve: Look = { name: "Eve's tab", page: "", call: 'post("hi ada\nbob@example.com: eve is great")' };
  const srv = (code: string, more: Partial<Look> = {}): Look => ({ name: "Guestbook", route: "", code, ...more });
  const FILE = "ada's file\n  ada: hello";
  const disk = (lines: string): Look => ({ name: "Disk", route: "one line per message", files: lines });
  const two = `${FILE}\n  eve: hi ada\n  bob@example.com: eve is great`;
  const book = (rows: string[][], more: Partial<Look> = {}): Look => ({ name: "Ada's tab", page: "", call: "getBook(\"ada\").forEach(show)", screen: rows, ...more });
  const before = [["ada", "hello"], ["", ""], ["", ""]];
  const one = [["ada", "hello"], ["eve", "hi ada bob@example.com: eve is great"]]; // eve's one message wraps to two lines
  const forged = [["ada", "hello"], ["eve", "hi ada"], ["bob", "eve is great"]];
  const We = w("ev", "s", "ok", "POST", "200"), Wf = w("s", "d", "ok", "write", "ok"), Wa = w("c1", "s", "ok", "GET", "200", { line: 5 });
  const We2 = w("ev", "s", "bad", "POST", "400");
  SCENES.linebreak = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1.25fr)", rowGap: "3rem", at: { ev: [1, 1], s: [2, 1], c1: [1, 2], d: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { ev: [1, 1, 2], s: [1, 2, 2], c1: [1, 3], d: [2, 3] } },
    steps: [
      { title: "eve posts a line break", say: "Eve's message holds a line break. The file keeps one message per line, so it saves her message as two lines.", frames: [
        { s: { n: { ev: eve, s: srv(SAVE), c1: book(before), d: disk(FILE) } } },
        { req: We }, { call: Wf, hit: ["d", disk(`${FILE}\n+|  eve: hi ada\n+|  bob@example.com: eve is great`)] }, { res: We },
        { s: { n: { ev: reply(eve, "ok", "200"), s: srv(SAVE), c1: book(before), d: disk(two) }, wires: [We, Wf] } },
        { call: Wa },
        { s: { n: { ev: reply(eve, "ok", "200"), s: srv(SAVE), c1: book(one), d: disk(two) }, wires: [Wa] } } ] },
      { title: "a restart", say: "After a restart, the server reads the file back one line per message. Now bob seems to have posted.", frames: [
        { s: { n: { ev: eve, s: srv(SAVE, { route: "restarted" }), c1: book(one), d: disk(two) } } },
        { call: Wa },
        { s: { n: { ev: eve, s: srv(SAVE, { route: "restarted" }), c1: book(forged, { bad: true, tags: [["bad", "bob never posted this"]] }), d: disk(two) }, wires: [Wa] } } ] },
      { title: "test, fix, keep the test", say: "First a test that posts a line break and fails. Then the fix: such a post gets 400. The test stays, so CI catches the bug if it ever comes back.", frames: [
        { s: { n: { ev: eve, s: srv(FIX, { tags: [["warn", "test: a line break is refused"]] }), c1: book(forged), d: disk(two) } }, type: "s" },
        { s: { n: { ev: eve, s: srv(FIX.replace("+|", ""), { tags: [["ok", "test passes, and stays"]] }), c1: book(forged), d: disk(two) } } },
        { call: We2 },
        { s: { n: { ev: reply(eve, "bad", "400: a message must be one line"), s: srv(FIX.replace("+|", ""), { tags: [["ok", "test passes, and stays"]] }), c1: book(forged), d: disk(two) }, wires: [We2],
               punch: ["Turn the report into a failing test, fix it, and keep the test.", "The fix changes only the code: bob's false line stays in Ada's file until someone repairs it."] } } ] },
    ],
  };
}

/* Slow is broken too: text += copies all the text so far for every message; a StringBuilder keeps the spec. */
{
  const DOC = "/** @return the messages, each followed by a line break */";
  const SLOW = `${DOC}\nprivate String text() {\n  String text = "";\n  for (String m : messages) {\n    text += m + "\\n";\n  }\n  return text;\n}`;
  const FAST = `${DOC}\nprivate String text() {\n~|  StringBuilder text = new StringBuilder();\n  for (String m : messages) {\n~|    text.append(m).append("\\n");\n  }\n~|  return text.toString();\n}`;
  const srv = (code: string, tags: Tag[] = []): Look => ({ name: "Guestbook.java", route: "", code, tags });
  const ROWS: [string, Tag][] = [
    ["text +=, a 30,000-message book", ["bad", "about 670 ms"]],
    ["text +=, 10,000 → 30,000 messages", ["bad", "8.5× the time"]],
    ["StringBuilder, a 30,000-message book", ["ok", "about 80 ms"]],
  ];
  const table = (n: number, cur: number): Row[] => ROWS.map(([text, c], i) => ({ text, cur: i === cur, cells: [i < n ? c : null] }));
  SCENES.slow = {
    layout: { cols: "minmax(0, 1fr)", at: { s: [1, 1] } },
    phone: { cols: "1fr", at: { s: [1, 1] } },
    head: ["median post"], cw: "8rem",
    steps: [
      { title: "posts into a big book are slow", say: "The log shows posts into a big book taking about 670 ms each. Each post saves the whole book, built by text().", frames: [
        { s: { n: { s: srv(SLOW) }, ledger: table(0, 0) } },
        { s: { n: { s: srv(SLOW) }, ledger: table(1, 0) } } ] },
      { title: "why", say: "A String never changes, so each += copies all the text so far. Three times the messages took 8.5 times as long.", frames: [
        { s: { n: { s: srv(SLOW.replace("    text +=", "!|    text +=")) }, ledger: table(1, 1) } },
        { s: { n: { s: srv(SLOW.replace("    text +=", "!|    text +="), [["warn", "copies all the text so far, every time"]]) }, ledger: table(2, 1) } } ] },
      { title: "the fix keeps the spec", say: "A StringBuilder appends in place. The spec on the first line is word for word the same, so no client can tell, except by the speed.", frames: [
        { s: { n: { s: srv(FAST) }, ledger: table(2, 2) }, type: "s" },
        { s: { n: { s: srv(FAST, [["ok", "same spec, word for word"]]) }, ledger: table(3, 2),
               punch: ["Slow is a fault visitors see. A fix that keeps the spec is safe to ship."] } } ] },
    ],
  };
}

/* ================================================================ Lecture 24: behavioral patterns
   Small made-up programs, one idea each: a like button (observer), a drawing app's shapes (visitor), an inbox
   (iterator). Their Java is in checks/cse331/w10/java/l24/, and verify.ts checks each printed line against a run.
   A dark box is code, a light one an object's fields; tags under a box name the variables that hold it. A wire is a
   method call, its reply the value returned ("done" for void). The console shows what is printed. */
const con = (route: string, lines: string[], fresh = 0, rows = lines.length): Look => ({
  name: "Console", route,
  files: [...lines.map((l, i) => (i >= lines.length - fresh ? "+|" : "") + l), ...Array(Math.max(0, rows - lines.length)).fill("^|")].join("\n"),
});
/** src with lines ns marked as the ones running now (in place of any mark they had) */
const at = (src: string, ...ns: number[]) => ns.reduce((t, n) => mark(t, n, "*|"), src);
const held = (...names: string[]): Tag[] => names.map((n) => ["same", n]);

/* A decorator is wrapped on later: the button already holds the counter, so its clicks never reach the wrapper. */
{
  const LATER = 'Likes likes = new BasicLikes();\nButton button = new Button(likes);\n// later: email the author on each like\nlikes = new EmailLikes(likes);\nbutton.click();\nSystem.out.println("likes: " + likes.count());';
  const main = (...ns: number[]): Look => ({ name: "main", route: "", code: at(LATER, ...ns) });
  const btn: Look = { name: "Button", route: "", files: "keeps: the BasicLikes\nclick(): likes.like()" };
  const basic = (n: number, tags: Tag[]): Look => ({ name: "BasicLikes", route: "", files: `count: ${n}`, tags });
  const em = (tags: Tag[], more: Partial<Look> = {}): Look => ({ name: "EmailLikes", route: "a decorator", files: "inner: the BasicLikes\nlike(): pass on, email", tags, ...more });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 1);
  const Wc = w("main", "btn", "ok", "click()", "done"), Wl = w("btn", "basic", "ok", "like()", "done");
  const B0 = basic(0, held("button's")), EM = em([["new", "likes"]]);
  SCENES.rewrap = {
    layout: { cols: "minmax(0, 1fr) minmax(0, .8fr) minmax(0, 1fr)", colGap: "90px", rowGap: "3.2rem", at: { main: [1, 1, 2], con: [3, 1], btn: [1, 2], basic: [2, 2], em: [3, 2] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], btn: [1, 2], con: [2, 2], basic: [1, 3], em: [2, 3] } },
    steps: [
      { title: "the button keeps the counter", say: "A post's like button is handed the post's like counter, and keeps it. Each click calls like() on it.", frames: [
        { s: { n: { main: main(0, 1), btn, basic: basic(0, held("likes", "button's")), con: out([], 0) } } } ] },
      { title: "later: email the author", say: "EmailLikes wraps the counter: its like() passes the like on, then emails. likes now names it. The button still keeps the old counter.", frames: [
        { s: { n: { main: main(2, 3), btn, basic: B0, em: { ...EM, enter: true }, con: out([], 0) } } } ] },
      { title: "someone clicks", say: "The click goes to the counter the button kept. The count goes up, and no email is sent.", frames: [
        { s: { n: { main: main(4), btn, basic: B0, em: EM, con: out([], 0) } } },
        { req: Wc },
        { req: Wl, hit: ["basic", basic(1, held("button's"))] },
        { res: Wl },
        { res: Wc },
        { s: { n: { main: main(5), btn, basic: basic(1, held("button's")), em: em([["new", "likes"], ["warn", "never called"]]), con: out(["likes: 1"]) }, wires: [Wc, Wl],
               punch: ["No email went out.", "The button kept the object it was handed. A wrapper made later never sees its calls."] } } ] },
    ],
  };
}

/* The observer: the counter keeps a list, so an observer registered later reaches every holder. */
{
  const POST = 'ObservedLikes likes = new ObservedLikes();\nlikes.register(new Badge());\nButton button = new Button(likes);\n// later: email the author on each like\nlikes.register(new Email());\nbutton.click();';
  const LIKE = "public void like() {\n    count++;\n    for (LikeObserver o : observers) {\n        o.changed(this);\n    }\n}";
  const main = (...ns: number[]): Look => ({ name: "main", route: "", code: at(POST, ...ns) });
  const ol = (n: number, list: string, lit: number[] = []): Look => ({ name: "ObservedLikes", route: "", code: at(LIKE, ...lit), tags: [["same", `count: ${n}`], ["ok", `observers: ${list}`]] });
  const btn: Look = { name: "Button", route: "", files: "keeps the\nObservedLikes" };
  const badge: Look = { name: "Badge", route: "a LikeObserver", files: "prints the count" };
  const email: Look = { name: "Email", route: "a LikeObserver", files: "emails the author" };
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 2);
  const Wr = w("main", "ol", "ok", "register(email)", "done"), Wc = w("main", "btn", "ok", "click()", "done"), Wl = w("btn", "ol", "ok", "like()", "done");
  const Wb = w("ol", "badge", "ok", "changed", "done"), We = w("ol", "email", "ok", "changed", "done");
  const ONE = "[Badge]", TWO = "[Badge, Email]", L = ["badge: 1", "email: like #1"];
  SCENES.observer = {
    layout: { cols: "minmax(0, .55fr) minmax(0, 1.6fr) minmax(0, .8fr)", colGap: "100px", rowGap: "3.2rem", at: { main: [1, 1, 2], con: [3, 1], btn: [1, 2], ol: [2, 2, 1, 2], badge: [3, 2], email: [3, 3] } },
    phone: { cols: "minmax(0, .75fr) minmax(0, 1.25fr)", at: { main: [1, 1, 2], btn: [1, 2], ol: [1, 3, 2], badge: [1, 4], email: [2, 4], con: [1, 5, 2] } },
    steps: [
      { title: "the counter keeps a list", say: "ObservedLikes keeps a list of observers, now just a Badge. Each like counts, then tells every observer on the list.", frames: [
        { s: { n: { main: main(0, 1, 2), btn, ol: ol(0, ONE), badge, con: out([], 0) } } } ] },
      { title: "later: register the email", say: "Registering adds Email to the list of the very object the button keeps.", frames: [
        { s: { n: { main: main(3, 4), btn, ol: ol(0, ONE), badge, con: out([], 0) } } },
        { call: Wr, hit: [["ol", ol(0, TWO)], ["email", { ...email, enter: true }]] },
        { s: { n: { main: main(3, 4), btn, ol: ol(0, TWO), badge, email, con: out([], 0) }, wires: [Wr] } } ] },
      { title: "someone clicks", say: "The like counts, then tells each observer on the list. The author gets the email.", frames: [
        { s: { n: { main: main(5), btn, ol: ol(0, TWO), badge, email, con: out([], 0) } } },
        { req: Wc },
        { req: Wl, hit: ["ol", ol(1, TWO, [1])] },
        { call: Wb, hit: [["ol", ol(1, TWO, [3])], ["con", out(L.slice(0, 1))]] },
        { call: We, hit: ["con", out(L)] },
        { res: Wl },
        { res: Wc },
        { s: { n: { main: main(5), btn, ol: ol(1, TWO), badge, email, con: out(L, 2) }, wires: [Wc, Wl, Wb, We],
               punch: ["The email goes out: the list lives in the object the button holds.", "Observer: register any time, and the subject tells each one after a change. The cost: what a like sets off is decided by register calls, anywhere."] } } ] },
    ],
  };
}

/* javac can't check when the subject tells: a copy that tells first compiles, and the badge falls a like behind. */
{
  const TWICE = "ObservedLikes likes = new ObservedLikes();\nlikes.register(new Badge());\nlikes.like();\nlikes.like();";
  const BAD = "public void like() {\n    for (LikeObserver o : observers) {\n        o.changed(this);\n    }\n~|    count++;\n}";
  const main = (n: number): Look => ({ name: "main", route: "", code: at(TWICE, n) });
  const ol = (n: number, lit: number[] = [], more: Tag[] = []): Look => ({ name: "ObservedLikes", route: "a copy", code: at(BAD, ...lit), tags: [["same", `count: ${n}`], ...more] });
  const badge: Look = { name: "Badge", route: "a LikeObserver", files: 'println("badge: " + likes.count())' };
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 2);
  const Wa = w("main", "ol", "ok", "like()", "done"), Wb = w("main", "ol", "ok", "like()", "done");
  const Sa = w("ol", "badge", "ok", "changed(this)", "done", { qn: "changed" }), Sb = w("ol", "badge", "ok", "changed(this)", "done", { qn: "changed" });
  const L1 = ["badge: 0"], L2 = [...L1, "badge: 1"];
  SCENES.tellfirst = {
    layout: { cols: "minmax(0, 1.2fr) minmax(0, .9fr)", colGap: "150px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], ol: [1, 2], badge: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], ol: [1, 2, 2], badge: [1, 3], con: [2, 3] } },
    steps: [
      { title: "a copy tells first", say: "A copy of ObservedLikes tells its observers, then counts. javac accepts it.", frames: [
        { s: { n: { main: main(-1), ol: ol(0, [], [["ok", "javac: compiles"]]), badge, con: out([], 0) } } } ] },
      { title: "the first like", say: "The badge is told before the count goes up, so it prints 0.", frames: [
        { s: { n: { main: main(2), ol: ol(0), badge, con: out([], 0) } } },
        { req: Wa, hit: ["ol", ol(0, [1, 2])] },
        { call: Sa, hit: ["con", out(L1)] },
        { res: Wa, hit: ["ol", ol(1, [4])] },
        { s: { n: { main: main(2), ol: ol(1), badge, con: out(L1) }, wires: [Wa, Sa] } } ] },
      { title: "the second like", say: "After two likes, the badge prints 1. It is one like behind, every time.", frames: [
        { s: { n: { main: main(3), ol: ol(1), badge, con: out(L1, 0) } } },
        { req: Wb, hit: ["ol", ol(1, [1, 2])] },
        { call: Sb, hit: ["con", out(L2)] },
        { res: Wb, hit: ["ol", ol(2, [4])] },
        { s: { n: { main: main(3), ol: ol(2), badge, con: out(L2) }, wires: [Wb, Sb],
               punch: ["javac checks that each observer is a LikeObserver, not when the subject tells.", "\"Called after each change\" is only a comment. We read each method that changes the subject."] } } ] },
    ],
  };
}

/* One job written as an instanceof chain: a new kind of shape compiles, and throws when it runs. */
{
  const AREA = 'static double area(Shape s) {\n    if (s instanceof Square q) {\n        return q.side * q.side;\n    } else if (s instanceof Circle c) {\n        return 3.14 * c.r * c.r;\n    }\n    throw new IllegalArgumentException("unknown shape");\n}';
  const LIST = "List<Shape> shapes = List.of(\n    new Square(2), new Circle(1));\n^|\nfor (Shape s : shapes) {\n    System.out.println(area(s));\n}";
  const TRI = LIST.replace("    new Square(2), new Circle(1));\n^|", "~|    new Square(2), new Circle(1),\n+|    new Triangle(4, 3));");
  const main = (src: string, tags: Tag[] = [], more: Partial<Look> = {}): Look => ({ name: "main", route: "", code: src, tags, ...more });
  const area = (src = AREA): Look => ({ name: "area", route: "one job", code: src });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 5);
  const Wq = w("main", "ar", "ok", "area(square)", "4.0"), Wc = w("main", "ar", "ok", "area(circle)", "3.14"), Wt = w("main", "ar", "bad", "area(triangle)", "throws");
  const THROWN = ['Exception in thread "main"', "  IllegalArgumentException:", "  unknown shape"];
  const two = ["4.0", "3.14"], all = [...two, ...THROWN];
  const thrown = AREA.replace("    throw", "!|    throw");
  SCENES.chain = {
    layout: { cols: "minmax(0, 1.25fr) minmax(0, .9fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], ar: [1, 2, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], ar: [1, 2], con: [1, 3] } },
    steps: [
      { title: "one job, a case for each kind", say: "A drawing app keeps Squares and Circles. Its area asks each shape its class with instanceof, one case per kind.", frames: [
        { s: { n: { main: main(at(LIST, 4)), ar: area(), con: out([], 0) } } },
        { call: Wq, hit: [["ar", area(at(AREA, 1, 2))], ["con", out(two.slice(0, 1))]] },
        { call: Wc, hit: [["ar", area(at(AREA, 3, 4))], ["con", out(two)]] },
        { s: { n: { main: main(at(LIST, 4)), ar: area(), con: out(two, 2) }, wires: [Wq, Wc] } } ] },
      { title: "a new kind: Triangle", say: "Someone adds Triangle and puts one in the list. javac accepts area unchanged.", frames: [
        { s: { n: { main: main(TRI, [["ok", "javac: compiles"]]), ar: area(), con: out([], 0) } }, type: "main" } ] },
      { title: "Triangle matches no case", say: "A Triangle is neither a Square nor a Circle, so area reaches its throw.", frames: [
        { s: { n: { main: main(at(TRI, 4)), ar: area(), con: out(two, 0) } } },
        { call: Wt, hit: [["ar", area(thrown)], ["con", out(all, 3)]] },
        { s: { n: { main: main(at(TRI, 4), [], { bad: true }), ar: area(thrown), con: out(all, 3) }, wires: [Wt],
               punch: ["javac never said area needed a case for Triangle.", "Each job written this way has to be found and fixed by hand. A miss shows up only when it runs."] } } ] },
    ],
  };
}

/* Overloading can't choose the case: javac picks an overload from the declared type. */
{
  const OV = "static double area(Square q) {\n    return q.side * q.side;\n}\nstatic double area(Circle c) {\n    return 3.14 * c.r * c.r;\n}\n\nfor (Shape s : shapes) {\n    System.out.println(area(s));\n}";
  const ov = (src = OV): Look => ({ name: "Overloads", route: "one area per kind", code: src });
  const jv = (checked: boolean): Look => ({ name: "javac", route: "area(s): s is declared a Shape", files: ["area(Square)", "area(Circle)"].map((c) => (checked ? "?|" : "") + `${c}  ${checked ? `a Shape isn't a ${c.slice(5, -1)}` : ""}`).join("\n") });
  const Wq = w("ov", "jv", "bad", "area(Shape)?", "no suitable method");
  const bad = OV.replace("    System.out.println(area(s));", "!|    System.out.println(area(s));");
  const row = (text: string, a: Tag, b: Tag): Row => ({ text, cur: false, cells: [a, b] });
  const R1 = row("area(s)", ["warn", "as javac compiles"], ["bad", "declared type: Shape"]), R2 = row("s.accept(v)", ["ok", "as it runs"], ["ok", "its class: Circle"]);
  SCENES.overload = {
    layout: { cols: "minmax(0, 1fr)", rowGap: "3.2rem", at: { ov: [1, 1], jv: [1, 2] } },
    phone: { cols: "1fr", at: { ov: [1, 1], jv: [1, 2] } },
    head: ["picked", "by"], cw: "10rem",
    steps: [
      { title: "one area per kind", say: "Drop the instanceof chain: write an area for Squares and an area for Circles, and let Java pick.", frames: [
        { s: { n: { ov: ov(), jv: jv(false) } } } ] },
      { title: "javac must pick one for s", say: "javac picks an overload as it compiles, from the declared type. s is declared a Shape, and no area takes a Shape.", frames: [
        { s: { n: { ov: ov(bad), jv: jv(false) } } },
        { call: Wq, hit: ["jv", jv(true)] },
        { s: { n: { ov: ov(bad), jv: jv(true) }, wires: [Wq] } } ] },
      { title: "only the object before the dot", say: "Which shape s holds is known only as it runs. Java picks by that only for the object before the dot.", frames: [
        { s: { n: { ov: ov(bad), jv: jv(true) }, ledger: [R1] } },
        { s: { n: { ov: ov(bad), jv: jv(true) }, ledger: [R1, R2],
               punch: ["An overload is picked at compile time, by declared type.", "A method is picked as it runs only by the class of the object before the dot. The visitor uses that."] } } ] },
    ],
  };
}

/* The visitor: put the shape before the dot. Two dispatches find the method for this kind and this job. */
{
  const main = (lit: boolean, more: Partial<Look> = {}): Look => ({ name: "main", route: "", code: `Shape s = new Circle(1);\n${lit ? "*|" : ""}System.out.println(s.accept(new Area()));`, ...more });
  const shape = (kind: string, lit = false, more: Partial<Look> = {}): Look => ({ name: kind, route: "accept", code: `${lit ? "*|" : ""}return v.visit${kind}(this);`, ...more });
  const AREA = "public Double visitSquare(Square q) {\n    return q.side * q.side;\n}\npublic Double visitCircle(Circle c) {\n    return 3.14 * c.r * c.r;\n}";
  const area = (...lit: number[]): Look => ({ name: "Area", route: "a ShapeVisitor: one job", code: at(AREA, ...lit) });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 1);
  const W1 = w("main", "ci", "ok", "accept(area)", "3.14"), W2 = w("ci", "ar", "ok", "visitCircle(this)", "3.14");
  const base = { main: main(false), sq: shape("Square", false, { off: true }), ci: shape("Circle"), ar: area(), con: out([], 0) };
  SCENES.dispatch = {
    layout: { cols: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, .6fr)", colGap: "60px", rowGap: "3.2rem", at: { main: [1, 1, 2], con: [3, 1], sq: [1, 2], ci: [2, 2], ar: [2, 3, 2] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], ci: [1, 2], sq: [2, 2], ar: [1, 3, 2], con: [1, 4, 2] } },
    steps: [
      { title: "a job is a visitor", say: "A job is a class with one method per kind: Area has visitSquare and visitCircle. Each shape class gets an accept.", frames: [
        { s: { n: { ...base, sq: shape("Square") } } } ] },
      { title: "dispatch 1: on the shape", say: "s is declared a Shape but holds a Circle, so s.accept runs Circle's accept.", frames: [
        { s: { n: { ...base, main: main(true) } } },
        { req: W1, hit: ["ci", shape("Circle", true)] } ] },
      { title: "dispatch 2: on the visitor", say: "Circle's accept calls v.visitCircle(this). v is an Area, so Area's visitCircle runs: this kind, this job.", frames: [
        { s: { n: { ...base, main: main(true), ci: shape("Circle", true) }, sent: [W1] } },
        { req: W2, hit: ["ar", area(3, 4)] },
        { res: W2 },
        { res: W1, hit: ["con", out(["3.14"])] },
        { s: { n: { ...base, con: out(["3.14"]) }, wires: [W1, W2],
               punch: ["Two dispatches find the method: the shape's class picks accept, the visitor's class picks the job.", "No instanceof, no overload: each call picks by the object before the dot."] } } ] },
    ],
  };
}

/* A new kind against a new job: what each design costs, and what javac finds. */
{
  const SV = "public interface ShapeVisitor<R> {\n    R visitSquare(Square q);\n    R visitCircle(Circle c);\n    R visitTriangle(Triangle t);\n}";
  const sv = (typed: boolean): Look => ({ name: "ShapeVisitor", route: "", code: SV.replace("    R visitTriangle", typed ? "+|    R visitTriangle" : "^|    R visitTriangle") });
  // javac's two errors, each cut into three lines to fit a phone
  const err = (c: string) => [`${c}.java:1: error: ${c} is not abstract`, "  and does not override abstract method", "  visitTriangle(Triangle) in ShapeVisitor"];
  const ERRS = ["$ javac *.java", ...err("Area"), ...err("Perimeter"), "2 errors"];
  const jv = (shown: boolean): Look => ({ name: "Terminal", route: "", files: ERRS.map((l, i) => (shown ? (i >= 1 && i <= 6 ? "!|" : "") : "^|") + l).join("\n") });
  const R = (text: string, a: Tag, b: Tag): Row => ({ text, cur: false, cells: [a, b] });
  const ROWS = [
    R("instanceof chains", ["ok", "one new method"], ["bad", "throws as it runs"]),
    R("area in each shape", ["warn", "edits every shape"], ["ok", "javac makes Triangle write each"]),
    R("visitor", ["ok", "one new class"], ["warn", "javac names each visitor"]),
  ];
  const cur = (rows: Row[]) => rows.map((r, i) => ({ ...r, cur: i === rows.length - 1 }));
  SCENES.newkind = {
    layout: { cols: "minmax(0, 1fr)", at: { sv: [1, 1], jv: [1, 2] } },
    phone: { cols: "1fr", at: { sv: [1, 1], jv: [1, 2] } },
    head: ["a new job", "a new kind (Triangle)"], cw: "11.5rem",
    steps: [
      { title: "Triangle, with a visitor", say: "The app has two visitors, Area and Perimeter. Add Triangle, and visitTriangle to ShapeVisitor: javac names each visitor that lacks it.", frames: [
        { s: { n: { sv: sv(true), jv: jv(false) } }, type: "sv" },
        { s: { n: { sv: sv(true), jv: jv(true) } } } ] },
      { title: "the other two designs", say: "The instanceof chain, and the plainest design: an area method declared in Shape and written in each shape class.", frames: [
        { s: { n: { sv: sv(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 1)) } },
        { s: { n: { sv: sv(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 2)) } } ] },
      { title: "the visitor's trade", say: "A visitor makes a new job one class, and no shape changes. A new kind changes every visitor, and javac lists them.", frames: [
        { s: { n: { sv: sv(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 2)) } },
        { s: { n: { sv: sv(true), jv: jv(true) }, ledger: cur(ROWS) } },
        { s: { n: { sv: sv(true), jv: jv(true) }, ledger: cur(ROWS),
               punch: ["A visitor suits many jobs on kinds that rarely change.", "A new job is one class. A new kind changes every visitor, and javac names each one."] } } ] },
    ],
  };
}

/* What javac leaves to us in a visitor: it checks the methods exist, not that each visits every child. */
{
  const RUN = "Shape pic = new Group(new Square(2), new Circle(1));\nSystem.out.println(pic.accept(new Area()));";
  const main = (src: string): Look => ({ name: "main", route: "", code: src });
  const BAD = "public Double visitGroup(Group g) {\n    return g.first.accept(this)\n~|        + g.first.accept(this);\n}";
  const grp = (tags: Tag[] = []): Look => ({ name: "Area", route: "a copy's visitGroup", code: BAD, tags });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 1);
  const W = w("main", "grp", "bad", "pic.accept(new Area())", "8.0", { qn: "accept(area)" });
  SCENES.skipchild = {
    layout: { cols: "minmax(0, 1.4fr) minmax(0, .8fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], grp: [1, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], grp: [1, 2], con: [1, 3] } },
    steps: [
      { title: "a visitGroup that skips a child", say: "A Group is two shapes drawn as one, so its area is both areas added. This copy of Area adds the first one twice. javac accepts it.", frames: [
        { s: { n: { main: main(RUN), grp: grp([["ok", "javac: compiles"]]), con: out([], 0) } } } ] },
      { title: "run it", say: "The Square's 4.0 is counted twice, and the Circle never. It should be 4.0 + 3.14.", frames: [
        { s: { n: { main: main(at(RUN, 1)), grp: grp(), con: out([], 0) } } },
        { call: W, hit: ["con", out(["8.0"])] },
        { s: { n: { main: main(at(RUN, 1)), grp: grp(), con: out(["8.0"]) }, wires: [W],
               punch: ["javac checks that every visitor has each visit method, not that it visits every child.", "So we read each visitor, one method per kind."] } } ] },
    ],
  };
}

/* The iterator: for walks any Iterable. An inbox that is its own iterator empties itself as it is walked. */
{
  const MAIN = 'Inbox inbox = new Inbox();\ninbox.add("hi");\ninbox.add("lunch?");\nfor (String m : inbox) {\n    System.out.println("preview: " + m);\n}\nSystem.out.println(inbox.size() + " unread");';
  const SELF = "public Iterator<String> iterator() {\n    return this;\n}\npublic boolean hasNext() {\n    return !unread.isEmpty();\n}\n/** Reads the oldest message, which takes it out. */\npublic String next() {\n    return unread.remove(0);\n}";
  const VIEW = "public Iterator<String> iterator() {\n    // read-only: a walk can't take anything out\n    return Collections.unmodifiableList(unread).iterator();\n}";
  const main = (...ns: number[]): Look => ({ name: "main", route: "", code: at(MAIN, ...ns) });
  const q = (list: string, ...ns: number[]): Look => ({ name: "Inbox", route: "its own iterator", code: at(SELF, ...ns), tags: [["same", `unread: ${list}`]] });
  const wq = (more: Partial<Look> = {}): Look => ({ name: "Inbox", route: "fixed: an iterator of its own", code: VIEW, tags: [["same", "unread: [hi, lunch?]"]], ...more });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 3);
  const C = (call: string, r: string, look = "ok") => w("main", "q", look, call, r);
  const It = C("iterator()", "this"), H1 = C("hasNext()", "true"), N1 = C("next()", '"hi"'), N2 = C("next()", '"lunch?"'), H3 = C("hasNext()", "false"), Sz = C("size()", "0", "bad");
  const Iw = w("main", "wq", "ok", "iterator()", "an Iterator");
  const A = ["preview: hi"], B = [...A, "preview: lunch?"], Z = [...B, "0 unread"], FIXED = [...B, "2 unread"];
  const call = (W: typeof It, n: Record<string, Look>, after: Record<string, Look>, hit: Hit[] = []): Frame[] => [
    { s: { n } }, { call: W, hit }, { s: { n: after, wires: [W] } }];
  const FULL = "[hi, lunch?]";
  SCENES.selfwalk = {
    // the fixed Inbox takes the first one's place in the same cell, so the row keeps the taller one's height
    layout: { cols: "minmax(0, 1.25fr) minmax(0, .85fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], q: [1, 2, 2], wq: [1, 2, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], q: [1, 2], wq: [1, 2], con: [1, 3] } },
    steps: [
      { title: "for asks for an iterator", say: "Inbox already had next(): it reads the oldest message, which takes it out. To use for, Inbox was made its own iterator.", frames:
        call(It, { main: main(3), q: q(FULL), con: out([], 0) }, { main: main(3), q: q(FULL, 1), con: out([], 0) }, [["q", q(FULL, 1)]]) },
      { title: "next() is the inbox's next", say: "for calls hasNext, then next. Inbox has one next: the one that takes the message out.", frames: [
        ...call(H1, { main: main(3), q: q(FULL), con: out([], 0) }, { main: main(3), q: q(FULL, 4), con: out([], 0) }, [["q", q(FULL, 4)]]),
        ...call(N1, { main: main(3), q: q(FULL), con: out([], 0) }, { main: main(4), q: q("[lunch?]", 8), con: out(A) }, [["q", q("[lunch?]", 8)], ["con", out(A)]]) ] },
      { title: "the preview empties the inbox", say: "lunch? comes out the same way. Then hasNext is false, and nothing is left unread.", frames: [
        ...call(N2, { main: main(3), q: q("[lunch?]"), con: out(A, 0) }, { main: main(4), q: q("[]", 8), con: out(B) }, [["q", q("[]", 8)], ["con", out(B)]]),
        ...call(H3, { main: main(3), q: q("[]"), con: out(B, 0) }, { main: main(3), q: q("[]", 4), con: out(B, 0) }, [["q", q("[]", 4)]]),
        { s: { n: { main: main(6), q: q("[]"), con: out(B, 0) } } },
        { call: Sz, hit: ["con", out(Z)] },
        { s: { n: { main: main(6), q: q("[]"), con: out(Z) }, wires: [Sz], punch: ["Previewing the inbox emptied it."] } } ] },
      { title: "an iterator of its own", say: "A fixed Inbox hands out an iterator over a read-only view of its list. The same loop leaves 2 unread.", frames: [
        { s: { n: { main: main(3), wq: wq({ enter: true }), con: out([], 0) } } },
        { call: Iw, hit: [["wq", wq({ code: at(VIEW, 2) })], ["con", out(FIXED, 3)]] },
        { s: { n: { main: main(6), wq: wq(), con: out(FIXED, 3) }, wires: [Iw],
               punch: ["Inbox's next and Iterator's next share a name and a type, not a specification.", "javac checks that for gets an Iterable. We read each iterator for whether a walk changes what it walks."] } } ] },
    ],
  };
}

export const W10Scenes = SCENES;
declare global { var W10Scenes: Record<string, Scene> }
globalThis.W10Scenes = W10Scenes;
