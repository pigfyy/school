// Ground truth for CSE 331 week 9 (site/cse331/w09/). Runs every program for real.
//   1. The Lecture 22 code page is the notes' listings, line for line, at their line numbers.
//   2. Every program on the pages (pre[data-run] with the classes its data-with names) compiled, and every terminal
//      (pre.wp-term[data-out]) replayed: each output and each compiler error. Every task's and check's classes compile.
//   3. Every Java step-through (sim.ts PROGRAMS) traced under the debugger (checks/cse331/w07/java/Tracer.java): the
//      rows of each step, the call stack, every value it states, every line it prints, every exception in flight. A
//      javac step-through stops on the row javac refuses; Section 8's Task 1 compiles each line on its own.
//   4. Lecture 22's exchanges against the lecture's own curl runs; Section 8's table of accepted calls, cell by cell.
//   5. Every answer key recomputed from runs or compiles of the code each item shows, where one can decide it.
//   6. Every key grades as correct and every listed wrong answer shows its own feedback; every item has a key and every
//      key an item. No page points at the slides, and the lesson pages show whole programs (no "..." rows).
// Usage: bun checks/cse331/w09/verify.ts                 (java 21; uses javac, else `java -m jdk.compiler`)
//        bun checks/cse331/w09/verify.ts --dump <program>  prints the traced run, row by row, to write its steps
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { W9Sim as W } from "../../../site/cse331/w09/sim.ts";
import type { ProgramStep, ProgramTrace } from "../../../site/cse331/w09/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w09/keys.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const html = readFileSync(join(root, "site/cse331/w09/index.html"), "utf8");
const mat = (f: string) => readFileSync(join(root, "materials/cse331/w09", f), "utf8");
const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
const lines = (s: string) => (s === "" ? [] : s.replace(/\n$/, "").split("\n"));
const yn = (b: unknown) => (b ? "yes" : "no");
const DUMP = process.argv.includes("--dump") ? process.argv[process.argv.indexOf("--dump") + 1] : null;

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 80) console.log(`MISMATCH [${group}]:`, msg); } };
const keyIs = (id: string, truth: unknown) => ok("keys", keys[id] && String(keys[id].answer).split("|")[0] === String(truth), `${id}: key ${keys[id]?.answer}, the run says ${truth}`);

/* ---------------------------------------------------------------- Java */
const work = mkdtempSync(join(tmpdir(), "cse331-w9-"));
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
const made = (classesSrc: string, body: string) => {
  const b = build({ Main: `${IMPORTS}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n\n${classesSrc}\n` });
  const cwd = fresh();
  const r = b.ok ? spawnSync("java", ["-cp", b.dir, "Main"], { cwd, encoding: "utf8" }) : null;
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
const L22 = "text/lecture22-notes.txt";
const LISTINGS: [string, string, string, number][] = ([[210, "v1post"], [267, "v1manual"], [334, "keptmanual"], [356, "kept"], [412, "reorder"], [635, "main"], [757, "contract"], [803, "receive"]] as [number, string][]).map(([L, f]) => ["l22-code", `l22-${f}`, L22, L]);
if (!DUMP) {
  for (const [page, file, src, L] of LISTINGS) sameListing(page, file, notesListing(notesOf(src), L));
  console.log(`listings: ${counts.listings || 0} checks on the code pages`);
}

/* ---------------------------------------------------------------- 2. the programs and their terminals */
type Cmd = { text: string; kind: "java" | "javac"; args: string[]; out: string[] };
const parseTerm = (t: string): Cmd[] => {
  const cmds: Cmd[] = [];
  for (const l of lines(t)) {
    if (!l.startsWith("$ ")) { cmds.at(-1)!.out.push(l); continue; }
    const words = l.slice(2).split(" ");
    const kind = words[0] === "javac" ? "javac" : "java";
    ok("java", words[1] === "Main" || words[1] === "Main.java", `a terminal command runs Main: ${l}`);
    cmds.push({ text: l, kind, args: kind === "java" ? words.slice(2) : [], out: [] });
  }
  return cmds;
};
const replay = (P: Program, cmds: Cmd[], upTo = cmds.length) => {
  const cwd = fresh();
  const got: string[][] = [];
  for (const c of cmds.slice(0, upTo)) {
    if (c.kind === "javac") { got.push(P.compileError ? [`error at: ${P.compileError.at}`, P.compileError.msg] : []); continue; }
    const r = P.run(cwd, c.args);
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
  const r = spawnSync("java", ["-cp", tracerDir, "Tracer", "Main", "main", "-cp", P.b.dir, "Main", ...c.args], { cwd, encoding: "utf8", maxBuffer: 1 << 26, timeout: 120000 });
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
/** Task 1's step-through: each step's rows compiled on their own, after the first step's rows (the declarations). */
function fitEach(name: string, T: ProgramTrace) {
  const m = new RegExp(`data-run="${name}"(?: data-with="([\\w ]+)")?>([\\s\\S]*?)</pre>`).exec(html)!;
  const cls = (m[1] ? m[1].split(" ") : []).map(classes).join("\n\n");
  const body = ent(m[2]).split("\n");
  const first = PROGS[name].P.display.length - body.length + 1; // the display row of main's first line
  // the first step reads the declarations; each later step is one line after them
  const decls = W.lineList(T.steps[0].line).filter((r) => r >= first).map((r) => body[r - first]);
  ok("narration", !T.steps[0].err && decls.length > 0, `${name}: the first step is the declarations`);
  for (const s of T.steps.slice(1)) {
    const rows = W.lineList(s.line).filter((r) => r >= first);
    if (!rows.length) continue;
    const r = refusal(cls, [...decls, ...rows.map((x) => body[x - first])].join("\n"));
    const want = r ? [`error at: ${r.at}`, r.msg] : undefined;
    ok("narration", JSON.stringify(s.err) === JSON.stringify(want), `${name}, rows ${s.line}: the step says ${JSON.stringify(s.err)}; javac: ${JSON.stringify(want)}`);
    facts++;
  }
}
{
  const placed = [...html.matchAll(/<div class="code-step" data-program="(\w+)">/g)].map((m) => m[1]);
  ok("narration", JSON.stringify([...placed].sort()) === JSON.stringify(Object.keys(W.PROGRAMS).sort()), `every step-through is on a page once: ${placed}`);
  for (const name of placed) {
    const T = W.PROGRAMS[name];
    ok("narration", name in PROGS, `${name}: a program on its page`);
    for (const s of T.steps) for (const l of s.line ? W.lineList(s.line) : []) ok("narration", (PROGS[name].P.display[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names a blank row ${l}`);
    if (T.javac === "each") fitEach(name, T);
    else if (T.javac) fitJavac(name, T);
    else { ok("narration", PROGS[name].P.b.ok, `${name} compiles`); fitRun(name, T); }
  }
  console.log(`narration: ${placed.length} step-throughs, ${facts} stated values, frames and errors matched to real runs`);
}

/* ---------------------------------------------------------------- 4. Lecture 19's exchanges, Section 7's app */
{
  const notes = mat("text/lecture22-notes.txt");
  for (const [sname, S] of Object.entries(W.EXCHANGES)) {
    for (const s of S.steps) {
      // the lecture's curl line for this request, and what it printed
      const want = [`curl`, ...(s.login ? [`-H 'Tailscale-User-Login: ${s.login}'`] : []), ...(s.method === "DELETE" ? ["-X DELETE"] : []), ...(s.body ? [`-d '${s.body}'`] : []), `http://localhost:9331${s.path}`].join(" ");
      // every time the lecture runs it, and the line it printed (the lecture runs some against two programs)
      const replies = [...notes.matchAll(new RegExp(`^\\$ ${want.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\n(.*)$`, "gm"))].map((m) => m[1]);
      ok("exchange", replies.length, `${sname}: the lecture runs ${want}`);
      ok("exchange", replies.includes(s.reply), `${sname} ${s.method} ${s.path}: the page says ${s.reply}; the lecture printed ${JSON.stringify(replies)}`);
      const status = /out of date/.test(s.reply) ? "410 Gone" : /^not found$/.test(s.reply) ? "404 Not Found" : "200 OK";
      ok("exchange", s.status === status, `${sname} ${s.method} ${s.path}: status ${s.status}, the lecture's ${status}`);
    }
  }
  console.log(`exchange: ${counts.exchange || 0} checks against the lecture's runs`);
}
/* ---------------------------------------------------------------- 5. answer keys */
{
  const runs = (name: string, edit: (body: string) => string) => {
    const m = new RegExp(`data-run="${name}"(?: data-with="([\\w ]+)")?>([\\s\\S]*?)</pre>`).exec(html)!;
    return made((m[1] ? m[1].split(" ") : []).map(classes).join("\n\n"), edit(ent(m[2])));
  };

  // Lecture 22. Programs: each item's own code, compiled and run. Reasoning items, from the notes' own words: the
  // exercises (1 the gap, 2 stronger or not, 3 a version's leftover tab, 4 the migration's order, 5 semver), the
  // requirement, migration's decision, rollback, and versions from the first release.
  const notes = mat("text/lecture22-notes.txt");
  const says = (t: string) => ok("keys", notes.replace(/\s+/g, " ").includes(t), `the notes say: ${t}`);
  const ord = PROGS.order.cmds[0].out;
  ok("keys", ord.slice(1, 3).join() === "  ada: hello,  bob: hi ada" && ord.slice(4).join() === "  bob: hi ada,  ada: hello", "the two versions answer the same messages, in opposite orders");
  says("The old page relied on the order, and no line of v1's manual promised it.");
  keyIs("cse331-w9-l22-qc-guess-order", "breaks");
  says("The browser fetched v1's app.js once, when the tab loaded. From then on, the server cannot change the page in that tab.");
  keyIs("cse331-w9-l22-qc-oldtab", "old");
  says("Lecture 18's promise is not broken.");
  keyIs("cse331-w9-l22-qc-gap", "no");
  says("(b) is not stronger. v1 accepted an empty message, so the new precondition is stronger.");
  keyIs("cse331-w9-l22-qc-empty", "no");
  says("An upgrade is safe for a client that relies only on the old specification if the new version's specification is stronger than that client's requirement.");
  keyIs("cse331-w9-l22-qc-requirement", "yes");
  const lf = made(classes("LoginFirst"), 'System.out.println(Server.handle("/api/messages", null));\nSystem.out.println(Server.handle("/api/messages", "ada"));');
  ok("keys", lf.out[1] === "200 the shared book", `with a login, the old request still gets the shared book: ${lf.out[1]}`);
  says("With the check first, a request with no login would get 401 where v1 sent the messages.");
  keyIs("cse331-w9-l22-qc-loginfirst", lf.out[0]?.startsWith("401") ? "no" : lf.out[0]);
  says("Every version that served a page leaves clients, however briefly it ran.");
  keyIs("cse331-w9-l22-qc-midversion", "keep");
  says("A precondition no stronger. The new reader must accept every file that v1's save could have left.");
  keyIs("cse331-w9-l22-qc-reader", "every");
  says("That breaks v2's promise that a signature is the login of the user who posted, since anyone could have typed ada.");
  keyIs("cse331-w9-l22-qc-whosebook", "v2");
  says("So any other path under /api/ comes from a page loaded from an older version.");
  keyIs("cse331-w9-l22-qc-unversioned", "old");
  says("So the code that shows the server's error, like the version, has to be in a page from its first release.");
  says("So a file's version, like a request's, has to be there from the first release.");
  keyIs("cse331-w9-l22-qc-firstrelease", "own");
  says("Not saved. No server is running to receive it.");
  says("So fetch throws on line 30, and post stops there.");
  keyIs("cse331-w9-l22-p-gap.first", "fetch");
  says("Once new/ is up, a 404. new/ does not answer /api/messages, so it sends not found, and line 34 throws on that text.");
  keyIs("cse331-w9-l22-p-gap.second", "json");
  says("Bob has to reload.");
  keyIs("cse331-w9-l22-p-gap.fix", "reload");
  says("(a) is stronger.");
  for (const [p, v] of [["count", "yes"], ["login", "no"], ["open", "no"]]) keyIs(`cse331-w9-l22-p-stronger.${p}`, v);
  const ts = made(classes("Watcher"), `${mainOf("Watcher")}\nSystem.out.println(Watcher.adaHello(v1));\nSystem.out.println(Watcher.adaHello(v2));`);
  ok("keys", ts.out[0] === "true", `the script works on version 1's answer: ${ts.out[0]}`);
  says("(c) is the same specification");
  keyIs("cse331-w9-l22-p-timestamp.same", "yes");
  keyIs("cse331-w9-l22-p-timestamp.v2", ts.out[1]);
  says("Yet a client that expects exactly \"ada: hello\" breaks: Hyrum's Law.");
  keyIs("cse331-w9-l22-p-timestamp.why", "form");
  says("Expand. Add the new promises, and keep the old ones that some client's requirement includes.");
  keyIs("cse331-w9-l22-p-rename.a", "stronger");
  says("So its specification is not stronger than the finished program's.");
  keyIs("cse331-w9-l22-p-rename.c", "not");
  says("The date is a decision about which clients we are willing to break. It adds no knowledge: a tab never reloaded still breaks after it.");
  keyIs("cse331-w9-l22-p-rename.breaks", "old");
  const rb = made(classes("Rollback"), `${mainOf("Rollback")}\nSystem.out.println(v2File);\nSystem.out.println(bookTxt);`);
  keyIs("cse331-w9-l22-p-rollback.v2", rb.out[0] === "[ada: hello, bob: hi ada]" ? "both" : rb.out[0]);
  keyIs("cse331-w9-l22-p-rollback.back", rb.out[1] === "[]" ? "none" : rb.out[1]);
  says("So keep the old form readable until nobody wants a rollback.");
  keyIs("cse331-w9-l22-p-rollback.fix", "keep");
  says("MINOR, to 1.5.0: stronger.");
  says("MAJOR, to 2.0.0: not stronger.");
  says("PATCH, to 1.4.3: the same specification.");
  for (const [p, v] of [["add", "minor"], ["remove", "major"], ["fix", "patch"], ["newest", "major"]]) keyIs(`cse331-w9-l22-p-semver.${p}`, v);
  // the migration loses an answered post only when one lands between its read and v1's stop: the lesson's run, and
  // the same run with cy's post left out
  const lost = (out: string[]) => out.find((l) => l.startsWith("book.txt: "))!.slice(10) !== out.find((l) => l.startsWith("v2 reads: "))!.slice(10);
  const quiet = runs("migrate", (b) => b.split("\n").filter((l) => !l.includes('"cy: hi"')).join("\n"));
  keyIs("cse331-w9-l22-trap-migrate.p", lost(PROGS.migrate.cmds[0].out) && !lost(quiet.out) ? "sometimes" : "?");
  for (const [t, v] of [["stronger", "sometimes"], ["log", "never"], ["pages", "sometimes"], ["patch", "sometimes"]]) keyIs(`cse331-w9-l22-trap-${t}.p`, v);

  // Section 8: one line at a time after its declarations
  const compiles = (cls: string, decls: string, line: string) => refusal(cls, `${decls}\n${line}`) === null;
  // a pre[data-fill] on the page: made-up classes with a ___ for a type, filled with each choice
  const fillOf = (name: string) => ent(new RegExp(`<pre class="code" data-not-lecture data-fill="${name}">([\\s\\S]*?)</pre>`).exec(html)![1]);
  // a quick check's options, id -> the code in its label; a problem part's data-options, id -> the code in its label
  const checkCode = (id: string) => Object.fromEntries([...new RegExp(`data-id="${id}"[\\s\\S]*?<p class="feedback"`).exec(html)![0].matchAll(/data-option="(\w+)"><input[^>]*> <code>([\s\S]*?)<\/code><\/label>/g)].map((m) => [m[1], ent(m[2])]));
  const partCode = (id: string, part: string) => Object.fromEntries(ent(new RegExp(`data-id="${id}"[\\s\\S]*?data-part="${part}" data-options="([^"]*)"`).exec(html)![1]).split("|").map((o) => [o.slice(0, o.indexOf(":")), o.slice(o.indexOf(":") + 1).replace(/<\/?code>/g, "")]));
  const labelled = (id: string, part: string, label: string) => ok("keys", new RegExp(`data-id="${id}"[\\s\\S]*?data-part="${part}" data-label="${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(html), `${id}.${part} asks: ${label}`);
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // #s8-bounds' word cards, each line after the one before it
  for (const [decl, line, yes] of [
    ["List<? extends Number> ns = new ArrayList<Integer>();", "Number n = ns.get(0);", true],
    ["List<? super Integer> xs = new ArrayList<Number>();", "xs.add(5);", true],
    ["", "List<?> a = new ArrayList<Integer>();", true],
    ["", "List<Object> b = new ArrayList<Integer>();", false],
  ] as [string, string, boolean][]) ok("keys", compiles("", decl, line) === yes, `#s8-bounds card: ${decl} ${line} ${yes ? "compiles" : "is refused"}`);
  const games = classes("Games");
  const gdecls = ent(/data-run="games"[^>]*>([\s\S]*?)<\/pre>/.exec(html)![1]).split("\n\n")[0];
  keyIs("cse331-w9-s8-qc-guess", yn(compiles(games, gdecls, "GoFish g = goFishGames.get(0);")));
  const assign = Object.entries({ gofish: "GoFish", game: "Game", video: "VideoGame" }).filter(([, t]) => compiles(games, gdecls, `cardGames = new ArrayList<${t}>();`)).map(([k]) => k);
  keyIs("cse331-w9-s8-qc-assign", assign.join("|"));
  const shelf = fillOf("addgofish");
  ok("keys", shelf.startsWith(games), "addGoFish's check shows Task 1's four classes");
  const param = Object.entries(checkCode("cse331-w9-s8-qc-param")).filter(([, t]) => made(shelf.replace("___", t), ["GoFish", "CardGame", "Game"].map((g) => `Shelf.addGoFish(new ArrayList<${g}>());`).join("\n")).ok).map(([k]) => k);
  keyIs("cse331-w9-s8-qc-param", param.join("|"));
  const twoT = made("class F {\n    static <T1, T2> void foo(List<T1> a, List<T2> b) { }\n    static void bar(List<?> a, List<?> b) { }\n}", "F.foo(List.of(1), List.of(\"a\"));\nF.bar(List.of(1), List.of(\"a\"));");
  keyIs("cse331-w9-s8-qc-tt", yn(twoT.ok));
  const first = Object.entries(checkCode("cse331-w9-s8-qc-first")).filter(([, d]) => made(`class F {\n    ${d} {\n        return xs.get(0);\n    }\n}`, 'List<String> words = List.of("a");\nString s = F.first(words);').ok).map(([k]) => k);
  ok("keys", Object.keys(checkCode("cse331-w9-s8-qc-first")).length === 3, "qc-first has three declarations");
  keyIs("cse331-w9-s8-qc-first", first.join("|"));

  // #s8-max: the cards, the two interfaces, the set's runs
  const cards = made("", 'System.out.println(Integer.signum("apple".compareTo("pear")));\nSystem.out.println("pear".compareTo("pear"));\nSystem.out.println(List.of("pear").contains("pear"));').out;
  ok("keys", cards.join() === "-1,0,true", `#s8-max cards: negative, 0, true; the run printed ${cards}`);
  const sigs = (s: string) => s.split("\n").map((l) => l.trim()).filter((l) => /^[\w<>]+ \w+\(.*\);$/.test(l));
  ok("java", made(classes("IntSet"), "").ok && made(classes("GenericSet"), "").ok, "MutableIntSet and MutableSet compile");
  ok("keys", JSON.stringify(sigs(classes("GenericSet"))) === JSON.stringify(sigs(classes("IntSet")).map((l) => l.replace("(int n)", "(T n)").replace(/^int max/, "T max"))), `MutableSet is MutableIntSet with each element int a T: ${sigs(classes("GenericSet"))}`);
  const listSet = classes("ListSet");
  const order = made(listSet, 'ListSet<String> s = new ListSet<String>();\ns.add("apple");\ns.add("Banana");\nSystem.out.println(s.max());').out[0];
  keyIs("cse331-w9-s8-qc-order", order === "apple" ? "spec" : order);
  keyIs("cse331-w9-s8-qc-point", yn(made(`${listSet}\n\n${classes("PointXY")}`, "ListSet<Point> ps = new ListSet<Point>();").ok));
  ok("keys", !made(listSet, "ListSet<Object> things = new ListSet<Object>();").ok, "a ListSet<Object> doesn't compile");
  const unbound = refusal(listSet.replace("class ListSet<T extends Comparable<T>> {", "class ListSet<T> {"), "");
  ok("keys", unbound?.msg === "cannot find symbol" && unbound.at.includes("x.compareTo(best)"), `without the bound, max doesn't compile: ${JSON.stringify(unbound)}`);

  // the practice page
  const zoo = classes("Zoo"), zd = mainOf("Zoo");
  const zl: Record<string, string> = { a: "dog = dogs.get(0);", b: "dogs.add(puppy);", c: "homes.add(puppy);", d: "dog = homes.get(0);", e: "homes = new ArrayList<Animal>();" };
  for (const [p, l] of Object.entries(zl)) {
    labelled("cse331-w9-s8-p-zoo", p, `<code>${esc(l)}</code>`);
    keyIs(`cse331-w9-s8-p-zoo.${p}`, yn(compiles(zoo, zd, l)));
  }
  const kennel = fillOf("kennel");
  const callers = "Kennel.callAll(new ArrayList<Dog>());\nKennel.callAll(new ArrayList<Puppy>());";
  const kt = Object.entries(partCode("cse331-w9-s8-p-kennel", "type")).filter(([, t]) => made(kennel.replace("___", t), callers).ok);
  keyIs("cse331-w9-s8-p-kennel.type", kt.map(([k]) => k).join("|"));
  const loop = "        for (Dog d : dogs) {";
  ok("keys", kennel.includes(loop) && kt.length === 1, "callAll's loop, and one type that fits");
  keyIs("cse331-w9-s8-p-kennel.add", yn(kt.length === 1 && made(kennel.replace("___", kt[0][1]).replace(loop, `        dogs.add(new Puppy());\n${loop}`), callers).ok));
  const sums = classes("Sums");
  const ex = compiles(sums, mainOf("Sums"), "Sums.exact(ints);"), wi = compiles(sums, mainOf("Sums"), "Sums.wide(ints);");
  keyIs("cse331-w9-s8-p-sum.exact", yn(ex));
  keyIs("cse331-w9-s8-p-sum.wide", yn(wi));
  ok("keys", compiles(sums, "List<Number> nums = List.of(1, 2.5);", "Sums.wide(nums);") && compiles(sums, "List<Number> nums = List.of(1, 2.5);", "Sums.exact(nums);"), "both accept a List<Number>: wide accepts every call exact does");
  keyIs("cse331-w9-s8-p-sum.which", !ex && wi ? "wide" : "?");
  const copies = classes("Copies"), cm = mainOf("Copies");
  for (const p of ["tight", "loose"]) labelled("cse331-w9-s8-p-addall", p, `Does <code>Copy.${p}(ints, nums)</code> compile?`);
  const tight = compiles(copies, cm, "Copy.tight(ints, nums);"), loose = compiles(copies, cm, "Copy.loose(ints, nums);");
  keyIs("cse331-w9-s8-p-addall.tight", yn(tight));
  keyIs("cse331-w9-s8-p-addall.loose", yn(loose));
  ok("keys", ["ints, ints", "nums, nums"].every((a) => compiles(copies, cm, `Copy.tight(${a});`) && compiles(copies, cm, `Copy.loose(${a});`)), "loose accepts the calls tight does");
  const copied = made(copies, "List<Integer> ints = new ArrayList<Integer>(List.of(1, 2));\nList<Number> nums = new ArrayList<Number>();\nCopy.loose(ints, nums);\nSystem.out.println(nums);").out[0];
  ok("keys", copied === "[1, 2]", `loose copies: ${copied}`);
  keyIs("cse331-w9-s8-p-addall.which", !tight && loose ? "loose" : "?");
  const pick = classes("Pick");
  const head = "static <T extends Comparable<T>> T bigger(T a, T b) {", wildHead = "static Comparable<?> bigger(Comparable<?> a, Comparable<?> b) {";
  ok("keys", pick.includes(head), "Pick's header");
  labelled("cse331-w9-s8-p-bound", "ints", "Does <code>Pick.bigger(12, 9)</code> compile?");
  labelled("cse331-w9-s8-p-bound", "mixed", "Does <code>Pick.bigger(12, &quot;pear&quot;)</code> compile?");
  labelled("cse331-w9-s8-p-bound", "nobound", "With <code>&lt;T&gt;</code> in place of <code>&lt;T extends Comparable&lt;T&gt;&gt;</code>, does Pick compile?");
  labelled("cse331-w9-s8-p-bound", "wild", `With no T at all, <code>${esc(wildHead.slice(0, -2))}</code>, does Pick compile?`);
  keyIs("cse331-w9-s8-p-bound.ints", yn(compiles(pick, "", "Pick.bigger(12, 9);")));
  keyIs("cse331-w9-s8-p-bound.mixed", yn(compiles(pick, "", 'Pick.bigger(12, "pear");')));
  const nob = refusal(pick.replace("<T extends Comparable<T>>", "<T>"), "");
  ok("keys", nob?.msg === "cannot find symbol" && nob.at.includes("compareTo"), `without the bound: ${JSON.stringify(nob)}`);
  keyIs("cse331-w9-s8-p-bound.nobound", yn(!nob));
  const wild = refusal(pick.replace(head, wildHead), "");
  ok("keys", wild?.at.includes("compareTo"), `with Comparable<?> parameters: ${JSON.stringify(wild)}`);
  keyIs("cse331-w9-s8-p-bound.wild", yn(!wild));
  for (const [p, v] of [["push", "yes"], ["pop", "yes"], ["size", "no"], ["depth", "no"], ["peek", "yes"]]) keyIs(`cse331-w9-s8-p-stack.${p}`, v);
  // reasoning: which copied comments stay true for any T (the section's Task 3d)
  for (const [p, v] of [["what", "no"], ["size", "yes"], ["requires", "yes"], ["largest", "no"]]) keyIs(`cse331-w9-s8-p-spec.${p}`, v);
  keyIs("cse331-w9-s8-trap-add.p", compiles("", "List<? extends Number> xs = new ArrayList<Integer>();", "xs.add(Integer.valueOf(1));") ? "?" : "never");
  keyIs("cse331-w9-s8-trap-get.p", compiles("", "List<? super Integer> xs = new ArrayList<Integer>();", "Integer i = xs.get(0);") ? "?" : "never");
  const fg = "class F {\n    static void f(List<?> a, List<?> b) { }\n    static <T> void tf(List<T> a, List<T> b) { }\n    static void g(List<?> a) { }\n    static <T> void tg(List<T> a) { }\n}";
  const sn = 'List<String> s = List.of("a");\nList<Integer> n = List.of(1);';
  const two = compiles(fg, sn, "F.f(s, n);") && !compiles(fg, sn, "F.tf(s, n);"), one = ["s", "n"].every((x) => compiles(fg, sn, `F.g(${x});`) && compiles(fg, sn, `F.tg(${x});`));
  keyIs("cse331-w9-s8-trap-t.p", two && one ? "sometimes" : "?");
  keyIs("cse331-w9-s8-trap-bound.p", "always");

  // Section 8's table: every cell compiled, a call of that declaration with those two arguments
  const finds = classes("Finds");
  const table = /<table class="plain mini accept" data-accept>([\s\S]*?)<\/table>/.exec(pageOf("s8-compare"))![1];
  const rows = [...table.matchAll(/<tr data-args="(\w+) (\w+)">([\s\S]*?)<\/tr>/g)];
  ok("accept", rows.length >= 6, "the table has its rows");
  const accepted: Record<string, Set<string>> = { a: new Set(), b: new Set(), c: new Set(), d: new Set() };
  for (const [, x, y, cells] of rows) {
    const shown = [...cells.matchAll(/<td class="(y|n)">/g)].map((c) => c[1]);
    ok("accept", cells.startsWith(`<td><code>${x}</code>, <code>${y}</code></td>`), `the row for ${x}, ${y} shows those element types`);
    ["a", "b", "c", "d"].forEach((f, i) => {
      const yes = compiles(finds, `Collection<${x}> sub = null;\nCollection<${y}> list = null;`, `Finds.${f}(sub, list);`);
      if (yes) accepted[f].add(`${x} ${y}`);
      ok("accept", shown[i] === (yes ? "y" : "n"), `${x}, ${y} with ${f}: the table says ${shown[i]}, javac ${yes ? "accepts" : "refuses"}`);
    });
  }
  const sub = (p: Set<string>, q: Set<string>) => [...p].every((k) => q.has(k)) && p.size < q.size;
  ok("accept", sub(accepted.b, accepted.c) && sub(accepted.c, accepted.d) && sub(accepted.d, accepted.a), "the calls accepted grow B, C, D, A: the order the steps give");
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
