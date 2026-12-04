/* CSE 331 week 10: Lectures 23 and 24's animated scenes (window.W10Scenes), one per idea page, drawn by core/anim.ts.
   Lecture 23's follow the slides: deploying (CI/CD, where an app runs, the gap, blue/green, rollback), operating (a
   silent failure, monitoring, scaling, statelessness) and maintaining (a bug from the field, a slow post). Lecture 24's
   take its three behavioral patterns one idea at a time: the observer (why a decorator can't, the list, what javac
   can't see), the visitor (a chain, overloading, two dispatches, the trade, what javac can't see), the iterator. */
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
   Objects are boxes: a dark box is code, a light one an object's fields. Tags under a box name the variables that hold
   it. A wire is a method call, its reply the value returned ("done" for void). The console shows what is printed. */
const con = (route: string, lines: string[], fresh = 0, rows = lines.length): Look => ({
  name: "Console", route,
  files: [...lines.map((l, i) => (i >= lines.length - fresh ? "+|" : "") + l), ...Array(Math.max(0, rows - lines.length)).fill("^|")].join("\n"),
});
/** src with lines ns marked as the ones running now (in place of any mark they had) */
const at = (src: string, ...ns: number[]) => ns.reduce((t, n) => mark(t, n, "*|"), src);
const held = (...names: string[]): Tag[] => names.map((n) => ["same", n]);

/* A decorator is wrapped on later: code that already holds the queue never reaches it. */
{
  const RW = 'HelpQueue queue = new ScreenQueue(new ListQueue());\nHelpQueue door = queue;\n// The pager is turned on after the door got its queue.\nqueue = new PagerQueue(queue);\ndoor.join("ada");\ndoor.join("bob");\nqueue.next();';
  const main = (...ns: number[]): Look => ({ name: "Rewrapped", route: "main", code: at(RW, ...ns) });
  const scr = (list: string, tags: Tag[]): Look => ({ name: "ScreenQueue", route: "", files: `inner: ${list}`, tags });
  const pg = (front: string, tags: Tag[], more: Partial<Look> = {}): Look => ({ name: "PagerQueue", route: "", files: `inner: the ScreenQueue\nfront: ${front}`, tags, ...more });
  const out = (lines: string[], fresh = 1) => con("java Rewrapped", lines, fresh, 4);
  const Wa = w("main", "scr", "ok", 'join("ada")', "done"), Wb = w("main", "scr", "ok", 'join("bob")', "done");
  const Wn = w("main", "pg", "ok", "next()", '"ada"'), Wi = w("pg", "scr", "ok", "inner.next()", '"ada"');
  const L1 = ["screen: [ada]"], L2 = [...L1, "screen: [ada, bob]"], L3 = [...L2, "screen: [bob]"], L4 = [...L3, "pager: bob, you're next"];
  const PG = pg("null", held("queue")), SCR = (list: string) => scr(list, held("door"));
  SCENES.rewrap = {
    // door's calls go straight down to the ScreenQueue, queue's to the PagerQueue, and the PagerQueue's across to it
    layout: { cols: "minmax(0, 1fr) minmax(0, .8fr) minmax(0, 1fr)", colGap: "120px", rowGap: "3.2rem", at: { main: [1, 1, 2], con: [3, 1], pg: [1, 2], scr: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], pg: [2, 2], scr: [1, 3], con: [2, 3] } },
    steps: [
      { title: "two names, one queue", say: "queue and door both hold one ScreenQueue. It wraps a ListQueue and prints the screen after each change.", frames: [
        { s: { n: { main: main(0, 1), scr: scr("[]", held("door", "queue")), con: out([], 0) } } } ] },
      { title: "the pager is turned on", say: "A new PagerQueue wraps the ScreenQueue, and queue now holds it. door still holds the ScreenQueue.", frames: [
        { s: { n: { main: main(2, 3), scr: SCR("[]"), pg: { ...PG, enter: true, tags: [["new", "queue"]] }, con: out([], 0) } } } ] },
      { title: "ada joins at the door", say: "door.join reaches the ScreenQueue, which prints the screen. Nothing calls the PagerQueue.", frames: [
        { s: { n: { main: main(4), scr: SCR("[]"), pg: PG, con: out([], 0) } } },
        { call: Wa, hit: [["scr", SCR("[ada]")], ["con", out(L1)]] },
        { s: { n: { main: main(4), scr: SCR("[ada]"), pg: { ...PG, tags: [...held("queue"), ["warn", "not told"]] }, con: out(L1) }, wires: [Wa] } } ] },
      { title: "bob joins", say: "The same for bob. Ada has been at the front since she joined, and nobody has paged her.", frames: [
        { s: { n: { main: main(5), scr: SCR("[ada]"), pg: PG, con: out(L1, 0) } } },
        { call: Wb, hit: [["scr", SCR("[ada, bob]")], ["con", out(L2)]] },
        { s: { n: { main: main(5), scr: SCR("[ada, bob]"), pg: { ...PG, tags: [...held("queue"), ["warn", "not told"]] }, con: out(L2) }, wires: [Wb] } } ] },
      { title: "the TA calls next", say: "queue.next() goes through the PagerQueue, which pages the new front: bob.", frames: [
        { s: { n: { main: main(6), scr: SCR("[ada, bob]"), pg: PG, con: out(L2, 0) } } },
        { req: Wn },
        { req: Wi, hit: [["scr", SCR("[bob]")], ["con", out(L3)]] },
        { res: Wi, hit: [["pg", pg("bob", held("queue"))], ["con", out(L4)]] },
        { res: Wn },
        { s: { n: { main: main(6), scr: SCR("[bob]"), pg: pg("bob", held("queue")), con: out(L4) }, wires: [Wn, Wi],
               punch: ["Ada was never paged.", "door still holds the ScreenQueue. Code that already holds the queue never sees a wrapper added later."] } } ] },
    ],
  };
}

/* The observer: the subject keeps a list, and tells each observer after every change. */
{
  const HOUR = 'ObservedQueue queue = new ObservedQueue(new ListQueue());\nqueue.register(new Screen());\nHelpQueue door = queue;\n// The pager is registered after the door got its queue.\nqueue.register(new Pager());\ndoor.join("ada");\ndoor.join("bob");\nqueue.next();';
  const OQ = "public void join(String netid) {\n    inner.join(netid);\n    tell();\n}\n\nprivate void tell() {\n    for (QueueObserver o : observers) {\n        o.changed(this);\n    }\n}";
  const main = (...ns: number[]): Look => ({ name: "Hour", route: "main", code: at(HOUR, ...ns) });
  const oq = (list: string, mark: number[] = [], more: Partial<Look> = {}): Look => ({ name: "ObservedQueue", route: "", code: at(OQ, ...mark), tags: [...held("door", "queue"), ["ok", `observers: ${list}`]], ...more });
  const screen: Look = { name: "Screen", route: "a QueueObserver", files: "prints who is waiting" };
  const pager: Look = { name: "Pager", route: "a QueueObserver", files: "pages the new front" };
  const out = (lines: string[], fresh = 1) => con("java Hour", lines, fresh, 5);
  const Wr = w("main", "oq", "ok", "register(pager)", "done"), Wj = w("main", "oq", "ok", 'join("ada")', "done");
  const Ws = w("oq", "scr", "ok", "changed(this)", "done", { qn: "changed" }), Wp = w("oq", "pg", "ok", "changed(this)", "done", { qn: "changed" });
  const ONE = "[Screen]", TWO = "[Screen, Pager]";
  const L1 = ["screen: [ada]"], L2 = [...L1, "pager: ada, you're next"], ALL = [...L2, "screen: [ada, bob]", "screen: [bob]", "pager: bob, you're next"];
  const row = (text: string, a: Tag, b: Tag): Row => ({ text, cur: false, cells: [a, b] });
  const ROWS = [row('door.join("ada")', ["bad", "screen only"], ["ok", "screen, pager"]), row('door.join("bob")', ["same", "screen only"], ["same", "screen only"]), row("queue.next()", ["ok", "screen, pager"], ["ok", "screen, pager"])];
  SCENES.observer = {
    layout: { cols: "minmax(0, 1.5fr) minmax(0, .7fr)", colGap: "150px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], oq: [1, 2, 1, 2], scr: [2, 2], pg: [2, 3] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], oq: [1, 2, 2], scr: [1, 3], pg: [2, 3], con: [1, 4, 2] } },
    head: ["decorator", "observer"], cw: "8rem",
    steps: [
      { title: "the subject keeps a list", say: "ObservedQueue wraps a ListQueue and keeps a list of observers, now just the Screen. door and queue hold this one object.", frames: [
        { s: { n: { main: main(0, 1, 2), oq: oq(ONE), scr: screen, con: out([], 0) } } } ] },
      { title: "register the pager, later", say: "The pager is registered after the door got its queue. It goes on the list of the object door holds too.", frames: [
        { s: { n: { main: main(3, 4), oq: oq(ONE), scr: screen, con: out([], 0) } } },
        { call: Wr, hit: [["oq", oq(TWO)], ["pg", { ...pager, enter: true }]] },
        { s: { n: { main: main(3, 4), oq: oq(TWO), scr: screen, pg: pager, con: out([], 0) }, wires: [Wr] } } ] },
      { title: "ada joins at the door", say: "join changes the queue, then tells every observer on the list. The pager hears of ada, though door never changed.", frames: [
        { s: { n: { main: main(5), oq: oq(TWO), scr: screen, pg: pager, con: out([], 0) } } },
        { req: Wj, hit: ["oq", oq(TWO, [1, 2])] },
        { call: Ws, hit: [["oq", oq(TWO, [7])], ["con", out(L1)]] },
        { call: Wp, hit: ["con", out(L2)] },
        { res: Wj },
        { s: { n: { main: main(5), oq: oq(TWO), scr: screen, pg: pager, con: out(L2, 2) }, wires: [Wj, Ws, Wp] } } ] },
      { title: "the decorator and the observer", say: "The whole run, beside Rewrapped's. Only ada's join differs: the observer reached the pager through door.", frames: [
        { s: { n: { main: main(6, 7), oq: oq(TWO), scr: screen, pg: pager, con: out(ALL, 3) }, ledger: ROWS.slice(0, 1) } },
        { s: { n: { main: main(6, 7), oq: oq(TWO), scr: screen, pg: pager, con: out(ALL, 3) }, ledger: ROWS,
               punch: ["Register any time: every holder of the subject reaches the new observer.", "ObservedQueue names no Screen or Pager. The cost: what follows a change is set by register calls, anywhere in the program."] } } ] },
    ],
  };
}

/* javac can't check when the subject tells: a copy that tells first compiles, and the screen falls a step behind. */
{
  const BAD = "public void join(String netid) {\n~|    tell();\n~|    inner.join(netid);\n}";
  const main = (n: number): Look => ({ name: "Hour", route: "main", code: at('door.join("ada");\ndoor.join("bob");', n) });
  const oq = (list: string, mark: number[] = [], more: Tag[] = []): Look => ({ name: "ObservedQueue", route: "a copy", code: at(BAD, ...mark), tags: [["same", `waiting: ${list}`], ...more] });
  const screen: Look = { name: "Screen", route: "a QueueObserver", files: "prints who is waiting" };
  const out = (lines: string[], fresh = 1) => con("the screen's lines", lines, fresh, 2);
  const Wa = w("main", "oq", "ok", 'join("ada")', "done"), Wb = w("main", "oq", "ok", 'join("bob")', "done");
  const Sa = w("oq", "scr", "ok", "changed(this)", "done"), Sb = w("oq", "scr", "ok", "changed(this)", "done");
  const javacOk: Tag = ["ok", "javac: compiles"];
  SCENES.tellfirst = {
    layout: { cols: "minmax(0, 1.2fr) minmax(0, .9fr)", colGap: "150px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], oq: [1, 2], scr: [2, 2] } },
    phone: { cols: "1fr 1fr", at: { main: [1, 1, 2], oq: [1, 2, 2], scr: [1, 3], con: [2, 3] } },
    steps: [
      { title: "a copy tells first", say: "A copy of ObservedQueue calls tell() before inner.join. javac accepts it: every observer is still a QueueObserver.", frames: [
        { s: { n: { main: main(-1), oq: oq("[]", [], [javacOk]), scr: screen, con: out([], 0) } } } ] },
      { title: "ada joins", say: "The screen is told before the change, so it shows the queue as it was: nobody waiting.", frames: [
        { s: { n: { main: main(0), oq: oq("[]"), scr: screen, con: out([], 0) } } },
        { req: Wa, hit: ["oq", oq("[]", [1])] },
        { call: Sa, hit: ["con", out(["screen: []"])] },
        { res: Wa, hit: ["oq", oq("[ada]", [2])] },
        { s: { n: { main: main(0), oq: oq("[ada]"), scr: screen, con: out(["screen: []"]) }, wires: [Wa, Sa] } } ] },
      { title: "bob joins", say: "When bob joins, the screen shows only ada. It is one change behind, every time.", frames: [
        { s: { n: { main: main(1), oq: oq("[ada]"), scr: screen, con: out(["screen: []"], 0) } } },
        { req: Wb, hit: ["oq", oq("[ada]", [1])] },
        { call: Sb, hit: ["con", out(["screen: []", "screen: [ada]"])] },
        { res: Wb, hit: ["oq", oq("[ada, bob]", [2])] },
        { s: { n: { main: main(1), oq: oq("[ada, bob]"), scr: screen, con: out(["screen: []", "screen: [ada]"]) }, wires: [Wb, Sb],
               punch: ["javac checks that each observer is a QueueObserver, not when the subject tells.", "\"Called after each change\" is a comment. We read every method that changes the subject, and each observer."] } } ] },
    ],
  };
}

/* An expression is a tree; one job written as an instanceof chain misses a new kind until it runs. */
const TREE = 'Expr e = new Add(new Mul(new Num(2), new Var("x")),\n    new Num(1));';
{
  const CHAIN = 'static String show(Expr e) {\n    if (e instanceof Num n) {\n        return String.valueOf(n.value);\n    } else if (e instanceof Var v) {\n        return v.name;\n    } else if (e instanceof Add a) {\n        return "(" + show(a.left) + " + " + show(a.right) + ")";\n    } else if (e instanceof Mul m) {\n        return "(" + show(m.left) + " * " + show(m.right) + ")";\n    }\n    throw new IllegalArgumentException("not a kind we know");\n}';
  const PRINT = "System.out.println(Chain.show(e));";
  const SUB = 'Expr e = new Sub(new Var("x"), new Num(1));';
  const main = (src: string, tags: Tag[] = [], more: Partial<Look> = {}): Look => ({ name: "main", route: "", code: src, tags, ...more });
  const chain = (src = CHAIN): Look => ({ name: "Chain", route: "show: one job", code: src });
  const out = (lines: string[], fresh = 1) => con("", lines, fresh, 4);
  const Wt = w("main", "ch", "ok", "show(e)", '"((2 * x) + 1)"'), Wx = w("main", "ch", "bad", "show(e)", "throws");
  const THROWN = ['Exception in thread "main"', "  IllegalArgumentException:", "  not a kind we know", "  at Chain.show(Chain.java:13)"];
  const tree = `${TREE}\n${PRINT}`, sub = `~|${SUB}\n^|\n${PRINT}`;
  SCENES.chain = {
    layout: { cols: "minmax(0, 1.25fr) minmax(0, .9fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], ch: [1, 2, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], ch: [1, 2], con: [1, 3] } },
    steps: [
      { title: "an expression is a tree", say: "javac keeps 2 * x + 1 as a tree, with + at the root. Its nodes come in four kinds: Num, Var, Add, Mul.", frames: [
        { s: { n: { main: main(at(tree, 0, 1)), ch: chain(), con: out([], 0) } } } ] },
      { title: "one job: a case for each kind", say: "Chain's show asks each node its class with instanceof, and calls itself on the children.", frames: [
        { s: { n: { main: main(at(tree, 2)), ch: chain(), con: out([], 0) } } },
        { call: Wt, hit: [["ch", chain(at(CHAIN, 5, 6))], ["con", out(["((2 * x) + 1)"])]] },
        { s: { n: { main: main(at(tree, 2)), ch: chain(), con: out(["((2 * x) + 1)"]) }, wires: [Wt] } } ] },
      { title: "a fifth kind: Sub", say: "The course adds Sub, for subtraction. javac accepts Chain unchanged.", frames: [
        { s: { n: { main: main(sub, [["ok", "javac: compiles"]]), ch: chain(), con: out([], 0) } } } ] },
      { title: "Sub matches no case", say: "A Sub is none of the four kinds, so show falls through to its throw.", frames: [
        { s: { n: { main: main(sub), ch: chain(), con: out([], 0) } } },
        { call: Wx, hit: [["ch", chain(CHAIN.replace("    throw", "!|    throw"))], ["con", out(THROWN, 4)]] },
        { s: { n: { main: main(sub, [], { bad: true }), ch: chain(CHAIN.replace("    throw", "!|    throw")), con: out(THROWN, 4) }, wires: [Wx],
               punch: ["javac never said Chain needed a case for Sub.", "A compiler has many jobs like show. A new kind means finding each one, by searching."] } } ] },
    ],
  };
}

/* Overloading can't choose the case: javac picks an overload from the declared type. */
{
  const OV = 'static String show(Num n) {\n    return String.valueOf(n.value);\n}\nstatic String show(Var v) {\n    return v.name;\n}\nstatic String show(Add a) {\n    return "(" + show(a.left) + " + " + show(a.right) + ")";\n}\nstatic String show(Mul m) {\n    return "(" + show(m.left) + " * " + show(m.right) + ")";\n}';
  const ov = (src = OV): Look => ({ name: "Overload", route: "one show per kind", code: src });
  const CANDS = ["show(Num)", "show(Var)", "show(Add)", "show(Mul)"];
  const jv = (checked: boolean): Look => ({ name: "javac", route: "show(a.left): a.left is an Expr", files: CANDS.map((c) => (checked ? "?|" : "") + `${c}  ${checked ? `an Expr isn't a ${c.slice(5, 8)}` : ""}`).join("\n") });
  const Wq = w("ov", "jv", "bad", "show(Expr)?", "no suitable method");
  const bad = OV.replace('    return "(" + show(a.left) + " + "', '!|    return "(" + show(a.left) + " + "');
  const row = (text: string, a: Tag, b: Tag): Row => ({ text, cur: false, cells: [a, b] });
  SCENES.overload = {
    layout: { cols: "minmax(0, 1fr)", rowGap: "3.2rem", at: { ov: [1, 1], jv: [1, 2] } },
    phone: { cols: "1fr", at: { ov: [1, 1], jv: [1, 2] } },
    head: ["chosen", "by"], cw: "10rem",
    steps: [
      { title: "one show per kind", say: "Overload has a show for each kind of node, so nothing asks a node its class.", frames: [
        { s: { n: { ov: ov(), jv: jv(false) } } } ] },
      { title: "javac must pick a show for a.left", say: "javac picks an overload as it compiles, from the declared type. a.left is declared an Expr, and no show takes an Expr.", frames: [
        { s: { n: { ov: ov(bad), jv: jv(false) } } },
        { call: Wq, hit: ["jv", jv(true)] },
        { s: { n: { ov: ov(bad), jv: jv(true) }, wires: [Wq] } } ] },
      { title: "only the object before the dot", say: "The choice we need depends on the node's class, known only as it runs. Java makes that choice for one object: the one before the dot.", frames: [
        { s: { n: { ov: ov(bad), jv: jv(true) }, ledger: [row("show(a.left)", ["warn", "as javac compiles"], ["bad", "declared type: Expr"])] } },
        { s: { n: { ov: ov(bad), jv: jv(true) }, ledger: [row("show(a.left)", ["warn", "as javac compiles"], ["bad", "declared type: Expr"]), row("a.left.accept(v)", ["ok", "as it runs"], ["ok", "its class: Mul"])],
               punch: ["An overload is chosen at compile time, by declared type.", "Only the object before the dot is chosen as the program runs, by its class."] } } ] },
    ],
  };
}

/* The visitor: put the node before the dot. Two dispatches find the method for this kind and this job. */
{
  const main = (more: Partial<Look> = {}): Look => ({ name: "Tree", route: "main, e is the Add", code: "*|System.out.println(e.accept(new Show()));", ...more });
  const node = (kind: string, lit = false, tags: Tag[] = []): Look => ({ name: kind, route: "accept", code: `${lit ? "*|" : ""}return v.visit${kind}(this);`, tags });
  const visit = (kind: string, a: string, op: string, lit = false, tags: Tag[] = []): Look => ({
    name: "Show", route: `visit${kind}`, code: `${lit ? "*|" : ""}return "(" + ${a}.left.accept(this) + " ${op} "\n${lit ? "*|" : ""}    + ${a}.right.accept(this) + ")";`, tags });
  const out = (lines: string[], fresh = 1) => con("java Tree", lines, fresh, 1);
  const W1 = w("main", "add", "ok", "accept(show)", '"((2 * x) + 1)"'), W2 = w("add", "sva", "ok", "visitAdd(this)", '"((2 * x) + 1)"');
  const W3 = w("sva", "mul", "ok", "a.left.accept(this)", '"(2 * x)"', { qn: "accept(this)" }), W4 = w("mul", "svm", "ok", "visitMul(this)", '"(2 * x)"');
  const kids: Tag = ["same", 'm.left, m.right: "2", "x"'], right: Tag = ["same", 'a.right: "1"'];
  const base = { main: main(), add: node("Add"), sva: visit("Add", "a", "+"), con: out([], 0) };
  SCENES.dispatch = {
    layout: { cols: "minmax(0, 1fr) minmax(0, .55fr)", colGap: "60px", rowGap: "3rem", at: { main: [1, 1], con: [2, 1], add: [1, 2], sva: [1, 3], mul: [1, 4], svm: [1, 5] } },
    phone: { cols: "1fr", at: { main: [1, 1], add: [1, 2], sva: [1, 3], mul: [1, 4], svm: [1, 5], con: [1, 6] } },
    steps: [
      { title: "dispatch 1: on the node", say: "A job is a visitor, with a method per kind. e is an Add, so e.accept runs Add's accept.", frames: [
        { s: { n: { ...base } } },
        { req: W1, hit: ["add", node("Add", true)] } ] },
      { title: "dispatch 2: on the visitor", say: "Add's accept calls v.visitAdd(this). v is a Show, so Show's visitAdd runs: this kind, this job.", frames: [
        { s: { n: { ...base, add: node("Add", true) }, sent: [W1] } },
        { req: W2, hit: ["sva", visit("Add", "a", "+", true)] } ] },
      { title: "the left child, the same two", say: "visitAdd asks a.left to accept this same Show. a.left is a Mul: Mul's accept, then Show's visitMul.", frames: [
        { s: { n: { ...base, add: node("Add", true), sva: visit("Add", "a", "+", true), mul: node("Mul"), svm: visit("Mul", "m", "*") }, sent: [W1, W2] } },
        { req: W3, hit: ["mul", node("Mul", true)] },
        { req: W4, hit: ["svm", visit("Mul", "m", "*", true, [kids])] },
        { res: W4 },
        { res: W3 } ] },
      { title: "back up the tree", say: "a.right, a Num, gives \"1\" the same way. Each method returns its string to the one that called it.", frames: [
        { s: { n: { ...base, add: node("Add", true), sva: visit("Add", "a", "+", true, [right]), mul: node("Mul"), svm: visit("Mul", "m", "*", false, [kids]) }, sent: [W1, W2], wires: [W3, W4] } },
        { res: W2 },
        { res: W1, hit: ["con", out(["((2 * x) + 1)"])] },
        { s: { n: { ...base, add: node("Add"), sva: visit("Add", "a", "+", false, [right]), mul: node("Mul"), svm: visit("Mul", "m", "*", false, [kids]), con: out(["((2 * x) + 1)"]) }, wires: [W1, W2, W3, W4],
               punch: ["Two dispatches find the method: one on the node, one on the visitor.", "Each picks by the class of the object before the dot, as the program runs."] } } ] },
    ],
  };
}

/* A new kind against a new job: what each design costs, and what javac finds. */
{
  const EV = "public interface ExprVisitor<R> {\n    R visitNum(Num n);\n    R visitVar(Var v);\n    R visitAdd(Add a);\n    R visitMul(Mul m);\n    R visitSub(Sub s);\n}";
  const ev = (typed: boolean): Look => ({ name: "ExprVisitor", route: "", code: EV.replace("    R visitSub", typed ? "+|    R visitSub" : "^|    R visitSub") });
  const ERRS = "$ javac *.java\nEval.java:4: error: Eval is not abstract and does not override abstract method visitSub(Sub) in ExprVisitor\nShow.java:2: error: Show is not abstract and does not override abstract method visitSub(Sub) in ExprVisitor\n2 errors";
  const jv = (shown: boolean): Look => ({ name: "Terminal", route: "", files: shown ? ERRS.split("\n").map((l, i) => (i === 1 || i === 2 ? "!|" : "") + l).join("\n") : ERRS.split("\n").map((l) => "^|" + l).join("\n") });
  const R = (text: string, a: Tag, b: Tag): Row => ({ text, cur: false, cells: [a, b] });
  const ROWS = [
    R("instanceof chains", ["ok", "one new method"], ["bad", "throws as it runs"]),
    R("show in each node", ["warn", "edits every node"], ["ok", "javac makes Sub write each"]),
    R("visitor", ["ok", "one new class"], ["warn", "javac names each visitor"]),
  ];
  const cur = (rows: Row[]) => rows.map((r, i) => ({ ...r, cur: i === rows.length - 1 }));
  SCENES.newkind = {
    layout: { cols: "minmax(0, 1fr)", at: { ev: [1, 1], jv: [1, 2] } },
    phone: { cols: "1fr", at: { ev: [1, 1], jv: [1, 2] } },
    head: ["a new job", "a new kind (Sub)"], cw: "11.5rem",
    steps: [
      { title: "Sub, with a visitor", say: "Add visitSub to ExprVisitor, and javac names every visitor that lacks it, by name.", frames: [
        { s: { n: { ev: ev(true), jv: jv(false) } }, type: "ev" },
        { s: { n: { ev: ev(true), jv: jv(true) } } } ] },
      { title: "the other two designs", say: "Chain's instanceof chains, and the plainest design: a show method declared in Expr, written in each node class.", frames: [
        { s: { n: { ev: ev(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 1)) } },
        { s: { n: { ev: ev(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 2)) } } ] },
      { title: "the visitor's trade", say: "A visitor makes a new job one class, and no node changes. A new kind changes every visitor, and javac lists them.", frames: [
        { s: { n: { ev: ev(true), jv: jv(true) }, ledger: cur(ROWS.slice(0, 2)) } },
        { s: { n: { ev: ev(true), jv: jv(true) }, ledger: cur(ROWS) } },
        { s: { n: { ev: ev(true), jv: jv(true) }, ledger: cur(ROWS),
               punch: ["A visitor suits many jobs on kinds that rarely change.", "A new job is one class. A new kind changes every visitor, and javac names each one."] } } ] },
    ],
  };
}

/* What javac leaves to us in a visitor: it checks the methods exist, not that each visits every child. */
{
  const RUN = `${TREE}\nSystem.out.println(e.accept(new Show()));\nSystem.out.println(e.accept(new Eval(Map.of("x", 5))));`;
  const main = (src: string, more: Partial<Look> = {}): Look => ({ name: "Tree", route: "main", code: src, ...more });
  const BAD = 'public String visitAdd(Add a) {\n    return "(" + a.left.accept(this) + " + "\n~|        + a.left.accept(this) + ")";\n}';
  const sva = (tags: Tag[] = []): Look => ({ name: "Show", route: "a copy's visitAdd", code: BAD, tags });
  const out = (lines: string[], fresh = 1) => con("java Tree", lines, fresh, 2);
  const W = w("main", "sva", "bad", "e.accept(new Show())", '"((2 * x) + (2 * x))"', { qn: "accept(show)" });
  SCENES.skipchild = {
    layout: { cols: "minmax(0, 1.4fr) minmax(0, .8fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], sva: [1, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], sva: [1, 2], con: [1, 3] } },
    steps: [
      { title: "a visitAdd that skips a child", say: "A copy of Show's visitAdd writes a.left twice and never a.right. javac accepts it.", frames: [
        { s: { n: { main: main(RUN), sva: sva([["ok", "javac: compiles"]]), con: out([], 0) } } } ] },
      { title: "run it", say: "Show prints 2 * x where the 1 should be. Eval, a different visitor, still finds 11.", frames: [
        { s: { n: { main: main(at(RUN, 2)), sva: sva(), con: out([], 0) } } },
        { call: W, hit: ["con", out(["((2 * x) + (2 * x))"])] },
        { s: { n: { main: main(at(RUN, 3)), sva: sva(), con: out(["((2 * x) + (2 * x))", "11"], 1) }, wires: [W],
               punch: ["javac checks that every visitor has each visit method, not that it visits every child.", "So we read each visitor, one method for each kind."] } } ] },
    ],
  };
}

/* The iterator: for walks any Iterable. A queue that is its own iterator empties itself as it is walked. */
{
  const LOOK = 'SelfQueue queue = new SelfQueue();\nqueue.join("ada");\nqueue.join("bob");\nfor (String netid : queue) {\n    System.out.println("waiting: " + netid);\n}\nSystem.out.println(queue.size() + " waiting");';
  const SELF = "public Iterator<String> iterator() {\n    return this;\n}\npublic boolean hasNext() {\n    return !queue.isEmpty();\n}\npublic String next() {\n    return queue.remove(0);\n}";
  const WALK = "public Iterator<String> iterator() {\n    // Read-only, so no client can change the queue through it.\n    return Collections.unmodifiableList(queue).iterator();\n}";
  const main = (...ns: number[]): Look => ({ name: "Look", route: "main", code: at(LOOK, ...ns) });
  const walkMain = (...ns: number[]): Look => ({ name: "Walk", route: "main", code: at(LOOK.replace("SelfQueue queue = new SelfQueue();", "WalkQueue queue = new WalkQueue();"), ...ns) });
  const sq = (list: string, ...ns: number[]): Look => ({ name: "SelfQueue", route: "its own iterator", code: at(SELF, ...ns), tags: [["same", `queue: ${list}`]] });
  const wq = (more: Partial<Look> = {}): Look => ({ name: "WalkQueue", route: "an iterator of its own", code: WALK, tags: [["same", "queue: [ada, bob]"]], ...more });
  const out = (lines: string[], fresh = 1) => con("java Look", lines, fresh, 3);
  const C = (q: string, r: string, look = "ok") => w("main", "q", look, q, r);
  const It = C("iterator()", "this"), H1 = C("hasNext()", "true"), N1 = C("next()", '"ada"'), N2 = C("next()", '"bob"'), H3 = C("hasNext()", "false"), Sz = C("size()", "0", "bad");
  const Iw = w("main", "wq", "ok", "iterator()", "an Iterator");
  const A = ["waiting: ada"], B = [...A, "waiting: bob"], Z = [...B, "0 waiting"];
  const call = (W: typeof It, n: Record<string, Look>, after: Record<string, Look>, hit: Hit[] = []): Frame[] => [
    { s: { n } }, { call: W, hit }, { s: { n: after, wires: [W] } }];
  SCENES.selfwalk = {
    // WalkQueue takes SelfQueue's place in the same cell, so the row keeps the taller one's height
    layout: { cols: "minmax(0, 1.25fr) minmax(0, .85fr)", colGap: "80px", rowGap: "3.2rem", at: { main: [1, 1], con: [2, 1], q: [1, 2, 2], wq: [1, 2, 2] } },
    phone: { cols: "1fr", at: { main: [1, 1], q: [1, 2], wq: [1, 2], con: [1, 3] } },
    steps: [
      { title: "for asks for an iterator", say: "for walks any Iterable: it asks for an iterator, then calls hasNext and next. SelfQueue hands back itself.", frames:
        call(It, { main: main(3), q: sq("[ada, bob]"), con: out([], 0) }, { main: main(3), q: sq("[ada, bob]", 1), con: out([], 0) }, [["q", sq("[ada, bob]", 1)]]) },
      { title: "next() is the queue's next", say: "SelfQueue has one next: HelpQueue's, which removes the student at the front.", frames: [
        ...call(H1, { main: main(3), q: sq("[ada, bob]"), con: out([], 0) }, { main: main(3), q: sq("[ada, bob]", 4), con: out([], 0) }, [["q", sq("[ada, bob]", 4)]]),
        ...call(N1, { main: main(3), q: sq("[ada, bob]"), con: out([], 0) }, { main: main(4), q: sq("[bob]", 7), con: out(A) }, [["q", sq("[bob]", 7)], ["con", out(A)]]) ] },
      { title: "the walk empties the queue", say: "bob comes out the same way. Then hasNext is false, and the queue it walked is empty.", frames: [
        ...call(N2, { main: main(3), q: sq("[bob]"), con: out(A, 0) }, { main: main(4), q: sq("[]", 7), con: out(B) }, [["q", sq("[]", 7)], ["con", out(B)]]),
        ...call(H3, { main: main(3), q: sq("[]"), con: out(B, 0) }, { main: main(3), q: sq("[]", 4), con: out(B, 0) }, [["q", sq("[]", 4)]]),
        { s: { n: { main: main(6), q: sq("[]"), con: out(B, 0) } } },
        { call: Sz, hit: ["con", out(Z)] },
        { s: { n: { main: main(6), q: sq("[]"), con: out(Z) }, wires: [Sz], punch: ["Looking at the queue emptied it."] } } ] },
      { title: "an iterator of its own", say: "WalkQueue's iterator walks a read-only view of its list, so the walk leaves the queue as it was.", frames: [
        { s: { n: { main: walkMain(3), wq: wq({ enter: true }), con: { ...out([], 0), route: "java Walk" } } } },
        { call: Iw, hit: [["wq", wq({ code: at(WALK, 2) })], ["con", { ...out(["waiting: ada", "waiting: bob", "2 waiting"], 3), route: "java Walk" }]] },
        { s: { n: { main: walkMain(6), wq: wq(), con: { ...out(["waiting: ada", "waiting: bob", "2 waiting"], 3), route: "java Walk" } }, wires: [Iw],
               punch: ["HelpQueue's next and Iterator's next share a type, not a specification.", "javac checks that for gets an Iterable. We read each iterator, and each loop, for whether the walk changes the collection."] } } ] },
    ],
  };
}

export const W10Scenes = SCENES;
declare global { var W10Scenes: Record<string, Scene> }
globalThis.W10Scenes = W10Scenes;
