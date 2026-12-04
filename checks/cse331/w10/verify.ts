// Ground truth for CSE 331 week 10 (site/cse331/w10/). Runs every program for real.
//   1. The Lecture 23 code page is the notes' listings, line for line, at their line numbers.
//   2. Every program on the pages (pre[data-run] with the classes its data-with names) compiled, and every terminal
//      (pre.wp-term[data-out]) replayed, environment variables included: each output. Every task's classes compile.
//   3. Every step-through (sim.ts PROGRAMS) traced under the debugger (checks/cse331/w07/java/Tracer.java): the rows of
//      each step, the call stack, every value it states, every line it prints, every exception in flight.
//   4. Every terminal line quoted from the lecture (pre.wp-term[data-quote]) is in the notes; the who-acts picker
//      (sim.ts STACK) is the notes' table.
//   5. Every answer key recomputed from runs of the code each item shows, where a run can decide it.
//   6. Every key grades as correct and every listed wrong answer shows its own feedback; every item has a key and every
//      key an item. No page points at the slides, and the lesson pages show whole programs (no "..." rows).
// Usage: bun checks/cse331/w10/verify.ts                 (java 21; uses javac, else `java -m jdk.compiler`)
//        bun checks/cse331/w10/verify.ts --dump <program>  prints the traced run, row by row, to write its steps
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, readdirSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { W10Sim as W } from "../../../site/cse331/w10/sim.ts";
import type { ProgramStep, ProgramTrace } from "../../../site/cse331/w10/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w10/keys.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const html = readFileSync(join(root, "site/cse331/w10/index.html"), "utf8");
const mat = (f: string) => readFileSync(join(root, "materials/cse331/w10", f), "utf8");
const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
const lines = (s: string) => (s === "" ? [] : s.replace(/\n$/, "").split("\n"));
const yn = (b: unknown) => (b ? "yes" : "no");
// the programs read these from their environment: start every run without them
for (const k of ["PORT", "BOOKS", "TIMEOUT", "MODE"]) Reflect.deleteProperty(process.env, k);
const DUMP = process.argv.includes("--dump") ? process.argv[process.argv.indexOf("--dump") + 1] : null;

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 80) console.log(`MISMATCH [${group}]:`, msg); } };
const keyIs = (id: string, truth: unknown) => ok("keys", keys[id] && String(keys[id].answer).split("|")[0] === String(truth), `${id}: key ${keys[id]?.answer}, the run says ${truth}`);

/* ---------------------------------------------------------------- Java */
const work = mkdtempSync(join(tmpdir(), "cse331-w10-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
let dirs = 0;
const fresh = () => { const d = join(work, `d${dirs++}`); mkdirSync(d); return d; };
function javac(dir: string, files: string[], flags: string[] = []) {
  const f = [...flags, "-nowarn", "-d", dir, ...files];
  return hasJavac ? spawnSync("javac", f, { encoding: "utf8", cwd: dir }) : spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...f], { encoding: "utf8", cwd: dir });
}
function build(files: Record<string, string>, flags: string[] = []) {
  const dir = fresh();
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, `${name}.java`), text);
  const r = javac(dir, Object.keys(files).map((n) => `${n}.java`), flags);
  return { dir, ok: r.status === 0, err: r.stderr };
}
const IMPORTS = "import java.io.*;\nimport java.nio.file.*;\nimport java.util.*;\n";
// every pre[data-java] of one key on the pages; each copy must be the same text
const classes = (key: string) => {
  const all = [...new Set([...html.matchAll(new RegExp(`<pre class="code" data-not-lecture data-java="${key}">([\\s\\S]*?)</pre>`, "g"))].map((m) => ent(m[1])))];
  ok("java", all.length === 1, `${key}: ${all.length} different classes under one key`);
  return all[0] ?? "";
};
const mainOf = (key: string) => ent(new RegExp(`<pre class="code" data-not-lecture data-java-main="${key}">([\\s\\S]*?)</pre>`).exec(html)![1]);
/** Main.java for main's statements and the classes it uses, and the rows a step-through shows (week.ts builds the
    same): each class, a blank row, then the statements, numbered from 1. toDisplay maps a Main.java line to its row. */
const layout = (stmts: string, withNames: string[] = []) => {
  const pieces = withNames.map(classes);
  const display = [...pieces.flatMap((p) => [...p.split("\n"), ""]), ...stmts.split("\n")];
  const src = [...IMPORTS.split("\n").slice(0, -1), "public class Main {", "    public static void main(String[] args) throws Exception {"];
  const toDisplay = new Map<number, number>();
  const put = (ls: string[], indent: number, first: number | null) => ls.forEach((l, k) => { src.push(l ? " ".repeat(indent) + l : l); if (first !== null) toDisplay.set(src.length, first + k + 1); });
  const mainFirst = display.length - stmts.split("\n").length;
  put(stmts.split("\n"), 8, mainFirst);
  put(["    }", "}"], 0, null);
  let row = 0;
  for (const p of pieces) { put(p.split("\n"), 0, row); row += p.split("\n").length + 1; }
  return { src: src.join("\n") + "\n", display, toDisplay };
};
/** A program with a main body: compiled, then run in a directory of its own. */
const program = (stmts: string, withNames: string[] = []) => {
  const L = layout(stmts, withNames);
  const b = build({ Main: L.src }, ["-g"]);
  const at = (n: number) => L.src.split("\n")[n - 1].trim();
  const compileError = b.ok ? null : (() => { const m = /Main\.java:(\d+): error: ([^\n]*)/.exec(b.err)!; return { at: at(Number(m[1])), msg: m[2], line: Number(m[1]) }; })();
  const run = (cwd: string, args: string[] = [], env: Record<string, string> = {}) => {
    const r = spawnSync("java", ["-cp", b.dir, "Main", ...args], { cwd, env: { ...process.env, ...env }, encoding: "utf8" });
    const threw = /^Exception in thread "main" (?:[\w.]+\.)?(\w+)/m.exec(r.stderr)?.[1];
    const frame = /\(Main\.java:(\d+)\)/.exec(r.stderr);
    return { out: lines(r.stdout), threw, at: threw && frame ? at(Number(frame[1])) : undefined, status: r.status };
  };
  return { ...L, b, compileError, run };
};
type Program = ReturnType<typeof program>;
/** Made-up classes and main's statements, run once in a fresh directory. */
const made = (classesSrc: string, body: string, env: Record<string, string> = {}) => {
  const b = build({ Main: `${IMPORTS}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n\n${classesSrc}\n` });
  const cwd = fresh();
  const r = b.ok ? spawnSync("java", ["-cp", b.dir, "Main"], { cwd, env: { ...process.env, ...env }, encoding: "utf8" }) : null;
  const threw = r ? /^Exception in thread "main" (?:[\w.]+\.)?(\w+)/m.exec(r.stderr)?.[1] : undefined;
  return { ok: b.ok, err: b.err, out: r ? lines(r.stdout) : [], stderr: r ? r.stderr : "", threw, cwd };
};
/** The first compiler error of made-up code: the line's text and the message. */
const refusal = (classesSrc: string, body: string) => {
  const r = made(classesSrc, body);
  if (r.ok) return null;
  const m = /Main\.java:(\d+): error: ([^\n]*)/.exec(r.err)!;
  const src = `${IMPORTS}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n\n${classesSrc}\n`.split("\n");
  return { at: src[Number(m[1]) - 1].trim(), msg: m[2] };
};

/* ---------------------------------------------------------------- 1. the code pages */
// The notes print a listing as its numbers, one per line, then the code with the last number glued to its first line.
const notesListing = (notes: string[], L: number) => {
  const glued = notes[L - 1];
  const N = Number(/^\d+/.exec(glued)![0]);
  let first = N, i = L - 2;
  while (i >= 0 && /^\s*\d+\s*$/.test(notes[i]) && Number(notes[i].trim()) === first - 1) { first--; i--; }
  return [glued.replace(/^\d+/, ""), ...notes.slice(L, L + N - first)].map((text, k) => ({ n: first + k, text }));
};
const pageListing = (page: string, file: string) => {
  const m = new RegExp(`<pre class="code listing" data-file="${file}">([\\s\\S]*?)</pre>`).exec(pageOf(page));
  ok("listings", m, `#${page} has the listing ${file}`);
  return m ? [...m[1].matchAll(/<span class="no">(\d+)<\/span><span class="src">([^\n]*?)<\/span><\/div>/g)].map((r) => ({ n: Number(r[1]), text: ent(r[2]) === " " ? "" : ent(r[2]) })) : [];
};
const sameListing = (page: string, file: string, want: { n: number; text: string }[]) => {
  const got = pageListing(page, file);
  ok("listings", got.length === want.length && got.every((r, i) => r.n === want[i].n && r.text === want[i].text), `#${page} ${file}: rows ${got[0]?.n}-${got.at(-1)?.n} are the source's ${want[0]?.n}-${want.at(-1)?.n}${got.length === want.length ? `; first difference ${JSON.stringify(got.find((r, i) => r.text !== want[i].text))}` : ""}`);
};
const SOURCES: Record<string, string[]> = {};
const notesOf = (f: string) => (SOURCES[f] ||= mat(f).split("\n"));
// [page, data-file, notes file, the notes line the listing's last number is glued to]
const L23 = "text/lecture23-notes.txt";
const L24N = "text/lecture24-notes.txt";
const L24_LISTINGS: [number, string][] = [[90, "screenjoin"], [113, "rewrapped"], [153, "observer"], [169, "observed1"], [199, "observed2"], [227, "screen"], [245, "hour"],
  [350, "tree"], [358, "treeexpr"], [369, "treeadd"], [404, "chain"], [440, "overload"], [527, "exprvisitor"], [547, "visitorexpr"], [558, "visitoradd"], [571, "show"], [670, "walkqueue"], [716, "look"]];
const LISTINGS: [string, string, string, number][] = ([[139, "oldmain"], [170, "config"], [224, "ci"], [246, "cish"], [307, "deployjob"], [334, "loopback"], [454, "proxy"], [487, "deploysh"], [709, "log"], [764, "health"], [845, "percentile"], [1002, "books"], [1045, "stateless"], [1171, "test"], [1199, "add"], [1262, "text"], [1287, "faster"]] as [number, string][]).map(([L, f]) => ["l23-code", `l23-${f}`, L23, L] as [string, string, string, number]).concat(L24_LISTINGS.map(([L, f]) => ["l24-code", `l24-${f}`, L24N, L]));
if (!DUMP) {
  for (const [page, file, src, L] of LISTINGS) sameListing(page, file, notesListing(notesOf(src), L));
  console.log(`listings: ${counts.listings || 0} checks on the code pages`);
}

/* ---------------------------------------------------------------- 2. the programs and their terminals */
type Cmd = { text: string; env: Record<string, string>; kind: "java" | "javac"; args: string[]; out: string[] };
const parseTerm = (t: string): Cmd[] => {
  const cmds: Cmd[] = [];
  for (const l of lines(t)) {
    if (!l.startsWith("$ ")) { cmds.at(-1)!.out.push(l); continue; }
    const words = l.slice(2).split(" ");
    const env: Record<string, string> = {};
    while (/^\w+=/.test(words[0])) { const [k, v] = words.shift()!.split("="); env[k] = v; }
    const kind = words[0] === "javac" ? "javac" : "java";
    ok("java", words[1] === "Main" || words[1] === "Main.java", `a terminal command runs Main: ${l}`);
    cmds.push({ text: l, env, kind, args: kind === "java" ? words.slice(2) : [], out: [] });
  }
  return cmds;
};
const replay = (P: Program, cmds: Cmd[], upTo = cmds.length) => {
  const cwd = fresh();
  const got: string[][] = [];
  for (const c of cmds.slice(0, upTo)) {
    if (c.kind === "javac") { got.push(P.compileError ? [`error at: ${P.compileError.at}`, P.compileError.msg] : []); continue; }
    const r = P.run(cwd, c.args, c.env);
    got.push([...r.out, ...(r.threw ? [`${r.threw} at: ${r.at}`] : [])]);
  }
  return { got, cwd };
};
const PROGS: Record<string, { P: Program; cmds: Cmd[]; page: string }> = {};
{
  let terms = 0;
  for (const page of html.matchAll(/<section class="page" id="([^"]+)"[^>]*>([\s\S]*?)(?=<section class="page"|<\/main>)/g)) {
    for (const [, name, withs, body] of page[2].matchAll(/<pre class="code" data-not-lecture data-run="(\w+)"(?: data-with="([\w ]+)")?>([\s\S]*?)<\/pre>/g)) {
      if (DUMP && name !== DUMP) continue;
      ok("java", !(name in PROGS), `program ${name} is on one page`);
      for (const k of withs ? withs.split(" ") : []) ok("java", page[2].includes(`data-java="${k}"`), `#${page[1]} ${name} uses ${k}, which the page shows`);
      const P = program(ent(body), withs ? withs.split(" ") : []);
      const termM = new RegExp(`<pre class="wp-term" data-out="${name}">([\\s\\S]*?)</pre>`).exec(page[2]);
      const cmds = termM ? parseTerm(ent(termM[1])) : [];
      PROGS[name] = { P, cmds, page: page[1] };
      if (!termM) continue;
      terms++;
      if (cmds[0].kind === "javac") { ok("java", cmds.length === 1 && P.compileError && JSON.stringify(cmds[0].out) === JSON.stringify([`error at: ${P.compileError.at}`, P.compileError.msg]), `#${page[1]} ${name}: the page says ${JSON.stringify(cmds[0].out)}; javac: ${P.compileError ? `${P.compileError.at} | ${P.compileError.msg}` : "compiles"}`); continue; }
      ok("java", P.b.ok, `#${page[1]} ${name} compiles: ${P.b.err}`);
      const { got } = replay(P, cmds);
      cmds.forEach((c, i) => ok("java", JSON.stringify(c.out) === JSON.stringify(got[i]), `#${page[1]} ${name}, ${c.text}: the page says ${JSON.stringify(c.out)}; the run printed ${JSON.stringify(got[i])}`));
    }
    if (!DUMP) ok("java", [...page[2].matchAll(/data-out="(\w+)"/g)].every((m) => m[1] in PROGS), `#${page[1]}: every terminal belongs to a program on the page`);
  }
  if (!DUMP) {
    // every task's and check's made-up classes compile, with its main's statements when it shows them
    let n = 0;
    for (const m of html.matchAll(/<(article class="task[^"]*"|div class="check") data-id="([^"]+)"[^>]*>([\s\S]*?)<\/(article|div)>\s*(?=<(article|div class="check"|h2|nav|div data-progress|p class="note")|<\/section>)/g)) {
      const body = m[3];
      const cls = [...body.matchAll(/<pre class="code" data-not-lecture data-java="(\w+)">/g)].map((x) => classes(x[1]));
      if (!cls.length) continue;
      const main = /data-java-main="(\w+)"/.exec(body);
      const r = made(cls.join("\n\n"), main ? mainOf(main[1]) : "");
      ok("java", r.ok, `${m[2]}: its classes compile: ${r.err}`);
      n++;
    }
    console.log(`java: ${Object.keys(PROGS).length} programs, ${terms} terminals replayed, ${n} items' classes compiled`);
  }
}

/* ---------------------------------------------------------------- 3. the step-throughs */
function resolve(ev: TraceState, path: string) {
  const [first, ...rest] = path.split(".");
  let v: JavaValue | undefined = first in ev.vars ? ev.vars[first] : ev.this?.fields?.[first];
  for (const seg of rest) v = (v as JavaObject | null | undefined)?.fields?.[seg];
  return v;
}
const render = (v: JavaValue | undefined): string => (v === undefined ? "(not visible)" : v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : typeof v !== "object" ? String(v) : v.str !== undefined ? v.str : v.items ? `[${v.items.map(render).join(", ")}]` : JSON.stringify(v));
const tracerDir = (() => { const d = fresh(); copyFileSync(join(here, "../w07/java/Tracer.java"), join(d, "Tracer.java")); const r = javac(d, ["Tracer.java"]); ok("narration", r.status === 0, `Tracer: ${r.stderr}`); return d; })();
type Ev = TraceState & { row: number; frames: string[] };
function traceOf(name: string, k = W.PROGRAMS[name]?.run ?? 0) {
  const { P, cmds } = PROGS[name];
  const { cwd } = replay(P, cmds, k);
  const c = cmds[k];
  const r = spawnSync("java", ["-cp", tracerDir, "Tracer", "Main", "main", "-cp", P.b.dir, "Main", ...c.args], { cwd, env: { ...process.env, ...c.env }, encoding: "utf8", maxBuffer: 1 << 26, timeout: 120000 });
  const rows = r.stdout.trim().split("\n").map((l): TraceRow => JSON.parse(l));
  const isBrace = (row: number) => /^\s*}\s*$/.test(P.display[row - 1] ?? "");
  const label = (method: string, cls: string) => (method === "<init>" ? `new ${cls.replace("$", ".")}` : method === "<clinit>" ? `${cls} static fields` : method);
  const E: Ev[] = [];
  const caught: { after: number; what: string }[] = [];
  for (const x of rows) {
    if ("caught" in x && x.caught) { caught.push({ after: E.length, what: x.caught }); continue; }
    if (!("line" in x) || !P.toDisplay.has(x.line!) || isBrace(P.toDisplay.get(x.line!)!)) continue;
    const s = x as TraceState;
    E.push({ ...s, row: P.toDisplay.get(s.line)!, frames: (s.stack || []).filter(([, , l]) => P.toDisplay.has(l)).map(([cls, m, l]) => `${label(m, cls)} at ${P.toDisplay.get(l)}`) });
  }
  return { E, caught, cmd: c, threw: rows.find((x) => "threw" in x)?.threw };
}
if (DUMP) {
  const { E, cmd, caught } = traceOf(DUMP);
  console.log(`${DUMP}: ${cmd.text}`);
  let last = "";
  E.forEach((e, i) => {
    for (const c of caught.filter((c) => c.after === i)) console.log(`  -- caught ${c.what}`);
    const vars = Object.entries(e.vars).filter(([n]) => n !== "args").map(([n, v]) => `${n}=${render(v)}`).join(" ");
    const self = e.this?.fields ? Object.entries(e.this.fields).map(([n, v]) => `this.${n}=${render(v)}`).join(" ") : "";
    const s = `row ${e.row} [${e.frames.join(" < ")}] ${vars} ${self}`;
    if (s !== last) console.log("  " + s);
    last = s;
  });
  process.exit(0);
}
let facts = 0;
/** Fits steps to the trace: each step consumes the next run of events whose rows it names, and its values must hold
    right after. A step with threw must have that exception caught during it. */
function fitRun(name: string, T: ProgramTrace) {
  const { E, caught, cmd } = traceOf(name);
  ok("narration", JSON.stringify(T.steps.flatMap((s) => s.out || [])) === JSON.stringify(cmd.out), `${name}: the steps print what ${cmd.text} prints: ${JSON.stringify(cmd.out)}`);
  const N = E.length;
  const steps = T.steps.map((s) => ({ s, lines: new Set(W.lineList(s.line)) }));
  const stateOk = (s: ProgramStep, after: Ev, evs: Ev[], from: number, to: number) => {
    const bad: string[] = [];
    for (const [lab, value] of s.state || []) {
      const got = render(resolve(after, lab));
      if (value !== got) bad.push(`${lab} = ${JSON.stringify(value)} (Java: ${JSON.stringify(got)})`);
    }
    const frames = evs.at(-1)!.frames;
    if (s.stack && JSON.stringify(s.stack) !== JSON.stringify(frames)) bad.push(`stack ${JSON.stringify(s.stack)} (Java: ${JSON.stringify(frames)})`);
    if (s.threw && !caught.some((c) => c.after > from && c.after <= to + 1 && c.what.replace(/^[\w.]+\.(?=\w+:)/, "") === s.threw)) bad.push(`threw ${s.threw} (caught: ${JSON.stringify(caught)})`);
    return bad;
  };
  const memo = new Map<string, boolean>();
  const end = new Map<string, number>();
  let reached = 0, why = "";
  const fit = (i: number, e: number): boolean => {
    const key = `${i},${e}`;
    if (memo.has(key)) return memo.get(key)!;
    reached = Math.max(reached, i);
    let res = false;
    // A step back into the caller: the debugger shows no new row when a call returns to the line that made it, so
    // such a step (the caller's frames, its one row) takes no events; its values must hold before the next event.
    // It may go up any number of frames, and several in a row (delete, then main).
    const back = (s: ProgramStep) => e > 0 && !!s.stack && E[e - 1].frames.slice(1).some((_, k, up) => JSON.stringify(s.stack) === JSON.stringify(up.slice(k))) && W.lineList(s.line).join() === s.stack[0].replace(/^.* at /, "");
    if (i === steps.length) res = e === N;
    else if (back(steps[i].s)) {
      const s = steps[i].s;
      const bad = (s.state || []).filter(([lab, v]) => render(resolve(E[Math.min(e, N - 1)], lab)) !== v).map(([lab, v]) => `${lab} = ${JSON.stringify(v)}`);
      if (s.threw && !caught.some((c) => c.after === e && c.what.replace(/^[\w.]+\.(?=\w+:)/, "") === s.threw)) bad.push(`threw ${s.threw} (caught: ${JSON.stringify(caught)})`);
      res = !bad.length && fit(i + 1, e);
      if (res) end.set(key, e);
      else if (bad.length && i >= reached - 1) why = bad.join("; ");
    }
    if (!res && i < steps.length) for (let j = e; j < N && steps[i].lines.has(E[j].row); j++) {
      const bad = stateOk(steps[i].s, E[Math.min(j + 1, N - 1)], E.slice(e, j + 1), e, j);
      if (!bad.length && fit(i + 1, j + 1)) { res = true; end.set(key, j + 1); break; }
      if (bad.length && i >= reached - 1) why = bad.join("; ");
    }
    memo.set(key, res);
    return res;
  };
  const fits = fit(0, 0);
  ok("narration", fits, `${name}, ${cmd.text}, doesn't match the run from step ${reached + 1} (${JSON.stringify(T.steps[Math.min(reached, T.steps.length - 1)].line)}): ${why}`);
  // One method per step: a step never runs a caller's line and then the inside of the method it calls (or the
  // reverse), so the student sees the call made, then the step into it.
  if (fits) for (let i = 0, e = 0; i < steps.length; e = end.get(`${i},${e}`)!, i++) {
    const evs = E.slice(e, end.get(`${i},${e}`));
    const frame = (x: Ev) => x.frames.map((f) => f.replace(/ at \d+$/, "")).join(" < ");
    ok("narration", evs.every((x) => frame(x) === frame(evs[0])), `${name} step ${i + 1} (${JSON.stringify(T.steps[i].line)}) runs in more than one method: ${[...new Set(evs.map(frame))].join(" | ")}`);
  }
  T.steps.forEach((s) => { facts += (s.state || []).length + (s.stack ? 1 : 0) + (s.out !== undefined ? 1 : 0) + (s.threw ? 1 : 0); });
}
/** A javac step-through: rows in order, the last on the row javac refuses, with javac's message as its err. */
function fitJavac(name: string, T: ProgramTrace) {
  const { P } = PROGS[name];
  ok("narration", P.compileError, `${name}: javac refuses it`);
  if (!P.compileError) return;
  const refused = P.toDisplay.get(P.compileError.line);
  const read = T.steps.map((s) => Math.max(...W.lineList(s.line)));
  ok("narration", read.every((l, i) => !i || l > read[i - 1]) && read.at(-1) === refused, `${name}: steps read rows in order and stop on row ${refused}: ${read}`);
  const last = T.steps.at(-1)!;
  ok("narration", JSON.stringify(last.err) === JSON.stringify([`error at: ${P.compileError.at}`, P.compileError.msg]) && T.steps.slice(0, -1).every((s) => !s.err), `${name}: only the last step has javac's error: ${JSON.stringify(last.err)}`);
  facts += 2;
}
{
  const placed = [...html.matchAll(/<div class="code-step" data-program="(\w+)">/g)].map((m) => m[1]);
  ok("narration", JSON.stringify([...placed].sort()) === JSON.stringify(Object.keys(W.PROGRAMS).sort()), `every step-through is on a page once: ${placed}`);
  for (const name of placed) {
    const T = W.PROGRAMS[name];
    ok("narration", name in PROGS, `${name}: a program on its page`);
    for (const s of T.steps) for (const l of s.line ? W.lineList(s.line) : []) ok("narration", (PROGS[name].P.display[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names a blank row ${l}`);
    if (T.javac) fitJavac(name, T);
    else { ok("narration", PROGS[name].P.b.ok, `${name} compiles`); fitRun(name, T); }
  }
  console.log(`narration: ${placed.length} step-throughs, ${facts} stated values, frames and errors matched to real runs`);
}

/* ---------------------------------------------------------------- 4. quoted terminals, the who-acts table */
const notes = mat("text/lecture23-notes.txt");
const flat = (t: string) => t.replace(/\s+/g, " ").trim();
{
  const noteLines = new Set(notes.split("\n").map(flat));
  for (const [, body] of html.matchAll(/<pre class="wp-term" data-quote>([\s\S]*?)<\/pre>/g)) for (const l of lines(ent(body))) ok("quotes", noteLines.has(flat(l)), `the lecture printed: ${l}`);
  // the notes' answer to exercise 2: a table read row by row, event then our own machine, a rented VM, serverless
  const table = flat(notes.slice(notes.indexOf("event\nour own machine"), notes.indexOf("On a VM, a restart is still ours")));
  const row = (ev: string, who: Record<string, string>) => `${ev} ${["own", "vm", "sls"].map((p) => (who[p] === "we" ? "we" : "the provider")).join(" ")}`;
  const names = ["a security update", "a restart", "a power cut"];
  W.STACK.events.forEach((e, i) => ok("quotes", table.includes(row(names[i], e.who)), `who acts on ${names[i]}: ${row(names[i], e.who)}; the notes' table: ${table}`));
  console.log(`quotes: ${counts.quotes || 0} checks against the lecture's notes`);
}

/* ---------------------------------------------------------------- 5. answer keys */
{
  const says = (t: string) => ok("keys", flat(notes).includes(t), `the notes say: ${t}`);
  // Lecture 23. Reasoning keys come from the notes (their half-sheet and exercise answers); every key a run can decide
  // is recomputed from a run of the code its item shows.
  says("So the bad release answered only deploy.sh's health checks.");
  says("backends.txt lists a release only after the claim this release may write to its books' directory was true of that run (line 126).");
  keyIs("cse331-w10-l23-qc-guess-ada", "no");
  says("Their laptop also differs from the server in ways nobody wrote down, such as its JDK, or a file never committed.");
  ok("keys", refusal("", 'Helper.greet("ada");')?.msg === "cannot find symbol", "javac says cannot find symbol for a class the commit lacks");
  keyIs("cse331-w10-l23-qc-uncommitted", "uncommitted");
  says("Nothing then starts the guestbook again unless we set the operating system to start it, or run the deploy script.");
  keyIs("cse331-w10-l23-qc-vmrestart", "no");
  says("Serverless fits an app whose state already lives in a separate store.");
  keyIs("cse331-w10-l23-qc-fits", "convert");
  says("Nothing listened on port 9331, so the request got no answer at all.");
  keyIs("cse331-w10-l23-qc-gapsave", "fails");
  says("So the bad release answered only deploy.sh's health checks.");
  keyIs("cse331-w10-l23-qc-bgwho", "blue");
  says("It would have switched.");
  keyIs("cse331-w10-l23-qc-careless", "yes");
  says("A full disk would still get 200, since problem asks only whether the directory exists and may be written");
  if (process.getuid?.() !== 0) {
    const h = made(classes("Health"), 'Path d = Files.createDirectory(Path.of("books"));\nSystem.out.println(Health.health(d));\nd.toFile().setWritable(false, false);\nSystem.out.println(Health.health(d));\nd.toFile().setWritable(true, false);');
    ok("keys", h.out.join() === "200,503", `health: 200 for a directory it may write, 503 for one it may not: ${h.out}`);
  }
  keyIs("cse331-w10-l23-qc-full", "200");
  says("A server that has stopped cannot send its own alert, and neither can a machine without power.");
  keyIs("cse331-w10-l23-qc-watcher", "stopped");
  says("The proxy's log says the post went to 9332, which saved it in books-a, and the first read went to 9333, which never saw it.");
  keyIs("cse331-w10-l23-qc-halfsheet", "other");
  says("A later change that let \\n in again would fail it, before any deploy.");
  keyIs("cse331-w10-l23-qc-keeptest", "later");
  const variants = made(`class Book {\n    static String text(List<String> messages) {\n        String text = "";\n        for (String m : messages) {\n            text += m + "\\n";\n        }\n        return text;\n    }\n}\n\nclass Faster {\n    static String text(List<String> messages) {\n        StringBuilder text = new StringBuilder();\n        for (String m : messages) {\n            text.append(m).append("\\n");\n        }\n        return text.toString();\n    }\n}\n\nclass NoLast {\n    static String text(List<String> messages) {\n        return String.join("\\n", messages);\n    }\n}`, 'for (List<String> l : List.of(List.<String>of(), List.of("a"), List.of("a", "b\\nc"))) {\n    System.out.println(Book.text(l).equals(Faster.text(l)) + " " + Book.text(l).equals(NoLast.text(l)));\n}');
  ok("keys", variants.out.join() === "true true,true false,true false", `the StringBuilder text() returns the same for every list, the empty one included, and dropping the last line break doesn't: ${variants.out}`);
  keyIs("cse331-w10-l23-qc-which-refactor", variants.out.every((l) => l.startsWith("true ")) ? "builder" : "?");
  // practice
  {
    const yml = ent(/data-id="cse331-w10-l23-p-pipeline"[\s\S]*?<pre class="code" data-not-lecture>([\s\S]*?)<\/pre>/.exec(html)![1]);
    ok("keys", yml.includes("stage: deploy") && yml.includes('- if: $CI_COMMIT_BRANCH == "main"'), "the pipeline problem's file has the deploy stage and the main-only rule");
  }
  says("GitLab runs a job in the deploy stage only after every job in the test stage has passed");
  keyIs("cse331-w10-l23-p-pipeline.mainfail", "no");
  keyIs("cse331-w10-l23-p-pipeline.branch", "no");
  keyIs("cse331-w10-l23-p-pipeline.mainpass", "yes");
  says("Continuous deployment (CD) deploys every change that passes CI, by a script that CI runs, with no person choosing when.");
  keyIs("cse331-w10-l23-p-pipeline.kind", "deployment");
  const who = (p: "vm" | "sls", e: number) => (W.STACK.events[e].who[p] === "we" ? "we" : "provider");
  keyIs("cse331-w10-l23-p-who.vmos", who("vm", 0));
  keyIs("cse331-w10-l23-p-who.vmpower", who("vm", 2));
  keyIs("cse331-w10-l23-p-who.slsos", who("sls", 0));
  keyIs("cse331-w10-l23-p-who.bug", "we");
  says("With its books' directory read only, the lecture's guestbook gives a post no answer at all.");
  says("The real check tests that this server, on this run, may write to the directory in its configuration. The careless one tests only that the server answers.");
  keyIs("cse331-w10-l23-p-health.real", "old");
  keyIs("cse331-w10-l23-p-health.careless", "new");
  keyIs("cse331-w10-l23-p-health.post", "none");
  keyIs("cse331-w10-l23-p-health.claim", "write");
  const tx = made(classes("Texts"), 'System.out.println(Texts.loop(List.of("a", "b")).equals(Texts.joined(List.of("a", "b"))));\nSystem.out.println(Texts.loop(List.of()).equals(Texts.joined(List.of())));');
  keyIs("cse331-w10-l23-p-join.two", yn(tx.out[0] === "true"));
  keyIs("cse331-w10-l23-p-join.none", yn(tx.out[1] === "true"));
  keyIs("cse331-w10-l23-p-join.refactor", yn(tx.out.every((o) => o === "true")));
  // traps
  says("never read the \"hello\" that 9332 saved, and its own post wrote its copy over the file.");
  keyIs("cse331-w10-l23-qc-sharedlost", "no");
  says("Neither BookTest nor the cmp check ever saves an empty book.");
  for (const t of ["ci", "health", "copies", "refactor"]) keyIs(`cse331-w10-l23-trap-${t}.p`, "sometimes");
}

/* ---------------------------------------------------------------- 5b. Lecture 24: its programs, scenes and keys
   The lecture's classes are in java/l24/ (queue/, tree/, visitor/, iter/), written from the notes. Each run is checked
   against what the notes print, and each line a scene prints against a run. The classes a page adds (pre[data-l24];
   main's statements in pre[data-l24-main]) are compiled with the lecture's, and each key is the run's answer. */
if (!DUMP) {
  const flat24 = flat(mat(L24N));
  const says24 = (t: string) => ok("l24", flat24.includes(flat(t)), `the Lecture 24 notes say: ${t}`);
  const printed = (cmd: string, out: string[]) => says24(`$ ${cmd} ${out.join(" ")}`);
  const scenes = readFileSync(join(root, "site/cse331/w10/scenes.ts"), "utf8");
  const shown = (what: string, out: string[]) => { for (const l of out) ok("l24", scenes.includes(l), `the ${what} scene shows ${l}`); };
  const pageCode = (attr: string, key: string) => {
    const all = [...new Set([...html.matchAll(new RegExp(`<pre class="code" data-not-lecture ${attr}="${key}">([\\s\\S]*?)</pre>`, "g"))].map((m) => ent(m[1])))];
    ok("l24", all.length === 1, `${attr}=${key}: ${all.length} different texts on the pages`);
    return all[0] ?? "";
  };
  const mainClass = (body: string) => `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n`;
  const indent = (t: string) => t.split("\n").map((l) => (l ? `    ${l}` : l)).join("\n");
  /** the lecture's classes in subs, each changed by edit (an empty text leaves the file out), and extra files (a
      page shows a class without its imports: each gets java.util's) */
  const l24 = (subs: string[], extra: Record<string, string> = {}, edit: (name: string, text: string) => string = (_, t) => t) => {
    const dir = fresh(), names: string[] = [];
    for (const sub of subs) for (const f of readdirSync(join(here, "java/l24", sub))) {
      const text = edit(f.replace(/\.java$/, ""), readFileSync(join(here, "java/l24", sub, f), "utf8"));
      if (!text) continue;
      writeFileSync(join(dir, f), text); names.push(f);
    }
    for (const [n, t] of Object.entries(extra)) { writeFileSync(join(dir, `${n}.java`), t.startsWith("import") ? t : `import java.util.*;\n\n${t}`); if (!names.includes(`${n}.java`)) names.push(`${n}.java`); }
    const r = javac(dir, names);
    const run = (cls: string) => { const x = spawnSync("java", ["-cp", dir, cls], { encoding: "utf8" }); return { out: lines(x.stdout), err: x.stderr }; };
    return { ok: r.status === 0, err: r.stderr, run };
  };
  const swap = (text: string, a: string, b: string) => { ok("l24", text.includes(a), `an edit finds: ${a.trim()}`); return text.replace(a, b); };
  const only = (name: string, f: (t: string) => string) => (n: string, t: string) => (n === name ? f(t) : t);

  // the observer: Rewrapped, Hour, a copy that tells first
  const q = l24(["queue"]);
  ok("l24", q.ok, `the queue classes compile: ${q.err}`);
  const rw = q.run("Rewrapped").out, hour = q.run("Hour").out;
  printed("java Rewrapped", rw); printed("java Hour", hour);
  shown("rewrap", rw); shown("observer", hour);
  keyIs("cse331-w10-l24-qc-guess-paged", yn(rw.includes("pager: ada, you're next")));
  says24("A part of the program that already holds the queue never sees a wrapper added later.");
  const WRAP = "        queue = new PagerQueue(queue);\n";
  const moved = l24(["queue"], {}, only("Rewrapped", (t) => swap(swap(t, "        HelpQueue door = queue;\n", ""), WRAP, `${WRAP}        HelpQueue door = queue;\n`))).run("Rewrapped").out;
  const reset = l24(["queue"], {}, only("Rewrapped", (t) => swap(t, WRAP, `${WRAP}        queue = door;\n`))).run("Rewrapped").out;
  ok("l24", moved.includes("pager: ada, you're next") && !reset.some((l) => l.startsWith("pager:")), `moving door pages ada (${moved}); queue = door pages nobody (${reset})`);
  keyIs("cse331-w10-l24-qc-moveline", moved.includes("pager: ada, you're next") ? "door" : "?");
  const counter = pageCode("data-l24", "Counter");
  const late = l24(["queue"], { Counter: counter }, only("Hour", (t) => swap(swap(t, '        door.join("ada");\n', '        door.join("ada");\n        Counter counter = new Counter();\n        queue.register(counter);\n'),
    "        queue.next();\n", "        queue.next();\n        System.out.println(counter.count);\n"))).run("Hour").out;
  keyIs("cse331-w10-l24-qc-latecounter", late.at(-1));
  ok("l24", flat(mat("text/lecture24-slides-pdf.txt")).includes("@effects o is told of each change from now on"), "register's spec, as the slides print it");
  const tellFirst = (both: boolean) => l24(["queue"], {}, only("ObservedQueue", (t) => {
    const x = swap(t, "        inner.join(netid);\n        tell();\n", "        tell();\n        inner.join(netid);\n");
    return both ? swap(x, "        String netid = inner.next();\n        tell();\n", "        tell();\n        String netid = inner.next();\n") : x;
  }));
  const tf = tellFirst(false);
  ok("l24", tf.ok, "javac accepts the copy that tells first");
  const tfOut = tf.run("Hour").out;
  printed("java Hour", tfOut); shown("tellfirst", tfOut.filter((l) => l.startsWith("screen:")).slice(0, 2));
  keyIs("cse331-w10-l24-qc-behind", tellFirst(true).run("Hour").out.filter((l) => l.startsWith("screen:")).at(-1) === "screen: [ada, bob]" ? "adabob" : "?");
  // practice 1 and 2
  const counts24 = l24(["queue"], { Counter: counter, Main: mainClass(pageCode("data-l24-main", "Counts")) }).run("Main").out[0]?.split(" ") ?? [];
  keyIs("cse331-w10-l24-p-counts.early", counts24[0]);
  keyIs("cse331-w10-l24-p-counts.late", counts24[1]);
  const wrapped = l24(["queue"], { CountQueue: pageCode("data-l24", "CountQueue"), Main: mainClass(pageCode("data-l24-main", "Wrapped")) }).run("Main").out[0];
  const registered = l24(["queue"], { Counter: counter, Main: mainClass(pageCode("data-l24-main", "Registered")) }).run("Main").out[0];
  keyIs("cse331-w10-l24-p-wrapreg.wrapped", wrapped);
  keyIs("cse331-w10-l24-p-wrapreg.registered", registered);
  keyIs("cse331-w10-l24-p-wrapreg.which", Number(registered) === 3 && Number(wrapped) < 3 ? "observer" : "?");
  keyIs("cse331-w10-l24-trap-told.p", late.at(-1) === "2" && hour.length === 5 ? "sometimes" : "?");
  keyIs("cse331-w10-l24-trap-wrap.p", rw.includes("pager: ada, you're next") ? "?" : "never");

  // the visitor: the chain, Sub, overloading
  const noOverload = (n: string, t: string) => (n === "Overload" ? "" : t);
  const tr = l24(["tree"], {}, noOverload);
  ok("l24", tr.ok, `the tree classes compile: ${tr.err}`);
  shown("chain", tr.run("ChainTree").out.slice(0, 1));
  const later = tr.run("Later");
  ok("l24", /IllegalArgumentException: not a kind we know/.test(later.err), `Later throws: ${later.err}`);
  says24('Exception in thread "main" java.lang.IllegalArgumentException: not a kind we know at Chain.show(Chain.java:13)');
  const evalSub = l24(["tree"], { EvalSub: 'import java.util.*;\n\npublic class EvalSub {\n    public static void main(String[] args) {\n        System.out.println(Chain.eval(new Sub(new Var("x"), new Num(1)), Map.of("x", 5)));\n    }\n}\n' }, noOverload);
  ok("l24", evalSub.ok, "eval on a Sub compiles");
  keyIs("cse331-w10-l24-qc-subwho", /IllegalArgumentException/.test(evalSub.run("EvalSub").err) ? "run" : "?");
  const ov = l24(["tree"]);
  const ovMsg = /Overload\.java:\d+: error: ([^\n]*)/.exec(ov.err)?.[1];
  ok("l24", !ov.ok && ovMsg === "no suitable method found for show(Expr)", `javac refuses Overload: ${ovMsg}`);
  says24(`Overload.java:12: error: ${ovMsg}`);
  const withExpr = l24(["tree"], { Picks: "public class Picks {\n    public static void main(String[] args) {\n        System.out.println(Overload.show(new Add(new Num(2), new Num(1))));\n    }\n}\n" },
    only("Overload", (t) => t.replace(/}\s*$/, `\n${indent(pageCode("data-l24", "ShowExpr"))}\n}\n`)));
  ok("l24", withExpr.ok, `Overload with show(Expr) compiles: ${withExpr.err}`);
  const picked = withExpr.run("Picks").out[0];
  keyIs("cse331-w10-l24-qc-picks", picked === "(? + ?)" ? "marks" : picked === "(2 + 1)" ? "nums" : "?");

  // the visitor itself
  const vi = l24(["visitor"]);
  ok("l24", vi.ok, `the visitor classes compile: ${vi.err}`);
  const tree = vi.run("Tree").out;
  printed("java Tree", tree); shown("dispatch", tree.slice(0, 1));
  const counted = l24(["visitor"], {}, (n, t) => (/^(Add|Mul|Num|Var)$/.test(n) ? swap(t, "        return v.visit", "        Tree.accepts++;\n        return v.visit")
    : n === "Tree" ? swap(swap(t, "public class Tree {\n", "public class Tree {\n    static int accepts = 0;\n\n"), "        System.out.println(e.accept(new Eval", "        System.out.println(accepts);\n        System.out.println(e.accept(new Eval") : t)).run("Tree").out;
  keyIs("cse331-w10-l24-qc-accepts", counted[1]);
  const SUB = readFileSync(join(here, "java/l24/visitor/Add.java"), "utf8").replaceAll("Add", "Sub");
  const withVisitSub = only("ExprVisitor", (t) => swap(t, "    R visitMul(Mul m);\n", "    R visitMul(Mul m);\n\n    R visitSub(Sub s);\n"));
  const subbed = l24(["visitor"], { Sub: SUB }, withVisitSub);
  const subErrs = [...subbed.err.matchAll(/error: (\w+) is not abstract and does not override abstract method visitSub\(Sub\) in ExprVisitor/g)].map((m) => m[1]).sort();
  ok("l24", JSON.stringify(subErrs) === '["Eval","Show"]', `javac names Eval and Show: ${subErrs}`);
  for (const c of subErrs) ok("l24", scenes.includes(`error: ${c} is not abstract and does not override abstract method visitSub(Sub) in ExprVisitor`), `the newkind scene quotes javac on ${c}`);
  says24("Eval.java:4: error: Eval is not abstract and does not override abstract method visitSub(Sub) in ExprVisitor");
  const ofTree = (cls: string) => `public class Run${cls} {\n    public static void main(String[] args) {\n        Expr e = new Add(new Mul(new Num(2), new Var("x")), new Num(1));\n        System.out.println(e.accept(new ${cls}()));\n    }\n}\n`;
  const COUNT = "public class Count implements ExprVisitor<Integer> {\n    public Integer visitNum(Num n) {\n        return 1;\n    }\n\n    public Integer visitVar(Var v) {\n        return 1;\n    }\n\n    public Integer visitAdd(Add a) {\n        return 1 + a.left.accept(this) + a.right.accept(this);\n    }\n\n    public Integer visitMul(Mul m) {\n        return 1 + m.left.accept(this) + m.right.accept(this);\n    }\n}\n";
  const job = l24(["visitor"], { Count: COUNT, RunCount: ofTree("Count") });
  keyIs("cse331-w10-l24-qc-newjob", job.ok && job.run("RunCount").out[0] === "5" ? "one" : "?");
  const twice = l24(["visitor"], {}, only("Show", (t) => swap(t, '            + a.right.accept(this) + ")";', '            + a.left.accept(this) + ")";')));
  ok("l24", twice.ok, "javac accepts a visitAdd that reads a.left twice");
  shown("skipchild", twice.run("Tree").out);
  const et = l24(["visitor"], {}, only("Eval", (t) => swap(t, "    public Integer visitAdd(Add a) {\n        return a.left.accept(this) + a.right.accept(this);\n    }\n", `${indent(pageCode("data-l24", "EvalTwice"))}\n`)));
  keyIs("cse331-w10-l24-qc-evaltwice", et.ok ? et.run("Tree").out[1] : "refuse");
  const nullKind = l24(["visitor"], { Neg: "public class Neg implements Expr {\n    public <R> R accept(ExprVisitor<R> v) {\n        return null;\n    }\n}\n" });
  ok("l24", nullKind.ok, "a new kind whose accept returns null compiles");
  says24("javac does not check that each new kind adds its method to ExprVisitor: a new kind whose accept returns null compiles.");
  keyIs("cse331-w10-l24-trap-newkind.p", nullKind.ok && subErrs.length === 2 ? "sometimes" : "?");
  // practice 3 and 4
  const pc = l24(["visitor"], { Count: pageCode("data-l24", "Count"), RunCount: ofTree("Count") });
  keyIs("cse331-w10-l24-p-count.compiles", yn(pc.ok));
  keyIs("cse331-w10-l24-p-count.value", pc.run("RunCount").out[0]);
  const pcSub = l24(["visitor"], { Count: pageCode("data-l24", "Count"), Sub: SUB }, withVisitSub);
  keyIs("cse331-w10-l24-p-count.sub", yn(!/Count is not abstract/.test(pcSub.err)));
  const KIND = 'public class Kind implements ExprVisitor<String> {\n    public String visitNum(Num n) {\n        return "a Num";\n    }\n\n    public String visitVar(Var v) {\n        return "a Var";\n    }\n\n    public String visitAdd(Add a) {\n        return "an Add";\n    }\n\n    public String visitMul(Mul m) {\n        return "a Mul";\n    }\n}\n';
  const nm = l24(["visitor"], { Kind: KIND, Names: pageCode("data-l24", "Names"), Main: mainClass(pageCode("data-l24-main", "NamesMain")) });
  ok("l24", nm.ok, `Names compiles: ${nm.err}`);
  const nmOut = nm.run("Main").out, opt = (l: string | undefined) => (l === "an Expr" ? "expr" : l === "a Num" ? "num" : "?");
  keyIs("cse331-w10-l24-p-names.first", opt(nmOut[0]));
  keyIs("cse331-w10-l24-p-names.second", opt(nmOut[1]));
  keyIs("cse331-w10-l24-p-names.third", opt(nmOut[2]));

  // the iterator
  const it = l24(["iter"]);
  ok("l24", it.ok, `the iterator classes compile: ${it.err}`);
  const look = it.run("Look").out, walk = it.run("Walk").out;
  printed("java Look", look); shown("selfwalk", [...look, ...walk]);
  says24(`$ java Walk ${walk.slice(0, 2).join(" ")}`);
  ok("l24", walk[2] === "2 waiting", `Walk ends ${walk[2]}`);
  const again = l24(["iter"], {}, only("Look", (t) => swap(t, '        System.out.println(queue.size() + " waiting");\n', '        System.out.println("again:");\n        for (String netid : queue) {\n            System.out.println("waiting: " + netid);\n        }\n'))).run("Look").out;
  keyIs("cse331-w10-l24-qc-walkagain", again.at(-1) === "again:" ? "nothing" : "?");
  keyIs("cse331-w10-l24-trap-walk.p", look.at(-1) === "0 waiting" && walk.at(-1) === "2 waiting" ? "sometimes" : "?");
  console.log(`l24: ${counts.l24 || 0} checks of Lecture 24's runs and scenes`);
}

/* ---------------------------------------------------------------- 6. feedback, coverage, the pages' rules */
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
  for (const t of html.matchAll(/<article class="task[^"]*" data-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.add(`${t[1]}.${p[1]}`);
  for (const id of items) ok("coverage", id in keys, `${id} has no key`);
  for (const id of Object.keys(keys)) ok("coverage", items.has(id), `key ${id} has no item on the page`);
  for (const [id, spec] of Object.entries(keys)) if (spec.type === "choice") {
    const m = new RegExp(`data-id="${id.split(".")[0]}"[\\s\\S]*?(?:</article>|<p class="feedback")`).exec(html)![0];
    let opts: string[];
    if (id.includes(".")) { const p = new RegExp(`data-part="${id.split(".")[1]}" data-options="([^"]*)"`).exec(m); opts = p ? ent(p[1]).split("|").map((o) => o.split(":")[0]) : []; }
    else opts = [...m.matchAll(/data-option="([^"]+)"/g)].map((x) => x[1]);
    ok("coverage", String(spec.answer).split("|").every((a) => opts.includes(a)) && (spec.misconceptions || []).every((mc) => opts.includes(mc.when)), `${id}: options ${opts} hold the key ${spec.answer} and every misconception`);
  }
  const visible = html.replace(/<!--[\s\S]*?-->/g, "");
  ok("rules", !/\bslides?\b/i.test(visible.replace(/<[^>]+>/g, " ")), "no page points at the slides");
  const lessonCode = [...visible.matchAll(/<pre class="code"[^>]*>([\s\S]*?)<\/pre>/g)].filter((m) => !/class="code listing"/.test(m[0]));
  ok("rules", lessonCode.every((m) => !/^\s*\.\.\.\s*$/m.test(ent(m[1]))), "no lesson listing has a '...' row");
  ok("rules", !/data-changed|class="ln (removed|added)/.test(visible), "no changed copies with removed and added rows");
}
console.log(`feedback: ${counts.feedback} checks; coverage and rules: ${(counts.coverage || 0) + (counts.rules || 0)} checks`);

rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real runs`);
process.exit(fails ? 1 : 0);
