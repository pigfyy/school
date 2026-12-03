/* CSE 331 week 10: Lecture 23's animated scenes (window.W10Scenes), one per idea page, drawn by core/anim.ts. They follow
   the slides: deploying (CI/CD, where an app runs, the gap, blue/green, rollback), operating (a silent failure,
   monitoring, scaling, statelessness) and maintaining (a bug from the field, a slow post). */
import type { Look, Row, Scene, Step, Tag } from "../../core/anim.ts";

const { w, added } = window.Anim;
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

export const W10Scenes = SCENES;
declare global { var W10Scenes: Record<string, Scene> }
globalThis.W10Scenes = W10Scenes;
