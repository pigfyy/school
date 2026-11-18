// Ground truth for CSE 331 week 5 (site/cse331/w05/). Runs the lectures' JavaScript and Java for real.
//   1. The files are the notes' listings: every block of code the Lecture 12, 13 and 14 notes (and slides) print is
//      the same lines, word for word, of one file in checks/cse331/w05/ (java/, js/), at the same numbers. Lecture 13's
//      files are the course repo's; Lecture 12's and 14's are rebuilt around the printed lines, and every line a code
//      page shows is a printed one.
//   2. Lecture 12's app.js, with every line counted, in Node against a fake page and a fetch answered by hand: the
//      event-loop stepper (sim.js TRACES.loop) step by step (lines, what runs, waits, the requests, the list), the home
//      page's two orders, and the keys. DOM facts (textContent vs innerHTML) in a real Chromium.
//   3. The Java: every Lecture 13 and 14 program and changed copy compiled and run (output, traces, exit status, javac's
//      verdicts and messages); Trace and TraceFinally under the debugger (java/Tracer.java) against their code
//      traces, frame for frame; the spec tests (java/CalcProbe.java); Section 4's methods on every small array each RI allows
//      (java/IntSetProbe.java).
//   4. Section 4's removeUntil claims, by brute force: each claim at each point of every run on every small stack.
//      Lecture 14's Halver specs, by brute force over n.
//   5. Every answer key; every key grades as correct, and every listed wrong answer shows its own feedback.
//   6. Names: a letter name only where the same unit defines it, one meaning all week. Refs: a unit that says
//      "line N" shows line N. No slide references, no teaching notes, no <ol class="steps"> (the core reads
//      .steps > ol).
//   7. The code pages (#l12-code, #l13-code, #l14-code) are the files line for line. Every other listing on a
//      lecture's pages is a slice of its code page (excerpts, changed copies, steppers), and each unit shows exactly
//      the lines SHOWS lists, once.
// Usage: bun checks/cse331/w05/verify.ts   (java 17+; uses javac, else `java -m jdk.compiler`)
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { W5Sim as W } from "../../../site/cse331/w05/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w05/keys.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../../site/cse331/w05/index.html"), "utf8");
const text = (f: string) => readFileSync(join(here, `../../../materials/cse331/w05/text/${f}.txt`), "utf8").split("\n");
const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#10;/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ranges = (spec: string) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b); });

// What each unit of a lecture's pages must show, and nothing else: "File:ranges", "copy@File:ranges" for the rows of
// a changed copy (sim.js VARIANTS). Units: a problem or quick check by its id, "<page>:example" for a page's worked
// example, "<page>:<case>" for a row of a case table, "<page>" for the rest. A stepper shows the lines of its trace.
const SHOWS: Record<string, string[]> = {
  home: ["app:19-23"],
  "l12-dom": ["page:6-14"],
  "l12-dom:example": ["app:8-16"],
  "cse331-w5-l12-qc-text": ["app:11-15"],
  "cse331-w5-l12-qc-inner": ["innerHtml@app:11-15"],
  "l12-fetch": ["app:18-23"],
  "cse331-w5-l12-qc-noasync": ["noAsync@app:19-23,39-40"],
  "l12-loop:example": ["app:8-16,19-23,26-37,39-40"],
  "cse331-w5-l12-qc-pieces": ["app:26-37"],
  "l12-client": ["Guestbook:15-20"],
  "l12-client:example": ["app:11-13,21"],
  "cse331-w5-l12-qc-404": ["Guestbook:46,49,52,58-61"],
  "cse331-w5-l12-p-visit": ["page:13", "app:19-20,39-40"],
  "cse331-w5-l12-p-order": ["app:19-23,34-35"],
  "cse331-w5-l12-p-async": ["noAsync@app:19-23,39-40"],
  "cse331-w5-l12-p-json": ["Guestbook:87-95"],
  "cse331-w5-l12-p-manual": ["Guestbook:18", "app:11-13,21"],
  "l13-stack:example": ["Trace:10-31"],
  "cse331-w5-l13-qc-frame": ["Trace:19-23"],
  "l13-catch:example": ["TraceFinally:5-34"],
  "cse331-w5-l13-qc-finally": ["TraceFinally:18-26"],
  "cse331-w5-l13-qc-fdone": ["TraceCatch:7-15,18-22"],
  "l13-class": ["CalcStack:75,82,89,96", "Calculator:57-61"],
  "l13-class:example": ["Calculator:88-89", "ListStack:70-72"],
  "cse331-w5-l13-qc-order": ["catchOrder@Calculator:57-62"],
  "cse331-w5-l13-qc-status": ["TraceSwallow:7-14"],
  "l13-claim": ["CalcStack:60-69", "CalcStackTest:46-54"],
  "l13-claim:example": ["ListStack:65-75", "DraftStack:67-77"],
  "cse331-w5-l13-qc-draft": ["DraftStack:67-77"],
  "cse331-w5-l13-qc-five": ["ListStack:65-69"],
  "cse331-w5-l13-p-catch": ["TraceCatch:7-15,18-29"],
  "cse331-w5-l13-p-notry": ["noTry@Calculator:57-61", "Calculator:88-89", "ListStack:70-72"],
  "cse331-w5-l13-qc-wide": ["TraceSwallow:7-14"],
  "cse331-w5-l13-p-parse": ["Calculator:57-61,90-91,100-107"],
  "cse331-w5-l13-p-draft": ["DraftStack:67-77", "CalcStackTest:46-54"],
  "l14-dispatch:example": ["Products:15-23,25-32,50-53,55-59,75-78", "fixedToString@Products:55-59"],
  "l14-behavioral:example": ["IndexOf:16-18,20-28,49-56,58-65,79-88"],
  "cse331-w5-l14-qc-first": ["IndexOf:31-47"],
  "l14-compiler:example": ["Checks:20-28"],
  "l14-square:example": ["Shapes:14-23,57-64,82-90"],
  "l14-square": ["ImmutableShapes:49-55", "ComposedSquare:77-84,96-103"],
  "cse331-w5-l14-qc-immutable": ["ImmutableShapes:49-55"],
  "cse331-w5-l14-p-widen": ["Shapes:14-23,86-90"],
};
const LECTURES: Record<string, { code: string; pages: string[] }> = {
  l12: { code: "l12-code", pages: ["home", "l12-goals", "l12-dom", "l12-fetch", "l12-loop", "l12-client", "l12-practice"] },
  l13: { code: "l13-code", pages: ["l13-goals", "l13-stack", "l13-catch", "l13-class", "l13-claim", "l13-practice"] },
  l14: { code: "l14-code", pages: ["l14-goals", "l14-words", "l14-dispatch", "l14-behavioral", "l14-compiler", "l14-square", "l14-practice"] },
};

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 60) console.log(`MISMATCH [${group}]:`, msg); } };
const ranFor = new Map<string, string>();
const ran = (v: string, what: string) => { ranFor.set(v, what); return v; };

const work = mkdtempSync(join(tmpdir(), "cse331-w5-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
function javac(dir: string, files: string[], debug = false) {
  const flags = [...(debug ? ["-g"] : []), "-nowarn", "-d", dir];
  const [cmd, args]: [string, string[]] = hasJavac ? ["javac", [...flags, ...files]] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...flags, ...files]];
  return spawnSync(cmd, args, { encoding: "utf8", cwd: dir });
}
const JAVA = ["Trace", "TraceCatch", "TraceFinally", "TraceSwallow", "CalcStack", "ListStack", "DraftStack", "Calculator", "CalcStackTest", "Products", "IndexOf", "Checks", "Shapes", "ImmutableShapes", "ComposedSquare"];
const SRC = Object.fromEntries(JAVA.map((f) => [f, readFileSync(join(here, "java", `${f}.java`), "utf8").replace(/\n$/, "").split("\n")]));
SRC.app = readFileSync(join(here, "js", "app.js"), "utf8").replace(/\n$/, "").split("\n");
SRC.page = readFileSync(join(here, "js", "index.html"), "utf8").replace(/\n$/, "").split("\n");
const copyLines = (v: string) => W.applyVariant(SRC[W.VARIANTS[v].file], v);
let dirs = 0;
// A directory with the given files (name -> text), compiled; extra names files from java/ to copy in as they are.
function build(files: Record<string, string>, extra: string[] = [], debug = false) {
  const dir = join(work, `b${dirs++}`);
  mkdirSync(dir);
  for (const [name, t] of Object.entries(files)) writeFileSync(join(dir, `${name}.java`), t + "\n");
  for (const h of extra) copyFileSync(join(here, "java", `${h}.java`), join(dir, `${h}.java`));
  const r = javac(dir, [...Object.keys(files), ...extra].map((n) => `${n}.java`), debug);
  return { dir, ok: r.status === 0, err: r.stderr };
}
const file = (f: string) => ({ [f]: SRC[f].join("\n") });
const copy = (v: string) => ({ [W.VARIANTS[v].file]: copyLines(v).join("\n") });
const jrun = (dir: string, args: string[], input = "") => spawnSync("java", ["-cp", dir, ...args], { input, encoding: "utf8", maxBuffer: 1 << 26 });
const dedent = (lines: string[]) => { const ind = Math.min(...lines.filter((l: string) => l.trim()).map((l: string) => /^ */.exec(l)![0].length)); return lines.map((l: string) => (l.trim() ? l.slice(ind) : "")); };
const same = (a: string[], b: string[]) => JSON.stringify(dedent(a)) === JSON.stringify(dedent(b));

/* ---------------------------------------------------------------- 1. the files are the notes' listings */
// The notes print a listing's numbers as a column that runs into its first line: "15", "16", …, "23public static …".
/** A numbered listing found in the notes or slides: its first and last line numbers and its lines. */
type Printed = { start: number; last: number; lines: string[] };
function notesBlocks(lines: string[]) {
  const out: Printed[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\d+$/.test(lines[i]) || (i && /^\s*\d+$/.test(lines[i - 1]))) continue;
    const start = Number(lines[i]);
    let k = i; while (/^\s*\d+$/.test(lines[k + 1] ?? "") && Number(lines[k + 1]) === Number(lines[k]) + 1) k++;
    const m = /^\s*(\d+)(\S.*|\s+\S.*)$/.exec(lines[k + 1] ?? "");
    if (!m || Number(m[1]) !== Number(lines[k]) + 1) continue;
    const last = Number(m[1]);
    out.push({ start, last, lines: [m[2], ...lines.slice(k + 2, k + 2 + (last - start))] });
  }
  return out;
}
// The slides print each line with its number in front: "96/**", "97 * @modifies this".
function slideBlocks(lines: string[]) {
  const out: Printed[] = [];
  let cur: Printed | null = null;
  for (const l of lines) {
    const m = /^(\d+)(.*)$/.exec(l);
    if (m && cur && Number(m[1]) === cur.last + 1) { cur.lines.push(m[2]); cur.last++; continue; }
    if (cur && cur.lines.length > 1) out.push(cur);
    cur = m ? { start: Number(m[1]), last: Number(m[1]), lines: [m[2]] } : null;
  }
  return out;
}
const PRINTED: Record<string, Set<number>> = {}; // file -> Set of the line numbers some notes or slides block prints
{
  const LEC_FILES: Record<string, string[]> = { 12: ["page", "app", "Guestbook"], 13: ["Trace", "TraceCatch", "TraceFinally", "TraceSwallow", "CalcStack", "ListStack", "DraftStack", "Calculator", "CalcStackTest"], 14: ["Products", "IndexOf", "Checks", "Shapes", "ImmutableShapes", "ComposedSquare"] };
  // Guestbook.java (Lecture 12) is not in the repo: its lines are the notes' blocks.
  SRC.Guestbook = [];
  for (const b of notesBlocks(text("lecture12-notes"))) if ([15, 40, 87].includes(b.start) && /\* Four kinds|handle\(HttpExchange|@return the strings/.test(b.lines.join("\n"))) b.lines.forEach((t, j) => (SRC.Guestbook[b.start + j - 1] = t));
  ok("listing", SRC.Guestbook[14]?.includes("Four kinds") && SRC.Guestbook[39]?.includes("handle") && SRC.Guestbook[86]?.includes("@return the strings"), "Lecture 12's Guestbook.java lines 15, 40 and 87 found in the notes");
  // Changed copies the notes print under their own numbers: matched to the copy they show.
  const SNIPPETS = [
    { lec: 12, start: 3, last: 7, is: () => copyLines(ran("noAsync", "the notes' no-async listing")).slice(18, 23) },
    { lec: 14, start: 51, last: 55, is: () => copyLines(ran("fixedToString", "the notes' ProductsFixed listing")).slice(54, 59) },
  ];
  let blocks = 0;
  for (const [lec, files] of Object.entries(LEC_FILES)) {
    const all = [...notesBlocks(text(`lecture${lec}-notes`)), ...slideBlocks(text(`lecture${lec}-slides`))];
    for (const b of all) {
      const snip = SNIPPETS.find((s) => s.lec === Number(lec) && s.start === b.start && s.last === b.last && same(b.lines, s.is()));
      if (snip) { blocks++; continue; }
      const hit = files.filter((f) => SRC[f].length >= b.last && same(b.lines, SRC[f].slice(b.start - 1, b.last)));
      // a slide may show a line changed in place (innerHTML on line 13): those are listed with their copy
      const isCopy = Object.keys(W.VARIANTS).some((v) => W.VARIANTS[v].file && files.includes(W.VARIANTS[v].file) && copyLines(v).length >= b.last && same(b.lines, copyLines(v).slice(b.start - 1, b.last)));
      // a slide that draws one line two ways ("13  item.textContent = message;13  item.innerHTML = message;")
      const twoWays = b.lines.some((l) => /;\d+\s+\S/.test(l));
      if (!hit.length && (isCopy || twoWays || /Products\.java:17|cart\.add\("skittles"\)/.test(b.lines.join("\n")))) { blocks++; continue; }
      ok("listing", hit.length > 0, `Lecture ${lec}: the block at lines ${b.start}-${b.last} (${JSON.stringify(b.lines[0])}) is no file's lines`);
      for (const f of hit) { PRINTED[f] ||= new Set(); range(b.start, b.last).forEach((n) => PRINTED[f].add(n)); }
      blocks++;
    }
  }
  // the slides draw app.js's line 13 as two lines (textContent, then innerHTML); its copy is checked here
  ok("listing", copyLines("innerHtml")[12] === "    item.innerHTML = message;" && SRC.app[12] === "    item.textContent = message;", "the innerHTML copy changes only line 13");
  // Lecture 13's files are the repo's, as published
  for (const f of LEC_FILES[13]) ok("listing", PRINTED[f]?.size > 0, `${f}.java: some notes block prints it`);
  console.log(`listing: ${blocks} printed blocks in the notes and slides, each matched to its file's lines`);
}

/* ---------------------------------------------------------------- 2. app.js in Node */
// app.js with a probe before every statement line, so the run reports each line as it starts.
const HIT_LINES = [9, 10, 11, 12, 13, 14, 20, 21, 22, 27, 28, 29, 30, 34, 35, 36, 39, 40];
function instrumented(lines: string[]) { return lines.map((l, i: number) => (HIT_LINES.includes(i + 1) ? `__hit(${i + 1});${l}` : l)).join("\n"); }
/** A node of the fake page app.js runs against: only what app.js uses. */
type FakeNode = { tag: string; id?: string; children: FakeNode[]; textContent: string; value: string; onclick: (() => void) | null; appendChild(c: FakeNode): void; innerHTML: string };
function fakePage(name = "bob", message = "hi") {
  const node = (tag: string, id?: string): FakeNode => ({ tag, id, children: [], textContent: "", value: "", onclick: null, appendChild(c: FakeNode) { this.children.push(c); }, set innerHTML(v: string) { if (v !== "") throw new Error("this fake only clears"); this.children = []; } });
  const nodes = { messages: node("ul", "messages"), name: node("input", "name"), message: node("input", "message"), post: node("button", "post") };
  nodes.name.value = name; nodes.message.value = message;
  return { nodes, document: { getElementById: (id: string) => nodes[id as keyof typeof nodes], createElement: (t: string) => node(t) } };
}
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
// One run of app.js. script: events in order: "load" (the browser runs the file), "click", "serveGet"/"servePost"
// (the server handles that request; the book changes on a POST), "arriveGet"/"arrivePost" (its answer reaches the
// browser). Returns every line hit, with a snapshot of the state before it, and the end state.
/** The page and the browser after a line or an event: the list, the requests still waiting, those sent, the message box, the answers. */
type Snap = { list: string[]; waiting: ("load" | "post")[]; sent: string[]; box: string; answers: { get?: string[]; post?: string[] } };
type Pending = { resolve: (r: unknown) => void; body: URLSearchParams | undefined; arrived: boolean; answer?: string[] };
type RunEvent = { line: number; ev?: undefined; before: Snap } | { ev: string; line?: undefined; before: Snap };
async function runApp(lines: string[], script: string[], book0 = ["ada: hello"]) {
  const { nodes, document } = fakePage();
  const book = [...book0], sent: string[] = [], pending: Partial<Record<"get" | "post", Pending>> = {}, events: RunEvent[] = [];
  const snap = (): Snap => ({ list: nodes.messages.children.map((c) => c.textContent), waiting: (Object.keys(pending) as ("get" | "post")[]).filter((k) => !pending[k]!.arrived).map((k) => (k === "get" ? "load" : "post")), sent: [...sent], box: nodes.message.value, answers: Object.fromEntries(Object.entries(pending).map(([k, p]) => [k, p.answer])) });
  const ctx = vm.createContext({ document, URLSearchParams, console, __hit: (n: number) => events.push({ line: n, before: snap() }),
    fetch: (path: string, opts?: { method?: string; body?: URLSearchParams }) => new Promise((resolve) => { const kind = opts && opts.method === "POST" ? "post" : "get"; sent.push(`${kind.toUpperCase()} ${path}`); pending[kind] = { resolve, body: opts && opts.body, arrived: false }; }) });
  let threw: unknown = null;
  for (const a of script) {
    events.push({ ev: a, before: snap() });
    if (a === "load") { try { vm.runInContext(lines.join("\n"), ctx); } catch (e) { threw = e; } }
    if (a === "click" && nodes.post.onclick) nodes.post.onclick();
    if (a === "serveGet") pending.get!.answer = [...book];
    if (a === "servePost") { const f = pending.post!.body!; book.push(`${f.get("name")}: ${f.get("message")}`); pending.post!.answer = [...book]; }
    if (a === "arriveGet" || a === "arrivePost") { const p = pending[a === "arriveGet" ? "get" : "post"]!; p.arrived = true; p.resolve({ status: 200, json: async () => p.answer }); }
    await flush();
  }
  return { events, end: snap(), book, threw, sent };
}
const SLOW = ["load", "click", "serveGet", "servePost", "arriveGet", "arrivePost"];
{
  const T = W.TRACES.loop;
  const r = await runApp(instrumented(SRC.app).split("\n"), SLOW);
  const markers = r.events.map((e, i) => ("ev" in e ? i : -1)).filter((i) => i >= 0);
  // the state right after event index j of r.events: the snapshot before the next line, or the end
  const after = (j: number) => (j + 1 < r.events.length ? r.events[j + 1].before : r.end);
  const EV: Record<string, string> = { "Post is clicked": "click", "load's response arrives": "arriveGet", "post's response arrives": "arrivePost" };
  let at = r.events.findIndex((e) => e.ev === "load");
  const value = (name: string, S: Snap) => ({
    running: () => null, waiting: () => (S.waiting.length ? S.waiting.join(", ") : "nothing"), "requests out": () => S.sent.join(", "),
    list: () => `[${S.list.join(", ")}]`, "message box": () => JSON.stringify(S.box),
    "load's response": () => JSON.stringify(S.answers.get).replace(/","/g, '", "'), "post's response": () => JSON.stringify(S.answers.post).replace(/","/g, '", "'),
  } as Record<string, () => string | null>)[name]?.();
  let facts = 0;
  for (const [k, s] of T.steps.entries()) {
    if (s.ev) { const j = r.events.findIndex((e, i) => i > at && e.ev === EV[s.ev!]); ok("narration", j > at && !r.events.slice(at + 1, j).some((e) => "line" in e), `loop step ${k + 1}: "${s.ev}" comes next in the run`); at = j; }
    const want = W.lineList(s.line);
    const got: number[] = [];
    let j = at + 1;
    while (j < r.events.length && "line" in r.events[j] && want.includes(r.events[j].line!)) { got.push(r.events[j].line!); j++; }
    // a step's lines are the next lines the run starts, and every line it names starts at least once
    ok("narration", got.length > 0 && want.every((n) => got.includes(n)), `loop step ${k + 1} (line ${s.line}): the run starts lines ${got}`);
    const S = after(j - 1);
    for (const [name, v] of s.state || []) {
      facts++;
      if (name === "running") { const idle = !(j < r.events.length && "line" in r.events[j]); const rest = ({ "the rest of load": [19, 23], "the rest of post": [26, 37] } as Record<string, [number, number]>)[v];
        ok("narration", v.startsWith("nothing") ? idle : v === "the file" ? r.events[j]?.line === 40 : rest ? !idle && r.events[j].line! >= rest[0] && r.events[j].line! <= rest[1] : false, `loop step ${k + 1}: running = ${v}`); continue; }
      ok("narration", value(name, S) === v, `loop step ${k + 1}: ${name} = ${v}; app.js: ${value(name, S)}`);
    }
    at = j - 1;
  }
  ok("narration", !r.events.slice(at + 1).some((e) => "line" in e), "the loop stepper covers the whole run");
  ok("narration", markers.length === SLOW.length, "every event of the run was sent");
  console.log(`narration: the event-loop stepper's ${T.steps.length} steps and ${facts} stated values match app.js run in Node`);

  // the home page: each order of the two answers, and every order the loop allows
  for (const first of ["load", "post"] as const) {
    const order = first === "load" ? SLOW : ["load", "click", "serveGet", "servePost", "arrivePost", "arriveGet"];
    const run = await runApp(instrumented(SRC.app).split("\n"), order);
    const H = W.hero(first);
    ok("hero", JSON.stringify(run.end.list) === JSON.stringify(H.list) && JSON.stringify(run.book) === JSON.stringify(H.book), `hero(${first}): page ${JSON.stringify(run.end.list)}, book ${JSON.stringify(run.book)}`);
    // the boxes: which function's lines run after each arrival
    const lastRest = run.events.filter((e) => "line" in e && [22, 35].includes(e.line!)).map((e) => (e.line === 22 ? "the rest of load" : "the rest of post"));
    ok("hero", JSON.stringify(lastRest) === JSON.stringify(H.boxes.slice(2)), `hero(${first}): the rests run in the order ${lastRest}`);
  }
  {
    const o = await runApp(instrumented(SRC.app).split("\n"), ["load", "click", "serveGet", "servePost", "arrivePost", "arriveGet"]);
    const third = o.events.filter((e) => "line" in e && [21, 34].includes(e.line!))[0].line === 34 ? "post" : "load";
    keyIs("cse331-w5-l12-p-order.third", third);
    keyIs("cse331-w5-l12-p-order.shows", o.end.list.includes("bob: hi") ? "yes" : "no");
    keyIs("cse331-w5-l12-p-order.book", o.book.includes("bob: hi") ? "yes" : "no");
  }
  // one visit: the page, line 13's script, the program's own request, the icon
  {
    const v = await runApp(SRC.app, ["load"]);
    const fromApp = v.sent;
    ok("keys", JSON.stringify(fromApp) === '["GET /api/messages"]', `app.js sends one request at load: ${fromApp}`);
    ok("keys", SRC.page[12].includes('<script src="app.js">'), "the page's line 13 names app.js");
    keyIs("cse331-w5-l12-p-visit.count", 2 + fromApp.length + 1);
    keyIs("cse331-w5-l12-p-visit.who", ({ "GET /api/messages": "api" } as Record<string, string>)[fromApp[0]]);
    keyIs("cse331-w5-l12-p-visit.refresh", 0);
    const posts = (await runApp(SRC.app, ["load", "serveGet", "arriveGet"])).sent.filter((s) => s.startsWith("POST")).length;
    ok("keys", posts === 0, "a visit with no click sends no POST");
  }
  // no async: the whole file is refused
  {
    const noAsync = copyLines(ran("noAsync", "app.js without async, run in Node"));
    let syntax = false; try { new vm.Script(noAsync.join("\n")); } catch (e) { syntax = (e as Error).name === "SyntaxError"; }
    ok("keys", syntax, "app.js without async on line 19 is a syntax error");
    const n = await runApp(noAsync, ["load", "click"]);
    keyIs("cse331-w5-l12-qc-noasync", n.sent.length);
    keyIs("cse331-w5-l12-p-async.list", n.end.list.length ? "ada" : "empty");
    ok("keys", SRC.app[38].includes(".onclick = post"), "line 39 hands post to the button");
    keyIs("cse331-w5-l12-p-async.line", SRC.app.findIndex((l) => l.includes(".onclick = post")) + 1);
  }
  // pieces of post: its awaits, plus one
  keyIs("cse331-w5-l12-qc-pieces", SRC.app.slice(25, 37).join("\n").match(/\bawait\b/g)!.length + 1);
  // an object, as text; the manual sentence's line; a promise
  {
    const { document, nodes } = fakePage();
    vm.runInContext(SRC.app.slice(7, 16).join("\n") + '\nshow([{ name: "ada", message: "hello" }]);', vm.createContext({ document }));
    ok("keys", nodes.messages.children[0].textContent + "" === "[object Object]", `an object as text: ${nodes.messages.children[0].textContent}`);
    keyIs("cse331-w5-l12-p-manual.relies", SRC.app.findIndex((l) => l.includes("item.textContent = message")) + 1);
    const p = fetch("http://127.0.0.1:9/").catch(() => {});
    ok("keys", p instanceof Promise, "fetch returns a promise at once");
    keyIs("cse331-w5-l12-qc-promise", "promise");
    keyIs("cse331-w5-l12-qc-next", "arrive");
    keyIs("cse331-w5-l12-qc-thread", "no");
  }
}

// DOM facts in a real Chromium: textContent keeps tags as text; innerHTML parses them
{
  const CHROME = join(homedir(), ".cache/ms-playwright/chromium-1208/chrome-linux64/chrome");
  let facts = null;
  try {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch({ executablePath: existsSync(CHROME) ? CHROME : undefined });
    const pg = await browser.newPage();
    facts = await pg.evaluate(() => {
      const a = document.createElement("li"); a.textContent = "eve: <b>hi</b>";
      const b = document.createElement("li"); b.innerHTML = "eve: <b>hi</b>";
      return { textBold: !!a.querySelector("b"), textShown: a.textContent, innerBold: !!b.querySelector("b"), innerShown: b.textContent };
    });
    await browser.close();
  } catch (e) { console.log(`chromium: ${(e as Error).message.split("\n")[0]}`); }
  ok("keys", facts !== null, "Chromium ran the DOM facts");
  if (facts) {
    ran("innerHtml", "Chromium: innerHTML on line 13");
    keyIs("cse331-w5-l12-qc-text", !facts.textBold && facts.textShown === "eve: <b>hi</b>" ? "typed" : "bold");
    keyIs("cse331-w5-l12-qc-inner", facts.innerBold && facts.innerShown === "eve: hi" ? "bold" : "typed");
  }
}

/* ---------------------------------------------------------------- 3. the Java */
function keyIs(id: string, truth: unknown) { ok("keys", String(keys[id]?.answer).split("|")[0] === String(truth), `${id}: key ${keys[id]?.answer} vs ${truth}`); }
{
  // Lecture 12's json, verbatim from the notes (Guestbook.java 87 to 95), in a probe
  const probe = `import java.util.*;\npublic class JsonProbe {\n${SRC.Guestbook.slice(86, 95).join("\n")}\n    public static void main(String[] a) {\n        System.out.println(json(List.of("Eve: say \\"hi\\"")));\n        System.out.println(json(List.of()));\n    }\n}`;
  const b = build({ JsonProbe: probe });
  ok("java", b.ok, `json probe compiles: ${b.err}`);
  const [eve, empty] = jrun(b.dir, ["JsonProbe"]).stdout.trim().split("\n");
  keyIs("cse331-w5-l12-p-json.out", eve);
  keyIs("cse331-w5-l12-p-json.empty", empty);
  ok("java", JSON.parse(eve)[0] === 'Eve: say "hi"', "the JSON reads back as the message");
  // handle answers by path: /favicon.ico matches none of the three, so the else sends 404
  const handle = SRC.Guestbook.slice(39, 62).join("\n");
  ok("java", ["/", "/app.js", "/api/messages"].every((p) => handle.includes(`path.equals("${p}")`)) && /else \{\s*send\(exchange, 404/.test(handle), "handle tests three paths, else 404");
  keyIs("cse331-w5-l12-qc-404", /else \{\s*send\(exchange, (\d+)/.exec(handle)![1]);
}

// Lecture 13: the four traces, run
const traceRuns: Record<string, ReturnType<typeof jrun>> = {};
{
  const b = build(Object.assign({}, ...["Trace", "TraceCatch", "TraceFinally", "TraceSwallow"].map(file)));
  ok("java", b.ok, b.err);
  for (const n of ["Trace", "TraceCatch", "TraceFinally", "TraceSwallow"]) traceRuns[n] = jrun(b.dir, [n]);
  const notes = text("lecture13-notes").join("\n");
  for (const n of ["Trace", "TraceCatch", "TraceFinally", "TraceSwallow"]) {
    const shown = new RegExp(`\\$ java ${n}\\n([\\s\\S]*?)\\nstep`).exec(notes)?.[1];
    const got = (traceRuns[n].stdout + traceRuns[n].stderr).replace(/\t/g, "    ").trim();
    ok("java", shown && got === shown.trim(), `${n}'s run is the notes' run:\n${got}\n--- notes ---\n${shown}`);
  }
  const T = traceRuns.Trace;
  keyIs("cse331-w5-l13-qc-lines", T.stdout.trim().split("\n").length);
  ok("java", T.status === 1 && /at Trace\.f\(Trace\.java:21\)/.test(T.stderr) && SRC.Trace[20].includes("g(n);"), "Trace exits 1, and f's frame is at line 21, its call of g");
  keyIs("cse331-w5-l13-qc-frame", "call");
  keyIs("cse331-w5-l13-qc-finally", traceRuns.TraceFinally.stdout.split("\n").filter((l: string) => l === "  f: finally").length);
  keyIs("cse331-w5-l13-qc-fdone", traceRuns.TraceCatch.stdout.split("\n").filter((l: string) => l === "  f: done").length === 2 ? "yes" : "no");
  keyIs("cse331-w5-l13-qc-status", traceRuns.TraceSwallow.status);
  keyIs("cse331-w5-l13-qc-wide", traceRuns.TraceSwallow.stderr === "" && traceRuns.TraceSwallow.stdout.includes("main: done") ? "yes" : "no");
  const C = traceRuns.TraceCatch.stdout.split("\n");
  keyIs("cse331-w5-l13-p-catch.next", C[C.indexOf("  f: calling g(0)") + 1]);
  keyIs("cse331-w5-l13-p-catch.status", traceRuns.TraceCatch.status);
  ok("java", SRC.TraceCatch[25].includes("throw new ArithmeticException") && SRC.TraceCatch[19].includes("g(n);") && SRC.TraceCatch[10].includes("f(0);"), "TraceCatch's throw is line 26, f's call of g line 20, main's f(0) line 11");
  keyIs("cse331-w5-l13-p-catch.ended", C.filter((l: string) => l === "  f: done").length === 1 && C.includes("main: done") ? "gf" : "?");
}

// Trace and TraceFinally under the debugger, against their code steppers. A step marked unwind comes after a throw
// nothing catches, which the debugger can't step through: it takes one frame off, and the last one prints Java's trace.
for (const name of ["plain", "finally"]) {
  const T = W.TRACES[name];
  const b = build({ ...file(T.file) }, ["Tracer"], true);
  ok("narration", b.ok, b.err);
  const rows = execFileSync("java", ["-cp", b.dir, "Tracer", T.tracer![0], T.tracer![1], "-cp", b.dir, T.file], { encoding: "utf8" }).trim().split("\n").map((l) => JSON.parse(l));
  const src = SRC[T.file];
  // handlers: each frame's line inside a try gets the try's catch or finally, in brackets
  const tries: { from: number; to: number; tab: string }[] = [];
  src.forEach((l, i) => { if (/^\s*try \{\s*$/.test(l)) { const ind = /^ */.exec(l)![0]; const close = src.findIndex((x, k) => k > i && x.startsWith(ind + "} ")); const m = /\} (catch \((\w+) e\)|finally) \{/.exec(src[close])!; tries.push({ from: i + 2, to: close, tab: m[2] ? `catch ${m[2]}` : "finally" }); } });
  const frameText = ([m, line, n]: [method: string, line: number, n: number | null]) => { const t = tries.find((x) => line >= x.from && line <= x.to); return `${m}${n === null ? "" : `(${n})`} at ${line}${t ? ` [${t.tab}]` : ""}`; };
  const caught = tries.find((t) => t.tab.startsWith("catch"));
  const E = [];
  let flight = null;
  for (const r of rows) {
    if ("exception" in r) { flight = r.exception.replace(/^java\.lang\./, ""); if (E.length) E[E.length - 1].flight = flight; continue; }
    if (!("line" in r) || /^\s*}\s*$/.test(src[r.line - 1])) continue;
    if (flight && caught && r.line === caught.to + 1) flight = null;
    const e = { line: r.line, frames: r.frames.map(frameText), flight, n: r.vars.n };
    const prev = E[E.length - 1];
    // the debugger steps by bytecode: one line can come several times in a row; keep it once
    if (prev && prev.line === e.line && prev.frames.length === e.frames.length && prev.flight === e.flight) { E[E.length - 1] = e; continue; }
    E.push(e);
  }
  const run = traceRuns[T.file];
  const printed = run.stdout.trim().split("\n");
  const stderr = run.stderr.replace(/\t/g, "    ").trim().split("\n");
  let at = 0, outAt = 0, facts = 0, before = null;
  for (const [k, s] of T.steps.entries()) {
    const label = `${name} step ${k + 1}`;
    if (s.unwind) {
      // the frame on top ends; the exception lands on the line where the next frame is waiting
      const want = before!.stack!.slice(1);
      facts++; ok("narration", JSON.stringify(s.stack) === JSON.stringify(want), `${label}: stack ${JSON.stringify(s.stack)}; one frame off: ${JSON.stringify(want)}`);
      ok("narration", String(s.line) === (want.length ? /at (\d+)/.exec(want[0])![1] : ""), `${label}: line ${s.line} is where the top frame waits`);
      facts++; ok("narration", (s.flight || null) === (want.length ? before!.flight : null), `${label}: in flight ${s.flight}`);
      if (!want.length) { facts += s.err!.length; ok("narration", JSON.stringify(s.err) === JSON.stringify(stderr), `${label}: prints ${JSON.stringify(s.err)}; Java: ${JSON.stringify(stderr)}`); }
      before = s;
      continue;
    }
    const want = W.lineList(s.line);
    const got = [];
    while (at < E.length && got.length < want.length && E[at].line === want[got.length]) { got.push(E[at]); at++; }
    ok("narration", got.length === want.length, `${label}: lines ${s.line}; the run: ${E.slice(at - got.length, at - got.length + want.length).map((e) => e.line)}`);
    const last = got[got.length - 1] || {};
    facts++; ok("narration", JSON.stringify(last.frames) === JSON.stringify(s.stack), `${label}: stack ${JSON.stringify(s.stack)}; Java: ${JSON.stringify(last.frames)}`);
    facts++; ok("narration", (last.flight || null) === (s.flight || null), `${label}: in flight ${s.flight}; Java: ${last.flight}`);
    if (s.cmp) { facts++; ok("narration", s.cmp === "n == 0 is true" && last.n === 0 && /if \(n == 0\)/.test(src[last.line - 1]), `${label}: ${s.cmp}`); }
    // the lines printed in the step: the next lines of the real output, one per println it runs
    const prints = got.filter((e) => /System\.out\.println/.test(src[e.line - 1])).length;
    const outs = s.out || [];
    facts += outs.length;
    ok("narration", prints === outs.length && JSON.stringify(outs) === JSON.stringify(printed.slice(outAt, outAt + outs.length)), `${label}: prints ${JSON.stringify(outs)}; Java: ${JSON.stringify(printed.slice(outAt, outAt + prints))}`);
    outAt += prints;
    before = s;
  }
  ok("narration", at === E.length && outAt === printed.length, `the ${name} stepper covers the whole run (${at} of ${E.length} lines, ${outAt} of ${printed.length} printed)`);
  ok("narration", run.stderr === "" || T.steps.at(-1)!.err, `the ${name} stepper ends with Java's trace when the run prints one`);
  if (name === "plain") {
    // the trace Java prints is the stack at the throw, frame for frame
    const thrown = T.steps.find((s) => s.flight)!.stack!.map((f: string) => /^(\w+)\S* at (\d+)/.exec(f)!.slice(1).join(":"));
    const traced = stderr.slice(1).map((l: string) => /at Trace\.(\w+)\(Trace\.java:(\d+)\)/.exec(l)!.slice(1).join(":"));
    ok("narration", JSON.stringify(thrown) === JSON.stringify(traced), `plain: the stack at the throw ${thrown} is Java's trace ${traced}`);
  }
  if (name === "finally") ok("narration", rows.some((r) => r.exception && r.line === 30 && r.catch === 23), "the throw at line 30 goes first to f's finally, at line 23");
  console.log(`narration: the ${name} stepper's ${T.steps.length} steps and ${facts} stated facts match ${T.file} under the debugger`);
}

// The calculator
{
  const lec = ["CalcStack", "ListStack", "DraftStack"];
  const base = build({ ...Object.assign({}, ...lec.map(file)), ...file("Calculator") }, ["CalcProbe"]);
  ok("java", base.ok, base.err);
  const say = (dir: string, input: string) => jrun(dir, ["Calculator"], input).stdout.split("> ").map((s) => s.trim()).filter(Boolean);
  const s1 = say(base.dir, "6 0 /\np\nq\n");
  ok("java", JSON.stringify(s1) === '["error: cannot divide by zero","[6, 0]"]', `6 0 / then p on ListStack: ${JSON.stringify(s1)}`);
  const five = say(base.dir, "5 /\np\nq\n");
  ok("java", five[0] === "error: need two numbers to divide", `5 /: ${five[0]}`);
  keyIs("cse331-w5-l13-qc-five", five[1]);
  const parse = say(base.dir, "1 2 x\np\nq\n");
  keyIs("cse331-w5-l13-p-parse.error", parse[0]);
  keyIs("cse331-w5-l13-p-parse.stack", parse[1]);
  keyIs("cse331-w5-l13-p-parse.kept", parse[1] === "[1, 2]" ? "yes" : "no");
  ok("java", SRC.Calculator[90].includes("stack.push(parse(token))"), "line 91 parses before it pushes");
  // DraftStack
  const draft = build({ ...Object.assign({}, ...lec.map(file)), ...copy(ran("calcDraft", "the calculator on DraftStack")) });
  const d1 = say(draft.dir, "6 0 /\np\nq\n");
  ok("java", d1[0] === "error: cannot divide by zero", `DraftStack 6 0 /: ${d1[0]}`);
  keyIs("cse331-w5-l13-qc-draft", d1[1]);
  keyIs("cse331-w5-l13-p-draft.after", d1[1]);
  const failed = jrun(base.dir, ["CalcProbe", "DraftStack"]).stdout.trim().split("\n");
  ok("java", jrun(base.dir, ["CalcProbe", "ListStack"]).stdout.trim() === "none", "ListStack passes the five spec tests");
  ok("java", failed.length === 1 && failed[0] === "divideByZeroThrowsAndLeavesTheStack expected: <[6, 0]> but was: <[]>", `DraftStack fails: ${failed}`);
  keyIs("cse331-w5-l13-p-draft.fails", failed.length);
  // the fix: DraftStack with ListStack's check first passes
  const fixed = SRC.DraftStack.map((l, i) => (i === 71 ? "        if (top() == 0) {\n            throw new DivideByZeroException(\"cannot divide by zero\");\n        }\n        int b = pop(); int a = pop();" : i >= 72 && i <= 74 ? "" : l)).join("\n");
  const fx = build({ ...file("CalcStack"), ...file("ListStack"), DraftStack: fixed }, ["CalcProbe"]);
  ok("java", fx.ok && jrun(fx.dir, ["CalcProbe", "DraftStack"]).stdout.trim() === "none", `DraftStack with the check moved before the pops passes every test: ${fx.err}`);
  keyIs("cse331-w5-l13-p-draft.fix", "before");
  // catch order: javac refuses, with the notes' message
  const order = build({ ...Object.assign({}, ...lec.map(file)), ...copy(ran("catchOrder", "javac on the second catch")) });
  ok("java", !order.ok && /Calculator\.java:61: error: exception DivideByZeroException has already been caught/.test(order.err), `the catch-order copy: ${order.err.split("\n")[0]}`);
  keyIs("cse331-w5-l13-qc-order", order.ok ? "yes" : "no");
  // no try: the trace
  const nt = build({ ...Object.assign({}, ...lec.map(file)), ...copy(ran("noTry", "the calculator without its try")) });
  const ntr = jrun(nt.dir, ["Calculator"], "6 0 /\n");
  const at = ntr.stderr.split("\n").filter((l) => /^\s+at /.test(l)).map((l) => l.trim());
  ok("java", JSON.stringify(at) === JSON.stringify(["at ListStack.divide(ListStack.java:71)", "at Calculator.step(Calculator.java:89)", "at Calculator.main(Calculator.java:58)"]) && /CalcStack\$DivideByZeroException: cannot divide by zero/.test(ntr.stderr), `no try: ${ntr.stderr}`);
  keyIs("cse331-w5-l13-p-notry.top", /ListStack\.java:(\d+)/.exec(at[0])![1]);
  keyIs("cse331-w5-l13-p-notry.frames", at.length);
  keyIs("cse331-w5-l13-p-notry.main", /Calculator\.java:(\d+)/.exec(at.at(-1)!)![1]);
}

// Lecture 14
{
  const P = build(file("Products"));
  ok("java", P.ok, P.err);
  const run = jrun(P.dir, ["Products"]).stdout;
  ok("java", run === "skittles: $2.0\nm&ms: $2.0\ntotal: $3.0\n", "Products prints the lecture's run");
  const fx = build(copy(ran("fixedToString", "Products with toString calling getPrice")));
  const fxo = jrun(fx.dir, ["Products"]).stdout;
  ok("java", fxo === "skittles: $2.0\nm&ms: $1.0\ntotal: $3.0\n", `the fixed toString prints the lecture's run: ${fxo}`);
  // the dispatch page prints both runs, as they are
  const terms = [...pageOf("l14-dispatch").matchAll(/<pre class="code term" data-not-lecture>\$ java Products\n([\s\S]*?)<\/pre>/g)].map((m) => ent(m[1]) + "\n");
  ok("java", JSON.stringify(terms) === JSON.stringify([run, fxo]), `#l14-dispatch shows the run and the fixed run: ${JSON.stringify(terms)}`);
  // the gum, in the original code: what the receipt prints and what total counts
  const gum = build({ ...file("Products"), GumProbe: 'public class GumProbe {\n    public static void main(String[] a) {\n        Product p = new SaleProduct("gum", 4.0, 0.25);\n        System.out.println(p);\n        System.out.println(p.getPrice());\n    }\n}' });
  const [line, counted] = jrun(gum.dir, ["GumProbe"]).stdout.trim().split("\n");
  ok("java", line.startsWith("gum: $"), `the gum prints ${line}`);
  keyIs("cse331-w5-l14-qc-gumline", String(Number(line.slice("gum: $".length))));
  keyIs("cse331-w5-l14-qc-gumtotal", String(Number(counted)));
  const st = build(copy(ran("stringInCart", "javac on a String in the cart")));
  ok("java", !st.ok && /Products\.java:17: error: incompatible types: String cannot be converted to Product/.test(st.err), `a String in the cart: ${st.err.split("\n")[0]}`);
  keyIs("cse331-w5-l14-qc-string", st.ok ? "yes" : "no");

  const I = build(file("IndexOf"));
  const io = jrun(I.dir, ["IndexOf"]);
  ok("java", io.stdout === "3 in a: true\n7 in a: false\n3 in a: true\n" && /ArrayIndexOutOfBoundsException: Index 4 out of bounds for length 4\n\s+at ScanAssuming\.indexOf\(IndexOf\.java:83\)\n\s+at IndexOf\.contains\(IndexOf\.java:17\)\n\s+at IndexOf\.main\(IndexOf\.java:27\)/.test(io.stderr), `IndexOf's run: ${io.stdout}${io.stderr}`);
  const ioTerm = /<pre class="code term" data-not-lecture>\$ java IndexOf\n([\s\S]*?)<\/pre>/.exec(pageOf("l14-behavioral"))?.[1];
  ok("java", ioTerm && ent(ioTerm) + "\n" === io.stdout + io.stderr.replace(/\t/g, "    "), "#l14-behavioral shows IndexOf's run as it is");

  // the compiler page: each candidate line 36 of ArraySource, as shown, and javac's verdict on it
  ok("java", build(file("Checks")).ok, "Checks.java compiles");
  const javacSays = (v: string) => { const b = build(copy(ran(v, `javac on ${v}`))); return { ok: b.ok, err: b.err }; };
  const says: Record<string, { ok: boolean; err: string }> = { base: { ok: true, err: "" } };
  for (const v of ["returnsCollection", "throwsException", "throwsNarrower", "longParam"]) says[v] = javacSays(v);
  ok("java", /return type Collection<Integer> is not compatible with List<Integer>/.test(says.returnsCollection.err), `Collection: ${says.returnsCollection.err}`);
  ok("java", /overridden method does not throw Exception/.test(says.throwsException.err), `Exception: ${says.throwsException.err}`);
  ok("java", /method does not override or implement a method from a supertype/.test(says.longParam.err), `long: ${says.longParam.err}`);
  const squash = (s: string) => s.replace(/\s+/g, " ").trim();
  const decls = [...pageOf("l14-compiler").matchAll(/<li data-variant="(\w+)" data-compiles="(yes|no)"><code>([\s\S]*?)<\/code>([\s\S]*?)<\/li>/g)];
  ok("java", decls.length === 5, `#l14-compiler lists five declarations: ${decls.length}`);
  for (const [, v, verdict, code, rest] of decls) {
    const want = v === "base" ? SRC.Checks[35] : W.VARIANTS[v].replace[36];
    ok("java", squash(ent(code)) === squash(want), `#l14-compiler ${v}: shows ${ent(code)}; the copy has ${want}`);
    ok("java", (says[v].ok ? "yes" : "no") === verdict && rest.includes(says[v].ok ? "Compiles." : "Refused:"), `#l14-compiler ${v}: the page says ${verdict}; javac ${says[v].ok ? "compiles it" : "refuses it"}`);
    if (!says[v].ok) { const msg = /<strong class="no">Refused:<\/strong> <code>([^<]*)<\/code>/.exec(rest)?.[1]; ok("java", msg && says[v].err.includes(ent(msg)), `#l14-compiler ${v}: javac's message ${msg} is in ${says[v].err}`); }
  }
  keyIs("cse331-w5-l14-qc-list", javacSays("returnsList").ok ? "yes" : "no");

  const S = build(file("Shapes"));
  ok("java", jrun(S.dir, ["Shapes"]).stdout === "rectangle: widen returned 15, area is 15\nsquare: widen returned 10, area is 25\n", "Shapes prints the lecture's run");
  const sq = /<dd data-from="3"><code>(\d+)<\/code><\/dd>\s*<dt>area afterward<\/dt><dd data-from="3"><code>(\d+)<\/code>/.exec(pageOf("l14-square"));
  ok("java", sq && sq[1] === "10" && sq[2] === "25", "the square walk ends with widen returning 10 and the area 25, as the run prints");
  const probe = build({ ...file("Shapes"), ShapesProbe: 'public class ShapesProbe {\n    public static void main(String[] a) {\n        Rectangle s = new Square(3);\n        int got = Shapes.widen(s, 4);\n        System.out.println(got + " " + s.getWidth() * s.getHeight());\n    }\n}' });
  const [ret, area] = jrun(probe.dir, ["ShapesProbe"]).stdout.trim().split(" ");
  keyIs("cse331-w5-l14-p-widen.ret", ret);
  keyIs("cse331-w5-l14-p-widen.area", area);
  const imm = jrun(build(file("ImmutableShapes")).dir, ["ImmutableShapes"]).stdout;
  ok("java", imm === "rectangle: 2 by 3, withWidth(5) returned 5 by 3\nsquare: 2 by 2, withWidth(5) returned 5 by 2\n", `ImmutableShapes prints the lecture's run: ${imm}`);
  keyIs("cse331-w5-l14-qc-immutable", /returned (\d+) by (\d+)\n$/.exec(imm)!.slice(1).join("by"));
  const comp = build(file("ComposedSquare"));
  ok("java", comp.ok && jrun(comp.dir, ["ComposedSquare"]).stdout === "square: 5 by 5\n", "ComposedSquare compiles and its square forwards setSide");
  const cw = build({ ComposedSquare: SRC.ComposedSquare.map((l, i) => (i === 26 ? `${l}\n        widen(square, 4);` : l)).join("\n") });
  ok("java", !cw.ok && /Square cannot be converted to Rectangle/.test(cw.err), `ComposedSquare's square passed to widen: ${cw.err.split("\n")[0]}`);
  keyIs("cse331-w5-l14-p-widen.composed", cw.ok ? "yes" : "no");
  ok("java", SRC.Shapes.slice(13, 23).join("\n") === SRC.ComposedSquare.slice(14, 24).join("\n") && SRC.Shapes.slice(35, 74).join("\n") === SRC.ComposedSquare.slice(36, 75).join("\n"), "ComposedSquare's widen and Rectangle are Shapes.java's");
}

// Lecture 14's made-up programs: the classes are read off the page (every pre[data-java] of one name, in order), and
// each claim or key is a line compiled or run against them
{
  const IMPORTS = "import java.io.IOException;\nimport java.util.ArrayList;\nimport java.util.Collection;\nimport java.util.List;\n";
  const classes = (name: string) => [...html.matchAll(new RegExp(`<pre class="code[^"]*" data-not-lecture data-java="${name}">([\\s\\S]*?)</pre>`, "g"))].map((m) => ent(m[1])).join("\n\n");
  // body: statements for main, after the page's classes; extra: more classes. Returns { ok, err, out }.
  let n = 0;
  const made = (name: string, body: string, extra = "") => {
    const cls = `Probe${n++}`;
    const b = build({ [cls]: `${IMPORTS}\n${classes(name)}\n\n${extra}\n\npublic class ${cls} {\n    public static void main(String[] args) throws Exception {\n${body}\n    }\n}` });
    return { ok: b.ok, err: b.err, out: b.ok ? jrun(b.dir, [cls]).stdout.trim() : "" };
  };
  const says = (name: string, expr: string, extra?: string) => { const r = made(name, `        System.out.println(${expr});`, extra); ok("made-up", r.ok, `${name}: ${expr}: ${r.err}`); return r.out; };
  const compiles = (name: string, body: string, extra?: string) => made(name, `        ${body}`, extra).ok;

  ok("made-up", says("Words", "new Dog().greet()") === "it says woof", "the inheritance card: Dog has greet, from Animal");
  ok("made-up", compiles("Words", "Animal a = new Dog();") && !compiles("Words", "Dog d = new Animal();"), "the subtyping card: Animal a = new Dog() compiles, Dog d = new Animal() doesn't");
  ok("made-up", says("Words", "((Animal) new Dog()).sound()") === "woof" && says("Words", "((Animal) new Dog()).greet()") === "it says woof", "the dispatch card: woof, and it says woof");
  ok("made-up", says("Words", '"[" + new Mime().sound() + "]"') === "[]" && compiles("Words", "Animal a = new Mime();"), "the behavioral card: Mime compiles as an Animal and returns an empty word");
  const pup = says("Words", "((Animal) new Puppy()).sound()");
  keyIs("cse331-w5-l14-qc-puppy", { "...": "dots", woof: "woof", yip: "yip" }[pup]);
  const yip = says("Words", "((Animal) new Puppy()).greet()");
  keyIs("cse331-w5-l14-qc-yip", { "it says ...": "says-dots", "it says woof": "says-woof", yip: "yip" }[yip]);

  const t = "((Ticket) new ChildTicket())";
  keyIs("cse331-w5-l14-p-ticket.price", String(Number(says("Tickets", `${t}.price()`))));
  const label = says("Tickets", `${t}.label()`), receipt = says("Tickets", `${t}.receipt()`);
  ok("made-up", label.startsWith("$") && receipt.startsWith("pay $"), `label ${label}, receipt ${receipt}`);
  keyIs("cse331-w5-l14-p-ticket.label", String(Number(label.slice(1))));
  keyIs("cse331-w5-l14-p-ticket.receipt", String(Number(receipt.slice("pay $".length))));

  keyIs("cse331-w5-l14-p-rings.ring", compiles("Rings", "Shape s = new Ring();") ? "yes" : "no");
  keyIs("cse331-w5-l14-p-rings.circle", compiles("Rings", "Ring r = new Circle();") ? "yes" : "no");
  keyIs("cse331-w5-l14-p-rings.declared", compiles("Rings", "Shape s = new Circle(); Circle c = s;") ? "yes" : "no");

  const reader = classes("Readers").replace(/\n\nclass MemoryReader[\s\S]*$/, "");
  ok("made-up", /^class Reader \{/.test(reader), "Readers: the page's Reader class");
  const override = (decl: string) => build({ R: `${IMPORTS}\n${reader}\n\nclass MemoryReader extends Reader {\n    @Override\n    ${decl}\n}\n\npublic class R {}` }).ok;
  const body = "return new ArrayList<>(); }";
  for (const [part, decl] of [["arraylist", "ArrayList<String> lines() {"], ["collection", "Collection<String> lines() {"], ["exception", "List<String> lines() throws Exception {"]]) {
    ok("made-up", ent(new RegExp(`data-part="${part}" data-label="<code>([^"]*)</code>"`).exec(pageOf("l14-practice"))?.[1] ?? "").startsWith(decl.replace(/ \{$/, "")), `p-reader.${part}: the label shows ${decl}`);
    keyIs(`cse331-w5-l14-p-reader.${part}`, override(`${decl} ${body}`) ? "yes" : "no");
  }
  console.log(`made-up: Lecture 14's made-up programs compiled and run (${n} probes)`);
}

// Section 4's methods
{
  const b = build({}, ["IntSetProbe"]);
  ok("java", b.ok, b.err);
  const v = Object.fromEntries(jrun(b.dir, ["IntSetProbe", "verdicts"]).stdout.trim().split("\n").map((l) => l.split(" ")));
  keyIs("cse331-w5-s4-p-contains.binary", v.containsBinary);
  keyIs("cse331-w5-s4-p-contains.loop", v.containsLoop);
  keyIs("cse331-w5-s4-p-mutators.add", v.add);
  keyIs("cse331-w5-s4-p-mutators.remove", v.remove);
  const r = jrun(b.dir, ["IntSetProbe", "runs"]).stdout;
  ok("java", /binary \[2, 3, 1\] contains\(1\) false/.test(r), "the page's binary search on [2, 3, 1] for 1 returns false");
  keyIs("cse331-w5-s4-p-contains.value", /binary \[3, 1, 2\] contains\(3\) (\w+)/.exec(r)![1]);
  keyIs("cse331-w5-s4-p-mutators.left", /leaves 4 true/.test(r) ? "yes" : "no");
  keyIs("cse331-w5-s4-p-exposure.ri", /exposed ri false/.test(r) ? "no" : "yes");
  keyIs("cse331-w5-s4-p-exposure.nine", /contains\(9\) (\w+)/.exec(r)![1]);
  ok("java", /af \[2, 3, 9\]/.test(r), "after a[0] = 9, AF(this) = {2, 3, 9}");
  keyIs("cse331-w5-s4-p-exposure.fix", "copy");
  keyIs("cse331-w5-s4-qc-sorted", /add\(1\) to \[2, 3\] sorted false/.test(r) ? "no" : "yes");
  keyIs("cse331-w5-s4-p-checkrep.first", /size 3 false/.test(r) ? "no" : "yes");
  keyIs("cse331-w5-s4-p-checkrep.second", /size 2 true/.test(r) ? "yes" : "no");
  // Task 1, forward through three adds, on a set
  const T = new Set([5, 7]); const had7 = T.has(7); [7, 1, 5].forEach((n) => T.add(n));
  keyIs("cse331-w5-s4-p-spec.size", T.size);
  keyIs("cse331-w5-s4-p-spec.changed", had7 ? "no" : "yes");
  const U = new Set([1, 2, 3]); const before = U.size; U.add(3);
  keyIs("cse331-w5-s4-qc-add3", U.size === before ? "no" : "yes");
  keyIs("cse331-w5-s4-qc-static", "same");
  const W3 = [1, 2, 3]; const fwd = new Set(W3); [4, 2, 0].forEach((n) => fwd.add(n));
  ok("keys", [...fwd].sort().join(",") === "0,1,2,3,4", "the worked example's three adds give {0, 1, 2, 3, 4}");
}

/* ---------------------------------------------------------------- 4. claims by brute force */
{
  const SNACKS = ["Almond Joy", "Mars", "Twix"];
  let runs = 0, visits = 0;
  const seen = new Set<string>();
  const stacks: string[][] = [[]];
  for (let len = 1; len <= 4; len++) { const rec = (p: string[]): void => { if (p.length === len) { stacks.push(p); return; } for (const s of SNACKS) rec([...p, s]); }; rec([]); }
  for (const arr of stacks) for (let size = 0; size <= arr.length; size++) {
    runs++;
    const res = W.runRemoveUntil(arr, size, (point, S) => {
      for (const c of W.CLAIMS.filter((x) => x.at === point)) { visits++; seen.add(c.claim); ok("claims", c.test(S), `"${c.claim}" is false at ${point} on ${JSON.stringify(arr)}, size ${size}: ${JSON.stringify(S)}`); }
    });
    // the spec, through the AF: the stack after is the stack before up to and including its topmost Almond Joy
    const k = arr.slice(0, size).lastIndexOf("Almond Joy");
    ok("claims", res.result === (k >= 0) && res.size === (k >= 0 ? k + 1 : 0), `removeUntil on ${JSON.stringify(arr)}, size ${size}: ${JSON.stringify(res)}`);
  }
  ok("claims", W.CLAIMS.every((c) => seen.has(c.claim)), "every claim is reached by some run");
  // the code is the section's
  const sol = text("section04-solution").join("\n");
  const solLines = sol.split("\n").map((l) => l.trim());
  for (const l of W.REMOVE_UNTIL.split("\n")) ok("claims", solLines.includes(l.trim()), `removeUntil's line ${JSON.stringify(l)} is the section's`);
  const run = (arr: string[]) => W.runRemoveUntil(arr, arr.length, () => {});
  keyIs("cse331-w5-s4-p-loop.size", run(["Twix", "Almond Joy", "KitKat"]).size);
  keyIs("cse331-w5-s4-p-loop.none", run(["Twix", "Mars"]).size);
  const ex = run(["Twix", "Almond Joy", "KitKat", "Mars"]);
  ok("claims", ex.result === true && ex.size === 2, "the worked example ends with size 2, returning true");
  keyIs("cse331-w5-s4-qc-empty", "empty");
  console.log(`claims: ${W.CLAIMS.length} claims true at all ${visits} visits in ${runs} runs of removeUntil; every result meets the spec`);

  // Lecture 14: Halver and its three would-be subtypes, over n
  const N = range(-40, 40), R = range(-40, 40);
  const A = { pre: (n: number) => n % 2 === 0, post: (n: number, r: number) => r === Math.trunc(n / 2) };
  const B = {
    any: { pre: () => true, post: (n: number, r: number) => r === Math.trunc(n / 2) },
    positive: { pre: (n: number) => n % 2 === 0 && n > 0, post: (n: number, r: number) => r === Math.trunc(n / 2) },
    loose: { pre: (n: number) => n % 2 === 0, post: (n: number, r: number) => r === Math.trunc(n / 2) || r === Math.trunc(n / 2) + 1 },
  };
  for (const [part, b] of Object.entries(B)) {
    const sub = N.every((n) => !A.pre(n) || (b.pre(n) && R.every((r) => !b.post(n, r) || A.post(n, r))));
    keyIs(`cse331-w5-l14-p-halver.${part}`, sub ? "yes" : "no");
  }
  // Lecture 14: indexOf's specs as (pre, post) over every array of length 0 to 3 from {1, 2, 3}, x from 1 to 4, and
  // every result from -1 to 3. B is a behavioral subtype of A when every call A allows, B allows, and every result B
  // allows there, A allows.
  const arrays: number[][] = [[]];
  for (let len = 1; len <= 3; len++) for (let k = 0; k < 3 ** len; k++) arrays.push(Array.from({ length: len }, (_, j) => 1 + (Math.floor(k / 3 ** j) % 3)));
  const calls = arrays.flatMap((a) => [1, 2, 3, 4].map((x): [number[], number] => [a, x]));
  const results = range(-1, 3);
  const occurs = (a: number[], x: number) => a.includes(x);
  /** indexOf's specifications: when a call is allowed, and which results it allows. */
  type IndexSpec = { pre: (a: number[], x: number) => boolean; post: (a: number[], x: number, i: number) => boolean };
  const SPEC: Record<string, IndexSpec> = {
    any: { pre: occurs, post: (a, x, i) => a[i] === x },
    first: { pre: occurs, post: (a, x, i) => i === a.indexOf(x) },
    finder: { pre: () => true, post: (a, x, i) => i === a.indexOf(x) },
    present: { pre: occurs, post: (a, x, i) => i === a.indexOf(x) },
    minus1: { pre: () => true, post: (a, x, i) => i === a.indexOf(x) },
    anyindex: { pre: occurs, post: (a, x, i) => a[i] === x },
    nonempty: { pre: (a, x) => occurs(a, x) && a.length > 0, post: (a, x, i) => i === a.indexOf(x) },
  };
  const behaves = (B: IndexSpec, A: IndexSpec) => calls.every(([a, x]) => !A.pre(a, x) || (B.pre(a, x) && results.every((i) => !B.post(a, x, i) || A.post(a, x, i))));
  ok("claims", !behaves(SPEC.present, SPEC.finder) && behaves(SPEC.finder, SPEC.finder), "PresentFinder is not a behavioral subtype of Finder");
  keyIs("cse331-w5-l14-qc-first", behaves(SPEC.first, SPEC.any) ? "yes" : "no");
  const fixes = ["minus1", "anyindex", "nonempty"].filter((o) => behaves(SPEC[o], SPEC.finder));
  ok("claims", fixes.length === 1, `exactly one fix to PresentFinder works: ${fixes}`);
  keyIs("cse331-w5-l14-qc-fixpf", fixes[0]);
  ok("claims", ![5, 3, 8, 3].includes(7), "7 does not occur in {5, 3, 8, 3}");
}

/* ---------------------------------------------------------------- 5. answer keys */
{
  const items = new Set([...html.matchAll(/<div class="check" data-id="([^"]+)"/g)].map((m) => m[1]));
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.add(`${t[1]}.${p[1]}`);
  for (const id of items) ok("keys", id in keys, `${id} has no key`);
  for (const id of Object.keys(keys)) ok("keys", items.has(id), `key ${id} has no item on the page`);
  for (const [id, spec] of Object.entries(keys)) {
    if (spec.type === "self") { ok("keys", /data-grader="self"/.test(new RegExp(`data-part="${id.split(".")[1]}"[^>]*`).exec(html.slice(html.indexOf(`data-id="${id.split(".")[0]}"`)))?.[0] || ""), `${id} is a self-check in the markup`); continue; }
    const first = String(spec.answer).split("|")[0];
    ok("feedback", G.grade(spec, first).status === "correct", `${id}: the key ${first} grades ${G.grade(spec, first).status}`);
    for (const mc of spec.misconceptions || []) for (const w of String(mc.when).split("|")) {
      const g = G.grade(spec, w);
      ok("feedback", g.status === "incorrect" && g.message === mc.message, `${id}: ${JSON.stringify(w)} grades ${g.status} with ${JSON.stringify(g.message)}`);
      if (!["choice", "yesno"].includes(spec.type!)) ok("feedback", !new RegExp(`(^|[\\s(])${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[\\s.,;:)?])`).test(mc.message), `${id}: the feedback for ${w} gives the answer away`);
    }
    if (spec.type === "choice") {
      const block = new RegExp(`data-id="${id.split(".")[0]}"[\\s\\S]*?(?:</article>|<p class="feedback")`).exec(html)![0];
      const opts = id.includes(".") ? ent(new RegExp(`data-part="${id.split(".")[1]}" data-options="([^"]*)"`).exec(block)?.[1] ?? "").split("|").map((o: string) => o.split(":")[0]) : [...block.matchAll(/data-option="([^"]+)"/g)].map((x) => x[1]);
      ok("keys", opts.includes(spec.answer!) && (spec.misconceptions || []).every((mc) => opts.includes(mc.when)), `${id}: options ${opts} hold the key ${spec.answer} and every misconception`);
    }
  }
  console.log(`keys: ${counts.keys} checks; feedback: ${counts.feedback} checks`);
}

/* ---------------------------------------------------------------- 6. names, refs, markup */
{
  const rendered = (h: string) => {
    const attrs = [...h.matchAll(/\b(?:data-label|data-template|data-placeholder|aria-label|title)="([^"]*)"/g)].map((m) => ent(m[1]));
    const opts = [...h.matchAll(/data-options="([^"]*)"/g)].flatMap((m) => ent(m[1]).split("|").map((o) => o.slice(o.indexOf(":") + 1)));
    const inline = (t: string) => t.replace(/<code>([^<]*)<\/code>/g, " $1 ");
    const body = inline(h.replace(/<pre[\s\S]*?<\/pre>|<kbd[\s\S]*?<\/kbd>/g, " ")).replace(/<[^>]+>/g, " ");
    return [ent(body), ...attrs, ...opts].map((t) => inline(t).replace(/<[^>]+>/g, " ")).join("\n");
  };
  const narration = (h: string) => [
    ...[...h.matchAll(/data-trace="([^"]+)"/g)].flatMap((m) => [W.TRACES[m[1]].start, ...W.TRACES[m[1]].steps.flatMap((s) => [s.note, s.cmp || "", s.ev || ""])]),
    ...(/class="claim-step"/.test(h) ? W.CLAIMS.flatMap((c) => [c.note]) : []),
  ].join("\n");
  const feedback = (id: string) => Object.entries(keys).filter(([k]) => k === id || k.startsWith(id + ".")).flatMap(([, k]) => [...(k.misconceptions || []).map((mc) => mc.message), ...Object.values(k.messages || {})]).join("\n");
  const units: { id: string; page: string; html: string; text?: string }[] = [];
  for (const page of html.matchAll(/<section class="page" id="([^"]+)"[^>]*>([\s\S]*?)(?=<section class="page"|<\/main>)/g)) {
    let rest = page[2];
    const cut = (re: RegExp) => { for (const u of rest.matchAll(re)) units.push({ id: u[1], page: page[1], html: u[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g);
    units.push({ id: page[1], page: page[1], html: rest });
  }
  for (const u of units) u.text = `${rendered(u.html)}\n${narration(u.html)}\n${feedback(u.id)}`;
  const REF_NEXT = /^(?:\s*(?:$|[.,;:)!?])|\s+(?:and|or|vs\.?|is|are|to|than|has|promises|only|implies|with|holds|must|keeps|may|reaches|extends|implements|that|was|of)\b)/;
  const namesIn = (t: string) => {
    const out = new Map<string, string>();
    const add = (nm: string, i: number) => { if (!out.has(nm)) out.set(nm, t.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")); };
    for (const m of t.matchAll(/(?<![\w'’.\-\/[=⌃$])([A-Z])(?![\w'’\-\]])/g)) if (!"A".includes(m[1]) || REF_NEXT.test(t.slice(m.index + 1))) add(m[1], m.index);
    for (const m of t.matchAll(/(?<![\w-])([A-Z]\d)(?![\w-])/g)) add(m[1], m.index);
    for (const m of t.matchAll(/\b(?:[Ss]pec|[Tt]est|[Cc]heck|[Ii]mplementation|[Vv]ersion|[Ee]xample)s? ([A-Z]|\d)\b(?! (?:of|to|lines?|times|steps|parts|short|pages))/g)) add(m[0], m.index);
    return out;
  };
  // one meaning each, all week
  const MEANS: Record<string, string> = { A: "the supertype (Lecture 14)", B: "the subtype (Lecture 14)", T: "Section 4's set T", P: "the claim before a try (Lecture 13)", Q: "the claim after a try", E: "the claim at a catch", X: "the exception class in the try rule", P0: "removeUntil's claim at entry", P1: "the claim at return true", P2: "the claim after size--", P3: "the claim after the loop" };
  const DEFINED: Record<string, RegExp> = {
    A: /type B is a (?:Java|behavioral) subtype of a type A|Call the type a client was argued against A|Here A is the interface/, B: /type B is a (?:Java|behavioral) subtype of a type A|the type that arrives later B|each part names a B/,
    T: /T is a <code>MutableIntSet<\/code>/, P: /P is the claim before/, Q: /Q the claim after/, E: /E is the claim at the catch/, X: /an X that can reach/,
    P0: /class="claim-step"/, P1: /class="claim-step"/, P2: /class="claim-step"/, P3: /class="claim-step"/,
  };
  let found = 0;
  for (const u of units) for (const [nm, where] of namesIn(u.text!)) {
    if (/^(?:Task|Reading|Lecture|Section|Homework|Exercise)s? /i.test(nm)) continue;
    found++;
    ok("names", nm in MEANS, `${u.id} (#${u.page}) uses "${nm}", which names nothing this week: …${where}…`);
    if (nm in MEANS) ok("names", DEFINED[nm].test(u.html), `${u.id} (#${u.page}) uses "${nm}" (${MEANS[nm]}) without defining it there: …${where}…`);
  }
  // a letter keeps one session: A and B only in Lecture 14, T only in Section 4, P/Q/E/X only in Lecture 13
  const SESSION: Record<string, string> = { A: "l14", B: "l14", T: "s4", P: "l13", Q: "l13", E: "l13", X: "l13" };
  for (const u of units) for (const nm of namesIn(u.text!).keys()) if (SESSION[nm]) ok("names", u.page.startsWith(SESSION[nm]) || u.page === "cheatsheet", `${u.id} (#${u.page}) uses "${nm}", which this week means ${MEANS[nm]}`);
  console.log(`names: ${units.length} units searched, ${found} letter names found, each defined where it's used`);

  const listings = (h: string) => {
    const out = [];
    for (const m of h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)) {
      const nos = [...m[3].matchAll(/<span class="no">(\d+)<\/span>/g)].map((x) => Number(x[1]));
      const t = ent(m[3].replace(/<\/div>/g, "\n").replace(/<span class="no">\d*<\/span>/g, "").replace(/<[^>]+>/g, ""));
      out.push({ nos: nos.length ? nos : range(1, t.split("\n").length), file: /data-file="(\w+)"/.exec(m[2])?.[1], text: t });
    }
    for (const m of h.matchAll(/data-trace="(\w+)"/g)) { const T = W.TRACES[m[1]]; out.push({ nos: ranges(T.show), file: T.file, text: "" }); }
    if (/class="claim-step"/.test(h)) out.push({ nos: range(1, W.REMOVE_UNTIL.split("\n").length), text: W.REMOVE_UNTIL });
    return out;
  };
  let refs = 0;
  for (const u of units) {
    if (/-code$/.test(u.page) || u.page === "cheatsheet") continue;
    const L = listings(u.html), t = ent(u.html.replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " ")) + "\n" + narration(u.html);
    for (const m of t.matchAll(/\b[Ll]ines? (\d+)(?: (?:to|and) (\d+))?/g)) for (const n of [m[1], m[2]].filter(Boolean).map(Number)) { refs++; ok("refs", L.some((l) => l.nos.includes(n)), `${u.id} (#${u.page}) says "${m[0]}" but shows no line ${n}`); }
    if (/\bthe RI\b/.test(t) && /^s4-|cse331-w5-s4/.test(u.id) && !/-goals$/.test(u.id)) { refs++; ok("refs", /RI(?:, representation \(\d\))?:|RI of \(\d\), <code>/.test(L.map((l) => l.text).join("\n") + t + u.html), `${u.id} (#${u.page}) mentions the RI without writing it out`); }
    if (/\bInv\b/.test(t)) { refs++; ok("refs", /Inv: |class="claim-step"/.test(u.html), `${u.id} (#${u.page}) mentions Inv without writing it out`); }
  }
  console.log(`refs: ${refs} references to lines, the RI and the invariant, each backed in its own unit`);
  const visible = html.replace(/<!--[\s\S]*?-->/g, "");
  ok("names", !/\bslides?\b/i.test(rendered(visible)), "no page points at the slides");
  ok("names", !/class="notes"|teaching notes|talking points/i.test(visible), "no teaching notes");
  ok("names", !/<ol class="steps/.test(html), "whiteboard steps use the core's markup: .steps > ol");
  ok("names", !/not posted|upcoming/i.test(html), "no session is marked upcoming or not posted");
  for (const [lec, { code, pages }] of Object.entries(LECTURES)) {
    ok("names", new RegExp(`<li><a href="#${code}" target="_blank" rel="noopener">Lecture ${lec.slice(1)} code ↗</a></li>\\s*<li><a href="#${lec}-goals">`).test(html), `the rail lists #${code} first under Lecture ${lec.slice(1)}`);
    for (const p of pages.filter((x) => x !== "home")) ok("names", pageOf(p).includes(`<a class="code-tab" href="#${code}" target="_blank" rel="noopener">Open the Lecture ${lec.slice(1)} code in a new tab`), `#${p} links its code page`);
  }
  for (const p of ["l12-goals", "s4-goals", "l13-goals", "l14-goals"]) ok("names", /<h1>What this (?:lecture|section) is for<\/h1>/.test(pageOf(p)), `#${p} is a goals page`);
}

/* ---------------------------------------------------------------- 7. the code pages and their excerpts */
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
  const WHOLE = new Set(["Trace", "TraceCatch", "TraceFinally", "TraceSwallow", "CalcStack", "ListStack", "DraftStack", "Calculator", "CalcStackTest", "page"]);
  const codeOf: Record<string, Record<string, Map<number, string>>> = {};
  for (const [lec, { code }] of Object.entries(LECTURES)) {
    codeOf[lec] = {};
    for (const b of blocks(pageOf(code))) {
      if (/data-not-lecture/.test(b.attrs)) continue;
      ok("code-page", b.cls.includes("listing") && b.file! in SRC, `#${code}: a listing that isn't a lecture file: ${label(b)}`);
      const seen = codeOf[lec][b.file!] ||= new Map<number, string>();
      let last = null;
      for (const r of b.rows) {
        if (r.n === null) { ok("code-page", r.kind === "elide" && last !== null, `#${code} ${b.file}: an unnumbered row is "..." after a numbered one`); continue; }
        ok("code-page", !r.kind && !seen.has(r.n), `#${code} ${b.file}: row ${r.n} (${r.kind || "plain"}) is numbered once and unmarked`);
        ok("code-page", r.src === (SRC[b.file!][r.n - 1].trim() ? SRC[b.file!][r.n - 1] : ""), `#${code} ${b.file} line ${r.n} is ${JSON.stringify(r.src)}; the file has ${JSON.stringify(SRC[b.file!][r.n - 1])}`);
        seen.set(r.n, r.src);
        last = r;
      }
    }
    for (const [f, rows] of Object.entries(codeOf[lec])) {
      if (WHOLE.has(f)) ok("code-page", rows.size === SRC[f].length, `#${code} shows all ${SRC[f].length} lines of ${f}: ${rows.size}`);
      else for (const n of rows.keys()) ok("code-page", PRINTED[f]?.has(n), `#${code} ${f}: line ${n} is one the lecture prints`);
    }
    console.log(`code page #${code}: ${Object.entries(codeOf[lec]).map(([f, r]) => `${f} (${r.size} lines)`).join(", ")}`);
  }
  // app.js: lines 1 to 5 (a header the lecture doesn't print) are blank in js/app.js; every printed line is shown
  ok("code-page", SRC.app.slice(0, 5).every((l) => !l.trim()) && [...PRINTED.app].every((n) => codeOf.l12.app.has(n)), "#l12-code shows every line of app.js the lecture prints");
  ok("code-page", [...PRINTED.Guestbook ?? []].every((n) => codeOf.l12.Guestbook.has(n)), "#l12-code shows every line of Guestbook.java the lecture prints");
  for (const f of ["Products", "IndexOf", "Checks", "Shapes", "ImmutableShapes", "ComposedSquare"]) ok("code-page", [...PRINTED[f]].every((n) => codeOf.l14[f].has(n)), `#l14-code shows every line of ${f}.java the lecture prints`);

  const copyRows = (v: string) => { const V = W.VARIANTS[v], L = SRC[V.file], out: { n: number; t: string }[] = []; L.forEach((l, i) => { const n = i + 1; if (V.blank.includes(n)) return; if (n in V.replace) V.replace[n].split("\n").forEach((t) => out.push({ n, t })); else out.push({ n, t: l }); }); return out; };
  const changes = (v: string, n: number) => { const V = W.VARIANTS[v]; return V.blank.includes(n) || n in V.replace; };
  const keeps = (v: string, n: number) => { const V = W.VARIANTS[v]; return n in V.replace && V.replace[n].split("\n")[0] === SRC[V.file][n - 1]; };
  let excerpts = 0, changed = 0, other = 0;
  for (const [lec, { pages }] of Object.entries(LECTURES)) for (const id of pages) for (const b of blocks(pageOf(id))) {
    if (/data-not-lecture/.test(b.attrs)) { other++; continue; }
    ok("excerpts", b.cls.includes("excerpt") && b.rows.length > 0 && b.file! in SRC, `#${id}: a listing that isn't an excerpt of a lecture file (mark it data-not-lecture if it isn't one): ${label(b)}`);
    ok("excerpts", codeOf[lec][b.file!], `#${id}: ${b.file} isn't on #${LECTURES[lec].code}`);
    const v = b.changed;
    ok("excerpts", !v || (W.VARIANTS[v] && W.VARIANTS[v].file === b.file), `#${id} ${label(b)}: data-changed="${v}" names no copy of ${b.file} in sim.js`);
    if (v) changed++; else excerpts++;
    const listing = codeOf[lec][b.file!] || new Map<number, string>();
    const crow = v ? copyRows(v) : null;
    let dedentBy = null, last = null, skipped = false, added = 0;
    for (const r of b.rows) {
      if (r.n === null) { ok("excerpts", r.src.trim() === "..." && last !== null && !skipped, `#${id} ${label(b)}: a row with no number must be "..." between two numbered rows`); skipped = true; dedentBy = null; continue; }
      ok("excerpts", !r.kind || v, `#${id} ${label(b)}: line ${r.n} is marked ${r.kind}, but the excerpt isn't a changed copy`);
      if (last !== null) {
        const step = r.n - last.n!;
        const sameNo = step === 0 && r.kind === "added" && (last.kind === "removed" || last.kind === "added" || keeps(v!, r.n));
        ok("excerpts", skipped ? step > 1 : step === 1 || sameNo, `#${id} ${label(b)}: line ${r.n} follows line ${last.n}${skipped ? " across a ... that skips nothing" : " with no ... for the lines skipped"}`);
      }
      if (last === null || last.n !== r.n) added = 0;
      last = r; skipped = false;
      let want: string | undefined;
      if (r.kind === "removed") { ok("excerpts", v && changes(v, r.n) && !keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is marked removed, but the ${v} copy keeps it`); want = listing.get(r.n) ?? SRC[b.file!][r.n - 1]; }
      else if (r.kind === "added") { const news = crow!.filter((x) => x.n === r.n).map((x) => x.t); const off = keeps(v!, r.n) ? 1 : 0; ok("excerpts", changes(v!, r.n), `#${id} ${label(b)}: line ${r.n} is marked added, but the ${v} copy doesn't change it`); want = news[off + added++]; }
      else { if (v) ok("excerpts", !changes(v, r.n) || keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is shown unmarked, but the ${v} copy changes it`); ok("excerpts", listing.has(r.n), `#${id} ${label(b)}: line ${r.n} isn't on #${LECTURES[lec].code}`); want = listing.get(r.n); }
      want ??= "";
      if (!r.src || !want.trim()) { ok("excerpts", !r.src && !want.trim(), `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`); continue; }
      dedentBy ??= want.length - r.src.length;
      ok("excerpts", dedentBy >= 0 && want === " ".repeat(dedentBy) + r.src, `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`);
    }
    ok("excerpts", !skipped, `#${id} ${label(b)} ends with "..."`);
  }
  for (const [lec, { pages }] of Object.entries(LECTURES)) for (const id of pages) for (const m of pageOf(id).matchAll(/data-trace="(\w+)"/g)) {
    const T = W.TRACES[m[1]];
    const shown = new Set(ranges(T.show));
    ok("excerpts", codeOf[lec][T.file] && [...shown].every((n) => codeOf[lec][T.file].has(n)), `#${id}: stepper ${m[1]} shows lines of ${T.file} that #${LECTURES[lec].code} has`);
    for (const s of T.steps) for (const l of s.line ? W.lineList(s.line) : []) ok("excerpts", shown.has(l), `stepper ${m[1]}: step "${s.line}" lights line ${l}, which it doesn't show`);
  }
  console.log(`excerpts: ${excerpts} excerpts and ${changed} changed copies on the lectures' pages are slices of their code pages; ${other} listings aren't lecture files`);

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
  for (const { pages } of Object.values(LECTURES)) for (const page of pages) {
    let rest = pageOf(page);
    const cut = (re: RegExp, id: (m: RegExpMatchArray) => string) => { for (const m of rest.matchAll(re)) fine.push({ id: id(m), page, html: m[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g, (m) => m[1]);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g, (m) => m[1]);
    cut(/<tr data-case="([^"]+)"[^>]*>[\s\S]*?<\/tr>/g, (m) => `${page}:${m[1]}`);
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
  const listed = (specs: string[]) => new Set(specs.flatMap((sp) => { const [where, rs] = sp.split(":"); return ranges(rs).map((n) => `${where}:${n}`); }));
  const brief = (k: Iterable<string>) => [...k].join(" ") || "none";
  let shows = 0;
  for (const u of fine) {
    const seen = shownIn(u.html), want = SHOWS[u.id];
    if (!want) { ok("shows", seen.size === 0, `${u.id} (#${u.page}) shows lecture code but SHOWS doesn't list what it must show: ${brief(seen.keys())}`); continue; }
    shows++;
    const need = listed(want);
    const missing = [...need].filter((k) => !seen.has(k)), extra = [...seen.keys()].filter((k) => !need.has(k)), twice = [...seen].filter(([, c]) => c > 1).map(([k]) => k);
    ok("shows", !missing.length, `${u.id} (#${u.page}) must show ${brief(missing)}`);
    ok("shows", !extra.length, `${u.id} (#${u.page}) shows ${brief(extra)}, which its question doesn't use (or add it to SHOWS)`);
    ok("shows", !twice.length, `${u.id} (#${u.page}) shows ${brief(twice)} twice`);
  }
  for (const id of Object.keys(SHOWS)) ok("shows", fine.some((u) => u.id === id), `SHOWS lists ${id}, which no lecture page has`);
  console.log(`shows: ${shows} units each show exactly the lines SHOWS lists, once; ${fine.length - shows} show no lecture code`);
  for (const v of Object.keys(W.VARIANTS)) ok("excerpts", ranFor.has(v), `sim.js copy ${v} is never run`);
}

rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real runs and brute force`);
process.exit(fails ? 1 : 0);
