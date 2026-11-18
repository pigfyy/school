// Ground truth for CSE 331 week 6 (site/cse331/w06/). Runs the course's code for real.
//   1. The files under checks/cse331/w06/ are the notes' listings: every range the lecture prints is in the notes, line
//      for line (Lecture 15, Section 5, Lecture 16, Lecture 17; Lecture 14's products).
//   2. Lecture 15's JavaScript, run on a fake page and a fake server: every count and list the pages state.
//   3. Every Java file and changed copy (sim.ts VARIANTS) compiled and run: every printed line, every equals and
//      hashCode result, every "does javac accept it?" (each line compiled on its own), every compiler message quoted.
//   4. Every code stepper (sim.ts TRACES), step by step: the Java ones under the debugger (java/Tracer.java), the
//      JavaScript one with a hook before each line; the lines of each step and every value, comparison, print and
//      throw it states. Duration's stepper: main's lines in order, and the lines it lights inside equals and hashCode
//      traced on their own.
//   5. Every answer key against those runs; every key grades as correct, and every listed wrong answer shows its own
//      feedback; every item has a key and every key an item.
//   6. Names: a letter name (A, B, E, P, T) only where the same unit defines it, and one meaning all week. Refs: a unit
//      that says "line N" shows line N; a quick check or problem that names a method of the code shows it or says
//      what it does.
//   7. The code pages (#l15-code, #s5-code, #l16-code, #l17-code) are the files line for line. Every other listing on a
//      session's pages is a slice of its code page: excerpts ("..." for skips, each block dedented evenly), changed
//      copies (kept, removed and added rows match the copy in sim.ts, which some check runs), and steppers. Each unit
//      shows exactly the lines SHOWS lists, once.
// Usage: bun checks/cse331/w06/verify.ts   (java 21; uses javac, else `java -m jdk.compiler`)
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { W6Sim as W } from "../../../site/cse331/w06/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w06/keys.ts";
import type { Stepper, StepperStep } from "../../../site/cse331/w06/sim.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../../site/cse331/w06/index.html"), "utf8");
const MAT = join(here, "../../../materials/cse331");
const notesOf = (p: string) => readFileSync(join(MAT, p), "utf8").split("\n");
const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#10;/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ranges = (s: string) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b); });
const plain = (h: string) => ent(h.replace(/<\/span>/g, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ");

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 80) console.log(`MISMATCH [${group}]:`, msg); } };
// the changed copies some check ran for an answer a page states; section 7 requires one for every copy shown
const ranFor = new Map<string, string>();
const ran = (v: string, what: string) => { ranFor.set(v, what); return v; };

/* ---------------------------------------------------------------- the files */
const FILES: Record<string, string> = {
  page: "js/index.html", first: "js/first.js", app: "js/app.js", react: "js/Guestbook.jsx",
  Calculator: "java/s5/Calculator.java", CalcStack: "java/s5/CalcStack.java", ArrayUtils: "java/s5/ArrayUtils.java",
  Queues: "java/l16/plain/Queues.java", Duration: "java/l16/dur/Duration.java", NanoDuration: "java/l16/dur/NanoDuration.java",
  NanoComposed: "java/l16/composed/NanoDuration.java", CountedDuration: "java/l16/dur/CountedDuration.java", Same: "java/l16/same/Same.java",
  HelpQueue: "java/l16/eq/HelpQueue.java", LinkedQueue: "java/l16/eq/LinkedQueue.java", EqualQueues: "java/l16/eq/EqualQueues.java",
  Product: "java/l17/Product.java", ObjectQueue: "java/l17/ObjectQueue.java", GenericQueue: "java/l17/GenericQueue.java",
  Cheapest: "java/l17/Cheapest.java", Carts: "java/l17/Carts.java", ListCarts: "java/l17/ListCarts.java", ArrayCarts: "java/l17/ArrayCarts.java",
  Erasure: "java/l17/Erasure.java", Max: "java/l17/Max.java", Copy: "java/l17/Copy.java", EqualQueue: "java/l17/EqualQueue.java",
  Assignments: "java/l17/Assignments.java", Numbers: "java/l17/Numbers.java", Table: "java/l17/Table.java",
};
const SRC: Record<string, string[]> = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(join(here, p), "utf8").replace(/\n$/, "").split("\n")]));
const copyLines = (v: string) => W.applyVariant(SRC[W.VARIANTS[v].file], v).join("\n").split("\n");
const textOf = (key: string, v?: string | null) => (v && W.VARIANTS[v].file === key ? copyLines(v) : SRC[key]).join("\n") + "\n";

/* ---------------------------------------------------------------- 1. the files are the notes' listings */
// Each range is a block the notes print; its lines must be consecutive lines of the notes (indentation aside; the
// notes glue a line-number column or a file name to a block's first line).
const NOTES: Record<string, string[]> = {
  page: ["w06/text/lecture15-notes.txt", "1-16"], first: ["w06/text/lecture15-notes.txt", "8-39", "41-55"], app: ["w06/text/lecture15-notes.txt", "1-59"],
  react: ["w06/text/lecture15-notes.txt", "1-30"],
  Calculator: ["w06/text/section05-solution.txt", "4-12", "14-14", "17-39", "41-63", "64-68", "69-72", "74-86"],
  CalcStack: ["w06/text/section05-solution.txt", "15-24", "49-77"], ArrayUtils: ["w06/text/section05-solution.txt", "4-13", "14-29"],
  Queues: ["w06/text/lecture16-notes.txt", "21-43"], Duration: ["w06/text/lecture16-notes.txt", "4-30", "32-39", "41-44", "46-57"],
  NanoDuration: ["w06/text/lecture16-notes.txt", "1-45"], NanoComposed: ["w06/text/lecture16-notes.txt", "1-18", "26-50"],
  CountedDuration: ["w06/text/lecture16-notes.txt", "1-28"], Same: ["w06/text/lecture16-notes.txt", "5-9", "9-15", "17-26"],
  HelpQueue: ["w06/text/lecture16-notes.txt", "31-38"], LinkedQueue: ["w06/text/lecture16-notes.txt", "70-81"], EqualQueues: ["w06/text/lecture16-notes.txt", "23-50"],
  Product: ["w05/text/lecture14-notes.txt", "1-23", "25-45", "21-25"],
  ObjectQueue: ["w06/text/lecture17-notes.txt", "20-32", "34-57"], GenericQueue: ["w06/text/lecture17-notes.txt", "18-36", "39-93"],
  Cheapest: ["w06/text/lecture17-notes.txt", "17-32", "34-37", "38-38", "39-46"], Carts: ["w06/text/lecture17-notes.txt", "29-30", "32-35", "38-45", "47-53"],
  ListCarts: ["w06/text/lecture17-notes.txt", "20-31"], ArrayCarts: ["w06/text/lecture17-notes.txt", "15-26"], Erasure: ["w06/text/lecture17-notes.txt", "20-28"],
  Max: ["w06/text/lecture17-notes.txt", "23-36"], Copy: ["w06/text/lecture17-notes.txt", "28-28", "32-41"], EqualQueue: ["w06/text/lecture17-notes.txt", "17-29", "96-107"],
  Assignments: ["w06/text/lecture17-notes.txt", "19-23"], Numbers: ["w06/text/lecture17-notes.txt", "18-21"], Table: ["w06/text/lecture17-notes.txt", "20-23"],
};
{
  const cache: Record<string, string[]> = {};
  let blocks = 0;
  for (const [key, [file, ...rs]] of Object.entries(NOTES)) {
    const N = (cache[file] ||= notesOf(file).map((l) => l.trim()));
    for (const r of rs) {
      const L = ranges(r).map((n) => SRC[key][n - 1].trim());
      // skip leading blank lines of the file range; the first line may carry a glued prefix
      const at = N.findIndex((l: string, i: number) => l.endsWith(L[0]) && L.every((x, k) => (k === 0 ? N[i].endsWith(x) : N[i + k] === x)));
      blocks++;
      ok("notes", at >= 0, `${FILES[key]} lines ${r} are not a block of ${file}`);
    }
  }
  // Product's toString is ProductsFixed's: getPrice, not the field
  ok("notes", SRC.Product[23].trim() === 'return name + ": $" + getPrice();', "Product.toString calls getPrice, as ProductsFixed.java does");
  console.log(`notes: ${blocks} blocks of the course's files are the notes' listings, line for line`);
}

/* ---------------------------------------------------------------- 2. Lecture 15's JavaScript on a fake page */
const keyIs = (id: string, truth: unknown) => ok("keys", String(keys[id]?.answer).split("|")[0] === String(truth), `${id}: key ${keys[id]?.answer}, the run says ${truth}`);
/** An element of the fake page: what Lecture 15's code and the made-up programs use of one. */
type FakeEl = {
  tag: string; id: string | undefined; value: string; children: FakeEl[]; parent: FakeEl | null; _text: string; textContent: string;
  innerHTML: string; oninput?: () => unknown; onclick?: () => unknown;
  appendChild(c: FakeEl): FakeEl; removeChild(c: FakeEl): FakeEl; querySelectorAll(sel: string): FakeEl[];
};
function makePage(serverMessages: string[]) {
  const mk = (tag: string, id?: string): FakeEl => ({
    tag, id, value: "", children: [], parent: null, _text: "",
    get textContent() { return this._text; }, set textContent(t) { this._text = String(t); },
    set innerHTML(v: string) { if (v !== "") throw new Error("innerHTML set to text"); for (const c of this.children) c.parent = null; this.children = []; },
    appendChild(c) { this.children.push(c); c.parent = this; return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i < 0) throw new Error("not a child"); this.children.splice(i, 1); c.parent = null; return c; },
    querySelectorAll(sel) { if (sel !== "li") throw new Error(sel); return [...this.children]; }, // a fixed list, as the DOM's is
  });
  const els: Record<string, FakeEl> = {};
  const byId = (id: string) => (els[id] ||= mk(id === "messages" || id === "names" ? "ul" : "input", id));
  const server = [...serverMessages], requests: string[] = [];
  const document = { getElementById: byId, createElement: (t: string) => mk(t) };
  const fetch = async (url: string, opts: { method?: string; body?: URLSearchParams } = {}) => {
    requests.push(`${opts.method || "GET"} ${url}`);
    if (opts.method === "POST") server.push(`${opts.body!.get("name")}: ${opts.body!.get("message")}`);
    const sent = [...server];
    return { json: async () => sent };
  };
  return { document, fetch, byId, server, requests, list: (id = "messages") => byId(id).children.map((c) => c.textContent) };
}
/** A fake page and the server behind it. */
type Page = ReturnType<typeof makePage>;
/** What a run of a file leaves reachable: its messages variable (app.js's; first.js has none) and its show. */
type JsApi = { messages: string[]; show(): void };
const settle = () => new Promise((r) => setTimeout(r, 0));
async function runJs(text: string, page: Page) {
  const body = text + "\n;return { get messages() { return typeof messages === 'undefined' ? undefined : messages; }, set messages(v) { messages = v; }, show };";
  const api: JsApi = new Function("document", "fetch", "URLSearchParams", body)(page.document, page.fetch, URLSearchParams);
  await settle();
  return api;
}
const type = async (page: Page, text: string) => { const box = page.byId("only"); box.value = text; await box.oninput!(); await settle(); };
const postMsg = async (page: Page, name: string, message: string) => { page.byId("name").value = name; page.byId("message").value = message; await page.byId("post").onclick!(); await settle(); };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
// A walk's picture, read off the page: its steps' keys in order, and each column's lists (data-list) by the keys they
// show for (data-when; a list with none shows at every step). Column classes: wp-page, wp-app, wp-console.
function picture(pageId: string) {
  const h = pageOf(pageId), pic = h.slice(h.indexOf('<div class="where-pic">'), h.indexOf('<ol class="walk-steps">'));
  const steps = ["start", ...[...h.slice(h.indexOf('<ol class="walk-steps">')).matchAll(/<li data-on="([^"]+)"/g)].map((m) => m[1])];
  const cols = pic.split('<div class="wp-col').slice(1).map((c) => ({
    cls: /^([^"]*)"/.exec(c)![1].trim(),
    lists: [...c.matchAll(/<ul class="wp-list"(?: data-when="([^"]*)")? data-list="([^"]*)">/g)].map((m) => ({ when: m[1] ? m[1].split(" ") : null, list: m[2] ? ent(m[2]).split("|") : [] })),
    boxes: [...c.matchAll(/<span class="wp-input" data-when="([^"]*)">([^<]*)<\/span>/g)].map((m) => ({ when: m[1].split(" "), text: ent(m[2]) })),
  }));
  const col = (cls: string) => cols.find((c) => c.cls.split(" ").includes(cls))!;
  const at = (cls: string, key: string) => { const L = col(cls).lists.filter((l) => !l.when || l.when.includes(key)); ok("js", L.length === 1, `#${pageId}: ${cls} shows ${L.length} lists at ${key}`); return L[0]?.list; };
  const box = (key: string) => col("wp-page").boxes.find((b) => b.when.includes(key))?.text;
  return { steps, at, box };
}
{
  const FIRST = SRC.first.join("\n"), APP = SRC.app.join("\n");
  // the drawing and the variable: the walk's keystrokes, read off the page, on each version
  for (const [pageId, text] of [["l15-drawing", FIRST], ["l15-variable", APP]] as const) {
    const P = picture(pageId);
    const p = makePage(["ada: hello", "bob: hi"]);
    let api = await runJs(text, p);
    for (const key of P.steps) {
      if (key === "reload") { p.byId("only").value = ""; api = await runJs(text, p); }
      else if (key !== "start") { ok("js", P.box(key) !== undefined, `#${pageId}: the box at ${key}`); await type(p, P.box(key)!); }
      ok("js", same(P.at("wp-page", key), p.list()), `#${pageId} at ${key}: the picture shows ${P.at("wp-page", key)}; the run ${p.list()}`);
      if (pageId === "l15-variable") ok("js", same(P.at("wp-app", key), api.messages), `#${pageId} at ${key}: messages is ${api.messages}`);
    }
  }
  ok("js", /^\s*const messages = await response\.json\(\);/.test(SRC.first[22]) && /^\s*show\(messages\);/.test(SRC.first[23]), "first.js line 23: load's messages is a local, handed to show");
  // the console: push, then show
  {
    const P = picture("l15-invariant");
    const p = makePage(["ada: hello", "bob: hi"]), api = await runJs(APP, p);
    const term = ent(/<pre class="wp-term">([\s\S]*?)<\/pre>/.exec(pageOf("l15-invariant"))![1].replace(/<[^>]+>/g, ""));
    for (const key of P.steps) {
      if (key === "push") { const n = api.messages.push("eve: yo"); ok("js", term.includes(`> messages.push("eve: yo")\n${n}\n`), `the console prints ${n} for the push`); }
      if (key === "show") { const r = api.show(); ok("js", term.includes(`> show()\n${r}\n`), `the console prints ${r} for show()`); }
      ok("js", same(P.at("wp-app", key), api.messages) && same(P.at("wp-page", key), p.list()), `#l15-invariant at ${key}: messages ${api.messages}, the page ${p.list()}`);
    }
  }
  const run = async (text: string, msgs: string[], act: (p: Page, api: JsApi) => Promise<void>) => { const p = makePage(msgs); const api = await runJs(text, p); await act(p, api); return { p, api }; };
  // quick checks
  let r = await run(FIRST, ["ada: hi", "bob: yo", "ada: ok"], async (p) => { await type(p, "ada"); await type(p, ""); });
  keyIs("cse331-w6-l15-qc-three", r.p.list().length);
  r = await run(FIRST, ["ada: hello", "bob: hi"], async (p) => { await type(p, "ada"); await postMsg(p, "eve", "yo"); });
  keyIs("cse331-w6-l15-qc-post", same(r.p.list(), ["ada: hello", "bob: hi", "eve: yo"]) ? "all" : r.p.list().join());
  r = await run(APP, ["ada: hello", "bob: hi"], async (p) => { await type(p, "bob"); });
  keyIs("cse331-w6-l15-qc-length", r.api.messages.length);
  r = await run(APP, ["ada: hello", "bob: hi"], async (p) => { await type(p, "ada"); await postMsg(p, "eve", "yo"); });
  keyIs("cse331-w6-l15-qc-twice", same(r.p.list(), ["ada: hello"]) ? "ada" : r.p.list().join());
  r = await run(APP, ["ada: hello", "bob: hi"], async (_p, api) => { api.messages = []; });
  keyIs("cse331-w6-l15-qc-reset", r.p.list().length);
  { const messages = ["ada: hello", "bob: hi"], only = "ada"; const shown = messages.filter((message) => message.startsWith(only)); ok("js", shown.length === 1, "line 19 keeps ada's"); keyIs("cse331-w6-l15-qc-filter", messages.length); }
  ok("js", SRC.react[23].includes("onChange={(event) => setOnly(event.target.value)}") && SRC.react[16].includes("useEffect(() => { load(); }, [])"), "the component's line 24 sets only on a keystroke; line 17 runs load once");
  keyIs("cse331-w6-l15-qc-onchange", "setonly");
  ok("js", SRC.app[57] === 'document.getElementById("only").oninput = show;' && /const only = document\.getElementById\("only"\)\.value;/.test(SRC.app[18]), "app.js: a keystroke runs show (line 58), which reads the box (line 19)");
  ok("js", /fetch\("\/api\/messages", \{/.test(SRC.app[48]), "app.js line 49 is the POST's fetch: the empty-name check goes before it");
  keyIs("cse331-w6-l15-p-empty.where", "before");
  keyIs("cse331-w6-l15-p-server.requests", "ada".length);

  // the made-up programs: read off the page (pre[data-js]), run on a fake page
  const jsOf = (name: string) => [...html.matchAll(new RegExp(`<pre class="code[^"]*" data-not-lecture data-js="${name}">([\\s\\S]*?)</pre>`, "g"))].map((m) => ent(m[1])).join("\n\n");
  const card = (name: string, ret: string) => new Function(`${jsOf(name)}\nreturn ${ret};`)();
  ok("js", same(card("Pair", "[first, second]"), ["x", "y"]) && jsOf("Pair").includes('// first is "x", second is "y"'), "the pair card");
  ok("js", card("Arrow", "twice(4)") === 8 && jsOf("Arrow").includes("// twice(4) is 8"), "the arrow card");
  ok("js", same(card("Filter", "[big, nums]"), [[8, 5], [3, 8, 5]]) && jsOf("Filter").includes("// big is [8, 5]; nums is still [3, 8, 5]"), "the filter card");
  {
    const p = makePage([]);
    const N = new Function("document", `${jsOf("Names")}\nreturn { show, hideBob, get names() { return names; } };`)(p.document);
    N.show(); N.hideBob();
    keyIs("cse331-w6-l15-p-names.page", p.list("names").length);
    keyIs("cse331-w6-l15-p-names.kept", N.names.length);
    N.show();
    keyIs("cse331-w6-l15-p-names.again", p.list("names").length);
  }
  {
    const p = makePage([]);
    const C = new Function("document", `${jsOf("Counter")}\nreturn { show, add, reset };`)(p.document);
    const shows = () => p.byId("count").textContent.replace(/^count: /, "");
    C.show(); ok("js", shows() === "0", "the counter starts at count: 0");
    C.add(); C.add(); C.add(); C.reset();
    keyIs("cse331-w6-l15-p-counter.shown", shows());
    C.add();
    keyIs("cse331-w6-l15-p-counter.next", shows());
    ok("js", !/update\(/.test(/function reset\(\) \{[^}]*\}/.exec(jsOf("Counter"))![0]), "reset assigns count without update");
    keyIs("cse331-w6-l15-p-counter.who", "reset");
  }
  console.log(`js: Lecture 15's app.js and first.js run on a fake page for every walk and key; the made-up programs run too`);
}

/* ---------------------------------------------------------------- 3. Java: compile and run */
const work = mkdtempSync(join(tmpdir(), "cse331-w6-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
function javac(dir: string, files: string[], flags: string[] = []) {
  const f = [...flags, "-nowarn", "-d", dir];
  const [cmd, args] = hasJavac ? ["javac", [...f, ...files]] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...f, ...files]];
  return spawnSync(cmd, args, { encoding: "utf8", cwd: dir });
}
let dirs = 0;
// A directory with the given files (key or class name -> text), compiled. A key of FILES is written under its class's
// file name (NanoComposed -> NanoDuration.java).
function build(files: Record<string, string>, flags: string[] = []) {
  const dir = join(work, `b${dirs++}`);
  mkdirSync(dir);
  const names: string[] = [];
  for (const [k, text] of Object.entries(files)) {
    const name = FILES[k] ? basename(FILES[k]) : `${k}.java`;
    writeFileSync(join(dir, name), text);
    names.push(name);
  }
  const r = javac(dir, names, flags);
  return { dir, ok: r.status === 0, err: r.stderr };
}
const jrun = (dir: string, args: string[], input = "") => spawnSync("java", ["-cp", dir, ...args], { input, encoding: "utf8", maxBuffer: 1 << 26 });
const out = (b: ReturnType<typeof build>, cls: string, input = "") => (b.ok ? jrun(b.dir, [cls], input).stdout : `(compile failed: ${b.err})`);
const lines = (s: string) => s.replace(/\n$/, "").split("\n");
const with_ = (keysList: string[], over: Record<string, string> = {}): Record<string, string> => Object.fromEntries([...keysList.map((k: string) => [k, textOf(k)]), ...Object.entries(over)]);
/** What the Java runs found, by name: sections 4 and 5 check the pages and keys against them. */
type Results = {
  queues: string[]; fields: Record<string, string>; alias: boolean; declared: boolean; minKeeps: boolean; zeroKeeps: boolean;
  patch: Record<string, string>; composed: string[]; counted: Record<string, string>; same: Record<string, string>; setCalls: string[];
  equalQueues: string[]; lost: string; oneSided: Record<string, string>; ticket: boolean; lateLine: number; cheapest: string[];
  cheapName: boolean; equalQueue: Record<string, string>; equalQueueE: boolean; tableNull: boolean; objlist: boolean; store: boolean;
  printAll: { extends: boolean; exact: boolean; super: boolean };
};
const R = {} as Results; // results the keys and pages are checked against

// Lecture 16
const PLAIN = { HelpQueue: "java/l16/plain/HelpQueue.java", LinkedQueue: "java/l16/plain/LinkedQueue.java", FasterQueue: "java/l16/plain/FasterQueue.java" };
const plainFiles = Object.fromEntries(Object.entries(PLAIN).map(([c, p]) => [`P_${c}`, readFileSync(join(here, p), "utf8")]));
const plainBuild = (extra: Record<string, string>) => { const dir = join(work, `b${dirs++}`); mkdirSync(dir); for (const [c, p] of Object.entries(PLAIN)) copyFileSync(join(here, p), join(dir, `${c}.java`)); for (const [n, t] of Object.entries(extra)) writeFileSync(join(dir, `${n}.java`), t); const r = javac(dir, [...Object.keys(PLAIN), ...Object.keys(extra)].map((c) => `${c}.java`)); return { dir, ok: r.status === 0, err: r.stderr }; };
void plainFiles;
{
  const b = plainBuild({ Queues: textOf("Queues"), FieldsProbe: `import java.lang.reflect.*;
public class FieldsProbe {
    public static void main(String[] a) throws Exception {
        HelpQueue q1 = new FasterQueue(); q1.join("ada"); q1.join("bob"); q1.join("eve"); q1.next();
        for (String f : new String[] {"inbox", "outbox", "members"}) { Field x = FasterQueue.class.getDeclaredField(f); x.setAccessible(true); System.out.println(f + " " + x.get(q1)); }
        HelpQueue q3 = q1; System.out.println("alias " + (q1 == q3));
        HelpQueue q2 = new LinkedQueue(); q2.join("bob"); q2.join("eve");
        Field front = LinkedQueue.class.getDeclaredField("front"); front.setAccessible(true);
        Object node = front.get(q2); StringBuilder chain = new StringBuilder();
        while (node != null) { Field id = node.getClass().getDeclaredField("netid"); id.setAccessible(true); chain.append(chain.length() > 0 ? "," : "").append(id.get(node)); Field nx = node.getClass().getDeclaredField("next"); nx.setAccessible(true); node = nx.get(node); }
        System.out.println("chain " + chain);
    }
}` });
  ok("java", b.ok, `Queues: ${b.err}`);
  R.queues = lines(out(b, "Queues"));
  const f: Record<string, string> = Object.fromEntries(lines(out(b, "FieldsProbe")).map((l: string) => l.split(/ (.*)/).slice(0, 2)));
  R.fields = f;
  const shown = Object.fromEntries([...pageOf("l16-value").matchAll(/<code data-field="(\w+)">([^<]*)<\/code>/g)].map((m) => [m[1], ent(m[2])]));
  ok("java", shown.inbox === f.inbox && shown.outbox === f.outbox && shown.members === `{${f.members.slice(1, -1)}}`, `#l16-value shows q1's fields ${JSON.stringify(shown)}; Java: ${JSON.stringify(f)}`);
  const nodes = [...pageOf("l16-value").matchAll(/<span class="node" data-node="\d">([^<]*)<\/span>/g)].map((m) => m[1]).join(",");
  ok("java", nodes === f.chain, `#l16-value shows q2's chain ${nodes}; Java: ${f.chain}`);
  R.alias = f.alias === "true";
}
const term = (id: string, cmd: string) => { const m = new RegExp(`<pre class="code" data-not-lecture(?: data-when="[\\w ]+")?>\\$ java ${cmd}\\n([\\s\\S]*?)</pre>`).exec(pageOf(id)); return m ? ent(m[1]).split("\n") : null; };
ok("java", JSON.stringify(term("l16-value", "Queues")) === JSON.stringify(R.queues), `#l16-value's run of Queues: ${R.queues}`);
{
  for (const v of W.VERSIONS) {
    const b = build({ Duration: textOf("Duration", v.with) });
    if (v.with) ran(v.with, "the home page's versions");
    ok("java", JSON.stringify(lines(out(b, "Duration"))) === JSON.stringify(v.out), `Duration (${v.with || "as written"}) prints ${out(b, "Duration")}; the home page says ${v.out}`);
  }
  const outOf = (v: string) => lines(out(build({ Duration: textOf("Duration", v) }), "Duration"));
  ok("java", JSON.stringify(term("l16-override", "Duration")) === JSON.stringify(outOf("durOverload")), "#l16-override's run is the overload copy's");
  ok("java", JSON.stringify(term("l16-hash", "Duration")) === JSON.stringify(outOf(ran("durNoHash", "run for #l16-hash"))), "#l16-hash's run is the no-hashCode copy's");
  ran("durOverload", "run for #l16-override");
  const tagged = build({ Duration: textOf("Duration", ran("durOverloadTagged", "compiled for its error")) });
  const msg = (tagged.err.match(/Duration\.java:\d+: (error: [^\n]*)/) || ["", "(none)"])[1];
  ok("java", !tagged.ok && plain(pageOf("l16-override")).includes(msg), `#l16-override quotes javac's error: ${msg}`);
  // declared type picks the overload: Object x = d1; x.equals(d2)
  const probe = (v: string | null, body: string) => { const b = build({ Duration: textOf("Duration", v), Probe: `public class Probe { public static void main(String[] a) { Duration d1 = new Duration(1, 39); Duration d2 = new Duration(0, 99); ${body} } }` }); return out(b, "Probe").trim(); };
  R.declared = probe("durOverload", "Object x = d1; System.out.println(x.equals(d2));") === "true";
  ok("java", probe(null, 'System.out.println(d1.seconds() + " " + d2.seconds() + " " + d1.hashCode() + " " + d2.hashCode());') === "99 99 99 99", "d1 and d2: 99 seconds and hash code 99 each");
  // hashCode as min, as 0: equal objects (same seconds) with different hash codes?
  const violates = (h: (min: number, sec: number) => number) => { for (let a = 0; a < 4; a++) for (let s = 0; s < 200; s++) for (let b = 0; b < 4; b++) for (let t = 0; t < 200; t++) if (60 * a + s === 60 * b + t && h(a, s) !== h(b, t)) return true; return false; };
  R.minKeeps = !violates((min) => min); R.zeroKeeps = !violates(() => 0);
  // NanoDuration, the patch, composition, CountedDuration, Same
  const nano = lines(out(build({ Duration: textOf("Duration"), NanoDuration: textOf("NanoDuration") }), "NanoDuration"));
  ok("java", JSON.stringify(nano) === JSON.stringify(["d.equals(nd): true", "nd.equals(d): false"]), `NanoDuration's run: ${nano}`);
  R.patch = Object.fromEntries(lines(out(build({ Duration: textOf("Duration"), NanoDuration: textOf("NanoDuration", ran("nanoSuper", "run for #l16-subclass")) }), "NanoDuration")).map((l: string) => l.split(": ")));
  ok("java", JSON.stringify(R.patch) === JSON.stringify({ "d.equals(nd1)": "true", "nd1.equals(d)": "true", "d.equals(nd2)": "true", "nd1.equals(nd2)": "false" }), `the patch's run: ${JSON.stringify(R.patch)}`);
  R.composed = lines(out(build({ Duration: textOf("Duration"), NanoComposed: textOf("NanoComposed") }), "NanoDuration"));
  ok("java", JSON.stringify(R.composed) === JSON.stringify(["d.equals(nd): false", "nd.equals(d): false"]), `composition: ${R.composed}`);
  R.counted = Object.fromEntries(lines(out(build({ Duration: textOf("Duration"), CountedDuration: textOf("CountedDuration") }), "CountedDuration")).map((l: string) => l.split(": ")));
  R.same = Object.fromEntries(lines(out(build({ Same: textOf("Same") }), "Same")).map((l: string) => l.split(": ")));
  // HashSet asks its argument for its hash code, then calls the argument's equals on the element in that bucket
  const hs = build({ SetProbe: `import java.util.*;
public class SetProbe {
    static class K { String n; K(String n) { this.n = n; }
        public int hashCode() { System.out.println("hashCode " + n); return 99; }
        public boolean equals(Object o) { System.out.println(n + ".equals(" + ((K) o).n + ")"); return true; } }
    public static void main(String[] a) { Set<K> s = new HashSet<K>(); s.add(new K("d1")); System.out.println("contains"); s.contains(new K("d2")); }
}` });
  R.setCalls = lines(out(hs, "SetProbe"));
  ok("java", JSON.stringify(R.setCalls) === JSON.stringify(["hashCode d1", "contains", "hashCode d2", "d2.equals(d1)"]), `HashSet's calls: ${R.setCalls}`);
}
{
  const EQ = ["HelpQueue", "LinkedQueue", "EqualQueues"];
  const fq = readFileSync(join(here, "java/l16/eq/FasterQueue.java"), "utf8");
  const b = build({ ...with_(EQ), FasterQueue: fq });
  R.equalQueues = lines(out(b, "EqualQueues"));
  ok("java", JSON.stringify(term("l16-mutable", "EqualQueues")) === JSON.stringify(R.equalQueues), `#l16-mutable's run: ${R.equalQueues}`);
  ok("java", fq.includes(SRC.LinkedQueue.slice(69, 81).join("\n")), "FasterQueue's equals and hashCode are LinkedQueue's, line for line");
  const lost = build({ ...with_(EQ), FasterQueue: fq, LostProbe: `import java.util.*;
public class LostProbe { public static void main(String[] a) {
    HelpQueue q1 = new FasterQueue(); q1.join("ada"); q1.join("bob"); q1.join("eve"); q1.next();
    HelpQueue q2 = new LinkedQueue(); q2.join("bob"); q2.join("eve");
    Set<HelpQueue> set = new HashSet<HelpQueue>(); set.add(q2); q2.join("dan");
    System.out.println(set.contains(q2) + " " + set.contains(q1)); } }` });
  R.lost = out(lost, "LostProbe").trim();
  const one = build({ HelpQueue: textOf("HelpQueue"), LinkedQueue: textOf("LinkedQueue", ran("linkedNoEq", "run for practice 5")), EqualQueues: textOf("EqualQueues", ran("eqTwo", "run for practice 5")), FasterQueue: fq });
  R.oneSided = Object.fromEntries(lines(out(one, "EqualQueues")).map((l: string) => l.split(": ")));
  ok("java", one.ok && Object.keys(R.oneSided).length === 2, `the one-sided copy compiles and prints two lines: ${one.err}`);
}

// Section 5
const CALC = () => ({ Calculator: textOf("Calculator"), CalcStack: textOf("CalcStack"), ListStack: readFileSync(join(here, "java/s5/ListStack.java"), "utf8") });
const calc = (input: string, over: Record<string, string> = {}) => { const b = build({ ...CALC(), ...over }); const r = b.ok ? jrun(b.dir, ["Calculator"], input) : { stdout: "", stderr: b.err }; return { out: r.stdout.split("\n").map((l) => l.replace(/^(> )+/, "")).filter(Boolean), err: r.stderr }; };
// the page's made-up classes (every pre[data-java] of one name, in order), compiled with a probe whose main runs body
const IMPORTS = "import java.util.*;\nimport java.io.IOException;\n";
const classes = (name: string) => [...html.matchAll(new RegExp(`<pre class="code[^"]*" data-not-lecture data-java="${name}">([\\s\\S]*?)</pre>`, "g"))].map((m) => ent(m[1])).join("\n\n");
let probes = 0;
const made = (src: string, body: string) => {
  const cls = `Probe${probes++}`;
  const b = build({ [cls]: `${IMPORTS}\n${src}\n\npublic class ${cls} {\n    public static void main(String[] args) throws Exception {\n${body}\n    }\n}` });
  const r = b.ok ? jrun(b.dir, [cls]) : null;
  return { ok: b.ok, err: b.err, out: r ? r.stdout.trim() : "", stderr: r ? r.stderr : "" };
};
{
  // the four shapes and the three counters, as specifications: each method's effect on the state, over small states.
  // A class can stand in for another when it has every method of the other, and each method, from every state and
  // argument, ends in a state the other's promises.
  type Spec = Record<string, (st: { w: number; h: number }, x: number) => { w: number; h: number } | number>;
  const shapes: Record<string, Spec> = {
    Rectangle: { getWidth: (s) => s.w, getHeight: (s) => s.h, setWidth: (s, w) => ({ w, h: s.h }), setHeight: (s, h) => ({ w: s.w, h }) },
    Square: { getWidth: (s) => s.w, getHeight: (s) => s.w, setWidth: (_s, w) => ({ w, h: w }), setHeight: (_s, h) => ({ w: h, h }) },
    ImmutableRectangle: { getWidth: (s) => s.w, getHeight: (s) => s.h },
    ImmutableSquare: { getWidth: (s) => s.w, getHeight: (s) => s.w },
  };
  const states = (sq: boolean) => [0, 1, 2, 3].flatMap((w) => [0, 1, 2, 3].filter((h) => !sq || h === w).map((h) => ({ w, h })));
  const standsIn = (sub: Spec, subSquare: boolean, sup: Spec) => Object.keys(sup).every((m) => m in sub && states(subSquare).every((st) => [0, 1, 2, 3].every((x) => JSON.stringify(sub[m](st, x)) === JSON.stringify(sup[m](st, x)))));
  const isSq = (c: string) => c.includes("Square");
  const walk = pageOf("s5-subtypes");
  const pairs = [...walk.matchAll(/<li data-on="(p\d)" data-pair="(\w+) (\w+)">/g)];
  ok("java", pairs.length === 4, `#s5-subtypes walks four pairs: ${pairs.length}`);
  for (const [, key, client, cand] of pairs) {
    const verdict = new RegExp(`data-when="${key}" data-verdict="(yes|no)"`).exec(walk)?.[1];
    ok("java", verdict === (standsIn(shapes[cand], isSq(cand), shapes[client]) ? "yes" : "no"), `#s5-subtypes: a ${cand} for a ${client}: the page says ${verdict}`);
  }
  // the client that sets width 4, then height 2
  const area = (c: string) => { let st = { w: 0, h: 0 }; st = shapes[c].setWidth(st, 4) as typeof st; st = shapes[c].setHeight(st, 2) as typeof st; return (shapes[c].getWidth(st, 0) as number) * (shapes[c].getHeight(st, 0) as number); };
  ok("java", plain(walk).includes(`4 × 2 = ${area("Rectangle")}`) && plain(walk).includes(`2 × 2 = ${area("Square")}`), "#s5-subtypes' areas, 8 and 4");
  keyIs("cse331-w6-s5-qc-cell", standsIn(shapes.Square, true, shapes.Rectangle) ? "safe" : "unsafe");
  const withArea: Spec = { ...shapes.ImmutableRectangle, area: (s) => s.w * s.h };
  keyIs("cse331-w6-s5-qc-area", standsIn(shapes.Rectangle, false, withArea) ? "yes" : "no");
  ok("java", standsIn(shapes.Rectangle, false, shapes.ImmutableRectangle), "a Rectangle stands in for an ImmutableRectangle before area is added");
  type CSpec = Record<string, (n: number) => number>;
  const counters: Record<string, CSpec> = { Counter: { get: (n) => n, inc: (n) => n + 1 }, ReadCounter: { get: (n) => n }, DoubleCounter: { get: (n) => n, inc: (n) => n + 2 } };
  const counterIn = (sub: CSpec, sup: CSpec) => Object.keys(sup).every((m) => m in sub && [0, 1, 2, 3, 4, 5].every((n) => sub[m](n) === sup[m](n)));
  const page = pageOf("s5-practice");
  ok("java", page.includes("void inc() { ... }  // @effects adds 1 to the count") && page.includes("void inc() { ... }  // @effects adds 2 to the count"), "the counters' specs are the ones modeled");
  keyIs("cse331-w6-s5-p-counters.read", counterIn(counters.Counter, counters.ReadCounter) ? "yes" : "no");
  keyIs("cse331-w6-s5-p-counters.back", counterIn(counters.ReadCounter, counters.Counter) ? "yes" : "no");
  keyIs("cse331-w6-s5-p-counters.double", counterIn(counters.DoubleCounter, counters.Counter) ? "yes" : "no");

  // the calculator
  const opt = (out: string, ids: Record<string, string>) => ids[out] ?? out;
  keyIs("cse331-w6-s5-qc-swap-two", opt(calc("1 2 s p\n").out.at(-1)!, { "[2, 1]": "21", "[1, 2]": "12", "[]": "empty" }));
  keyIs("cse331-w6-s5-qc-fixed", opt(calc("6 s p\n", { Calculator: textOf("Calculator", ran("swapFixed", "run on 6 s p")) }).out.at(-1)!, { "[6]": "six", "[]": "empty" }));
  keyIs("cse331-w6-s5-qc-abc-p", opt(calc("5 abc p\n").out.at(-1)!, { "[5]": "five", "[]": "empty" }));
  ok("java", /class DivideByZeroException extends CalcException/.test(SRC.CalcStack.join("\n")), "DivideByZeroException extends CalcException");
  keyIs("cse331-w6-s5-qc-divzero", "yes");
  const s6 = calc("6 s p\n").out;
  ok("java", JSON.stringify(s6) === JSON.stringify(["error: stack is empty", "[]"]), `6 s p: ${s6}`);
  // the exception tree: Java's classes, the calculator's, and the lines each flag names
  const terms = [...pageOf("s5-translate").matchAll(/<pre class="wp-term" data-when="(\w+)">([^<]*)<\/pre>/g)].map((m) => [m[1], ent(m[2])]);
  const asWritten = calc("abc\n").out, noCatch = calc("abc\n", { Calculator: textOf("Calculator", ran("parseNoCatch", "run on abc")) });
  const wideText = textOf("Calculator", "parseNoCatch").split("\n");
  wideText[33] = copyLines(ran("catchAll", "run on abc with parseNoCatch"))[33];
  const wide = calc("abc\n", { Calculator: wideText.join("\n") }).out;
  ok("java", JSON.stringify(terms) === JSON.stringify([["calc", asWritten[0]], ["nfe2", noCatch.err.split("\n")[0]], ["all", wide[0]]]), `#s5-translate's three endings: ${JSON.stringify(terms)} vs ${asWritten[0]} | ${noCatch.err.split("\n")[0]} | ${wide[0]}`);
  ok("java", /Integer\.parseInt\(token\)/.test(SRC.Calculator[80]) && /throw new CalcStack\.CalcException\(/.test(SRC.Calculator[82]) && /Integer\.parseInt\(token\)/.test(copyLines("parseNoCatch")[79]) && /stack\.push\(parse\(token\)\)/.test(SRC.Calculator[69]), "the flags' lines: 81 and 83 as written, 80 in the copy; step calls parse on line 70");
  const tree = build({ TreeProbe: "public class TreeProbe { public static void main(String[] a) { for (Class<?> c : new Class<?>[] { NumberFormatException.class, IllegalArgumentException.class, RuntimeException.class, NullPointerException.class }) System.out.println(c.getSimpleName() + \" \" + c.getSuperclass().getSimpleName()); } }" });
  ok("java", out(tree, "TreeProbe").trim() === "NumberFormatException IllegalArgumentException\nIllegalArgumentException RuntimeException\nRuntimeException Exception\nNullPointerException RuntimeException", "the tree's Java classes");
  ok("java", ["StackEmptyException", "TooFewOperandsException", "DivideByZeroException"].every((c) => new RegExp(`class ${c} extends CalcException`).test(SRC.CalcStack.join("\n"))) && /class CalcException extends RuntimeException/.test(SRC.CalcStack.join("\n")), "the calculator's exception classes");

  // Wallet: the run, whose promise broke, and the three fixes
  const wallet = classes("Wallet");
  const pay = (src: string) => made(src, "        Wallet w = new Wallet();\n        boolean threw = false;\n        try { w.payTwo(6, 7); } catch (IllegalArgumentException e) { threw = true; }\n        System.out.println(w.cash + \" \" + threw);").out;
  const [cash, threw] = pay(wallet).split(" ");
  keyIs("cse331-w6-s5-p-wallet.cash", cash);
  ok("java", threw === "true" && cash !== "10", "payTwo(6, 7) throws and leaves the cash changed: its promise (unchanged) broke");
  const take = made(wallet, "        Wallet w = new Wallet();\n        w.cash = 4;\n        try { w.take(7); } catch (IllegalArgumentException e) { System.out.println(w.cash); }").out;
  ok("java", take === "4", "take(7) on 4 throws and leaves 4: take kept its promise");
  keyIs("cse331-w6-s5-p-wallet.who", "pay");
  const body = /void payTwo\(int a, int b\) \{\n([\s\S]*?)\n    \}/.exec(wallet)![1];
  const fixes: Record<string, string> = {
    check: '        if (a + b > cash) {\n            throw new IllegalArgumentException("not enough");\n        }\n' + body,
    catch: `        try {\n${body}\n        } catch (IllegalArgumentException e) {\n        }`,
    swap: "        take(b);\n        take(a);",
  };
  const keeps = Object.entries(fixes).filter(([, b]) => pay(wallet.replace(body, b)) === "10 true").map(([k]) => k);
  ok("java", keeps.length === 1, `exactly one fix keeps payTwo's promise: ${keeps}`);
  keyIs("cse331-w6-s5-p-wallet.fix", keeps[0]);

  // Reader: as written, and without read's catch
  const reader = classes("Reader");
  const asIs = made(reader, "        Reader.main(new String[0]);");
  ok("java", asIs.ok && asIs.out.split("\n").length === 3, `Reader prints three lines: ${asIs.out}${asIs.err}`);
  keyIs("cse331-w6-s5-p-reader.x", asIs.out.split("\n")[1].replace(/^error: /, ""));
  keyIs("cse331-w6-s5-p-reader.five", asIs.out.split("\n")[2] === "5" ? "yes" : "no");
  const tryBlock = /        try \{\n            return Integer\.parseInt\(s\);\n[\s\S]*?\n        \}\n/.exec(reader)![0];
  const bare = made(reader.replace(tryBlock, "        return Integer.parseInt(s);\n"), "        Reader.main(new String[0]);");
  ok("java", bare.ok, `read without its catch compiles: ${bare.err}`);
  keyIs("cse331-w6-s5-p-reader.nocatch", /^Exception in thread "main" java\.lang\.NumberFormatException/.test(bare.stderr) && bare.out === "4" ? "stops" : bare.out);

  // removeDuplicates
  const dup = build({ ArrayUtils: textOf("ArrayUtils") });
  const dupOut = lines(jrun(dup.dir, ["ArrayUtils", "4,4,4,2,2", "7", ""]).stdout);
  ok("java", JSON.stringify(dupOut) === JSON.stringify(["[4, 0, 0, 2, 0]", "[7]", "[]"]), `removeDuplicates: ${dupOut}`);
  keyIs("cse331-w6-s5-p-coverage.after", opt(dupOut[0], { "[4, 0, 0, 2, 0]": "zeros", "[4, 2]": "short", "[4, 0, 0, 2, 2]": "last" }));
  // iterations of each loop, by the method's own loops
  const iters = (arr: number[]) => { let outer = 0, inner = 0, reached = false; for (let i = 0; i < arr.length; i++) { outer++; reached = true; for (let j = 0; j < i; j++) { inner++; if (arr[i] === arr[j]) break; } } return { outer, inner, reached }; };
  const which = Object.entries({ empty: [], seven: [7], five: [4, 4, 4, 2, 2] }).filter(([, a]) => { const r = iters(a); return r.outer === 1 && r.inner === 0 && r.reached; }).map(([k]) => k);
  keyIs("cse331-w6-s5-p-coverage.which", which.join());
  ok("java", /for \(int i = 0; i < arr\.length; i\+\+\)/.test(SRC.ArrayUtils[14]) && /for \(int j = 0; j < i; j\+\+\)/.test(SRC.ArrayUtils[17]), "the loops modeled are the method's");

  // power: base * base^(exp - 1) over small bases and exponents, and the negative base
  const pow = (b: number, e: number) => b ** e;
  const small = [2, 3, 4, 5].flatMap((b) => [1, 2, 3, 4, 5].map((e) => [b, e]));
  ok("keys", small.every(([b, e]) => b * pow(b, e - 1) === pow(b, e) && pow(b, e) > 1), "base * base^(exp - 1) = base^exp > 1 for base > 1, exp > 0");
  keyIs("cse331-w6-s5-p-power.combine", "exp");
  ok("keys", pow(1, 3) === 1 && -2 * pow(-2, 2) < 1, "exp > 0 alone fails: base 1 gives 1, base -2 with exp 3 gives a negative");
  keyIs("cse331-w6-s5-p-power.why", "both");
  keyIs("cse331-w6-s5-p-power.neg", -2 * pow(-2, 3 - 1));

  // Jar: every small jar and request, run in Java
  const jar = made(classes("Jar"), "        for (int cap = 0; cap <= 6; cap++) for (int c = 0; c <= cap; c++) for (int r = 0; r <= 8; r++) {\n            Jar j = new Jar(cap, c);\n            int a = j.add(r);\n            System.out.println(cap + \" \" + c + \" \" + r + \" \" + a + \" \" + j.count);\n        }\n        System.out.println(new Jar(10, 7).add(5));");
  ok("java", jar.ok, `Jar compiles and runs: ${jar.err}`);
  const jarLines = lines(jar.out);
  const jarRuns = jarLines.slice(0, -1).map((l) => l.split(" ").map(Number));
  keyIs("cse331-w6-s5-p-jar.run", jarLines.at(-1));
  ok("keys", jarRuns.length > 50 && jarRuns.every(([cap, c, r, a, count]) => a === Math.min(r, cap - c) && count === c + a), `add returns min(requested, capacity - count_0) in all ${jarRuns.length} runs`);
  const ends = jarRuns.map(([cap, c, r, a, count]) => ({ empty: r - a === 0, full: count === cap, all: a === r, room: a === cap - c }));
  ok("keys", ends.every((e) => e.empty || e.full) && ends.some((e) => !e.empty) && ends.some((e) => !e.full), "every run ends empty or full, and neither always holds");
  keyIs("cse331-w6-s5-p-jar.stop", "or");
  ok("keys", ends.filter((e) => e.empty).every((e) => e.all) && ends.filter((e) => e.full).every((e) => e.room), "remaining = 0 gives added = requested; full gives added = capacity - count_0");
  keyIs("cse331-w6-s5-p-jar.all", "req");
  keyIs("cse331-w6-s5-p-jar.full", "room");
}

// Lecture 16's walks, each claim a run of the version its step shows, and the made-up classes
{
  const fq = readFileSync(join(here, "java/l16/eq/FasterQueue.java"), "utf8");
  const pairs = (o: string) => Object.fromEntries(lines(o).map((l) => l.split(/: |=/)));
  const durRun = (v: string | null) => pairs(out(build({ Duration: textOf("Duration", v) }), "Duration"));
  const mut = build({ ...with_(["HelpQueue", "LinkedQueue", "EqualQueues"]), FasterQueue: fq, MutProbe: `import java.util.*;
public class MutProbe { public static void main(String[] a) {
    HelpQueue q1 = new FasterQueue(); q1.join("ada"); q1.join("bob"); q1.join("eve"); q1.next();
    HelpQueue q2 = new LinkedQueue(); q2.join("bob"); q2.join("eve");
    Set<HelpQueue> set = new HashSet<HelpQueue>(); set.add(q2);
    int before = q2.hashCode();
    System.out.println("same hash=" + (q1.hashCode() == before));
    System.out.println("set.contains(q1)=" + set.contains(q1));
    q2.join("dan");
    System.out.println("new hash=" + (q2.hashCode() != before));
    System.out.println("set.contains(q2)=" + set.contains(q2));
    System.out.println("after=" + set.contains(q1)); } }` });
  const M = pairs(out(mut, "MutProbe"));
  ok("java", M["same hash"] === "true" && M["new hash"] === "true", `q1 and q2 share a hash code, and q2's changes when dan joins: ${JSON.stringify(M)}`);
  const VERS: Record<string, Record<string, Record<string, string>>> = {
    "l16-override": { d2: durRun("durOverload"), o: durRun("durOverload"), override: durRun(null) },
    "l16-hash": { look1: durRun("durNoHash"), look2: durRun(null) },
    "l16-mutable": { q1: { "set.contains(q1)": M["set.contains(q1)"] }, lost: { "set.contains(q2)": M["set.contains(q2)"] }, lost1: { "set.contains(q1)": M.after } },
  };
  let claims = 0;
  for (const [page, byKey] of Object.entries(VERS)) {
    const says = [...pageOf(page).matchAll(/<dd data-when="(\w+)" data-says="([^"]+)">/g)];
    ok("java", says.length === Object.keys(byKey).length, `#${page}: a stated result for each step that runs something: ${says.length}`);
    for (const [, key, list] of says) for (const claim of list.split(" ")) {
      const [call, value] = claim.split("=");
      claims++;
      ok("java", byKey[key]?.[call] === value, `#${page} at ${key}: ${call} is ${value}; the run says ${byKey[key]?.[call]}`);
    }
  }
  // the time line: every arc's calls, run on the version it belongs to
  const arcs = [...pageOf("l16-subclass").matchAll(/<g class="arc [\w ]+" data-k="[\w ]+" data-calls="([^"]+)" data-version="(\w+)">/g)];
  const nanoFiles: Record<string, Record<string, string>> = {
    first: { Duration: textOf("Duration"), NanoDuration: textOf("NanoDuration") },
    patch: { Duration: textOf("Duration"), NanoDuration: textOf("NanoDuration", "nanoSuper") },
    composed: { Duration: textOf("Duration"), NanoComposed: textOf("NanoComposed") },
  };
  const nanoProbe = (version: string, calls: string[]) => pairs(out(build({ ...nanoFiles[version], ArcProbe: `public class ArcProbe { public static void main(String[] a) {
    Duration d = new Duration(5, 10); var nd1 = new NanoDuration(5, 10, 15); var nd2 = new NanoDuration(5, 10, 30);
${calls.map((c) => `    System.out.println("${c}=" + ${c});`).join("\n")} } }` }), "ArcProbe"));
  ok("java", arcs.length === 5, `#l16-subclass draws five arcs: ${arcs.length}`);
  for (const [, calls, version] of arcs) {
    const want = Object.fromEntries(calls.split(" ").map((c) => c.split("=")));
    const got = nanoProbe(version, Object.keys(want));
    claims += Object.keys(want).length;
    ok("java", JSON.stringify(got) === JSON.stringify(want), `#l16-subclass, ${version}: the arc says ${calls}; Java: ${JSON.stringify(got)}`);
  }
  ok("java", /<text x="\d+" y="\d+" class="sub">5:10<\/text>/.test(pageOf("l16-subclass")) && pageOf("l16-subclass").includes(">+15 ns<") && pageOf("l16-subclass").includes(">+30 ns<"), "the time line's labels are the probe's spans");
  console.log(`l16: ${claims} stated results on Lecture 16's walks match runs`);
  keyIs("cse331-w6-l16-qc-composed", nanoProbe("composed", ["new NanoDuration(5, 10, 0).equals(new Duration(5, 10))"])["new NanoDuration(5, 10, 0).equals(new Duration(5, 10))"] === "true" ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-counted", R.counted["d.equals(cd)"] === "true" && R.counted["cd.equals(d)"] === "true" ? "no" : "yes");
  keyIs("cse331-w6-l16-qc-alias", R.alias ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-declared", R.declared ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-min", R.minKeeps ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-zero", R.zeroKeeps ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-onesided", R.oneSided["q2.equals(q1)"] === "true" ? "yes" : "no");
  ok("java", R.oneSided["q1.equals(q2)"] === "true", "in the one-sided copy, FasterQueue's equals still says yes");
  const strings = made("", '        System.out.println(("Aa".hashCode() == "BB".hashCode()) + " " + "Aa".equals("BB") + " " + java.lang.reflect.Modifier.isFinal(String.class.getModifiers()));').out;
  keyIs("cse331-w6-l16-qc-combos", strings.startsWith("true false") ? "yes" : "no");
  keyIs("cse331-w6-l16-qc-string", strings.endsWith("true") ? "no" : "yes");

  // the made-up classes
  const yn = (s: string) => (s === "true" ? "yes" : s === "false" ? "no" : s);
  const mainOf = (name: string) => ent(new RegExp(`<pre class="code" data-not-lecture data-java-main="${name}">([\\s\\S]*?)</pre>`).exec(html)![1]);
  const ind = (t: string) => t.split("\n").map((l) => `        ${l}`).join("\n");
  const A = made("", `${ind(mainOf("Arrays3"))}\n        System.out.println((a == b) + "\\n" + (a == c) + "\\n" + a.equals(c) + "\\n" + Arrays.equals(a, c));`).out.split("\n");
  ["ab", "ac", "eq", "arrays"].forEach((part, i) => keyIs(`cse331-w6-l16-p-arrays.${part}`, yn(A[i])));
  const uses = (stmts: string) => ok("java", html.includes(`<pre class="code" data-not-lecture>${stmts.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>`), `the page shows the statements ${stmts.split("\n")[0]} …`);
  const moneyUse = "Money a = new Money(5);\nMoney b = new Money(5);\nObject o = b;";
  uses(moneyUse);
  const Mo = made(classes("Money"), `${ind(moneyUse)}\n        System.out.println(a.equals(b) + "\\n" + a.equals(o));`).out.split("\n");
  keyIs("cse331-w6-l16-p-money.b", yn(Mo[0]));
  keyIs("cse331-w6-l16-p-money.o", yn(Mo[1]));
  keyIs("cse331-w6-l16-p-money.tag", made(classes("Money").replace("    public boolean equals", "    @Override\n    public boolean equals"), "").ok ? "yes" : "no");
  const HASH: Record<string, string> = { plain: "name.hashCode()", length: "name.length()", lower: "name.toLowerCase().hashCode()" };
  const tagPage = pageOf("l16-practice");
  const tags = made(classes("Tag"), `        String[] al = {"a", "A", "b", "B"};
        List<String> all = new ArrayList<>(List.of(""));
        for (int n = 0; n < 3; n++) { List<String> more = new ArrayList<>(); for (String s : all) if (s.length() == n) for (String c : al) more.add(s + c); all.addAll(more); }
${Object.entries(HASH).map(([k, e]) => `        { java.util.function.ToIntFunction<String> h = name -> ${e}; boolean keeps = true;
          for (String s : all) for (String t : all) if (new Tag(s).equals(new Tag(t)) && h.applyAsInt(s) != h.applyAsInt(t)) keeps = false;
          System.out.println("${k}=" + keeps); }`).join("\n")}`);
  const T = pairs(tags.out);
  for (const [k, e] of Object.entries(HASH)) {
    ok("java", tagPage.includes(`data-part="${k}" data-label="<code>return ${e};</code>"`), `p-tag.${k} shows return ${e};`);
    keyIs(`cse331-w6-l16-p-tag.${k}`, yn(T[k]));
  }
  const pointUse = 'Point p = new Point(1, 2);\nPoint cp = new ColorPoint(1, 2, "red");';
  uses(pointUse);
  const P = made(classes("Point"), `${ind(pointUse)}\n        System.out.println(p.equals(cp) + "\\n" + cp.equals(p));`).out.split("\n");
  keyIs("cse331-w6-l16-p-point.pcp", yn(P[0]));
  keyIs("cse331-w6-l16-p-point.cpp", yn(P[1]));
  keyIs("cse331-w6-l16-p-point.broken", P[0] !== P[1] ? "sym" : "?");
  const boxUse = "Set<Cell> set = new HashSet<Cell>();\nCell b = new Cell(1);\nset.add(b);\nb.n = 2;";
  uses(boxUse);
  const B = made(classes("Cell"), `${ind(boxUse)}\n        System.out.println(set.contains(b) + "\\n" + set.contains(new Cell(1)) + "\\n" + set.size());`).out.split("\n");
  keyIs("cse331-w6-l16-p-box.b", yn(B[0]));
  keyIs("cse331-w6-l16-p-box.one", yn(B[1]));
  keyIs("cse331-w6-l16-p-box.size", B[2]);
}

// Lecture 17
const L17 = (k: string, v?: string, extra: Record<string, string> = {}) => build({ Product: textOf("Product"), [k]: textOf(k, v), ...extra });
const errLine = (b: ReturnType<typeof build>, file: string) => { const m = new RegExp(`${file}\\.java:(\\d+): error: ([^\\n]*)`).exec(b.err); return m ? { line: Number(m[1]), msg: m[2] } : null; };
{
  const gq = L17("GenericQueue");
  ok("java", JSON.stringify(lines(out(gq, "GenericQueue"))) === JSON.stringify(["now helping ada", "now helping eve", "now serving ticket 41"]), "GenericQueue's run");
  const gi = errLine(L17("GenericQueue", ran("gqInt", "compiled for its error")), "GenericQueue");
  ok("java", gi && gi.line === 22 && plain(pageOf("l17-generic")).includes(`error: ${gi.msg}`), `the int copy's error: ${JSON.stringify(gi)}`);
  const gp = errLine(L17("GenericQueue", ran("gqPrim", "compiled for its error")), "GenericQueue");
  ok("java", gp && gp.line === 31 && plain(pageOf("l17-generic")).includes(`error: ${gp.msg}`), `the Queue<int> copy's error: ${JSON.stringify(gp)}`);
  R.ticket = L17("GenericQueue", ran("gqStringTicket", "compiled")).ok;
  const oq = build({ ObjectQueue: textOf("ObjectQueue", ran("oqLate", "run for the quick checks")) });
  const late = jrun(oq.dir, ["ObjectQueue"]);
  R.lateLine = Number((/ObjectQueue\.java:(\d+)\)/.exec(late.stderr) || [])[1]);
  const ch = L17("Cheapest");
  R.cheapest = lines(out(ch, "Cheapest"));
  ok("java", plain(pageOf("l17-bound")).includes(R.cheapest.map((l) => l).join(" ")), `#l17-bound states the run: ${R.cheapest}`);
  const cu = L17("Cheapest", ran("cheapUnbounded", "compiled for its error"));
  ok("java", /Cheapest\.java:41: error: cannot find symbol/.test(cu.err) && cu.err.includes("location: variable p of type P") && cu.err.includes("P extends Object declared in method <P>cheapest(List<P>)"), "the unbounded copy's errors, as the page quotes them");
  R.cheapName = L17("Cheapest", ran("cheapName", "compiled")).ok;
  const lc = errLine(L17("ListCarts"), "ListCarts");
  ok("java", lc && lc.line === 26 && plain(pageOf("l17-invariant")).includes(`ListCarts.java:26: error: ${lc.msg}`), `ListCarts' error: ${JSON.stringify(lc)}`);
  const ac = L17("ArrayCarts"); const acr = jrun(ac.dir, ["ArrayCarts"]);
  ok("java", JSON.stringify(term("l17-invariant", "ArrayCarts")) === JSON.stringify(acr.stderr.replace(/\t/g, "    ").replace(/\n$/, "").split("\n")), `ArrayCarts' run: ${acr.stderr}`);
  const carts = L17("Carts");
  ok("java", JSON.stringify(term("l17-wildcard", "Carts")) === JSON.stringify(lines(out(carts, "Carts"))), "#l17-wildcard's run of Carts");
  const ce = errLine(L17("Carts", ran("cartsExact", "compiled for its error")), "Carts");
  ok("java", ce && ce.line === 30 && /List<SaleProduct> cannot be converted to List<Product>/.test(ce.msg), `total(List<Product>) refuses line 30: ${JSON.stringify(ce)}`);
  const cb = errLine(L17("Carts", ran("cartsBag", "compiled for its error")), "Carts");
  ok("java", cb && cb.line === 40 && plain(pageOf("l17-wildcard")).includes(`error: ${cb.msg}`), `the bag copy's error: ${JSON.stringify(cb)}`);
  const mr = errLine(L17("Carts", ran("mintsRead", "compiled for its error")), "Carts");
  ok("java", mr && mr.line === 53 && plain(pageOf("l17-wildcard")).includes(`error: ${mr.msg}`), `the mints copy's error: ${JSON.stringify(mr)}`);
  const er = build({ GenericQueue: textOf("GenericQueue"), Erasure: textOf("Erasure") });
  ok("java", JSON.stringify(term("l17-erasure", "Erasure")) === JSON.stringify(lines(out(er, "Erasure"))), "#l17-erasure's run");
  const es = errLine(build({ GenericQueue: textOf("GenericQueue"), Erasure: textOf("Erasure", ran("erasureString", "compiled for its error")) }), "Erasure");
  ok("java", es && es.line === 27 && plain(pageOf("l17-erasure")).includes(`error: ${es.msg}`), `instanceof Queue<String>: ${JSON.stringify(es)}`);
  const ga = build({ GenArray: "class Box<E> { E[] items = new E[10]; }" });
  ok("java", /error: generic array creation/.test(ga.err) && plain(pageOf("l17-erasure")).includes("error: generic array creation"), "new E[10] is refused");
  R.equalQueue = Object.fromEntries(lines(out(build({ EqualQueue: textOf("EqualQueue") }), "EqualQueue")).map((l: string) => l.split(": ")));
  const eqv = textOf("EqualQueue").split("\n"); eqv[97] = eqv[97].replace("Queue<?> q", "Queue<E> q");
  R.equalQueueE = build({ EqualQueue: eqv.join("\n") }).ok;
  // one line at a time, at the end of a method whose parameters are the lecture's variables
  const accepts = (k: string, stmt: string) => { const L = [...SRC[k]]; L.splice(L.length - 2, 0, `        ${stmt}`); return build({ Product: textOf("Product"), [k]: L.join("\n") + "\n" }).ok; };
  // the table on #l17-wildcard, cell by cell
  const rows = [...pageOf("l17-wildcard").matchAll(/<tr><td>([^<]+)<\/td><td class="(?:yes|no)">(\w+)<\/td><td class="(?:yes|no)">(\w+)<\/td><td class="(?:yes|no)">(\w+)<\/td><\/tr>/g)];
  ok("java", rows.length === 6, `the table has six rows: ${rows.length}`);
  for (const r of rows) ["cart", "from", "to"].forEach((list, k) => {
    const call = r[1].includes("=") ? r[1].replace("get(0)", `${list}.get(0)`) : `${list}.${r[1]}`;
    const acc = accepts("Table", `${call};`);
    ok("java", (r[k + 2] === "accepted") === acc, `table: ${call} is ${r[k + 2]}; javac ${acc ? "accepts" : "refuses"} it`);
  });
  R.tableNull = accepts("Table", "from.add(null);");
  const snip = (body: string) => build({ Product: textOf("Product"), Snip: `import java.util.*; public class Snip { ${body} }` });
  R.objlist = snip("static void f() { List<Product> cart = new ArrayList<Product>(); }").ok;
  const st = snip('public static void main(String[] a) { Object[] things = new String[1]; things[0] = 7; }');
  R.store = st.ok && /ArrayStoreException/.test(jrun(st.dir, ["Snip"]).stderr);
  const pa = (t: string) => snip(`static void printAll(${t} list) { for (Number x : list) System.out.println(x); } static void f(List<Integer> ints, List<Double> doubles) { printAll(ints); printAll(doubles); }`).ok;
  R.printAll = { extends: pa("List<? extends Number>"), exact: pa("List<Number>"), super: pa("List<? super Number>") };
  ok("java", R.printAll.extends && !R.printAll.exact && !R.printAll.super, `printAll: ${JSON.stringify(R.printAll)}`);

  // the pages: every walk's claim and every key, compiled or run
  keyIs("cse331-w6-l17-qc-late", R.lateLine);
  keyIs("cse331-w6-l17-qc-ticket", R.ticket ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-name", R.cheapName ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-objlist", R.objlist ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-null", R.tableNull ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-store", R.store ? "store" : "?");
  keyIs("cse331-w6-l17-qc-printall", R.printAll.extends ? "extends" : "?");
  keyIs("cse331-w6-l17-qc-empty", R.equalQueue["both empty"] === "true" ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-why", R.equalQueueE ? "?" : "erased");
  keyIs("cse331-w6-l17-qc-object", snip("static void f(List<Product> cart) { List<Object> things = cart; }").ok ? "yes" : "no");
  const oqLines = textOf("ObjectQueue").split("\n");
  ok("java", oqLines[28].includes("String netid = (String) queue.next();"), "ObjectQueue line 29 is the cast");
  oqLines[28] = oqLines[28].replace("(String) ", "");
  keyIs("cse331-w6-l17-qc-nocast", build({ ObjectQueue: oqLines.join("\n") }).ok ? "yes" : "no");
  // E filled in: every cell of the table compiles for its variable
  const gqUse = (stmts: string) => build({ GenericQueue: textOf("GenericQueue"), Use: `import java.util.*; public class Use { static void f(Queue<String> queue, Queue<Integer> tickets) { ${stmts} } }` }).ok;
  ok("java", gqUse('queue.join("s"); String n = queue.next(); List<String> w = queue.waiting(); tickets.join(41); Integer t = tickets.next(); List<Integer> v = tickets.waiting();'), "the table's signatures, E filled in, compile");
  const sig = plain(pageOf("l17-generic"));
  ok("java", ["void join(String e)", "String next()", "List<String> waiting()", "void join(Integer e)", "Integer next()", "List<Integer> waiting()"].every((x) => sig.includes(x)), "#l17-generic's table shows each signature with E filled in");
  keyIs("cse331-w6-l17-qc-waiting", gqUse("List<Integer> v = tickets.waiting();") && !gqUse("List<Object> v = tickets.waiting();") ? "integer" : "?");
  // the bound: a List<String> is outside it
  ok("java", !build({ Product: textOf("Product"), Cheapest: textOf("Cheapest"), Use2: "import java.util.*; public class Use2 { static void f() { Cheapest.cheapest(new ArrayList<String>()); } }" }).ok, "cheapest on a List<String> is refused");
  const DECLS: [string, string][] = [["comparable", "static <T extends Comparable<T>> T larger(T a, T b)"], ["plain", "static <T> T larger(T a, T b)"], ["object", "static <T extends Object> T larger(T a, T b)"]];
  for (const [, d] of DECLS) ok("java", pageOf("l17-bound").includes(`<code>${d.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code>`), `#l17-bound offers ${d}`);
  keyIs("cse331-w6-l17-qc-comparable", DECLS.filter(([, d]) => made(`class L { ${d} { return a.compareTo(b) > 0 ? a : b; } }`, "").ok).map(([k]) => k).join());
  // the wildcard walk: each call against each list the variable may be, and javac's verdict through Table's variable
  {
    const h = pageOf("l17-wildcard");
    const steps = [...h.matchAll(/<li data-on="(\w+)" data-stmt="([^"]+)">/g)].map((m) => ({ key: m[1], stmt: ent(m[2]) }));
    ok("java", steps.length === 5, `#l17-wildcard walks five calls: ${steps.length}`);
    const marks = [...h.matchAll(/<td class="wc-mark" data-var="(\w+)" data-list="([^"]+)">([\s\S]*?)<\/td>/g)].map((m) => ({ v: m[1], list: ent(m[2]), says: Object.fromEntries([...m[3].matchAll(/<span data-when="(\w+)" data-ok="(yes|no)">/g)].map((x) => [x[1], x[2]])) }));
    const probe = (list: string, stmt: string) => build({ Product: textOf("Product"), Wild: `import java.util.*; class ClearanceProduct extends SaleProduct { ClearanceProduct() { super("c", 1.0, 0.5); } } public class Wild { static void f(Object o, Product p, SaleProduct s, ${list} x) { ${stmt} } }` }).ok;
    ok("java", probe("List<ClearanceProduct>", "Product q = x.get(0);"), "ClearanceProduct, a subclass of SaleProduct, compiles");
    for (const st of steps) {
      const v = /\b(from|to)\b/.exec(st.stmt)![1];
      const mine = marks.filter((r) => r.v === v);
      ok("java", mine.length === 3 && mine.every((r) => r.says[st.key]), `#l17-wildcard ${st.key}: a mark on each of ${v}'s three lists`);
      for (const r of mine) {
        const accepted = probe(r.list, st.stmt.replace(new RegExp(`\\b${v}\\b`), "x"));
        ok("java", (r.says[st.key] === "yes") === accepted, `#l17-wildcard: ${st.stmt} with ${v} a ${r.list}: the page says ${r.says[st.key]}; javac ${accepted ? "accepts" : "refuses"}`);
      }
      const verdict = new RegExp(`<span data-when="${st.key}" data-verdict="(accepted|refused)">`).exec(h)?.[1];
      const acc = accepts("Table", st.stmt);
      ok("java", (verdict === "accepted") === acc && acc === mine.every((r) => r.says[st.key] === "yes"), `#l17-wildcard ${st.key}: ${st.stmt} is ${verdict}; javac ${acc ? "accepts" : "refuses"} it`);
    }
  }
  // the word cards and the practice: the made-up code, compiled and run
  const mainOf = (name: string) => ent(new RegExp(`<pre class="code[^"]*" data-not-lecture data-java-main="${name}">([\\s\\S]*?)</pre>`).exec(html)![1]);
  const ind = (t: string) => t.split("\n").map((l) => `        ${l}`).join("\n");
  const methodsIn = (name: string) => `class M${name} {\n${classes(name)}\n}`;
  const box = classes("Box");
  const use = made(box, `${ind(mainOf("BoxUse"))}\n        System.out.println(s);`);
  ok("java", use.ok && use.out === "hi", `the type argument card: ${use.out}${use.err}`);
  ok("java", made(methodsIn("First"), '        String f = MFirst.first(List.of("x", "y"));\n        System.out.println(f);').out === "x", "the generic method card returns a String");
  const whole = made(methodsIn("Whole"), "        System.out.println(MWhole.whole(2.5));");
  ok("java", whole.out === "2" && !made(methodsIn("Whole"), '        MWhole.whole("2");').ok && pageOf("l17-words").includes('<code>whole(2.5)</code> is 2. <code>whole("2")</code> doesn\'t compile.'), `the bound card: whole(2.5) is ${whole.out}, whole("2") is refused`);
  const sum = made(methodsIn("Sum"), "        System.out.println(MSum.sum(List.of(1, 2)) + \" \" + MSum.sum(List.of(1.5, 2.5)));");
  ok("java", sum.out === "3.0 4.0", `the wildcard card takes a List<Integer> and a List<Double>: ${sum.out}${sum.err}`);
  keyIs("cse331-w6-l17-qc-boxint", made(box, "        Box<int> b = new Box<int>(7);").ok ? "yes" : "no");
  keyIs("cse331-w6-l17-qc-boxget", made(box, ind(mainOf("BoxGet"))).ok ? "yes" : "no");
  const store = made("", `${ind(mainOf("Store"))}`);
  ok("java", store.ok && /ArrayStoreException/.test(store.stderr), "the quick check's store throws ArrayStoreException");
  const chain = classes("Chain");
  const chainFixed = chain.replace("private static class Node {", "private static class Node<E> {").replace("Node next;", "Node<E> next;");
  ok("java", chainFixed !== chain && made(chainFixed, "").ok, "Node with its own type parameter compiles");
  keyIs("cse331-w6-l17-qc-node", made(chain, "").ok ? "yes" : "no");
  const prac = pageOf("l17-practice");
  // the code a part's label shows: its last <code>, or the one at index k
  const label = (task: string, part: string, k = -1) => {
    const t = new RegExp(`data-id="cse331-w6-l17-p-${task}"[\\s\\S]*?</article>`).exec(prac)![0];
    const lab = new RegExp(`data-part="${part}"[^>]*? data-label="([^"]*)"`).exec(t)![1];
    return ent([...lab.matchAll(/<code>([^<]*)<\/code>/g)].map((m) => m[1]).at(k)!);
  };
  const yn = (b: boolean) => (b ? "yes" : "no");
  for (const part of ["set", "get", "prim"]) keyIs(`cse331-w6-l17-p-box.${part}`, yn(made(classes("Box2"), `        ${label("box", part)}`).ok));
  const lg = made(classes("Larger"), `        System.out.println(${label("larger", "names")});\n        System.out.println(${label("larger", "nums")});`).out.split("\n");
  keyIs("cse331-w6-l17-p-larger.names", lg[0]);
  keyIs("cse331-w6-l17-p-larger.nums", lg[1]);
  keyIs("cse331-w6-l17-p-larger.obj", yn(made(classes("Larger"), `        ${label("larger", "obj")};`).ok));
  for (const part of ["list", "wild", "array"]) keyIs(`cse331-w6-l17-p-pets.${part}`, yn(made(classes("Pets"), `        ${label("pets", part)}`).ok));
  const pets = made(classes("Pets"), `        ${label("pets", "array")}\n        ${label("pets", "store")}`);
  keyIs("cse331-w6-l17-p-pets.store", pets.ok && /ArrayStoreException/.test(pets.stderr) ? "store" : pets.stderr);
  const nums = classes("Nums");
  for (const part of ["getn", "addi", "toadd", "toget"]) keyIs(`cse331-w6-l17-p-numbers.${part}`, yn(made(nums.replace("// one line from below", label("numbers", part)), "").ok));
  const copier = classes("Copier"), wildCopier = copier.replace("copy(List<T> src, List<T> dst)", "copy(List<? extends T> src, List<? super T> dst)");
  ok("java", wildCopier !== copier && prac.includes("<code>copy(List&lt;? extends T&gt; src, List&lt;? super T&gt; dst)</code>"), "the copier's wildcard copy is the one the page names");
  const callCopy = (src: string, call: string) => made(src, `        List<Integer> ints = new ArrayList<>(List.of(1));\n        List<Number> nums = new ArrayList<>();\n        ${call};`).ok;
  keyIs("cse331-w6-l17-p-copy.exact", yn(callCopy(copier, label("copy", "exact"))));
  keyIs("cse331-w6-l17-p-copy.wild", yn(callCopy(wildCopier, label("copy", "wild"))));
  keyIs("cse331-w6-l17-p-copy.back", yn(callCopy(wildCopier, label("copy", "back"))));
  const er2 = made("", `${ind(mainOf("Erased"))}\n        System.out.println((${label("erased", "cls")}) + "\\n" + (${label("erased", "eq", 0)}));`).out.split("\n");
  keyIs("cse331-w6-l17-p-erased.cls", yn(er2[0] === "true"));
  keyIs("cse331-w6-l17-p-erased.eq", yn(er2[1] === "true"));
  keyIs("cse331-w6-l17-p-erased.inst", yn(made("", `${ind(mainOf("Erased"))}\n        ${label("erased", "inst")}`).ok));
}
console.log(`java: ${counts.java} checks; results ${JSON.stringify(R).slice(0, 400)}…`);

/* ---------------------------------------------------------------- 4. the code steppers */
const parseList = (s: string) => (s === "[]" ? [] : s.slice(1, -1).split(", "));
// a path through the state, as "name" or "name.field": a local, else a field of this
function resolve(ev: TraceState, path: string) {
  const [first, ...rest] = path.split(".");
  let v: JavaValue | undefined = first in ev.vars ? ev.vars[first] : ev.this?.fields?.[first];
  for (const seg of rest) v = (v as JavaObject | null | undefined)?.fields?.[seg];
  return v;
}
const render = (v: JavaValue | undefined) => (v === undefined ? "(not visible)" : v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : typeof v !== "object" ? String(v) : v.str !== undefined ? v.str : Array.isArray(v) ? `[${v.join(", ")}]` : JSON.stringify(v));
// steps: each consumes the next run of events whose lines are in its line set; its values must be the state right
// after (the next event, or `final`)
function fitSteps<Ev extends { line: number }, After>(name: string, T: Stepper, E: Ev[], final: After, stateOk: (s: StepperStep, after: Ev | After, evs: Ev[]) => string[]) {
  const N = E.length, at = (j: number) => (j < N ? E[j] : final);
  const steps = T.steps.map((s) => ({ s, lines: new Set(W.lineList(s.line)) }));
  const memo = new Map<string, boolean>();
  let reached = 0, why = "";
  const fit = (k: number, e: number): boolean => {
    const key = `${k},${e}`;
    if (memo.has(key)) return memo.get(key)!;
    reached = Math.max(reached, k);
    let res = false;
    if (k === steps.length) res = e === N;
    else for (let j = e; j < N && steps[k].lines.has(E[j].line); j++) {
      const bad = stateOk(steps[k].s, at(j + 1), E.slice(e, j + 1));
      if (!bad.length && fit(k + 1, j + 1)) { res = true; break; }
      if (bad.length && k >= reached - 1) why = bad.join("; ");
    }
    memo.set(key, res);
    return res;
  };
  ok("narration", fit(0, 0), `stepper ${name} doesn't match the run from step ${reached + 1} (${JSON.stringify(T.steps[Math.min(reached, T.steps.length - 1)].line)}): ${why}`);
}
let traceFacts = 0;
const countFacts = (T: Stepper) => T.steps.forEach((s) => { traceFacts += (s.state || []).length + (s.cmp ? 1 : 0) + (s.threw ? 1 : 0) + (s.out !== undefined ? 1 : 0) + (s.stack ? 1 : 0); });
const tracerDir = (() => { const d = join(work, "tracer"); mkdirSync(d); copyFileSync(join(here, "java/Tracer.java"), join(d, "Tracer.java")); const r = javac(d, ["Tracer.java"]); ok("narration", r.status === 0, `Tracer: ${r.stderr}`); return d; })();
function trace(files: Record<string, string>, cls: string, method: string, input = "") {
  const b = build(files, ["-g", "-XDstringConcat=inline"]);
  ok("narration", b.ok, `${cls}: ${b.err}`);
  const o = execFileSync("java", ["-cp", `${tracerDir}:${b.dir}`, "Tracer", cls, method, "-cp", b.dir, cls], { input, encoding: "utf8", maxBuffer: 1 << 26, timeout: 120000 });
  return o.trim().split("\n").map((l): TraceRow => JSON.parse(l));
}
const isBrace = (src: string[], n: number) => /^\s*}\s*$/.test(src[n - 1] ?? "");
// Java steppers: swap (Section 5), objectQueue (Lecture 17)
for (const [name, files, cls] of [["swap", CALC(), "Calculator"], ["objectQueue", { ObjectQueue: textOf("ObjectQueue") }, "ObjectQueue"]] as [name: string, files: Record<string, string>, cls: string][]) {
  const T = W.TRACES[name];
  const rows = trace(files, cls, "main", T.input ? T.input + "\n" : "");
  const src = SRC[T.file];
  const E = rows.filter((r): r is TraceState => "line" in r && T.methods!.includes(r.method!) && !isBrace(src, r.line!));
  const end: TraceRow = rows.find((r) => "threw" in r) || {};
  const caught = rows.filter((r) => "caught" in r);
  const callOfStep = SRC.Calculator.findIndex((l) => /^\s*step\(stack, token\);/.test(l)) + 1;
  const CMP: Record<string, (ev: TraceState[]) => boolean> = { "queue.size() > 0 is true": (ev) => parseList((resolve(ev[0], "queue.queue") as JavaObject).str!).length > 0 };
  fitSteps(name, T, E, E.at(-1)!, (s, after, evs) => {
    const bad: string[] = [];
    for (const [label, value] of s.state || []) { const v = resolve(after, (T.paths || ({} as Record<string, string>))[label] || label); if (value !== render(v)) bad.push(`${label} = ${value} (Java: ${render(v)})`); }
    if (s.cmp && !(CMP[s.cmp] && CMP[s.cmp](evs))) bad.push(`"${s.cmp}"`);
    // the call stack where the step stops: step's frame over main's, which waits at its one call of step
    const last = evs.at(-1)!;
    const frames = last.method === "step" ? [`step at ${last.line}`, `main at ${callOfStep}`] : [`main at ${last.line}`];
    if (s.stack && JSON.stringify(s.stack) !== JSON.stringify(frames)) bad.push(`stack ${s.stack} (Java: ${frames})`);
    return bad;
  });
  ok("narration", name !== "swap" || T.steps.every((s) => s.stack), "every step of the swap shows its call stack");
  for (const s of T.steps) for (const l of W.lineList(s.line)) ok("narration", (src[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names a blank line ${l}`);
  // the throw: an uncaught one ends the run; a caught one lands where the next step says
  for (const s of T.steps.filter((x) => x.threw)) {
    if (name === "objectQueue") ok("narration", s === T.steps.at(-1) && end.threw?.replace(/^java\.lang\./, "").startsWith(s.threw!), `${name}: throws ${s.threw}; Java: ${end.threw}`);
    else {
      const c = caught.find((x) => x.caught!.replace(/^CalcStack\$/, "") === s.threw);
      const next = T.steps[T.steps.indexOf(s) + 1];
      ok("narration", c && W.lineList(next.line).includes(c.at!), `${name}: ${s.threw} is caught at the line the next step shows: ${JSON.stringify(c)}`);
    }
  }
  const printed = name === "swap" ? calc(T.input + "\n").out : lines(jrun(build(files).dir, [cls]).stdout);
  ok("narration", JSON.stringify(T.steps.filter((s) => s.out !== undefined).map((s) => s.out)) === JSON.stringify(printed), `${name}: the steps print what the program prints: ${printed}`);
  countFacts(T);
}
console.log(`narration: ${Object.keys(W.TRACES).length} code steppers, ${traceFacts} stated facts matched to real runs`);

/* ---------------------------------------------------------------- 5. answer keys */
const yn = (b: unknown) => (b ? "yes" : "no");
const EXPECT = {
};
for (const [id, want] of Object.entries(EXPECT)) ok("keys", keys[id] && String(keys[id].answer).split("|")[0] === String(want), `${id}: key ${keys[id]?.answer}, the run says ${want}`);
// pop kept its promise on 6 s: the swap's run (matched step by step above) shows the stack empty before the throwing pop
// and empty where main catches it
{
  const stackAt = (k: number) => W.TRACES.swap.steps[k].state?.find(([n]) => n === "stack")?.[1];
  keyIs("cse331-w6-s5-qc-pop", stackAt(5) === "[]" && /StackEmpty/.test(W.TRACES.swap.steps[6].threw ?? "") && stackAt(7) === "[]" ? "yes" : "no");
}
// every key grades as correct; every listed wrong answer grades as wrong and shows its own feedback
for (const [k, spec] of Object.entries(keys)) {
  if (spec.type === "self") continue;
  ok("feedback", G.grade(spec, String(spec.answer).split("|")[0]).status === "correct", `${k}: the key grades as correct`);
  for (const mc of spec.misconceptions || []) for (const w of mc.when.split("|")) {
    const g = G.grade(spec, w);
    ok("feedback", g.status === "incorrect" && g.feedbackKind === mc.kind && g.message === mc.message, `${k}: wrong answer ${w} should show "${mc.message}"; shows ${g.status} ${g.feedbackKind}: "${g.message}"`);
  }
}
{
  const items = new Set([...html.matchAll(/<div class="check" data-id="([^"]+)"/g)].map((m) => m[1]));
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.add(`${t[1]}.${p[1]}`);
  for (const id of items) ok("keys", id in keys, `${id} has no key`);
  for (const id of Object.keys(keys)) ok("keys", items.has(id), `key ${id} has no item on the page`);
  for (const [id, spec] of Object.entries(keys)) if (spec.type === "choice") {
    const m = new RegExp(`data-id="${id.split(".")[0]}"[\\s\\S]*?(?:</article>|<p class="feedback")`).exec(html)![0];
    let opts: string[];
    if (id.includes(".")) { const p = new RegExp(`data-part="${id.split(".")[1]}" data-options="([^"]*)"`).exec(m); opts = p ? ent(p[1]).split("|").map((o: string) => o.split(":")[0]) : []; }
    else opts = [...m.matchAll(/data-option="([^"]+)"/g)].map((x) => x[1]);
    ok("keys", opts.includes(spec.answer!) && (spec.misconceptions || []).every((mc) => opts.includes(mc.when)), `${id}: options ${opts} hold the key ${spec.answer} and every misconception`);
  }
  // yes/no and data-options parts must not end in an empty option
  ok("keys", !/data-options="[^"]*\|"/.test(html), "no data-options list ends in an empty option");
}
console.log(`keys: ${counts.keys} checks; feedback: ${counts.feedback} checks`);

/* ---------------------------------------------------------------- 6. names and refs */
{
  const rendered = (h: string) => {
    const attrs = [...h.matchAll(/\b(?:data-label|data-template|data-placeholder|aria-label|title)="([^"]*)"/g)].map((m) => ent(m[1]));
    const opts = [...h.matchAll(/data-options="([^"]*)"/g)].flatMap((m) => ent(m[1]).split("|").map((o) => o.slice(o.indexOf(":") + 1)));
    const inline = (t: string) => t.replace(/<code>([^<]*)<\/code>/g, " $1 ");
    const body = inline(h.replace(/<pre[\s\S]*?<\/pre>|<kbd[\s\S]*?<\/kbd>/g, " ")).replace(/<[^>]+>/g, " ");
    return [ent(body), ...attrs, ...opts].map((t) => inline(t).replace(/<[^>]+>/g, " ")).join("\n");
  };
  const narration = (h: string) => [...h.matchAll(/data-trace="([^"]+)"/g)].flatMap((m) => [W.TRACES[m[1]].start, ...W.TRACES[m[1]].steps.flatMap((s) => [s.note, s.cmp || ""])]).join("\n");
  const feedback = (id: string) => Object.entries(keys).filter(([k]) => k === id || k.startsWith(id + ".")).flatMap(([, k]) => (k.misconceptions || []).map((mc) => mc.message)).join("\n");
  const units: { id: string; page: string; html: string; text?: string }[] = [];
  for (const page of html.matchAll(/<section class="page" id="([^"]+)"[^>]*>([\s\S]*?)(?=<section class="page"|<\/main>)/g)) {
    let rest = page[2];
    const cut = (re: RegExp) => { for (const u of rest.matchAll(re)) units.push({ id: u[1], page: page[1], html: u[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g);
    units.push({ id: page[1], page: page[1], html: rest });
  }
  for (const u of units) u.text = `${rendered(u.html)}\n${narration(u.html)}\n${feedback(u.id)}`;
  const namesIn = (text: string) => {
    const out = new Map<string, string>();
    const add = (nm: string, i: number) => { if (!out.has(nm)) out.set(nm, text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")); };
    // a lone capital letter; "A" only where it can't be the article (end of a phrase, or "A and B", "A is", …)
    const REF_NEXT = /^(?:\s*(?:$|[.,;:)!?>])|\s+(?:and|or|is|are|as|or a|expected|itself)\b)/;
    for (const m of text.matchAll(/(?<![\w'’.\-\/[=⌃#])([A-Z])(?![\w'’\-\]#])/g)) if (m[1] !== "A" || REF_NEXT.test(text.slice(m.index + 1))) add(m[1], m.index);
    for (const m of text.matchAll(/(?<![\w-])([A-Z]\d)(?![\w-])/g)) add(m[1], m.index);
    for (const m of text.matchAll(/\b(?:[Ss]pec|[Tt]est|[Cc]heck|[Ii]mplementation|[Tt]riple|[Ee]xample|[Dd]eclaration)s? ([A-Z]|\d)\b(?! (?:of|to|tests|lines?|times|students|ways|parts|short|exercises|steps|numbers|messages|items|requests|keystrokes|pages|elements))/g)) add(m[0], m.index);
    return out;
  };
  const MEANS: Record<string, string> = { A: "a supertype (the class a subtype stands in for)", B: "a subtype", E: "the queue's type parameter, its element type", P: "cheapest's type parameter", T: "a type parameter (max, copy, Comparable<T>)" };
  const DEFINED: Record<string, RegExp> = {
    A: /Here A is|class B extends A|&lt;P extends A&gt;|List&lt;\? extends A&gt;|List&lt;A&gt;/,
    B: /Here A is <code>\w+<\/code> and B is|class B extends A|List&lt;\? super B&gt;|List&lt;B&gt;/,
    E: /&lt;E&gt;|Queue&lt;E&gt;/, P: /&lt;P( extends (A|Product))?&gt;/, T: /&lt;T( extends Comparable&lt;T&gt;)?&gt;|Comparable&lt;T&gt;/,
  };
  let found = 0;
  for (const u of units) for (const [nm, where] of namesIn(u.text!)) {
    if (/^(?:Task|Reading|Lecture|Section|Homework|Exercise)s? /i.test(nm)) continue;
    if (/-code$/.test(u.page) || u.page === "cheatsheet") continue;
    found++;
    ok("names", nm in MEANS, `${u.id} (#${u.page}) uses "${nm}", which names nothing this week: …${where}…`);
    if (nm in MEANS) ok("names", DEFINED[nm].test(u.html), `${u.id} (#${u.page}) uses "${nm}" (${MEANS[nm]}) without defining it there: …${where}…`);
  }
  console.log(`names: ${units.length} units searched, ${found} letter names found, each defined where it's used`);

  const listings = (h: string) => {
    const out: { nos: number[]; text: string; lecture: boolean }[] = [];
    for (const m of h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)) {
      const nos = [...m[3].matchAll(/<span class="no">(\d+)<\/span>/g)].map((x) => Number(x[1]));
      const text = ent(m[3].replace(/<\/div>/g, "\n").replace(/<span class="no">\d*<\/span>/g, "").replace(/<[^>]+>/g, ""));
      out.push({ nos: nos.length ? nos : range(1, text.split("\n").length), text, lecture: !/data-not-lecture/.test(m[2]) });
    }
    for (const m of h.matchAll(/data-trace="(\w+)"/g)) { const T = W.TRACES[m[1]]; const nos = ranges(T.show); out.push({ nos, text: nos.map((n) => SRC[T.file][n - 1]).join("\n"), lecture: true }); }
    return out;
  };
  const METHODS = ["show", "update", "load", "post", "filter", "step", "parse", "pop", "push", "equals", "hashCode", "seconds", "nanos", "join", "next", "waiting", "cheapest", "total", "addMints", "copy", "max", "same", "removeDuplicates", "setWidth", "setHeight", "getPrice", "getName", "compareTo"];
  const SAYS = /^\s*(?:, (?:the|its)\b|(?:, which\s+)?(?:computes|did|as|returns|draws|assigns|asks|runs|reads|adds|takes|throws|swaps|prints|compares|calls|declares|keeps|finds|removes|pushes|pops|changes|is|on a|written|from|for|before)\b)/;
  let refs = 0;
  for (const u of units) {
    if (/-code$/.test(u.page) || u.page === "cheatsheet") continue;
    const L = listings(u.html), text = ent(u.html.replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " "));
    for (const m of text.matchAll(/\b[Ll]ines? (\d+)(?: (?:to|and) (\d+))?/g)) for (const n of [m[1], m[2]].filter(Boolean).map(Number)) { refs++; ok("refs", L.some((l) => l.lecture && l.nos.includes(n)), `${u.id} (#${u.page}) says "${m[0]}" but shows no line ${n}`); }
    const code = L.map((l) => l.text).join("\n");
    if (!/-(?:qc|p)-/.test(u.id)) continue;
    for (const name of new Set([...u.html.matchAll(/<code>(?:[\w.]+\.)?(\w+)(?:\([^<]*\))?<\/code>/g)].map((m) => m[1]).filter((x) => METHODS.includes(x)))) {
      refs++;
      const stated = [...u.html.matchAll(new RegExp(`<code>(?:[\\w.]+\\.)?${name}(?:\\([^<]*\\))?</code>([^<]*)`, "g"))].some((m) => SAYS.test(m[1]));
      ok("refs", new RegExp(`\\b${name}\\(`).test(code) || stated, `${u.id} (#${u.page}) names ${name} without its code or a sentence saying what it does`);
    }
  }
  console.log(`refs: ${refs} references to lines and methods, each backed in its own unit`);
  ok("names", !/\bslides?\b/i.test(rendered(html.replace(/<!--[\s\S]*?-->/g, ""))), "no page points at the slides");
  ok("names", !/class="notes"|teaching notes|talking points/i.test(html.replace(/<!--[\s\S]*?-->/g, "")), "no teaching notes");
  ok("names", !/<ol class="steps/.test(html), "boards are div.steps.board > ol, never ol.steps");
}

/* ---------------------------------------------------------------- 7. the code pages and their excerpts */
// What each unit of a session's pages must show, and nothing else: "File:ranges", "copy@File:ranges" for the rows of a
// changed copy (sim.ts VARIANTS). Units: a problem or quick check by its id, "<page>:example" for a page's worked
// example, "<page>" for the rest. A stepper shows the lines of its trace.
const SHOWS: Record<string, string[]> = {
  "l15-drawing:example": ["first:8-25,41-51,54"],
  "cse331-w6-l15-qc-three": ["first:43-51"],
  "cse331-w6-l15-qc-post": ["first:10-18,36-37"],
  "l15-variable:example": ["app:13,18-29,33-42,58"],
  "cse331-w6-l15-qc-twice": ["app:18-29,33-36"],
  "l15-invariant:example": ["app:8-13,33-36"],
  "l15-react:example": ["app:13,18-29,33-36,58", "react:9-30"],
  "cse331-w6-l15-qc-filter": ["react:19-20"],
  "cse331-w6-l15-qc-onchange": ["react:23-24"],
  "cse331-w6-l15-p-ri": ["app:8-13,57-59"],
  "cse331-w6-l15-p-empty": ["app:44-55"],
  "s5-throw:example": ["Calculator:17-39,46-72", "swapFixed@Calculator:64-68"],
  "cse331-w6-s5-qc-swap-two": ["Calculator:64-68"],
  "s5-translate:example": ["Calculator:32-36,69-71,79-86", "parseNoCatch@Calculator:79-86", "catchAll@Calculator:32-36"],
  "cse331-w6-s5-qc-abc-p": ["Calculator:79-86"],
  "cse331-w6-s5-qc-pop": ["Calculator:64-68"],
  "cse331-w6-s5-p-coverage": ["ArrayUtils:4-29"],
  "l16-value:example": ["Queues:24-41"],
  "cse331-w6-l16-qc-alias": ["Queues:24-28"],
  "l16-override:example": ["durOverload@Duration:32-44", "Duration:32-39,47-55"],
  "cse331-w6-l16-qc-declared": ["durOverload@Duration:34-36"],
  "l16-hash:example": ["durNoHash@Duration:40-44", "Duration:41-44,47-51,55"],
  "l16-subclass:example": ["Duration:32-39", "NanoDuration:2-3,25-28,30-37", "nanoSuper@NanoDuration:30-37", "NanoComposed:2-4"],
  "cse331-w6-l16-qc-composed": ["NanoComposed:31-38"],
  "l16-mutable": ["HelpQueue:31-38", "LinkedQueue:70-81"],
  "l16-mutable:example": ["EqualQueues:41-43,47-49"],
  "cse331-w6-l16-qc-instanceof": ["LinkedQueue:71-73"],
  "cse331-w6-l16-qc-onesided": ["linkedNoEq@LinkedQueue:70-81"],
  "l17-cast": ["ObjectQueue:34,40,47"],
  "l17-cast:example": ["ObjectQueue:20-32"],
  "cse331-w6-l17-qc-late": ["oqLate@ObjectQueue:22-30"],
  "cse331-w6-l17-qc-nocast": ["ObjectQueue:29,47"],
  "l17-generic": ["GenericQueue:43,53,61,64,68-69"],
  "l17-generic:example": ["GenericQueue:20-22,26,31-34", "gqInt@GenericQueue:22", "gqPrim@GenericQueue:31"],
  "cse331-w6-l17-qc-ticket": ["gqStringTicket@GenericQueue:31-32"],
  "cse331-w6-l17-qc-waiting": ["GenericQueue:64"],
  "l17-bound:example": ["cheapUnbounded@Cheapest:38-41", "Cheapest:28-31,34-46"],
  "cse331-w6-l17-qc-name": ["cheapName@Cheapest:38-39,45"],
  "l17-invariant:example": ["ListCarts:22-29", "ArrayCarts:17-24"],
  "l17-wildcard:example": ["Carts:29-30,38-45,47-53", "cartsExact@Carts:38-45", "Table:20-23"],
  "l17-erasure:example": ["Erasure:20-28", "erasureString@Erasure:27"],
  "cse331-w6-l17-qc-empty": ["EqualQueue:96-102"],
  "cse331-w6-l17-qc-why": ["EqualQueue:97-98"],
};
const SESSIONS: Record<string, { code: string; pages: string[] }> = {
  l15: { code: "l15-code", pages: ["l15-goals", "l15-drawing", "l15-variable", "l15-invariant", "l15-react", "l15-practice"] },
  s5: { code: "s5-code", pages: ["s5-goals", "s5-subtypes", "s5-throw", "s5-translate", "s5-practice"] },
  l16: { code: "l16-code", pages: ["home", "l16-goals", "l16-value", "l16-override", "l16-hash", "l16-subclass", "l16-mutable", "l16-practice"] },
  l17: { code: "l17-code", pages: ["l17-goals", "l17-words", "l17-cast", "l17-generic", "l17-bound", "l17-invariant", "l17-wildcard", "l17-erasure", "l17-practice"] },
};
{
  const blocks = (h: string) => [...h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => ({
    cls: m[1].trim().split(/\s+/).filter(Boolean), attrs: m[2], body: m[3],
    file: /data-file="(\w+)"/.exec(m[2])?.[1], changed: /data-changed="(\w+)"/.exec(m[2])?.[1],
    rows: [...m[3].matchAll(/<div class="ln([^"]*)"><span class="no">(\d*)<\/span><span class="src">([\s\S]*?)<\/span><\/div>/g)].map((r) => {
      const src = ent(r[3].replace(/<[^>]+>/g, ""));
      return { kind: r[1].trim(), n: r[2] ? Number(r[2]) : null, src: src.trim() ? src : "" };
    }),
  }));
  const label = (b: ReturnType<typeof blocks>[number]) => `${b.file || "?"}${b.changed ? `(${b.changed})` : ""} from line ${b.rows.find((r) => r.n)?.n}`;
  const CODE: Record<string, Record<string, string>> = { // what each code page shows of each file
    "l15-code": { page: "1-16", first: "8-55", app: "1-59", react: "1-30" },
    "s5-code": { Calculator: "1-87", CalcStack: "1-78", ArrayUtils: "4-29" },
    "l16-code": { Queues: "21-43", Duration: "1-57", NanoDuration: "1-45", NanoComposed: "1-51", HelpQueue: "1-39", LinkedQueue: "70-81", EqualQueues: "23-50", Same: "1-27", CountedDuration: "1-28" },
    "l17-code": { Product: "1-45", ObjectQueue: "20-32,34-57", GenericQueue: "18-36,39-93", Cheapest: "17-32,34-46", ListCarts: "20-31", ArrayCarts: "15-26", Carts: "29-30,32-35,38-53", Table: "20-23", Erasure: "20-28", Max: "23-36", Assignments: "19-23", Numbers: "18-21", Copy: "28,32-41", EqualQueue: "17-29,96-107" },
  };
  const codeOf: Record<string, Record<string, Map<number, string>>> = {};
  for (const [sess, { code }] of Object.entries(SESSIONS)) {
    codeOf[sess] = {};
    for (const b of blocks(pageOf(code))) {
      if (/data-not-lecture/.test(b.attrs)) continue;
      ok("code-page", b.cls.includes("listing") && b.file! in SRC, `#${code}: a listing that isn't a course file: ${label(b)}`);
      const seen = codeOf[sess][b.file!] ||= new Map<number, string>();
      const want = b.rows.map((r) => SRC[b.file!][r.n! - 1] ?? "");
      const d = Math.min(...want.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
      b.rows.forEach((r, i) => {
        ok("code-page", r.n && !r.kind && !seen.has(r.n), `#${code} ${b.file}: row ${r.n} is numbered once and unmarked`);
        ok("code-page", r.src === want[i].slice(d) || (!r.src && !want[i].trim()), `#${code} ${b.file} line ${r.n} is ${JSON.stringify(r.src)}; the file has ${JSON.stringify(want[i])}`);
        if (i) ok("code-page", r.n === b.rows[i - 1].n! + 1, `#${code} ${b.file}: line ${r.n} follows ${b.rows[i - 1].n} in one listing`);
        seen.set(r.n!, r.src);
      });
    }
    for (const [f, rs] of Object.entries(CODE[code])) {
      const want = ranges(rs), got = [...(codeOf[sess][f] || new Map<number, string>()).keys()].sort((a, b) => a - b);
      ok("code-page", JSON.stringify(want) === JSON.stringify(got), `#${code} shows lines ${rs} of ${f}: ${got.length} lines shown`);
    }
    ok("code-page", Object.keys(codeOf[sess]).every((f) => f in CODE[code]), `#${code} shows only the files CODE lists`);
    console.log(`code page #${code}: ${Object.keys(codeOf[sess]).join(", ")} line for line`);
  }

  // The rows of a copy, as (number, text)
  const copyRows = (v: string) => { const V = W.VARIANTS[v], L = SRC[V.file], out: { n: number; t: string }[] = []; L.forEach((l, i) => { const n = i + 1; if (n in V.replace) V.replace[n].split("\n").forEach((t) => out.push({ n, t })); else out.push({ n, t: V.blank.includes(n) ? "" : l }); }); return out; };
  const changes = (v: string, n: number) => { const V = W.VARIANTS[v]; return V.blank.includes(n) || n in V.replace; };
  const keeps = (v: string, n: number) => { const V = W.VARIANTS[v]; return n in V.replace && V.replace[n].split("\n")[0] === SRC[V.file][n - 1]; };
  let excerpts = 0, changed = 0, other = 0;
  for (const [sess, { pages }] of Object.entries(SESSIONS)) for (const id of pages) for (const b of blocks(pageOf(id))) {
    if (/data-not-lecture/.test(b.attrs)) { other++; continue; }
    ok("excerpts", b.cls.includes("excerpt") && b.rows.length > 0 && b.file! in SRC, `#${id}: a listing that isn't an excerpt of a course file (mark it data-not-lecture if it isn't one): ${label(b)}`);
    const listing = codeOf[sess][b.file!];
    ok("excerpts", listing, `#${id}: ${b.file} isn't on #${SESSIONS[sess].code}`);
    const v = b.changed;
    ok("excerpts", !v || (W.VARIANTS[v] && W.VARIANTS[v].file === b.file), `#${id} ${label(b)}: data-changed="${v}" names no copy of ${b.file} in sim.ts`);
    if (v) ok("excerpts", ranFor.has(v), `#${id} ${label(b)}: no check runs the ${v} copy for the answer its unit states`);
    if (v) changed++; else excerpts++;
    const crow = v ? copyRows(v) : null;
    let dedent: number | null = null, last: ReturnType<typeof blocks>[number]["rows"][number] | null = null, skipped = false, added = 0;
    for (const r of b.rows) {
      if (r.n === null) {
        ok("excerpts", r.src.trim() === "..." && last !== null && !skipped, `#${id} ${label(b)}: a row with no number must be "..." between two numbered rows`);
        skipped = true; dedent = null; continue;
      }
      ok("excerpts", !r.kind || v, `#${id} ${label(b)}: line ${r.n} is marked ${r.kind}, but the excerpt isn't a changed copy`);
      if (last !== null) {
        const step = r.n - last.n!;
        const same = step === 0 && r.kind === "added" && (last.kind === "removed" || last.kind === "added" || keeps(v!, r.n));
        ok("excerpts", skipped ? step > 1 : step === 1 || same, `#${id} ${label(b)}: line ${r.n} follows line ${last.n}${skipped ? " across a ... that skips nothing" : " with no ... for the lines skipped"}`);
      }
      if (last === null || last.n !== r.n) added = 0;
      last = r; skipped = false;
      let want: string | undefined;
      if (r.kind === "removed") { ok("excerpts", v && changes(v, r.n) && !keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is marked removed, but the ${v} copy keeps it`); want = SRC[b.file!][r.n - 1]; }
      else if (r.kind === "added") { const news = crow!.filter((x) => x.n === r.n).map((x) => x.t); const off = keeps(v!, r.n) ? 1 : 0; ok("excerpts", changes(v!, r.n), `#${id} ${label(b)}: line ${r.n} is marked added, but the ${v} copy doesn't change it`); want = news[off + added++]; }
      else { if (v) ok("excerpts", !changes(v, r.n) || keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is shown unmarked, but the ${v} copy changes it`); ok("excerpts", !listing || listing.has(r.n), `#${id} ${label(b)}: line ${r.n} isn't on #${SESSIONS[sess].code}`); want = SRC[b.file!][r.n - 1]; }
      want ??= "";
      if (!r.src || !want.trim()) { ok("excerpts", !r.src && !want.trim(), `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`); continue; }
      if (dedent === null) { dedent = want.length - r.src.length; }
      ok("excerpts", dedent >= 0 && want === " ".repeat(dedent) + r.src, `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`);
    }
    ok("excerpts", !skipped, `#${id} ${label(b)} ends with "..."`);
  }
  for (const [sess, { pages }] of Object.entries(SESSIONS)) for (const id of pages) for (const m of pageOf(id).matchAll(/data-trace="(\w+)"/g)) {
    const T = W.TRACES[m[1]];
    const shown = new Set(ranges(T.show));
    ok("excerpts", codeOf[sess][T.file] && [...shown].every((n) => codeOf[sess][T.file].has(n)), `#${id}: stepper ${m[1]} shows ${T.file} lines ${T.show}, which aren't all on #${SESSIONS[sess].code}`);
    for (const s of T.steps) for (const l of W.lineList(s.line)) ok("excerpts", shown.has(l), `stepper ${m[1]}: step "${s.line}" lights line ${l}, which it doesn't show`);
  }
  console.log(`excerpts: ${excerpts} excerpts and ${changed} changed copies on the sessions' pages are slices of their code pages; ${other} listings aren't course files`);

  const examplesOf = (h: string) => {
    const out: string[] = [];
    for (let i = h.indexOf('<div class="example">'); i >= 0; i = h.indexOf('<div class="example">', i + 1)) {
      const tag = /<div\b|<\/div>/g;
      tag.lastIndex = i + 4;
      for (let depth = 1, m; depth && (m = tag.exec(h));) depth += m[0] === "</div>" ? -1 : 1;
      out.push(h.slice(i, tag.lastIndex));
    }
    return out;
  };
  const fine: { id: string; page: string; html: string }[] = [];
  for (const { pages } of Object.values(SESSIONS)) for (const page of pages) {
    let rest = pageOf(page);
    const cut = (re: RegExp, id: (m: RegExpMatchArray) => string) => { for (const m of rest.matchAll(re)) fine.push({ id: id(m), page, html: m[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g, (m) => m[1]);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g, (m) => m[1]);
    examplesOf(rest).forEach((h, k) => { fine.push({ id: `${page}:example${k ? k + 1 : ""}`, page, html: h }); rest = rest.replace(h, " "); });
    fine.push({ id: page, page, html: rest });
  }
  const shownIn = (h: string) => {
    const seen = new Map<string, number>();
    const count = (key: string) => seen.set(key, (seen.get(key) || 0) + 1);
    for (const b of blocks(h)) {
      if (/data-not-lecture/.test(b.attrs)) continue;
      for (const n of new Set(b.rows.filter((r) => r.n).map((r) => r.n))) count(`${b.changed ? b.changed + "@" : ""}${b.file}:${n}`);
    }
    for (const m of h.matchAll(/data-trace="(\w+)"/g)) { const T = W.TRACES[m[1]]; ranges(T.show).forEach((n) => count(`${T.file}:${n}`)); }
    return seen;
  };
  if (process.argv.includes("--draft-shows")) {
    const compact = (ns: number[]) => { const out: [number, number][] = []; ns.sort((a: number, b: number) => a - b).forEach((n: number) => { const l = out.at(-1); if (l && l[1] === n - 1) l[1] = n; else out.push([n, n]); }); return out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(","); };
    for (const u of fine) { const by: Record<string, number[]> = {}; for (const k of shownIn(u.html).keys()) { const [w, n] = k.split(/:(?=\d+$)/); (by[w] ||= []).push(Number(n)); } if (Object.keys(by).length) console.log(`  "${u.id}": [${Object.entries(by).map(([w, ns]) => `"${w}:${compact(ns)}"`).join(", ")}],`); }
  }
  const listed = (specs: string[]) => new Set(specs.flatMap((sp) => { const [where, rs] = sp.split(/:(?=[\d,-]+$)/); return ranges(rs).map((n) => `${where}:${n}`); }));
  const brief = (k: Iterable<string>) => [...k].join(" ") || "none";
  let shows = 0;
  for (const u of fine) {
    const seen = shownIn(u.html), want = SHOWS[u.id];
    if (!want) { ok("shows", seen.size === 0, `${u.id} (#${u.page}) shows course code but SHOWS doesn't list what it must show: ${brief(seen.keys())}`); continue; }
    shows++;
    const need = listed(want);
    const missing = [...need].filter((k) => !seen.has(k)), extra = [...seen.keys()].filter((k) => !need.has(k)), twice = [...seen].filter(([, c]) => c > 1).map(([k]) => k);
    ok("shows", !missing.length, `${u.id} (#${u.page}) must show ${brief(missing)}`);
    ok("shows", !extra.length, `${u.id} (#${u.page}) shows ${brief(extra)}, which its question doesn't use (or add it to SHOWS)`);
    ok("shows", !twice.length, `${u.id} (#${u.page}) shows ${brief(twice)} twice`);
  }
  for (const id of Object.keys(SHOWS)) ok("shows", fine.some((u) => u.id === id), `SHOWS lists ${id}, which no page has`);
  console.log(`shows: ${shows} units each show exactly the lines SHOWS lists, once; ${fine.length - shows} show no course code`);
  for (const v of Object.keys(W.VARIANTS)) ok("excerpts", ranFor.has(v), `sim.ts copy ${v} is never run`);
}

rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real runs`);
process.exit(fails ? 1 : 0);
