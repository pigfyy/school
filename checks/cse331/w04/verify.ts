// Ground truth for CSE 331 week 4 (site/cse331/w04/). Compiles the lectures' Java and runs it for real.
//   1. The Java files are the notes' listings, word for word.
//   2. Lecture 9's Guestbook.java (port changed to 19331 so it cannot clash) and its changed copies (sim.ts
//      VARIANTS), sent curated and random requests over HTTP: status, Content-length, body, the terminal's log, and
//      which requests get no response must match site/cse331/w04/guestbook-sim.ts.
//   3. Every code stepper (sim.ts TRACES), step by step, against the method run under the debugger
//      (java/Tracer.java): the lines of each step and every value, comparison, print, throw and return it states.
//   4. Section 3's reasoning steppers and the page's claims, by brute force over a range of states: forward steps
//      valid and strongest, backward steps exactly the weakest precondition, simplifications equivalent.
//   5. The pages' worked examples: the call-by-call boards against the real classes (QueueHarness, Drive), the test
//      tables against the lecture's tests run on each class and copy, the guestbook's boards against the server.
//   6. Every answer key, from real runs or brute force; every key grades as correct, and every listed wrong answer
//      shows its own feedback.
//   7. Names: a letter name (P, Q, A, B, I) only where the same unit defines it, and one meaning all week. Refs: a
//      quick check, problem or page that says "line N" or names a method of the lectures' code shows that code.
//   8. The code pages (#l9-code, #l10-code, #l11-code) are the Java files line for line, and their tests are the
//      notes' tests. Every other listing on a lecture's pages is a slice of its code page: excerpts (with "..." for
//      skips, each block dedented evenly), changed copies (kept, removed and added rows match the copy in sim.ts, which
//      some check runs), whole tests, and steppers. Each unit shows exactly the lines SHOWS lists, once.
// Usage: bun checks/cse331/w04/verify.ts   (java 17+; uses javac, else `java -m jdk.compiler`)
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import http from "node:http";
import { GuestbookSim as GB } from "../../../site/cse331/w04/guestbook-sim.ts";
import { W4Sim as W } from "../../../site/cse331/w04/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w04/keys.ts";
import type { GuestbookRequest } from "../../../site/cse331/w04/guestbook-sim.ts";
import type { Hoare, HoareStep } from "../../../site/cse331/w04/sim.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";
import type { ClaimState } from "../../../site/cse331/w04/sim.ts";
/** A claim: its text (W.claimFn reads it) or a function of a state. */
type Claim = string | ((S: ClaimState) => unknown);
/** The values each variable ranges over. */
type Dom = Record<string, ClaimState[string][]>;

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../../site/cse331/w04/index.html"), "utf8");
const notesText = (n: string) => readFileSync(join(here, `../../../materials/cse331/w04/text/lecture${n}-notes.txt`), "utf8").split("\n");
const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#10;/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// What each unit of a lecture's pages must show, and nothing else: "File:ranges", "copy@File:ranges" for the rows of a
// changed copy (sim.ts VARIANTS), "test:name" for a whole test. Units: a problem or quick check by its id,
// "<page>:example" for a page's worked example, "<page>:<case>" for a row of the case table, "<page>" for the rest.
// A stepper shows the lines of its trace. Section 8 checks each.
const SHOWS: Record<string, string[]> = {
  home: ["Guestbook:17-19"],
  "l9-server": ["Guestbook:21-23,25-31"],
  "cse331-w4-l9-qc-caller": ["Guestbook:25-31,39"],
  "l9-http:example": ["Guestbook:39-61"],
  "cse331-w4-l9-qc-bytes": ["Guestbook:55,58"],
  "l9-getpost:example": ["Guestbook:41-42,46-51"],
  "cse331-w4-l9-qc-crawler": ["Guestbook:46,50"],
  "l9-manual": ["Guestbook:17-19"],
  "l9-manual:path": ["Guestbook:28"],
  "l9-manual:empty": ["Guestbook:50"],
  "l9-manual:percent": ["Guestbook:49,64-65"],
  "l9-manual:tag": ["Guestbook:85"],
  "l9-manual:example": ["gbEscape@Guestbook:85,94"],
  "cse331-w4-l9-qc-escape": ["gbEscape@Guestbook:85,94"],
  "cse331-w4-l9-p-refresh": ["Guestbook:41-42,46-51"],
  "cse331-w4-l9-p-encode": ["Guestbook:47-50,106-108"],
  "cse331-w4-l9-p-missing": ["Guestbook:46-51", "gbCheck@Guestbook:46-51"],
  "cse331-w4-l9-p-escape": ["gbEscape@Guestbook:85,94", "gbEscapeLate@Guestbook:94"],
  "cse331-w4-l9-qc-noresponse": ["Guestbook:49,64-65"],
  "l10-adt": ["HelpQueue:3-30"],
  "l10-private": ["listPublic@ListQueue:7", "officeLinked@OfficeHours:3-11"],
  "l10-private:example": ["Shortcut:3-12"],
  "cse331-w4-l10-qc-officeline": ["officeLinked@OfficeHours:3-11"],
  "l10-readings:example": ["ListQueue:27-30"],
  "cse331-w4-l10-p-back": ["listBack@ListQueue:20-25", "test:studentsAreServedInTheOrderTheyJoined", "test:aStudentWhoLeftMayComeBack"],
  "cse331-w4-l10-p-nocheck": ["listNoCheck@ListQueue:13-18", "test:nobodyIsInTheQueueTwice", "test:waitingIsACopy"],
  "cse331-w4-l10-p-view": ["listView@ListQueue:27-30", "test:waitingIsACopy"],
  "cse331-w4-l10-p-front": ["HelpQueue:20-29"],
  "cse331-w4-l10-qc-linkedmsg": ["test:joinTwiceSaysWho", "LinkedQueue:33-35"],
  "l11-ri": ["FastQueue:13-18"],
  "l11-ri:example": ["FastQueue:52-56", "fastNo66NoCheck@FastQueue:62-68", "test:aStudentWhoLeftMayComeBack"],
  "cse331-w4-l11-qc-size": ["fastNo66NoCheck@FastQueue:47,55-56,65-66"],
  "l11-checkrep:example": ["fastNo66@FastQueue:36-43,60-69"],
  "cse331-w4-l11-qc-where": ["FastQueue:71-74"],
  "l11-af": ["FasterQueue:13-22"],
  "l11-af:example": ["FasterQueue:67-84"],
  "cse331-w4-l11-qc-af": ["FasterQueue:21-22"],
  "l11-correct:example": ["HelpQueue:9-10", "FasterQueue:19-22,52-55"],
  "l11-exposure": ["FastQueue:71-74"],
  "l11-exposure:example": ["fastKeepList@FastQueue:26-34", "test:aQueueMadeFromAListIsItsOwn"],
  "cse331-w4-l11-p-join": ["FastQueue:17-18,50-58"],
  "cse331-w4-l11-p-setfirst": ["FastQueue:17-18", "fastSetFirst@FastQueue:60-69"],
  "cse331-w4-l11-p-linked": ["LinkedQueue:17-20,39-45", "linkedNoBack@LinkedQueue:48-60"],
  "cse331-w4-l11-p-refill": ["FasterQueue:21-22,67-84"],
  "cse331-w4-l11-qc-many": ["FasterQueue:19-22"],
  "cse331-w4-l11-p-own": ["fastOwnList@FastQueue:71-74", "test:waitingIsACopy"],
};
// The lectures' pages, each with its code page
const LECTURES: Record<string, { code: string; pages: string[] }> = {
  l9: { code: "l9-code", pages: ["home", "l9-goals", "l9-server", "l9-http", "l9-getpost", "l9-manual", "l9-practice"] },
  l10: { code: "l10-code", pages: ["l10-goals", "l10-adt", "l10-tests", "l10-private", "l10-readings", "l10-practice"] },
  l11: { code: "l11-code", pages: ["l11-goals", "l11-ri", "l11-checkrep", "l11-af", "l11-correct", "l11-exposure", "l11-practice"] },
};

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 60) console.log(`MISMATCH [${group}]:`, msg); } };
// the changed copies some check ran for an answer a page states; section 8 requires one for every copy shown
const ranFor = new Map<string, string>();
const ran = (v: string, what: string) => { ranFor.set(v, what); return v; };

const work = mkdtempSync(join(tmpdir(), "cse331-w4-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
function javac(dir: string, files: string[], debug = false) {
  const flags = [...(debug ? ["-g"] : []), "-nowarn", "-d", dir];
  const [cmd, args]: [string, string[]] = hasJavac ? ["javac", [...flags, ...files]] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...flags, ...files]];
  return spawnSync(cmd, args, { encoding: "utf8", cwd: dir });
}
const FILES = ["Guestbook", "HelpQueue", "ListQueue", "LinkedQueue", "Shortcut", "OfficeHours", "FastQueue", "FasterQueue"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(here, "java", `${f}.java`), "utf8").replace(/\n$/, "").split("\n")]));
const copyLines = (v: string) => W.applyVariant(SRC[W.VARIANTS[v].file], v).join("\n").split("\n");
// A directory with the files given (name -> text) and the rest of the lectures' files, compiled with the helpers.
let dirs = 0;
function build(files: Record<string, string> = {}, { port = null as number | null, debug = false, extra = [] as string[] } = {}) {
  const dir = join(work, `b${dirs++}`);
  mkdirSync(dir);
  for (const f of FILES) {
    let text = files[f] ?? SRC[f].join("\n");
    if (f === "Guestbook" && port) text = text.replaceAll("9331", String(port));
    if (f === "Shortcut" && !files.ListQueue?.includes("public List<String> queue")) continue; // compiles only with a public field
    writeFileSync(join(dir, `${f}.java`), text + "\n");
  }
  for (const [name, text] of Object.entries(files)) if (!FILES.includes(name)) writeFileSync(join(dir, `${name}.java`), text);
  for (const h of ["QueueHarness", "Probe", "Drive", "Tracer", ...extra]) copyFileSync(join(here, "java", `${h}.java`), join(dir, `${h}.java`));
  const names = spawnSync("ls", [dir], { encoding: "utf8" }).stdout.split("\n").filter((x) => x.endsWith(".java"));
  const r = javac(dir, names, debug);
  return { dir, ok: r.status === 0, err: r.stderr };
}
const variantFiles = (...vs: string[]) => Object.fromEntries(vs.map((v) => [W.VARIANTS[v].file, copyLines(v).join("\n")]));
const jrun = (dir: string, args: string[], input = "") => spawnSync("java", ["-cp", dir, ...args], { input, encoding: "utf8", maxBuffer: 1 << 26 });

/* ---------------------------------------------------------------- 1. the Java files are the notes' listings */
{
  const where: Record<string, string> = { Guestbook: "09", HelpQueue: "10", ListQueue: "10", LinkedQueue: "10", Shortcut: "10", OfficeHours: "10", FastQueue: "11", FasterQueue: "11" };
  for (const f of FILES) {
    const notes = notesText(where[f]), L = SRC[f], last = L.length;
    // the notes print the line numbers as a column that runs into the block's first line: "30import java.util.List;"
    const i = notes.findIndex((l) => l === `${last}${L[0]}`);
    const block = i > 0 ? [L[0], ...notes.slice(i + 1, i + last)] : [];
    const diff = block.findIndex((l, k) => l !== L[k]);
    ok("listing", i > 0 && block.length === last && diff < 0, `${f}.java is the notes' ${last}-line listing; first difference at line ${diff + 1}: ${JSON.stringify(block[diff])} vs ${JSON.stringify(L[diff])}`);
  }
}

/* ---------------------------------------------------------------- 2. the guestbook over HTTP */
const PORT = 19331;
function startServer(dir: string) {
  return new Promise<{ p: ReturnType<typeof spawn>; log: () => string }>((resolve, reject) => {
    const p = spawn("java", ["-cp", dir, "Guestbook"]);
    let out = "";
    p.stdout.on("data", (d) => { out += d; if (out.includes("Serving at")) resolve({ p, log: () => out }); });
    p.stderr.on("data", () => {});
    p.on("exit", (c) => reject(new Error(`Guestbook exited ${c}`)));
  });
}
/** What the Java server answered, or that it closed the connection. */
type Answer = { closed?: boolean; status?: number; length?: string; ctype?: string; body?: string; bytes?: number };
function send({ method, path, body }: GuestbookRequest) {
  return new Promise<Answer>((resolve) => {
    const r = http.request({ host: "127.0.0.1", port: PORT, method, path, agent: false, headers: body ? { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) } : {} }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => { const b = Buffer.concat(chunks); resolve({ status: res.statusCode, length: res.headers["content-length"], ctype: res.headers["content-type"], body: b.toString("utf8"), bytes: b.length }); });
    });
    r.on("error", () => resolve({ closed: true }));
    if (body) r.write(body);
    r.end();
  });
}
let seed = 404;
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const PIECES = ["name", "message", "=", "&", "Ada", "hello+world", "%20", "%3Cb%3E", "<b>hi</b>", "%", "%4", "%zz", "%C3%A9", "é", "+", "x", "", "%%", "%26", "1+%3C+2", "100%"];
const randomBody = () => Array.from({ length: 1 + rnd(7) }, () => PIECES[rnd(PIECES.length)]).join("");
const CURATED: GuestbookRequest[] = [
  { method: "GET", path: "/" }, { method: "GET", path: "/favicon.ico" }, { method: "POST", path: "/", body: "name=Ada&message=hello+world" },
  { method: "GET", path: "/" }, { method: "POST", path: "/", body: "" }, { method: "POST", path: "/", body: "name=%&message=x" },
  { method: "POST", path: "/", body: "name=Eve&message=%3Cb%3Ehello%3C%2Fb%3E" }, { method: "GET", path: "/?name=Ada&message=hello+world" },
  { method: "POST", path: "/", body: "message=hi" }, { method: "POST", path: "/", body: "name=Bob&message=hi+%26+bye" }, { method: "PUT", path: "/x" },
  { method: "POST", path: "/", body: "name=100%&message=sure" }, { method: "POST", path: "/", body: "name=Eve&message=1+%3C+2" }, { method: "POST", path: "/", body: "&&" },
];
const GB_COPIES: [label: string, v: string | null, opts: Parameters<typeof GB.create>[0]][] = [["original", null, {}], ["gbCheck", "gbCheck", { checkFields: true }], ["gbEscape", "gbEscape", { escape: true }], ["gbEscapeLate", "gbEscapeLate", { escape: "late" }]];
for (const [label, v, opts] of GB_COPIES) {
  const b = build(v ? variantFiles(v) : {}, { port: PORT });
  ok("compile", b.ok, `${label}: ${b.err}`);
  if (!b.ok) continue;
  if (v) ran(v, "sent the curated and random requests");
  const server = await startServer(b.dir);
  const sim = GB.create(opts);
  const reqs = [...CURATED, ...Array.from({ length: label === "original" ? 250 : 60 }, () => (rnd(5) ? { method: "POST", path: "/", body: randomBody() } : { method: "GET", path: "/" }))];
  const logs: string[] = [];
  for (const r of reqs) {
    const got = await send(r);
    const want = sim.request(r);
    logs.push(want.log);
    if (want.closed) ok("guestbook", got.closed === true, `${label} ${JSON.stringify(r)}: java answered ${got.status}, sim closed the connection (${want.error})`);
    else ok("guestbook", !got.closed && got.status === 200 && got.body === want.body && Number(got.length) === want.bytes && got.ctype === "text/html; charset=utf-8",
      `${label} ${JSON.stringify(r)}:\n  java ${JSON.stringify(got).slice(0, 300)}\n  sim  ${JSON.stringify({ body: want.body, bytes: want.bytes }).slice(0, 300)}`);
  }
  await new Promise((r) => setTimeout(r, 150));
  const javaLog = server.log().trim().split("\n").slice(1);
  const at = javaLog.findIndex((l, i) => l !== logs[i]);
  ok("guestbook", at < 0 && javaLog.length === logs.length, `${label}: terminal log differs at ${at}: java ${javaLog[at]}, sim ${logs[at]}`);
  server.p.kill();
  console.log(`guestbook (${label}): ${reqs.length} requests match the simulator`);
}
{ const g = GB.create(); const first = g.request({ method: "GET", path: "/" }); ok("notes", first.bytes === 178, "the first page is 178 bytes, as the notes print");
  g.request({ method: "POST", path: "/", body: "" }); ok("notes", g.book()[0] === "null: null", "an empty POST adds null: null, as the notes say");
  ok("notes", GB.encodeForm([["name", "Ada"], ["message", "hello world"]]) === "name=Ada&message=hello+world", "the form's body is the notes'"); }

/* ---------------------------------------------------------------- 3. the code steppers, under the debugger */
// The events of the traced method (and of the helpers a trace lists), with brace-only lines dropped; each step's lines
// must be the next run of events, and every value the step states must be the value right after it.
/** How to run a stepper's program under the debugger: the methods its steps are in, the copy's files, the server's port. */
const TRACE_RUN: Record<string, { methods: string[]; files: () => Record<string, string>; port?: number; args: string[] }> = {
  handlePost: { methods: ["handle"], files: () => ({}), port: 19332, args: ["Drive", "gb", "19332"] },
  shortcut: { methods: ["main"], files: () => variantFiles("listPublic"), args: ["Shortcut"] },
  fastNext66: { methods: ["next", "checkRep"], files: () => variantFiles("fastNo66"), args: ["Drive", "fastNext"] },
  fasterNext: { methods: ["next"], files: () => ({}), args: ["Drive", "fasterNext"] },
};
const CMP: Record<string, (E: TraceState[]) => boolean> = {
  'method.equals("POST") is true': (E) => E[0].vars.method === "POST",
  "queue.isEmpty() is false": (E) => (E[0].this!.fields!.queue as JavaObject).str !== "[]",
  "members.isEmpty() is false": (E) => (E[0].this!.fields!.members as JavaObject).str !== "[]",
  "outbox.isEmpty() is true": (E) => (E[0].this!.fields!.outbox as JavaObject).str === "[]",
  "i = -1, so i >= 0 is false": (E) => E.some((e) => e.vars.i === -1) && !E.some((e) => e.line === 76 && e.vars.i === -1),
};
const parseList = (s: string) => (s === "[]" || s === "{}" ? [] : s.slice(1, -1).split(", "));
// a path through the state, as "name" or "name.field.length": a local, else a field of this, else a static
function resolve(ev: TraceState, path: string) {
  const [first, ...rest] = path.split(".");
  let v: JavaValue | undefined = first in ev.vars ? ev.vars[first] : ev.this?.fields?.[first] !== undefined ? ev.this.fields[first] : ev.statics?.[first];
  for (const seg of rest) v = seg === "length" && v && (v as JavaObject).len !== undefined ? (v as JavaObject).len : (v as JavaObject | null | undefined)?.fields?.[seg];
  return v;
}
const render = (v: JavaValue | undefined) => (v === undefined ? "(not visible)" : v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : typeof v !== "object" ? String(v) : v.str !== undefined ? v.str : v.len !== undefined ? `length ${v.len}` : JSON.stringify(v));
const sameValue = (stated: string, v: JavaValue | undefined) => {
  const got = render(v);
  if (stated.startsWith("{") && got.startsWith("[")) return JSON.stringify(parseList(stated).sort()) === JSON.stringify(parseList(got).sort());
  return stated === got;
};
function fasterAF(ev: TraceState) {
  const f = ev.this!.fields!, inbox = parseList((f.inbox as JavaObject).str!), outbox = parseList((f.outbox as JavaObject).str!), members = parseList((f.members as JavaObject).str!);
  const all = [...inbox, ...outbox];
  const ri = new Set(all).size === all.length && members.length === new Set(all).size && all.every((x) => members.includes(x));
  return ri ? [...outbox.slice().reverse(), ...inbox] : null;
}
let traceFacts = 0;
for (const [name, T] of Object.entries(W.TRACES)) {
  const R = TRACE_RUN[name];
  const b = build(R.files(), { debug: true, port: R.port });
  ok("narration", b.ok, `${name}: compile ${b.err}`);
  if (!b.ok) continue;
  if (T.with) ran(T.with, `stepper ${name} under the debugger`);
  const out = execFileSync("java", ["-cp", b.dir, "Tracer", T.tracer[0], T.tracer[1], "-cp", b.dir, ...R.args], { input: T.input ? T.input + "\n" : "", encoding: "utf8", maxBuffer: 1 << 26 });
  const rows = out.trim().split("\n").map((l): TraceRow => JSON.parse(l));
  const src = T.with && W.VARIANTS[T.with].file === T.file ? copyLines(T.with) : SRC[T.file];
  const E = rows.filter((r): r is TraceState => "line" in r && R.methods.includes(r.method!) && !/^\s*}\s*$/.test(SRC[T.file][r.line! - 1]));
  const end = rows.find((r) => "return" in r || "threw" in r) || {};
  const N = E.length;
  const at = (j: number) => E[Math.min(j, N - 1)];
  const steps = T.steps.map((s) => ({ s, lines: new Set(W.lineList(s.line)) }));
  // every line a step names holds code in the copy that runs, and the stepper's rows are that copy's
  for (const { s, lines } of steps) for (const l of lines) ok("narration", (src[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names line ${l}, which is blank in the code that runs`);
  const stateOk = (s: (typeof T.steps)[number], j: number, first: number) => {
    const bad: string[] = [];
    for (const [label, value] of s.state || []) { const v = resolve(at(j), (T.paths || {})[label] || label); if (!sameValue(value, v)) bad.push(`${label} = ${value} (Java: ${render(v)})`); }
    if (s.af !== undefined) { const af = fasterAF(at(j)); if (JSON.stringify(af) !== JSON.stringify(s.af)) bad.push(`AF ${JSON.stringify(s.af)} (Java: ${JSON.stringify(af)})`); }
    if (s.cmp && !(CMP[s.cmp] && CMP[s.cmp](E.slice(first, j)))) bad.push(`"${s.cmp}"`);
    return bad;
  };
  const memo = new Map<string, boolean>();
  let reached = 0, why = "";
  const fit = (k: number, e: number): boolean => {
    const key = `${k},${e}`;
    if (memo.has(key)) return memo.get(key)!;
    reached = Math.max(reached, k);
    let res = false;
    if (k === steps.length) res = e === N;
    else for (let j = e; j < N && steps[k].lines.has(E[j].line); j++) {
      const bad = stateOk(steps[k].s, j + 1, e);
      if (!bad.length && fit(k + 1, j + 1)) { res = true; break; }
      if (bad.length && k >= reached - 1) why = bad.join("; ");
    }
    memo.set(key, res);
    return res;
  };
  ok("narration", fit(0, 0), `stepper ${name} doesn't match the Java run from step ${reached + 1} (${JSON.stringify(T.steps[Math.min(reached, T.steps.length - 1)].line)}): ${why}`);
  const last = T.steps.at(-1);
  for (const s of T.steps) {
    if (s.threw) ok("narration", s === last && end.threw && end.threw.replace(/^java\.lang\./, "") === s.threw, `${name}: throws ${s.threw}; Java: ${end.threw}`);
    if (s.ret !== undefined) ok("narration", s === last && "return" in end && JSON.stringify(end.return) === s.ret, `${name}: returns ${s.ret}; Java: ${JSON.stringify(end.return)}`);
    traceFacts += (s.state || []).length + (s.cmp ? 1 : 0) + (s.af !== undefined ? 1 : 0) + (s.threw ? 1 : 0) + (s.ret !== undefined ? 1 : 0) + (s.out !== undefined ? 1 : 0);
  }
  // what the steps print: the guestbook's terminal line (from the server above), or the program's own output
  const printed = name === "handlePost" ? [GB.create().request({ method: "POST", path: "/", body: T.input!.split(" ")[2] }).log]
    : name === "shortcut" ? jrun(b.dir, ["Shortcut"]).stdout.trim().split("\n") : [];
  ok("narration", JSON.stringify(T.steps.filter((s) => s.out !== undefined).map((s) => s.out)) === JSON.stringify(printed), `${name}: the steps print ${JSON.stringify(T.steps.filter((s) => s.out !== undefined).map((s) => s.out))}; the program prints ${JSON.stringify(printed)}`);
}
console.log(`narration: ${Object.keys(W.TRACES).length} code steppers, ${traceFacts} stated facts matched to the debugger's runs`);

/* ---------------------------------------------------------------- 4. Section 3's reasoning, by brute force */
function* states(dom: Dom): Generator<ClaimState> {
  const names = Object.keys(dom), S: ClaimState = {};
  function* rec(k: number): Generator<ClaimState> { if (k === names.length) { yield { ...S }; return; } for (const v of dom[names[k]]) { S[names[k]] = v; yield* rec(k + 1); } }
  yield* rec(0);
}
const fn = (c: Claim) => (typeof c === "function" ? c : W.claimFn(c));
const findState = (dom: Dom, f: (S: ClaimState) => unknown): ClaimState | null => { for (const S of states(dom)) if (f(S)) return S; return null; };
const show = (S: ClaimState | null) => (S ? JSON.stringify(S) : "");
const implies = (dom: Dom, a: Claim, b: Claim) => findState(dom, (S: ClaimState) => fn(a)(S) && !fn(b)(S));
const equiv = (dom: Dom, a: Claim, b: Claim) => findState(dom, (S: ClaimState) => Boolean(fn(a)(S)) !== Boolean(fn(b)(S)));
const valid = (dom: Dom, pre: Claim, stmt: string, post: Claim) => findState(dom, (S: ClaimState) => fn(pre)(S) && !fn(post)(W.exec(stmt, S)));
const wpDiff = (dom: Dom, claim: Claim, stmt: string, post: Claim) => findState(dom, (S: ClaimState) => Boolean(fn(claim)(S)) !== Boolean(fn(post)(W.exec(stmt, S))));
const keyOf = (S: ClaimState, names: string[]) => names.map((n) => JSON.stringify(S[n])).join("|");
// preDom: the states to run the line from, wider than dom so that every state of dom the line can reach is reached
function strongestDiff(dom: Dom, pre: Claim, stmt: string, post: Claim, preDom = dom) {
  const names = Object.keys(dom), sets = Object.fromEntries(names.map((n) => [n, new Set(dom[n].map((v) => JSON.stringify(v)))]));
  const image = new Set<string>();
  for (const S of states(preDom)) if (fn(pre)(S)) { const T = W.exec(stmt, S); if (names.every((n) => sets[n].has(JSON.stringify(T[n])))) image.add(keyOf(T, names)); }
  for (const T of states(dom)) if (Boolean(fn(post)(T)) !== image.has(keyOf(T, names))) return T;
  return null;
}
const HDOM: Record<string, Dom> = {
  nextSquareForward: { x: range(-6, 6), y: range(-40, 60) },
  task2Backward: { w: range(-5, 6), x: range(-8, 14), y: range(-25, 25), z: range(-25, 25) },
};
let hoareClaims = 0;
function checkStep(at: string, dom: Dom, src: string[], H: Hoare, st: HoareStep, from: string) {
  hoareClaims++;
  ok("hoare", findState(dom, fn(st.claim)), `${at} is true in some state of the range`);
  let bad: ClaimState | null;
  switch (st.rule) {
    case "pre": ok("hoare", st.claim === H.pre, `${at} is the precondition`); break;
    case "post": ok("hoare", st.claim === H.post, `${at} is the postcondition`); break;
    case "assign":
      ok("hoare", src[st.after - 1].includes(st.stmt!), `${at}: line ${st.after} is ${st.stmt}`);
      bad = valid(dom, from, st.stmt!, st.claim); ok("hoare", !bad, `${at} holds after ${st.stmt} wherever the claim before held; fails from ${show(bad)}`);
      bad = strongestDiff(dom, from, st.stmt!, st.claim); ok("hoare", !bad, `${at} is the strongest claim after ${st.stmt}; differs at ${show(bad)}`);
      break;
    case "wp":
      ok("hoare", src[st.after].includes(st.stmt!), `${at}: line ${st.after + 1} is ${st.stmt}`);
      bad = wpDiff(dom, st.claim, st.stmt!, from); ok("hoare", !bad, `${at} is exactly the weakest precondition of ${st.stmt}; differs at ${show(bad)}`);
      break;
    case "same": bad = equiv(dom, st.claim, from); ok("hoare", !bad, `${at} says exactly what the claim it simplifies says; differs at ${show(bad)}`); break;
    case "implies": bad = implies(dom, from, st.claim); ok("hoare", !bad, `${at} follows from the claim above it; not at ${show(bad)}`); break;
    case "above": bad = implies(dom, st.claim, from); ok("hoare", !bad, `${at} implies the claim below it; not at ${show(bad)}`); break;
    default: ok("hoare", false, `${at}: unknown rule ${st.rule}`);
  }
}
for (const [name, H] of Object.entries(W.HOARE)) {
  const src = W.SRC[H.src as keyof typeof W.SRC].split("\n");
  H.steps.forEach((st, k: number) => checkStep(`${name} step ${k + 1} {{ ${st.claim} }}`, HDOM[name], src, H, st, H.steps[st.from!]?.claim));
}
{
  const H = W.HOARE;
  ok("hoare", H.nextSquareForward.steps.at(-1)!.claim === H.nextSquareForward.post && range(-6, 6).every((x) => { let y = x * x; y = y + 2 * x; y = y + 1; return y === (x + 1) * (x + 1); }), "nextSquare ends at its @return clause, and computes (x + 1)^2");
  ok("hoare", H.task2Backward.steps.at(-1)!.claim === H.task2Backward.pre, "Task 2's backward stepper ends at the precondition");
}
// the forward templates on #s3-forward: the old-value rule (assign0) and the undo rule (assign), each the strongest
for (const m of html.matchAll(/data-forward='([^']*)'/g)) {
  const F = JSON.parse(ent(m[1])), dom = { x: range(-6, 6), y: range(-40, 60), y0: range(-40, 60) };
  hoareClaims++;
  if (F.rule === "assign0") {
    const bad = equiv(dom, F.claim, (T) => { const S = { ...T, y: T[F.ghost] }; return fn(F.from)(S) && T.y === W.exec(F.stmt, S).y; });
    ok("hoare", !bad, `template {{ ${F.claim} }} is the old-value rule after ${F.stmt}; differs at ${show(bad)}`);
  } else {
    const d = { x: dom.x, y: dom.y };
    let bad = valid(d, F.from, F.stmt, F.claim); ok("hoare", !bad, `template {{ ${F.claim} }} holds after ${F.stmt}; fails from ${show(bad)}`);
    bad = strongestDiff(d, F.from, F.stmt, F.claim); ok("hoare", !bad, `template {{ ${F.claim} }} is the strongest claim after ${F.stmt}; differs at ${show(bad)}`);
  }
  const shown = ent(new RegExp(`data-forward='${m[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}'>[\\s\\S]*?<pre[^>]*>([\\s\\S]*?)</pre>`).exec(html)![1]);
  ok("hoare", shown.includes(`{{ ${F.from} }}`) && shown.includes(F.stmt) && shown.includes(`{{ ${F.claim} }}`), `the template shows {{ ${F.from} }} ${F.stmt} {{ ${F.claim} }}`);
}
// the triple run on #s3-valid
for (const m of html.matchAll(/<div class="triple-run" data-var="(\w+)" data-from="(-?\d+)" data-to="(-?\d+)" data-p="([^"]*)" data-code="([^"]*)" data-q="([^"]*)">/g)) {
  const [, v, a, b, p, code, q] = m.map(ent);
  const bad = range(Number(a), Number(b)).filter((x) => fn(p)({ [v]: x }) && !fn(q)(W.exec(code, { [v]: x })));
  ok("hoare", bad.length === 1 && bad[0] === 1 && pageOf("s3-valid").includes("From <code>x = 1</code>"), `the triple run's only failing start is x = 1, as the page says: ${bad}`);
}
console.log(`hoare: ${hoareClaims} claims checked by brute force`);

/* ---------------------------------------------------------------- 5. the pages' worked examples */
const probeDir: Record<string, string> = {};
const probe = (copy: string) => {
  if (!probeDir[copy]) { const b = build(copy === "original" ? {} : variantFiles(copy)); ok("compile", b.ok, `${copy}: ${b.err}`); probeDir[copy] = b.dir; if (copy !== "original") ran(copy, "the lecture's tests"); }
  return probeDir[copy];
};
// the lecture's seven tests, as Probe runs them (A to E: HelpQueueTest's five; F joinTwiceSaysWho; G waitingIsAnArrayList)
const TEST_LETTER: Record<string, string> = { studentsAreServedInTheOrderTheyJoined: "A", nobodyIsInTheQueueTwice: "B", aStudentWhoLeftMayComeBack: "C", nextOnAnEmptyQueueThrows: "D", waitingIsACopy: "E", joinTwiceSaysWho: "F", waitingIsAnArrayList: "G" };
const failing = (copy: string, cls: string) => jrun(probe(copy), ["Probe", "tests", cls]).stdout.trim();
const fails1 = (copy: string, cls: string, test: string) => failing(copy, cls).includes(TEST_LETTER[test]);
// The tests as Probe.java writes them must be the notes' tests: same calls, same assertions.
{
  const tests = Object.fromEntries([...html.matchAll(/<pre class="code test" data-test="(\w+)">([\s\S]*?)<\/pre>/g)].map((m) => [m[1], ent(m[2])]));
  const probeSrc = readFileSync(join(here, "java", "Probe.java"), "utf8");
  for (const [t, letter] of Object.entries(TEST_LETTER)) {
    const body = tests[t] || "";
    const calls = [...body.matchAll(/queue\.(\w+)\(("?\w*"?)\)/g)].map((m) => `${m[1]}(${m[2]})`);
    const block = new RegExp(`// ${letter} ${t}\\n([\\s\\S]*?)\\n        // [A-G] |// ${letter} ${t}\\n([\\s\\S]*?)return fail`).exec(probeSrc);
    const code = block ? block[1] ?? block[2] : "";
    ok("tests", body && calls.every((c) => code.includes(`q.${c}`) || (c.endsWith("()") && code.includes(`q::${c.slice(0, -2)}`))), `Probe's ${t} makes the notes' calls ${calls.join(", ")}`);
  }
}
// the test table on #l10-tests
for (const m of pageOf("l10-tests").matchAll(/<tr data-test="(\w+)">[\s\S]*?<\/tr>/g)) {
  const cells = [...m[0].matchAll(/<td>([✔✘])<\/td>/g)].map((c) => c[1]);
  ok("examples", cells.length === 2 && cells[0] === (fails1("original", "ListQueue", m[1]) ? "✘" : "✔") && cells[1] === (fails1("original", "LinkedQueue", m[1]) ? "✘" : "✔"), `#l10-tests: ${m[1]} on ListQueue and LinkedQueue: ${cells.join(" ")}; Java fails: ${failing("original", "ListQueue")} / ${failing("original", "LinkedQueue")}`);
}
ok("examples", failing("original", "ListQueue") === "none" && failing("original", "FastQueue") === "none", `ListQueue and FastQueue pass all seven: ${failing("original", "ListQueue")} / ${failing("original", "FastQueue")}`);
ok("examples", failing("listNoCheck", "ListQueue").replace(/[FG]/g, "") === "B", `#l10-tests: without join's check, only nobodyIsInTheQueueTwice of the five fails: ${failing("listNoCheck", "ListQueue")}`);
// call-by-call boards: each li's call, run on the class (or copy), with the fields and results it states
function harness(copy: string, cls: string, calls: string[]) {
  const out = jrun(probe(copy), ["QueueHarness", cls], calls.join("\n") + "\n").stdout.trim().split("\n");
  return out.map((l) => { const [, call, result, fields] = /^(.*) -> (.*) \| (.*)$/.exec(l)!; return { call, result, fields: Object.fromEntries(fields.split("; ").map((f: string) => f.split("="))) }; });
}
{
  const B = /<div class="steps board" data-board="abstract"><ol>([\s\S]*?)<\/ol>/.exec(html)![1];
  const lis = [...B.matchAll(/<li data-call="([^"]*)" data-after="([^"]*)" data-result="([^"]*)">([\s\S]*?)<\/li>/g)];
  const runs = harness("original", "ListQueue", lis.map((l) => l[1]));
  lis.forEach((l, k) => {
    const r = runs[k], queue = parseList(r.fields.queue).join(", ");
    const result = r.result === "null" ? "" : r.result.startsWith("!") ? r.result.slice(1).split(":")[0] : r.result;
    ok("examples", l[2] === queue && l[3] === result, `#l10-adt: ${l[1]} leaves ${queue} and gives ${result}; the board says ${l[2]} and ${l[3]}`);
    const text = ent(l[4].replace(/<[^>]+>/g, ""));
    ok("examples", text.includes(`queue: ${l[2]}`) || (l[1] === "waiting" && text.includes(`returns ${l[3]}`)), `#l10-adt: the board's line for ${l[1]} shows what its data says`);
    if (l[3]) ok("examples", text.includes(l[3] === "ada" ? '"ada"' : l[3]), `#l10-adt: the board's line for ${l[1]} shows ${l[3]}`);
  });
  ok("examples", JSON.stringify(harness("original", "ListQueue", lis.map((l) => l[1])).map((r) => r.result)) === JSON.stringify(harness("original", "LinkedQueue", lis.map((l) => l[1])).map((r) => r.result.replace("already waiting", "in the queue"))), "#l10-adt: LinkedQueue gives the same results");
}
{
  const B = /<div class="steps board" data-board="fastNo66NoCheck"><ol>([\s\S]*?)<\/ol>/.exec(html)![1];
  const lis = [...B.matchAll(/<li data-call="([^"]*)">([\s\S]*?)<\/li>/g)];
  const runs = harness("fastNo66NoCheck", "FastQueue", lis.map((l) => l[1]));
  lis.forEach((l, k) => {
    const text = ent(l[2].replace(/<[^>]+>/g, "")), r = runs[k];
    const want = r.result.startsWith("!") ? `throws ${r.result.slice(1)}` : `queue = ${r.fields.queue}, members = ${r.fields.members}`;
    ok("examples", text.includes(want) && (r.result === "null" || r.result.startsWith("!") || text.includes(`returns "${r.result}"`)), `#l11-ri: after ${l[1]}, Java: ${r.result} | ${JSON.stringify(r.fields)}; the board: ${text}`);
  });
  ok("examples", failing("fastNo66NoCheck", "FastQueue").includes("C") && failing("fastNo66NoCheck", "FastQueue").includes("A"), `#l11-ri: the copy fails aStudentWhoLeftMayComeBack (and studentsAreServed): ${failing("fastNo66NoCheck", "FastQueue")}`);
}
{ // the aliasing board on #l11-exposure, against Drive alias on the copy that keeps the client's list
  const out = jrun(probe("fastKeepList"), ["Drive", "alias"]).stdout.trim().split("\n");
  const lis = [...pageOf("l11-exposure").matchAll(/<li data-fields="([^"]*)">([\s\S]*?)<\/li>/g)];
  ok("examples", lis.length === out.length, `#l11-exposure: ${lis.length} board lines for ${out.length} statements`);
  lis.forEach((l, k) => ok("examples", ent(l[1]) === out[k], `#l11-exposure line ${k + 1}: the board says ${ent(l[1])}; Java prints ${out[k]}`));
  for (const l of lis) for (const [, name, value] of ent(l[1]).matchAll(/(\w+)=(\[[^\]]*\]|\{[^}]*\})/g)) ok("examples", ent(l[2].replace(/<[^>]+>/g, "")).includes(`${name} = ${value}`) || name === "netids" && !l[2].includes("netids ="), `#l11-exposure: the line shows ${name} = ${value}`);
  const real = jrun(probe("original"), ["Drive", "alias"]).stdout.trim().split("\n");
  ok("examples", real.at(-1) === "waiting -> [ada]", `with line 31 as written, waiting returns [ada]: ${real.at(-1)}`);
}
{ // the readings table on #l10-readings: queue.waiting().add("ada") then size(), on each copy
  const client = 'public class Readings { public static void main(String[] a) { ListQueue queue = new ListQueue(); queue.join("ada"); try { java.util.List<String> list = queue.waiting(); list.add("ada"); System.out.println(queue.size()); } catch (RuntimeException e) { System.out.println(e.getClass().getSimpleName()); } } }';
  for (const m of pageOf("l10-readings").matchAll(/<tr data-copy="(\w+)"><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)) {
    const copy = m[1] === "ListQueue" ? "original" : m[1];
    const b = build({ ...(copy === "original" ? {} : variantFiles(copy)), Readings: client });
    if (copy !== "original") ran(copy, "the readings table's client");
    const got = jrun(b.dir, ["Readings"]).stdout.trim();
    const said = ent(m[2].replace(/<[^>]+>/g, ""));
    ok("examples", /^\d+$/.test(got) ? said.startsWith(`prints ${got}`) : said.includes(got), `#l10-readings ${m[1]}: Java prints ${got}; the table says ${said}`);
  }
}
{ // OfficeHours on either class prints the same two lines; Shortcut won't compile with the field private
  const a = jrun(probe("original"), ["OfficeHours"]).stdout, bdir = probe("officeLinked"), b2 = jrun(bdir, ["OfficeHours"]).stdout;
  ok("examples", a === "[ada, bob]\nhelping ada\n" && a === b2, `OfficeHours prints the same on both classes: ${JSON.stringify(a)} ${JSON.stringify(b2)}`);
  const dir = join(work, "private"); mkdirSync(dir);
  for (const f of ["HelpQueue", "ListQueue", "Shortcut"]) writeFileSync(join(dir, `${f}.java`), SRC[f].join("\n"));
  const r = javac(dir, ["HelpQueue.java", "ListQueue.java", "Shortcut.java"]);
  const errs = r.stderr.split("\n").filter((l) => /error:/.test(l));
  const page = ent(pageOf("l10-private"));
  ok("examples", errs.length === 2 && errs.every((e) => page.includes(e)) && page.includes("2 errors"), `#l10-private shows javac's two errors: ${errs.join(" / ")}`);
  const line = () => SRC.OfficeHours.slice(0, 7).join("\n") + "\n        queue.queue.add(\"eve\");\n" + SRC.OfficeHours.slice(7).join("\n");
  const c = build({ ...variantFiles("officeLinked"), OfficeHours: line().replace("ListQueue queue = new ListQueue();", "HelpQueue queue = new LinkedQueue();") });
  ok("keys", !c.ok && /cannot find symbol/.test(c.err), `the changed OfficeHours with queue.queue.add doesn't compile: ${c.err.split("\n")[0]}`);
  ok("keys", keys["cse331-w4-l10-qc-officeline"].answer === (c.ok ? "yes" : "no"), "officeline key");
}
{ // the guestbook visits on #l9-server, through the simulator checked above, with the browser's icon request after each page
  const g = GB.create();
  for (const m of pageOf("l9-server").matchAll(/<li data-req='([^']*)' data-book="([^"]*)">([\s\S]*?)<\/li>/g)) {
    const r = JSON.parse(ent(m[1])), res = g.request(r), icon = g.request({ method: "GET", path: "/favicon.ico" });
    const mth = [...m[3].matchAll(/<span class="mth">([\s\S]*?)<\/span>/g)][0][1];
    const shown = [...mth.matchAll(/<code>([^<]*)<\/code>/g)].map((x) => ent(x[1]));
    ok("examples", JSON.stringify(shown) === JSON.stringify([res.log, icon.log]) && ent(m[2]) === `[${g.book().join(", ")}]` && ent(m[3]).includes(`[${g.book().join(", ")}]`) === (m[3].includes("The book is")), `#l9-server: ${JSON.stringify(r)} logs ${res.log}, ${icon.log}, book [${g.book()}]`);
  }
}
{ // the escape board on #l9-manual and the GET-form board on #l9-getpost
  const g = GB.create({ escape: true }); g.request({ method: "POST", path: "/", body: GB.encodeForm([["name", "Eve"], ["message", "<b>hello</b>"]]) });
  const li = g.page().split("\n").find((l: string) => l.startsWith("<li>"))!;
  ok("examples", ent(pageOf("l9-manual")).includes(li) && li === "<li>Eve: &lt;b&gt;hello&lt;/b&gt;</li>", `#l9-manual's escape board shows ${li}`);
  const h = GB.create(), r = h.request({ method: "GET", path: "/?name=Ada&message=hello+world" });
  ok("examples", r.log === "GET /?name=Ada&message=hello+world" && h.book().length === 0 && ent(pageOf("l9-getpost")).includes(r.log), "#l9-getpost: the GET form's request logs its path and posts nothing");
  const body = ent(pageOf("l9-http"));
  const p = GB.create(); const res = p.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" });
  ok("examples", body.includes(`Content-length: ${res.bytes}`) && body.includes(res.body!.trim()) && body.includes("Content-Length: 28") && Buffer.byteLength("name=Ada&message=hello+world") === 28, "#l9-http: the filled-in request and response are the guestbook's");
}
{ // the size argument on #l11-correct: over every value of the fields with up to three NetIDs that the RI allows,
  // members.size() is inbox.size() + outbox.size() and the number of students in AF(this)
  const NAMES = ["ada", "bob", "eve"], lists: string[][] = [[]];
  for (let n = 1; n <= 3; n++) for (const l of lists.filter((x) => x.length === n - 1)) for (const x of NAMES) lists.push([...l, x]);
  let n = 0, bad = 0;
  for (const inbox of lists) for (const outbox of lists) for (let mask = 0; mask < 8; mask++) {
    const members = NAMES.filter((_, i) => mask & (1 << i)), all = [...inbox, ...outbox];
    const ri = new Set(all).size === all.length && members.length === all.length && all.every((x) => members.includes(x));
    if (!ri) continue;
    n++;
    const af = [...outbox.slice().reverse(), ...inbox];
    if (!(members.length === inbox.length + outbox.length && members.length === af.length && new Set(af).size === af.length)) bad++;
  }
  ok("examples", n > 20 && bad === 0, `#l11-correct: the size argument holds on all ${n} values of the fields the RI allows`);
}

/* ---------------------------------------------------------------- 6. answer keys */
const eqKey = (id: string, truth: unknown) => ok("keys", String(keys[id]?.answer).split("|")[0] === String(truth), `${id}: key ${keys[id]?.answer} vs ${truth}`);
{ // Lecture 9, through the simulator checked against the server above
  const g = GB.create(); g.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" }); g.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" }); // a refresh resends it
  eqKey("cse331-w4-l9-qc-stale", "no");
  eqKey("cse331-w4-l9-qc-caller", "none");
  const h = GB.create(); h.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" });
  eqKey("cse331-w4-l9-qc-length2", h.request({ method: "POST", path: "/", body: GB.encodeForm([["name", "Bob"], ["message", "hi"]]) }).bytes);
  ok("keys", "<li>Bob: hi</li>".length === 16 && h.page().length === 221, "Bob's line is 16 characters; the page is 221 bytes");
  eqKey("cse331-w4-l9-qc-encode", GB.encodeForm([["name", "Bob"], ["message", "hi there"]]));
  const c = GB.create(); c.request({ method: "GET", path: "/?name=Eve&message=spam" }); eqKey("cse331-w4-l9-qc-crawler", c.book().length ? "yes" : "no");
  const e = GB.create({ escape: true }); e.request({ method: "POST", path: "/", body: GB.encodeForm([["name", "Eve"], ["message", "1 < 2"]]) }); eqKey("cse331-w4-l9-qc-escape", e.page().split("\n").find((l: string) => l.startsWith("<li>")));
  const r = GB.create(); r.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" }); const again = r.request({ method: "POST", path: "/", body: "name=Ada&message=hello+world" });
  eqKey("cse331-w4-l9-p-refresh.log", again.log); eqKey("cse331-w4-l9-p-refresh.times", r.book().filter((x: string) => x === "Ada: hello world").length);
  const gg = GB.create(); gg.request({ method: "GET", path: "/" }); eqKey("cse331-w4-l9-p-refresh.get", gg.book().length ? "yes" : "no");
  const body = GB.encodeForm([["name", "Bob"], ["message", "hi & bye"]]); eqKey("cse331-w4-l9-p-encode.body", body);
  const s = GB.create(); s.request({ method: "POST", path: "/", body }); eqKey("cse331-w4-l9-p-encode.stored", s.book()[0]);
  const mm = GB.create(); mm.request({ method: "POST", path: "/", body: "message=hi" }); eqKey("cse331-w4-l9-p-missing.adds", mm.book()[0]);
  eqKey("cse331-w4-l9-p-missing.bytes", GB.create({ checkFields: true }).request({ method: "POST", path: "/", body: "" }).bytes);
  const es = GB.create({ escape: true }); es.request({ method: "POST", path: "/", body: GB.encodeForm([["name", "Eve"], ["message", "<b>hello</b>"]]) }); eqKey("cse331-w4-l9-p-escape.line", es.page().split("\n").find((l: string) => l.startsWith("<li>")));
  const late = GB.create({ escape: "late" }); late.request({ method: "POST", path: "/", body: GB.encodeForm([["name", "x"], ["message", "<"]]) }); eqKey("cse331-w4-l9-p-escape.late", late.page().split("\n").find((l: string) => l.startsWith("<li>"))!.slice("<li>x: ".length, -"</li>".length));
  const opts = { empty: "", percent: "name=100%&message=sure", tag: "name=Eve&message=%3Cb%3E" };
  const closed = Object.entries(opts).filter(([, b]) => GB.create().request({ method: "POST", path: "/", body: b }).closed).map(([k]) => k);
  ok("keys", closed.length === 1, `exactly one body gets no response: ${closed}`); eqKey("cse331-w4-l9-qc-noresponse", closed[0]);
  eqKey("cse331-w4-l9-qc-search", "get");
}
{ // Section 3, by brute force over integers
  const X = range(-30, 30);
  const triples = {
    if: () => X.every((x) => !(x >= 10) || (x < 5 ? -100 : x) >= 10),
    swap: () => X.every((a) => X.every((b) => { let x = a, y = b; x = x + y; y = x - y; x = x - y; return x === b && y === a; })),
    loop: () => range(0, 40).every((n) => { let i = 1; while (i <= n) i = i + 1; return i === n + 1; }),
    abs: () => X.every((x) => !(x + 1 > 0) || (x < 0 ? -x : x) > 0),
    swapCopy: () => X.every((a) => X.every((b) => { let x = a, y = b; x = y; y = x; return x === b && y === a; })),
  };
  for (const t of ["if", "swap", "loop", "abs"] as const) eqKey(`cse331-w4-s3-p-warmup.${t}`, triples[t]() ? "yes" : "no");
  const breaks = X.filter((x) => x + 1 > 0 && !((x < 0 ? -x : x) > 0));
  ok("keys", breaks.length === 1, `the absolute value breaks at one x: ${breaks}`); eqKey("cse331-w4-s3-p-warmup.witness", breaks[0]);
  eqKey("cse331-w4-s3-qc-swap", triples.swapCopy() ? "yes" : "no");
  const dom = { x: range(-10, 20) };
  const pick = (id: string, claims: Record<string, string>, test: (c: string) => unknown) => { const good = Object.entries(claims).filter(([, c]) => test(c)).map(([k]) => k); ok("keys", good.length === 1, `${id}: exactly one option passes: ${good}`); eqKey(id, good[0]); };
  pick("cse331-w4-s3-qc-invert", { plus: "x + 4 > 3", minus: "x - 4 > 3", same: "x > 3" }, (c: string) => !strongestDiff(dom, "x > 3", "x = x - 4", c, { x: range(-20, 40) }));
  eqKey("cse331-w4-s3-qc-wp", (() => { const n = range(-20, 30).filter((k) => !findState(dom, (S) => (S.x + 3 < 10) !== (S.x < k))); return n.length === 1 ? n[0] : NaN; })());
  // Task 1: forward through three lines, on y > 5 and z > 2; z / y is exact division (y divides z on every reachable state)
  const D1 = { x: range(-15, 60), y: range(-3, 14), z: range(-10, 70) };
  const T1 = { one: { keep: "y > 5 and z > 2 and x = 4 * y - 3", only: "x = 4 * y - 3", z: "y > 5 and x = 4 * y - 3" },
    two: { old: "y > 5 and z > 2 and x = 4 * y - 3", undo: "y + 5 > 5 and z > 2 and x = 4 * (y + 5) - 3", wrong: "y - 5 > 5 and z > 2 and x = 4 * (y - 5) - 3" },
    three: { undo: "y + 5 > 5 and z / y > 2 and x = 4 * (y + 5) - 3", times: "y + 5 > 5 and z * y > 2 and x = 4 * (y + 5) - 3", drop: "y + 5 > 5 and x = 4 * (y + 5) - 3" } };
  const shown = (id: string, part: string) => { const m = new RegExp(`data-id="${id}"[\\s\\S]*?data-part="${part}" data-options="([^"]*)"`).exec(html)!; return Object.fromEntries(ent(m[1]).split("|").map((o: string) => [o.slice(0, o.indexOf(":")), ent(o.slice(o.indexOf(":") + 1).replace(/<\/?code>/g, ""))])); };
  for (const [part, claims] of Object.entries(T1)) ok("keys", JSON.stringify(shown("cse331-w4-s3-p-forward", part)) === JSON.stringify(claims), `Task 1 part ${part}: the options on the page are the ones checked`);
  const P1 = { x: range(-15, 80), y: range(-3, 25), z: range(-10, 80) };
  const reach = (S: ClaimState) => S.y > 0 && S.z % S.y === 0; // states line 3 can reach have y > 0 dividing z
  pick("cse331-w4-s3-p-forward.one", T1.one, (c: string) => !strongestDiff(D1, "y > 5 and z > 2", "x = 4 * y - 3", c, P1));
  pick("cse331-w4-s3-p-forward.two", T1.two, (c: string) => !strongestDiff(D1, T1.one.keep, "y = y - 5", c, P1));
  // after z = z * y from the claim after line 2: the reachable states are those whose old z, z / y, satisfied it
  pick("cse331-w4-s3-p-forward.three", T1.three, (c: string) => !valid(D1, T1.two.undo, "z = z * y", c) && !findState(D1, (S: ClaimState) => reach(S) && Boolean(fn(c)(S)) !== Boolean(fn(T1.two.undo)({ ...S, z: S.z / S.y }))));
  let implies1 = true; for (const y0 of range(6, 40)) for (const z0 of range(3, 40)) { const x = 4 * y0 - 3, y = y0 - 5, z = z0 * y; if (!(x < 2 * z + 20)) implies1 = false; }
  eqKey("cse331-w4-s3-p-forward.implies", implies1 ? "yes" : "no");
  ok("keys", !implies({ x: range(-10, 200), y: range(1, 30), z: range(-10, 200) }, (S: ClaimState) => reach(S) && fn(T1.three.undo)(S), "x < 2 * z + 20"), "Task 1: the claim after line 3 implies the postcondition on every reachable state");
  // Task 2b
  const D2 = { a: range(-12, 12), b: range(-12, 12), c: range(-8, 8) };
  pick("cse331-w4-s3-p-backward.three", { sub: "b + 1 >= c", same: "a >= c", minus: "b - 1 >= c" }, (c: string) => !wpDiff(D2, c, "a = b + 1", "a >= c"));
  pick("cse331-w4-s3-p-backward.two", { sub: "b + 1 >= c - 1", plus: "b + 1 >= c + 1", same: "b + 1 >= c" }, (c: string) => !wpDiff(D2, c, "c = c - 1", "b + 1 >= c"));
  eqKey("cse331-w4-s3-p-backward.bound", range(-8, 8).find((k) => !findState(D2, (S) => (2 * S.c + 1 >= S.c - 1) !== (S.c >= k))));
  // Task 3: the if
  const runIf = (s: number, d: number, len: number) => (s + d <= len ? d : len - s);
  type IfState = { s: number; d: number; len: number; w?: number };
  const IFDOM: IfState[] = []; for (const len of range(1, 9)) for (const s of range(0, len - 1)) for (const d of range(0, 12)) IFDOM.push({ s, d, len });
  const pre3 = (S: IfState) => 0 <= S.s && S.s < S.len && S.d >= 0;
  const top: Record<string, (S: IfState) => boolean> = { and: (S) => pre3(S) && S.s + S.d > S.len, or: (S) => pre3(S) && S.s + S.d <= S.len, none: pre3 };
  const exactly = (f: (S: IfState) => unknown, g: (S: IfState) => unknown) => IFDOM.every((S) => Boolean(f(S)) === Boolean(g(S)));
  const goodTop = Object.keys(top).filter((k) => exactly(top[k], (S) => pre3(S) && !(S.s + S.d <= S.len)));
  ok("keys", goodTop.length === 1, `Task 3 top: ${goodTop}`); eqKey("cse331-w4-s3-p-if.top", goodTop[0]);
  const Bopt: Record<string, (S: IfState) => boolean> = { right: (S) => top.and(S) && S.w === S.len - S.s, lost: (S) => S.w === S.len - S.s, flip: (S) => top.or(S) && S.w === S.len - S.s };
  const Ws = range(-2, 12), withW = IFDOM.flatMap((S) => Ws.map((w) => ({ ...S, w })));
  const goodB = Object.keys(Bopt).filter((k) => withW.every((S) => Boolean(Bopt[k](S)) === (top.and(S) && S.w === S.len - S.s)) && withW.some((S) => Bopt[k](S)));
  ok("keys", goodB.length === 1, `Task 3 B: ${goodB}`); eqKey("cse331-w4-s3-p-if.b", goodB[0]);
  eqKey("cse331-w4-s3-p-if.run", runIf(3, 5, 6));
  ok("keys", IFDOM.every((S) => runIf(S.s, S.d, S.len) === Math.min(S.d, S.len - S.s)), "Task 3 returns the smaller of d and len - s"); eqKey("cse331-w4-s3-p-if.min", "min");
  // Task 4: the loop
  type LoopState = { x0: number; y: number; x: number };
  const I = (S: LoopState) => S.x0 - 10 * S.y === S.x && S.x >= 0;
  const LD: LoopState[] = []; for (const x0 of range(0, 60)) for (const y of range(-1, 7)) for (const x of range(-12, 62)) LD.push({ x0, y, x });
  const entryOpts: Record<string, (S: LoopState) => boolean> = { all: (S) => S.x === S.x0 && S.x0 >= 0 && S.y === 0, drop: (S) => S.y === 0, inv: I };
  const strongest = LD.filter((S) => S.x === S.x0 && S.y === 0);
  const goodEntry = Object.keys(entryOpts).filter((k) => LD.every((S) => Boolean(entryOpts[k](S)) === strongest.includes(S)));
  ok("keys", goodEntry.length === 1, `Task 4 entry: ${goodEntry}`); eqKey("cse331-w4-s3-p-loop.entry", goodEntry[0]);
  eqKey("cse331-w4-s3-p-loop.holds", LD.every((S) => !entryOpts.all(S) || I(S)) ? "yes" : "no");
  const exitOpts: Record<string, (S: LoopState) => boolean> = { right: (S) => I(S) && S.x < 10, cond: (S) => S.x0 - 10 * S.y === S.x && S.x >= 10, only: (S) => S.x < 10 };
  const goodExit = Object.keys(exitOpts).filter((k) => LD.every((S) => Boolean(exitOpts[k](S)) === (I(S) && !(S.x >= 10))));
  ok("keys", goodExit.length === 1, `Task 4 exit: ${goodExit}`); eqKey("cse331-w4-s3-p-loop.exit", goodExit[0]);
  ok("keys", LD.every((S) => !(I(S) && S.x < 10) || (10 * S.y <= S.x0 && S.x0 < 10 * (S.y + 1) && S.x === S.x0 - 10 * S.y)), "Task 4: the exit claim implies the postcondition");
  ok("keys", LD.every((S) => !(I(S) && S.x >= 10) || I({ x0: S.x0, y: S.y + 1, x: S.x - 10 })), "Task 4: the body keeps I");
  let x = 47, y = 0; const seen = [[x, y]]; while (x >= 10) { y = y + 1; x = x - 10; seen.push([x, y]); }
  eqKey("cse331-w4-s3-p-loop.y", y); eqKey("cse331-w4-s3-p-loop.x", x);
  ok("keys", ent(pageOf("s3-practice").replace(/<[^>]+>/g, "")).includes(`x = ${seen.map((p) => p[0]).join(", ")} with y = ${seen.map((p) => p[1]).join(", ")}`), "Task 4's solution lists the run's states");
  eqKey("cse331-w4-s3-qc-where-inv", "inside");
}
{ // Lecture 10, on the real classes and copies
  const r = harness("original", "ListQueue", ["join ada", "join bob", "next", "join ada", "waiting"]);
  eqKey("cse331-w4-l10-qc-waiting", r.at(-1)!.result);
  eqKey("cse331-w4-l10-qc-instanceof", "no");
  eqKey("cse331-w4-l10-qc-third", "yes");
  eqKey("cse331-w4-l10-p-back.served", fails1("listBack", "ListQueue", "studentsAreServedInTheOrderTheyJoined") ? "yes" : "no");
  eqKey("cse331-w4-l10-p-back.got", harness("listBack", "ListQueue", ["join ada", "join bob", "next"]).at(-1)!.result);
  eqKey("cse331-w4-l10-p-back.back", fails1("listBack", "ListQueue", "aStudentWhoLeftMayComeBack") ? "yes" : "no");
  ok("keys", failing("listBack", "ListQueue") === "A", `the copy that serves the back fails only studentsAreServed: ${failing("listBack", "ListQueue")}`);
  eqKey("cse331-w4-l10-p-nocheck.twice", fails1("listNoCheck", "ListQueue", "nobodyIsInTheQueueTwice") ? "yes" : "no");
  eqKey("cse331-w4-l10-p-nocheck.copy", fails1("listNoCheck", "ListQueue", "waitingIsACopy") ? "yes" : "no");
  eqKey("cse331-w4-l10-p-view.copy", fails1("listView", "ListQueue", "waitingIsACopy") ? "yes" : "no");
  eqKey("cse331-w4-l10-p-view.reading", "read"); eqKey("cse331-w4-l10-p-view.spec", "no");
  eqKey("cse331-w4-l10-p-front.modifies", "no");
  eqKey("cse331-w4-l10-qc-linkedmsg", fails1("original", "LinkedQueue", "joinTwiceSaysWho") ? "yes" : "no");
  ok("keys", harness("original", "LinkedQueue", ["join ada", "join ada"]).at(-1)!.result === "!IllegalArgumentException: ada is already waiting", "LinkedQueue's message is ada is already waiting");
}
{ // Lecture 11
  eqKey("cse331-w4-l11-qc-size", harness("fastNo66NoCheck", "FastQueue", ["join ada", "join bob", "next", "size"]).at(-1)!.result);
  eqKey("cse331-w4-l11-qc-where", "start");
  ok("keys", SRC.FastQueue.map((l, i) => (l.trim() === "checkRep();" ? i + 1 : 0)).filter(Boolean).join() === "24,33,46,51,57,61,67,72", "FastQueue's checkRep calls: constructors' ends, mutators' starts and ends, size's and waiting's starts");
  const af = (inbox: string[], outbox: string[]) => [...outbox.slice().reverse(), ...inbox].join(", ");
  eqKey("cse331-w4-l11-qc-af", af(["eve"], ["bob"]));
  const fr = harness("original", "FasterQueue", ["join ada", "join bob", "next", "join eve", "waiting"]);
  ok("keys", fr.at(-2)!.fields.inbox === "[eve]" && fr.at(-2)!.fields.outbox === "[bob]" && fr.at(-1)!.result === "[bob, eve]", `inbox [eve], outbox [bob] is the queue bob, eve: ${JSON.stringify(fr.at(-1))}`);
  eqKey("cse331-w4-l11-qc-assume", "ri"); eqKey("cse331-w4-l11-qc-string", "no");
  const f = SRC.FastQueue;
  ok("keys", f[54].trim() === "queue.add(netid);" && f[55].trim() === "members.add(netid);" && f[64].trim() === "String front = queue.remove(0);" && f[65].trim() === "members.remove(front);", "FastQueue lines 55, 56, 65, 66");
  // the RI between the lines of join and of the set-first draft, by running their lines on the fields
  const riFast = (q: string[], m: Set<string>) => new Set(q).size === q.length && m.size === q.length && q.every((x: string) => m.has(x));
  { const q = ["bob"], m = new Set(["bob"]); q.push("ada"); const after55 = riFast(q, m); m.add("ada"); const after56 = riFast(q, m);
    ok("keys", !after55 && after56, "join: the RI is false after line 55 and true after line 56"); eqKey("cse331-w4-l11-p-join.false", 55); eqKey("cse331-w4-l11-p-join.true", 56); eqKey("cse331-w4-l11-p-join.seen", "no"); }
  { const q = ["ada", "bob"], m = new Set(q); m.delete(q[0]); const after65 = riFast(q, m); q.shift(); const after66 = riFast(q, m);
    ok("keys", !after65 && after66, "the set-first draft: the RI is false after line 65 and true after line 66"); eqKey("cse331-w4-l11-p-setfirst.false", 65); }
  const sf = harness("fastSetFirst", "FastQueue", ["join ada", "join bob", "next", "next", "next", "join ada", "waiting", "size"]);
  ok("keys", !sf.some((r) => r.result.includes("IllegalState")), `the set-first draft's checkRep never throws: ${sf.map((r) => r.result)}`);
  eqKey("cse331-w4-l11-p-setfirst.throws", sf.some((r) => r.result.includes("IllegalState")) ? "yes" : "no");
  ok("keys", failing("fastSetFirst", "FastQueue").replace(/[FG]/g, "") === "none" && jrun(probe("fastSetFirst"), ["Probe", "ctor", "FastQueue"]).stdout.trim() === "pass", "the set-first draft passes the five spec tests and the constructor's test");
  eqKey("cse331-w4-l11-p-setfirst.correct", "yes");
  const ln = harness("linkedNoBack", "LinkedQueue", ["join ada", "next", "join ada", "waiting"]);
  eqKey("cse331-w4-l11-p-linked.waiting", ln.at(-1)!.result);
  ok("keys", ln[1].fields.front === "null" && ln[1].fields.back !== "null", `after next on the copy, front is null and back isn't: ${JSON.stringify(ln[1].fields)}`); eqKey("cse331-w4-l11-p-linked.after", "both");
  const rf = harness("original", "FasterQueue", ["join bob", "join kim", "next", "waiting"]);
  eqKey("cse331-w4-l11-p-refill.out78", `[${["bob", "kim"].reverse().join(", ")}]`);
  eqKey("cse331-w4-l11-p-refill.ret", rf[2].result); eqKey("cse331-w4-l11-p-refill.af", parseList(rf[3].result).join(", "));
  ok("keys", rf[2].fields.outbox === "[kim]" && rf[2].fields.inbox === "[]", `after next: ${JSON.stringify(rf[2].fields)}`);
  // ReverseQueue, the notes' answer to exercise 1: the five spec tests pass, and its AF reads the list last to first
  const rev = `import java.util.*;\npublic class ReverseQueue implements HelpQueue {\n    // The students waiting, back first.\n    private List<String> queue = new ArrayList<String>();\n    public int size() { return queue.size(); }\n    public void join(String netid) { if (queue.contains(netid)) throw new IllegalArgumentException(netid + " is in the queue"); queue.add(0, netid); }\n    public String next() {\n        if (queue.isEmpty()) {\n            throw new NoSuchElementException("nobody is waiting");\n        }\n        return queue.remove(queue.size() - 1);\n    }\n    public List<String> waiting() { List<String> l = new ArrayList<String>(queue); Collections.reverse(l); return l; }\n}\n`;
  const b = build({ ReverseQueue: rev });
  ok("keys", b.ok && jrun(b.dir, ["Probe", "tests", "ReverseQueue"]).stdout.trim().replace(/[FG]/g, "") === "none", `ReverseQueue passes the five spec tests: ${jrun(b.dir, ["Probe", "tests", "ReverseQueue"]).stdout}`);
  const rr = jrun(b.dir, ["QueueHarness", "ReverseQueue"], "join ada\njoin bob\njoin eve\nwaiting\n").stdout.trim().split("\n");
  ok("keys", /queue=\[eve, bob, ada\]/.test(rr[2]) && rr[3].includes("-> [ada, bob, eve]"), `ReverseQueue's list [eve, bob, ada], read last to first, is the queue ada, bob, eve: ${rr.join(" / ")}`);
  eqKey("cse331-w4-l11-p-reverse.af", "last"); eqKey("cse331-w4-l11-p-reverse.ri", "norepeat"); eqKey("cse331-w4-l11-p-reverse.next", "last");
  { // values of the fields standing for bob, eve
    const perms = [[], ["bob"], ["eve"], ["bob", "eve"], ["eve", "bob"]]; let n = 0;
    for (const o of perms) for (const i of perms) { const all = [...o, ...i]; if (all.length === 2 && new Set(all).size === 2 && af(i, o) === "bob, eve") n++; }
    eqKey("cse331-w4-l11-qc-many", n);
  }
  const own = build({ ...variantFiles("fastOwnList"), Own: 'public class Own { public static void main(String[] a) { HelpQueue queue = new FastQueue(); queue.join("ada"); java.util.List<String> copy = queue.waiting(); copy.add("eve"); try { System.out.println(queue.waiting()); } catch (RuntimeException e) { System.out.println(e.getClass().getSimpleName() + ": " + e.getMessage()); } } }' });
  ran("fastOwnList", "waitingIsACopy");
  const ownOut = jrun(own.dir, ["Own"]).stdout.trim();
  ok("keys", ownOut === "IllegalStateException: members is not the queue", `the own-list draft: ${ownOut}`);
  eqKey("cse331-w4-l11-p-own.fails", fails1("fastOwnList", "FastQueue", "waitingIsACopy") ? "yes" : "no"); eqKey("cse331-w4-l11-p-own.how", "ise");
  const fd = harness("fasterDraft", "FasterQueue", ["join ada", "join bob", "join eve", "next", "waiting"]);
  ok("keys", ent(pageOf("l11-af").replace(/<[^>]+>/g, "")).includes(`returned ${fd.at(-1)!.result} for the queue bob, eve`), `#l11-af: the draft waiting returns ${fd.at(-1)!.result}`);
  ok("keys", failing("fasterDraft", "FasterQueue").replace(/[FG]/g, "") === "none", `the draft passes the five spec tests, as the notes say: ${failing("fasterDraft", "FasterQueue")}`);
  ok("keys", failing("fastOwnList", "FastQueue").replace(/[FG]/g, "") === "E", `the own-list draft fails only waitingIsACopy of the five: ${failing("fastOwnList", "FastQueue")}`);
}
// every key grades as correct; every listed wrong answer grades as wrong and shows its own feedback
for (const [k, spec] of Object.entries(keys)) {
  if (spec.type === "self") continue;
  ok("feedback", G.grade(spec, String(spec.answer).split("|")[0]).status === "correct", `${k}: the key grades as correct`);
  for (const mc of spec.misconceptions || []) for (const w of mc.when.split("|")) {
    const g = G.grade(spec, w);
    ok("feedback", g.status === "incorrect" && g.feedbackKind === mc.kind && g.message === mc.message, `${k}: wrong answer ${w} should show "${mc.message}"; shows ${g.status} ${g.feedbackKind}: "${g.message}"`);
  }
  for (const [w, tag] of Object.entries(spec.miscon || {})) {
    const g = G.grade(spec, w);
    ok("feedback", spec.messages?.[tag] && g.status === "incorrect" && g.feedbackKind === tag && g.message === spec.messages[tag], `${k}: wrong answer ${w} should show the message for ${tag}`);
  }
}
// every item on the page has a key, and every key an item
{
  const items = new Set([...html.matchAll(/<div class="check" data-id="([^"]+)"/g)].map((m) => m[1]));
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.add(`${t[1]}.${p[1]}`);
  for (const id of items) ok("keys", id in keys, `${id} has no key`);
  for (const id of Object.keys(keys)) ok("keys", items.has(id), `key ${id} has no item on the page`);
  for (const [id, spec] of Object.entries(keys)) if (spec.type === "choice") {
    const opts = (() => { const m = new RegExp(`data-id="${id.split(".")[0]}"[\\s\\S]*?(?:</article>|<p class="feedback")`).exec(html)![0]; if (id.includes(".")) { const p = new RegExp(`data-part="${id.split(".")[1]}" data-options="([^"]*)"`).exec(m); return p ? ent(p[1]).split("|").map((o: string) => o.split(":")[0]) : []; } return [...m.matchAll(/data-option="([^"]+)"/g)].map((x) => x[1]); })();
    ok("keys", opts.includes(spec.answer!) && (spec.misconceptions || []).every((mc) => opts.includes(mc.when)), `${id}: options ${opts} hold the key ${spec.answer} and every misconception`);
  }
}
console.log(`keys: ${counts.keys} checks; feedback: ${counts.feedback} checks`);

/* ---------------------------------------------------------------- 7. names and refs */
{
  const rendered = (h: string) => {
    const attrs = [...h.matchAll(/\b(?:data-label|data-template|data-placeholder|aria-label|title)="([^"]*)"/g)].map((m) => ent(m[1]));
    const opts = [...h.matchAll(/data-options="([^"]*)"/g)].flatMap((m) => ent(m[1]).split("|").map((o) => o.slice(o.indexOf(":") + 1)));
    const inline = (t: string) => t.replace(/<code>([^<]*)<\/code>/g, " $1 ");
    const body = inline(h.replace(/<pre[\s\S]*?<\/pre>|<kbd[\s\S]*?<\/kbd>/g, " ")).replace(/<[^>]+>/g, " ");
    return [ent(body), ...attrs, ...opts].map((t) => inline(t).replace(/<[^>]+>/g, " ")).join("\n");
  };
  const narration = (h: string) => [
    ...[...h.matchAll(/data-hoare="([^"]+)"/g)].flatMap((m) => W.HOARE[m[1]].steps.map((s) => s.note)),
    ...[...h.matchAll(/data-trace="([^"]+)"/g)].flatMap((m) => [W.TRACES[m[1]].start, ...W.TRACES[m[1]].steps.flatMap((s) => [s.note, s.cmp || ""])]),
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
  const REF_NEXT = /^(?:\s*(?:$|[.,;:)!?])|\s+(?:and|or|vs\.?|compared|is|are|meets|to|than|wants|asks|has|promises|allows|only|implies|said|true|between|with|holds)\b)/;
  const namesIn = (text: string) => {
    const out = new Map<string, string>();
    const add = (nm: string, i: number) => { if (!out.has(nm)) out.set(nm, text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")); };
    for (const m of text.matchAll(/(?<![\w'’.\-\/[=⌃])([A-Z])(?![\w'’\-\]])/g)) if (!"A".includes(m[1]) || REF_NEXT.test(text.slice(m.index + 1))) add(m[1], m.index);
    for (const m of text.matchAll(/(?<![\w-])([A-Z]\d)(?![\w-])/g)) add(m[1], m.index);
    for (const m of text.matchAll(/\b(?:[Ss]pec|[Tt]est|[Cc]heck|[Ii]mplementation|[Tt]riple|[Ee]xample)s? ([A-Z]|\d)\b(?! (?:of|to|tests|lines?|times|bytes|students|passes|minutes|ways|parts|short|habits|exercises|requests|steps))/g)) add(`${m[0]}`, m.index);
    return out;
  };
  const MEANS: Record<string, string> = { P: "the claim before / the precondition", Q: "the claim after / the postcondition", A: "the true branch's claim", B: "the false branch's claim", I: "the loop invariant" };
  const DEFINED: Record<string, RegExp> = { P: /\{\{ P \}\}|P is the precondition|P the claim before/, Q: /\{\{ Q \}\}|Q the postcondition/, A: /\{\{ A \}\}|A the claim at the end/, B: /\{\{ B \}\}|B at the end of the false/, I: /\{\{ Inv: I \}\}|invariant I is/ };
  let found = 0;
  for (const u of units) for (const [nm, where] of namesIn(u.text!)) {
    if (/^(?:Task|Reading|Lecture|Section|Homework|Exercise)s? /i.test(nm)) continue;
    found++;
    ok("names", nm in MEANS, `${u.id} (#${u.page}) uses "${nm}", which names nothing this week: …${where}…`);
    if (nm in MEANS) ok("names", DEFINED[nm].test(u.html), `${u.id} (#${u.page}) uses "${nm}" (${MEANS[nm]}) without defining it there: …${where}…`);
  }
  console.log(`names: ${units.length} units searched, ${found} letter names found, each defined where it's used`);

  // A unit that says "line N" shows a listing with line N (or, for code that isn't a lecture file, at least N lines);
  // a unit that names a method of the lectures' code shows its code, or says what it does; a unit that says "the RI"
  // or "the AF" writes it out.
  const listings = (h: string) => {
    const out = [];
    for (const m of h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)) {
      const nos = [...m[3].matchAll(/<span class="no">(\d+)<\/span>/g)].map((x) => Number(x[1]));
      const text = ent(m[3].replace(/<\/div>/g, "\n").replace(/<span class="no">\d*<\/span>/g, "").replace(/<[^>]+>/g, ""));
      out.push({ nos: nos.length ? nos : range(1, text.split("\n").length), text });
    }
    for (const m of h.matchAll(/data-trace="(\w+)"/g)) { const T = W.TRACES[m[1]]; const nos = String(T.show).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b); }); out.push({ nos, text: nos.map((n) => SRC[T.file][n - 1]).join("\n") }); }
    for (const m of h.matchAll(/data-hoare="(\w+)"/g)) { const src = W.SRC[W.HOARE[m[1]].src as keyof typeof W.SRC]; out.push({ nos: range(1, src.split("\n").length), text: src }); }
    return out;
  };
  const METHODS = ["handle", "parseForm", "page", "add", "messages", "size", "join", "next", "waiting", "checkRep", "emptyQueue", "nextSquare", "divideByTen", "escape"];
  const SAYS = /^\s*(?:, which\s+)?(?:returns|should return|requires|promises|throws|removes|adds|changes|tells|joins|starts|takes|lists|reads|counts|walks|checks|calls|hooks|builds)\b/;
  let refs = 0;
  for (const u of units) {
    if (/-code$/.test(u.page) || u.page === "cheatsheet") continue;
    const L = listings(u.html), text = ent(u.html.replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " "));
    for (const m of text.matchAll(/\b[Ll]ines? (\d+)(?: (?:to|and) (\d+))?/g)) for (const n of [m[1], m[2]].filter(Boolean).map(Number)) { refs++; ok("refs", L.some((l) => l.nos.includes(n)), `${u.id} (#${u.page}) says "${m[0]}" but shows no line ${n}`); }
    const code = L.map((l) => l.text).join("\n");
    if (!/-(?:qc|p)-/.test(u.id)) continue;
    for (const name of new Set([...u.html.matchAll(/<code>(?:[\w.]+\.)?(\w+)(?:\([^<]*\))?<\/code>/g)].map((m) => m[1]).filter((x) => METHODS.includes(x)))) {
      refs++;
      const stated = [...u.html.matchAll(new RegExp(`<code>(?:[\\w.]+\\.)?${name}(?:\\([^<]*\\))?</code>([^<]*)`, "g"))].some((m) => SAYS.test(m[1]));
      ok("refs", new RegExp(`\\b${name}\\(`).test(code) || stated, `${u.id} (#${u.page}) names ${name} without its code or a sentence saying what it does`);
    }
    if (/\bthe RI\b/.test(text) && /^l11-|cse331-w4-l11/.test(u.id)) { refs++; ok("refs", /\/\/ RI:/.test(code) || /RI\b[^.]{0,20}(?::|is that|says)/.test(text) || /<strong>Representation invariant/.test(u.html) || /In full:/.test(text), `${u.id} (#${u.page}) mentions the RI without writing it out`); }
    if (/\bthe AF\b|AF\(this\)/.test(text) && /^l11-|cse331-w4-l11/.test(u.id)) { refs++; ok("refs", /\/\/ AF\(this\)/.test(code) || /<strong>Abstraction function/.test(u.html) || /AF\(this\) =/.test(text) || /data-options="last:/.test(u.html), `${u.id} (#${u.page}) mentions the AF without writing it out`); }
    if (/invariant I\b|\bInv\b/.test(text)) { refs++; ok("refs", /invariant I is <code>|\{\{ Inv:/.test(u.html), `${u.id} (#${u.page}) mentions the loop invariant without writing it out`); }
  }
  console.log(`refs: ${refs} references to lines, methods, the RI, the AF and invariants, each backed in its own unit`);
  // no slide references, no teaching notes
  ok("names", !/\bslides?\b/i.test(rendered(html.replace(/<!--[\s\S]*?-->/g, ""))), "no page points at the slides");
  ok("names", !/class="notes"|teaching notes|talking points/i.test(html.replace(/<!--[\s\S]*?-->/g, "")), "no teaching notes");
}

/* ---------------------------------------------------------------- 8. the code pages and their excerpts */
{
  const blocks = (h: string) => [...h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => ({
    cls: m[1].trim().split(/\s+/).filter(Boolean), attrs: m[2], body: m[3],
    file: /data-file="(\w+)"/.exec(m[2])?.[1], changed: /data-changed="(\w+)"/.exec(m[2])?.[1], test: /data-test="(\w+)"/.exec(m[2])?.[1],
    rows: [...m[3].matchAll(/<div class="ln([^"]*)"><span class="no">(\d*)<\/span><span class="src">([\s\S]*?)<\/span><\/div>/g)].map((r) => {
      const src = ent(r[3].replace(/<[^>]+>/g, ""));
      return { kind: r[1].trim(), n: r[2] ? Number(r[2]) : null, src: src.trim() ? src : "" };
    }),
  }));
  const label = (b: ReturnType<typeof blocks>[number]) => `${b.file || b.test || "?"}${b.changed ? `(${b.changed})` : ""} from line ${b.rows.find((r) => r.n)?.n}`;
  const notesTests = [notesText("10"), notesText("11")].flat().join("\n");
  const codeOf: Record<string, { files: Record<string, Map<number, string>>; tests: Record<string, string> }> = {};
  for (const [lec, { code }] of Object.entries(LECTURES)) {
    const bs = blocks(pageOf(code));
    codeOf[lec] = { files: {}, tests: {} };
    for (const b of bs) {
      if (/data-not-lecture/.test(b.attrs)) continue;
      if (b.test) {
        const t = ent(b.body);
        const indented = t.split("\n").map((l: string) => "    " + l).join("\n");
        ok("code-page", notesTests.includes(indented) || notesTests.includes(t.split("\n").slice(1).map((l: string) => "    " + l).join("\n")), `#${code}: the test ${b.test} is the notes' test, word for word`);
        codeOf[lec].tests[b.test] = t;
        continue;
      }
      ok("code-page", b.cls.includes("listing") && b.file! in SRC, `#${code}: a listing that isn't a lecture file: ${label(b)}`);
      const seen = codeOf[lec].files[b.file!] ||= new Map<number, string>();
      for (const r of b.rows) {
        ok("code-page", r.n && !r.kind && !seen.has(r.n), `#${code} ${b.file}: row ${r.n} (${r.kind || "plain"}) is numbered once and unmarked`);
        seen.set(r.n!, r.src);
      }
    }
    for (const [f, rows] of Object.entries(codeOf[lec].files)) {
      for (let n = 1; n <= SRC[f].length; n++) ok("code-page", rows.get(n) === SRC[f][n - 1] || (rows.get(n) === "" && !SRC[f][n - 1].trim()), `#${code} ${f} line ${n} is ${JSON.stringify(rows.get(n))}; ${f}.java has ${JSON.stringify(SRC[f][n - 1])}`);
      ok("code-page", rows.size === SRC[f].length, `#${code} shows all ${SRC[f].length} lines of ${f}.java: ${rows.size}`);
    }
    console.log(`code page #${code}: ${Object.keys(codeOf[lec].files).join(", ")} line for line; tests ${Object.keys(codeOf[lec].tests).join(", ")}`);
  }
  // the code page's own text compiles and runs: the guestbook from #l9-code answers the curated requests as the file does
  {
    const rows = codeOf.l9.files.Guestbook;
    const text = range(1, SRC.Guestbook.length).map((n) => rows.get(n) ?? "").join("\n");
    const b = build({ Guestbook: text }, { port: PORT });
    ok("code-page", b.ok, `#l9-code's Guestbook compiles: ${b.err}`);
    const queues = Object.fromEntries(["HelpQueue", "ListQueue", "LinkedQueue", "Shortcut", "OfficeHours"].map((f) => [f, range(1, SRC[f].length).map((n) => codeOf.l10.files[f].get(n) ?? "").join("\n")]));
    const q = build(queues);
    ok("code-page", q.ok && jrun(q.dir, ["OfficeHours"]).stdout === "[ada, bob]\nhelping ada\n" && jrun(q.dir, ["Probe", "tests", "LinkedQueue"]).stdout.trim() === "F", `#l10-code's files compile and run as the lecture says: ${q.err}`);
    const l11 = Object.fromEntries(["FastQueue", "FasterQueue", "HelpQueue", "LinkedQueue"].map((f) => [f, range(1, SRC[f].length).map((n) => codeOf.l11.files[f].get(n) ?? "").join("\n")]));
    const r = build(l11);
    ok("code-page", r.ok && jrun(r.dir, ["Probe", "tests", "FasterQueue"]).stdout.trim() === "none" && jrun(r.dir, ["Probe", "tests", "FastQueue"]).stdout.trim() === "none", `#l11-code's classes compile and pass the spec tests: ${r.err}`);
  }

  // The rows of a copy, as (number, text): a replaced line becomes its new lines, all under its number; a replacement
  // whose first line is the line itself keeps it and puts the rest in after it.
  const copyRows = (v: string) => { const V = W.VARIANTS[v], L = SRC[V.file], out: { n: number; t: string }[] = []; L.forEach((l, i) => { const n = i + 1; if (V.blank.includes(n)) return; if (n in V.replace) V.replace[n].split("\n").forEach((t) => out.push({ n, t })); else out.push({ n, t: l }); }); return out; };
  const changes = (v: string, n: number) => { const V = W.VARIANTS[v]; return V.blank.includes(n) || n in V.replace; };
  const keeps = (v: string, n: number) => { const V = W.VARIANTS[v]; return n in V.replace && V.replace[n].split("\n")[0] === SRC[V.file][n - 1]; };
  let excerpts = 0, changed = 0, other = 0, tests = 0;
  for (const [lec, { pages }] of Object.entries(LECTURES)) for (const id of pages) for (const b of blocks(pageOf(id))) {
    if (/data-not-lecture/.test(b.attrs)) { other++; continue; }
    if (b.test) { tests++; ok("excerpts", codeOf[lec].tests[b.test] === ent(b.body), `#${id}: the test ${b.test} is the one on #${LECTURES[lec].code}`); continue; }
    ok("excerpts", b.cls.includes("excerpt") && b.rows.length > 0 && b.file! in SRC, `#${id}: a listing that isn't an excerpt of a lecture file (mark it data-not-lecture if it isn't one): ${label(b)}`);
    ok("excerpts", codeOf[lec].files[b.file!], `#${id}: ${b.file} isn't on #${LECTURES[lec].code}`);
    const v = b.changed;
    ok("excerpts", !v || (W.VARIANTS[v] && W.VARIANTS[v].file === b.file), `#${id} ${label(b)}: data-changed="${v}" names no copy of ${b.file} in sim.ts`);
    if (v) ok("excerpts", ranFor.has(v), `#${id} ${label(b)}: no check runs the ${v} copy for the answer its unit states`);
    if (v) changed++; else excerpts++;
    const listing = codeOf[lec].files[b.file!] || new Map<number, string>();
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
      if (r.kind === "removed") { ok("excerpts", v && changes(v, r.n) && !keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is marked removed, but the ${v} copy keeps it`); want = listing.get(r.n); }
      else if (r.kind === "added") { const news = crow!.filter((x) => x.n === r.n).map((x) => x.t); const off = keeps(v!, r.n) ? 1 : 0; ok("excerpts", changes(v!, r.n), `#${id} ${label(b)}: line ${r.n} is marked added, but the ${v} copy doesn't change it`); want = news[off + added++]; }
      else { if (v) ok("excerpts", !changes(v, r.n) || keeps(v, r.n), `#${id} ${label(b)}: line ${r.n} is shown unmarked, but the ${v} copy changes it`); want = listing.get(r.n); }
      want ??= "";
      if (!r.src || !want.trim()) { ok("excerpts", !r.src && !want.trim(), `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`); continue; }
      dedent ??= want.length - r.src.length;
      ok("excerpts", dedent >= 0 && want === " ".repeat(dedent) + r.src, `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; it should be ${JSON.stringify(want)}`);
    }
    ok("excerpts", !skipped, `#${id} ${label(b)} ends with "..."`);
  }
  // steppers: their rows come from the code page (week.ts copies them); each line they show and step is in the file
  for (const [lec, { pages }] of Object.entries(LECTURES)) for (const id of pages) for (const m of pageOf(id).matchAll(/data-trace="(\w+)"/g)) {
    const T = W.TRACES[m[1]];
    ok("excerpts", codeOf[lec].files[T.file], `#${id}: stepper ${m[1]} shows ${T.file}, which isn't on #${LECTURES[lec].code}`);
    const shown = new Set(String(T.show).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b); }));
    for (const s of T.steps) for (const l of W.lineList(s.line)) ok("excerpts", shown.has(l), `stepper ${m[1]}: step "${s.line}" lights line ${l}, which it doesn't show`);
  }
  console.log(`excerpts: ${excerpts} excerpts, ${changed} changed copies and ${tests} tests on the lectures' pages are slices of their code pages; ${other} listings aren't lecture files`);

  // Each unit shows exactly the lines SHOWS lists, once.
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
      if (b.test) { count(`test:${b.test}`); continue; }
      for (const n of new Set(b.rows.filter((r) => r.n).map((r) => r.n))) count(`${b.changed ? b.changed + "@" : ""}${b.file}:${n}`);
    }
    for (const m of h.matchAll(/data-trace="(\w+)"/g)) {
      const T = W.TRACES[m[1]], pre = T.with && W.VARIANTS[T.with].file === T.file ? `${T.with}@` : "";
      String(T.show).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b); }).forEach((n) => count(`${pre}${T.file}:${n}`));
    }
    return seen;
  };
  const listed = (specs: string[]) => new Set(specs.flatMap((sp) => {
    if (sp.startsWith("test:")) return [sp];
    const [where, ranges] = sp.split(":");
    return ranges.split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return range(a, b).map((n) => `${where}:${n}`); });
  }));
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
  for (const v of Object.keys(W.VARIANTS)) ok("excerpts", ranFor.has(v), `sim.ts copy ${v} is never run`);
}

rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real Java and brute force`);
process.exit(fails ? 1 : 0);
