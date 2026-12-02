// Ground truth for CSE 331 week 8 (site/cse331/w08/). Runs every program for real.
//   1. The code pages (#l19-code, #l20-code, #l21-code) are the lectures' listings, line for line, at their line
//      numbers (Lecture 20's from its slides' text, the others from the notes).
//   2. Every program on the pages (pre[data-run] with the classes its data-with names) compiled, and every terminal
//      (pre.wp-term[data-out]) replayed command by command: each output and each compiler error. Every task's and
//      check's made-up classes compile.
//   3. Every Java step-through (sim.ts PROGRAMS) traced under the debugger (checks/cse331/w07/java/Tracer.java): the
//      rows of each step, the call stack, every value it states, every line it prints, every exception in flight. A
//      javac step-through reads rows in order and stops on the row javac refuses.
//   4. Lecture 19's exchanges against the lecture's own curl runs. Section 7's app (the course's scaffold and solution)
//      run in Chrome at each stage of the bug hunt: the request, its status and response, the console, the page's
//      message; and the page script's step-through against the same run.
//   5. Every answer key recomputed from runs of the code each item shows, where a run can decide it.
//   6. Every key grades as correct and every listed wrong answer shows its own feedback; every item has a key and every
//      key an item. No page points at the slides, and the lesson pages show whole programs (no "..." rows).
// Usage: bun checks/cse331/w08/verify.ts                 (java 21; uses javac, else `java -m jdk.compiler`)
//        bun checks/cse331/w08/verify.ts --dump <program>  prints the traced run, row by row, to write its steps
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { W8Sim as W } from "../../../site/cse331/w08/sim.ts";
import type { ProgramStep, ProgramTrace } from "../../../site/cse331/w08/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w08/keys.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";
import { FIXES, launch, matchesSolution, run, serve, type Seen } from "./app.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const html = readFileSync(join(root, "site/cse331/w08/index.html"), "utf8");
const mat = (f: string) => readFileSync(join(root, "materials/cse331/w08", f), "utf8");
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
const work = mkdtempSync(join(tmpdir(), "cse331-w8-"));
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
const L19 = "text/lecture19-notes.txt", L21 = "text/lecture21-notes.txt";
const LISTINGS: [string, string, string, number][] = [
  ["l19-code", "l19-field", L19, 450], ["l19-code", "l19-manual", L19, 475], ["l19-code", "l19-handle", L19, 507],
  ["l19-code", "l19-messages", L19, 525], ["l19-code", "l19-delete", L19, 1208], ["l19-code", "l19-user", L19, 1394],
  ["l19-code", "l19-books", L19, 2005], ["l19-code", "l19-book", L19, 1795], ["l19-code", "l19-appjs", L19, 550],
  ["l19-code", "l19-show", L19, 931],
  ["l20-code", "l20-user", L19, 1394], ["l20-code", "l20-helpqueues", L21, 522], ["l20-code", "l20-officequeue", L21, 1059],
  ["l20-code", "l20-sharing", L21, 104],
  ...([[220, "positional"], [245, "possigning"], [299, "msgctor"], [317, "builder"], [341, "build"], [383, "signing"], [499, "join"], [593, "dequequeue"], [692, "twice"], [815, "loggingqueue"], [870, "wrapped"], [1021, "logginglistqueue"], [1138, "joinall"], [1155, "logjoinall"], [1223, "book"], [1239, "savedbook"], [1262, "books"], [1287, "startup"], [1354, "lazybook"]] as [number, string][]).map(([L, f]): [string, string, string, number] => ["l21-code", `l21-${f}`, L21, L]),
];
if (!DUMP) {
  for (const [page, file, src, L] of LISTINGS) sameListing(page, file, notesListing(notesOf(src), L));
  // Lecture 20's fragments shown only in lecture: each row is a numbered line of the lecture's slide text, spaces aside
  // (the PDF's text spaces the code oddly)
  const slideRows = notesOf("text/lecture20-slides-pdf.txt").flatMap((l) => { const m = /^\s*(\d+)\s(.*)$/.exec(l); return m ? [`${m[1]}|${m[2].replace(/\s+/g, "")}`] : []; });
  for (const f of ["l20-helpqueue", "l20-fastqueue", "l20-officehours", "l20-queuetest", "l20-specktest", "l20-session"]) {
    const rows = pageListing("l20-code", f);
    ok("listings", rows.length > 2 && rows.every((r) => slideRows.includes(`${r.n}|${r.text.replace(/\s+/g, "")}`)), `#l20-code ${f}: every row is a numbered line the lecture showed: ${JSON.stringify(rows.find((r) => !slideRows.includes(`${r.n}|${r.text.replace(/\s+/g, "")}`)))}`);
  }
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
    const back = (s: ProgramStep) => e > 0 && !!s.stack && JSON.stringify(s.stack) === JSON.stringify(E[e - 1].frames.slice(1)) && W.lineList(s.line).join() === s.stack[0].replace(/^.* at /, "");
    if (i === steps.length) res = e === N;
    else if (back(steps[i].s)) {
      const bad = (steps[i].s.state || []).filter(([lab, v]) => render(resolve(E[Math.min(e, N - 1)], lab)) !== v).map(([lab, v]) => `${lab} = ${JSON.stringify(v)}`);
      res = !bad.length && fit(i + 1, e);
      if (res) end.set(key, e);
      else if (bad.length && i >= reached - 1) why = bad.join("; ");
    }
    else for (let j = e; j < N && steps[i].lines.has(E[j].row); j++) {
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
    if (T.lang === "js") continue; // Section 7's page script: checked in the browser below
    ok("narration", name in PROGS, `${name}: a program on its page`);
    for (const s of T.steps) for (const l of s.line ? W.lineList(s.line) : []) ok("narration", (PROGS[name].P.display[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names a blank row ${l}`);
    if (T.javac) fitJavac(name, T);
    else { ok("narration", PROGS[name].P.b.ok, `${name} compiles`); fitRun(name, T); }
  }
  console.log(`narration: ${placed.length} step-throughs, ${facts} stated values, frames and errors matched to real runs`);
}

/* ---------------------------------------------------------------- 4. Lecture 19's exchanges, Section 7's app */
{
  const notes = mat("text/lecture19-notes.txt");
  for (const [sname, S] of Object.entries(W.EXCHANGES)) {
    for (const s of S.steps) {
      // the lecture's curl line for this request, and what it printed
      const want = [`curl`, ...(s.login ? [`-H 'Tailscale-User-Login: ${s.login}'`] : []), ...(s.method === "DELETE" ? ["-X DELETE"] : []), ...(s.body ? [`-d '${s.body}'`] : []), `http://localhost:9331${s.path}`].join(" ");
      // every time the lecture runs it, and the line it printed (the lecture runs some against two programs)
      const replies = [...notes.matchAll(new RegExp(`^\\$ ${want.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\n(.*)$`, "gm"))].map((m) => m[1]);
      ok("exchange", replies.length, `${sname}: the lecture runs ${want}`);
      ok("exchange", replies.includes(s.reply), `${sname} ${s.method} ${s.path}: the page says ${s.reply}; the lecture printed ${JSON.stringify(replies)}`);
      const status = /not signed in/.test(s.reply) ? "401 Unauthorized" : /does not own/.test(s.reply) ? "403 Forbidden" : /^not found$/.test(s.reply) ? "404 Not Found" : "200 OK";
      ok("exchange", s.status === status, `${sname} ${s.method} ${s.path}: status ${s.status}, the lecture's ${status}`);
    }
  }
  console.log(`exchange: ${counts.exchange || 0} checks against the lecture's runs`);
}
const browser = await launch();
const S7: Record<string, Seen> = {};
{
  const bugs = mat("section07/code/solutions/bugs.txt");
  ok("s7", matchesSolution(), "the six fixes, in bugs.txt's order, give the course's solution files (its // SOL comments aside)");
  ok("s7", (bugs.match(/^\d\. /gm) || []).length === FIXES.length && W.HUNT.map((s) => s.fixes).join() === "0,1,2,3,4,5,6", "a stage after each of bugs.txt's six bugs");
  const sorted = (t: string) => { try { const o = JSON.parse(t); return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])); } catch { return t; } };
  for (const s of W.HUNT) {
    const seen = await run(browser, s.fixes, s.acts);
    const last = seen.at(-1)!;
    S7[s.id] = last;
    const net = last.net.at(-1) ?? null;
    ok("s7", (net === null) === (s.net === null), `stage ${s.id}: the page shows ${s.net ? "a" : "no"} request; Chrome sent ${JSON.stringify(last.net)}`);
    if (net && s.net) ok("s7", net.method === s.net.method && net.path === s.net.path && net.payload === s.net.payload && net.status === s.net.status && sorted(net.response) === sorted(s.net.response), `stage ${s.id}: ${JSON.stringify(s.net)}; Chrome: ${JSON.stringify(net)}`);
    ok("s7", JSON.stringify(last.console) === JSON.stringify(s.console), `stage ${s.id}: console ${JSON.stringify(s.console)}; Chrome: ${JSON.stringify(last.console)}`);
    ok("s7", last.message === s.message, `stage ${s.id}: message ${JSON.stringify(s.message)}; Chrome: ${JSON.stringify(last.message)}`);
  }
  // the page script's step-through: index.js's own lines, and the values of the first stage's run
  const js = readFileSync(join(root, "materials/cse331/w08/section07/code/scaffold/static/index.js"), "utf8").split("\n");
  const shown = [...pageOf("s7-add").matchAll(/<div class="ln"><span class="no">(\d+)<\/span><span class="src">([^\n]*?)<\/span><\/div>/g)].map((r) => [Number(r[1]), ent(r[2]) === " " ? "" : ent(r[2])] as const);
  ok("s7", shown.length > 20 && shown.every(([n, t]) => js[n - 1] === t), "#s7-add's listing is index.js, line for line at its numbers");
  const T = W.PROGRAMS.doadd, first = S7.path, req = first.net[0];
  const at = (n: number) => js[n - 1];
  const val = (name: string) => T.steps.flatMap((s) => s.state || []).find(([k]) => k === name)?.[1];
  ok("s7", val("num") === '"7"' && W.HUNT[0].acts.includes("add 7"), "doadd: num is what was typed, \"7\"");
  ok("s7", val("the request") === `${req.method} ${req.path}, ${req.payload}` && val("its status") === `${req.status} Not Found` && val("its response") === req.response, `doadd: the request as Chrome sent it: ${JSON.stringify(req)}`);
  const threw = T.steps.find((s) => s.threw)!;
  ok("s7", first.message === `Could not reach server: ${threw.threw}` && val("the page's message") === first.message, `doadd: the exception and the page's message are Chrome's: ${first.message}`);
  ok("s7", JSON.stringify(T.steps.flatMap((s) => s.err || [])) === JSON.stringify(first.console), "doadd: the red console line is Chrome's");
  const lineOf = (s: ProgramStep) => Math.max(...W.lineList(s.line));
  ok("s7", at(lineOf(T.steps[2])) .includes("});") && W.lineList(T.steps[2].line).some((n) => at(n).includes("fetch('/api/addNumber'")) && at(lineOf(threw)).includes("resp.json()") && at(lineOf(T.steps[4])).includes("Could not reach server") && W.lineList(T.steps[4].line).includes(13), "doadd: the steps light the fetch, the json() that throws, and the catch that calls showMessage");
  console.log(`s7: ${counts.s7 || 0} checks against the app run in Chrome`);
}

/* ---------------------------------------------------------------- 5. answer keys */
{
  // Lecture 19. Reasoning items, from the notes: the page's check only draws buttons (bob deleted with curl against
  // nocheck); a representation change stays inside Book, a spec change reaches its clients; Serve strips a client's
  // header and adds the sender's login; the finished program refuses bob's console delete with a 403; the notes'
  // first exercise (several owners); anything the client sets can be faked.
  const runs = (name: string, edit: (body: string) => string) => {
    const m = new RegExp(`data-run="${name}"(?: data-with="([\\w ]+)")?>([\\s\\S]*?)</pre>`).exec(html)!;
    return made((m[1] ? m[1].split(" ") : []).map(classes).join("\n\n"), edit(ent(m[2])));
  };
  keyIs("cse331-w8-l19-qc-guess", "yes");
  keyIs("cse331-w8-l19-qc-newest", "yes");
  keyIs("cse331-w8-l19-qc-why-optional", "forced");
  keyIs("cse331-w8-l19-qc-query", "yes");
  keyIs("cse331-w8-l19-qc-where", "later");
  {
    const notes = mat("text/lecture19-notes.txt");
    ok("keys", notes.includes("Serve removes the header from the request before\npassing the request on") && notes.includes("But his click on the first one\ngets a 403"), "the notes: Serve strips a client's copy of the header; bob's console delete gets a 403 from the finished program");
    // qc-order: storing newest first and reversing in messages() hands callers the same list as before
    const stored = (cls: string) => made(cls, 'Book b = new Book("ada");\nb.add("ada", "one");\nb.add("bob", "two");\nb.add("cy", "three");\nSystem.out.println(b.messages());').out[0];
    const newestFirst = classes("Book").replace("messages.add(signer + \": \" + message);", "messages.add(0, signer + \": \" + message);").replace("return new ArrayList<String>(messages);", "List<String> copy = new ArrayList<String>(messages);\n        Collections.reverse(copy);\n        return copy;");
    ok("keys", newestFirst !== classes("Book"), "qc-order: the newest-first Book differs from the page's");
    keyIs("cse331-w8-l19-qc-order", stored(classes("Book")) === stored(newestFirst) ? "none" : "page");
    const cy = runs("books", (b) => b.replace('System.out.println(books.bookOf("cy").isEmpty());', 'System.out.println(books.bookOf("cy").get().messages());'));
    keyIs("cse331-w8-l19-qc-cyget", cy.threw === "NoSuchElementException" ? "throws" : JSON.stringify(cy.out));
    keyIs("cse331-w8-l19-qc-spoof", "zach");
    keyIs("cse331-w8-l19-qc-console", "refused");
    const leak = made(`${classes("NotOwnerException")}\n${classes("OwnedBook").replace("return new ArrayList<String>(messages);", "return messages;")}`, 'Book book = new Book("ada");\nbook.add("ada", "hello");\nbook.messages().remove(0);\nSystem.out.println(book.messages());');
    ok("keys", classes("OwnedBook").includes("return new ArrayList<String>(messages);"), "Book's messages() returns a copy");
    keyIs("cse331-w8-l19-qc-copy", yn(leak.out[0] === "[]"));
    const cyDel = runs("swap", (b) => b.replace('"bob"', '"cy"'));
    keyIs("cse331-w8-l19-qc-ownerowner", yn(cyDel.out[0].startsWith("403")));
    const twoObjs = made("class U {\n    final String login;\n    U(String login) {\n        this.login = login;\n    }\n}", 'U owner = new U("ada");\nU asker = new U("ada");\nSystem.out.println(!asker.equals(owner));');
    keyIs("cse331-w8-l19-qc-noequals", yn(twoObjs.out[0] === "true"));
    const ex = W.EXCHANGES.l19.steps;
    ok("keys", ex.some((s) => s.path.includes("cy@example.com") && s.status.startsWith("404")) && ex.some((s) => s.login === "bob@example.com" && s.method === "POST" && s.path.includes("ada@example.com") && s.status.startsWith("200")), "the session shows cy's book missing (404) and bob reaching ada's book (200)");
    keyIs("cse331-w8-l19-qc-readcy", "404");
    keyIs("cse331-w8-l19-qc-readada", "200");
    for (const [p, v] of [["items", "no"], ["field", "yes"], ["path", "yes"], ["add", "no"]]) keyIs(`cse331-w8-l19-p-cart.${p}`, v);
    ok("keys", notes.includes("Any of a book's owners may delete a message from it."), "the notes' first exercise: several owners");
    for (const [p, v] of [["field", "yes"], ["delete", "yes"], ["manual", "yes"], ["from", "no"], ["nologin", "no"], ["raise", "who"]]) keyIs(`cse331-w8-l19-p-owners.${p}`, v);
    for (const [p, v] of [["field", "no"], ["query", "no"], ["script", "no"], ["serve", "yes"], ["cookie", "yes"]]) keyIs(`cse331-w8-l19-p-trust.${p}`, v);
    const nb = (stmt: string) => made(classes("Notebook"), `${mainOf("Notebook")}\n${stmt}\nSystem.out.println(nb.size());`).out.at(-1);
    keyIs("cse331-w8-l19-p-notebook.tear", nb('try {\n    nb.tear("bob", 0);\n} catch (IllegalArgumentException e) {\n}'));
    keyIs("cse331-w8-l19-p-notebook.clear", nb("nb.clear();"));
    keyIs("cse331-w8-l19-p-notebook.which", nb("nb.clear();") === "0" && nb('try {\n    nb.tear("bob", 0);\n} catch (IllegalArgumentException e) {\n}') === "2" ? "clear" : "?");
    const pay = made(classes("Bank"), mainOf("Bank"));
    keyIs("cse331-w8-l19-p-pay.compiles", yn(pay.ok));
    keyIs("cse331-w8-l19-p-pay.prints", pay.out[0] === "bob pays ada 5" ? "ba" : pay.out[0] === "ada pays bob 5" ? "ab" : pay.out[0]);
    const typed = made("class Payer {\n}\n\nclass Payee {\n}\n\nclass Bank {\n    static String pay(Payer from, Payee to, int cents) {\n        return \"paid\";\n    }\n}", "Payer payer = new Payer();\nPayee payee = new Payee();\nSystem.out.println(Bank.pay(payee, payer, 5));");
    keyIs("cse331-w8-l19-p-pay.typed", yn(typed.ok));
    for (const [p, v] of [["read", "200"], ["nologin", "401"], ["cy", "404"], ["bob", "403"], ["index", "404"]]) keyIs(`cse331-w8-l19-p-status.${p}`, v);
    ok("keys", notes.includes("A path that names a\nuser with no book gets 404.") || notes.includes("A path that names a user with no book gets 404."), "the manual: a path that names a user with no book gets 404");
    ok("keys", notes.includes("Without it,\n  both programs answer 404, before either calls delete."), "the notes: a DELETE of a message the book doesn't hold gets 404, before delete");
    for (const [t, v] of [["oneuser", "never"], ["rep", "never"], ["page", "never"]]) keyIs(`cse331-w8-l19-trap-${t}.p`, v);
  }

  // Section 7: the hunt's runs, requests to the fixed server, and page code in Chrome
  {
    const slides = mat("text/section07-slides.txt");
    ok("keys", slides.includes("Server Error (5XX) backend server crashed/threw exception") && mat("section07/code/solutions/bugs.txt").includes("GET: USES QUERY PARAMETER INSTEAD OF BODY"), "the section: 5XX is the server crashing; a GET carries its number in a query");
    keyIs("cse331-w8-s7-qc-guess", FIXES[0].every((f) => f.file.startsWith("static/")) && S7.field.net[0]?.path === "/api/add" ? "js" : "java");
    keyIs("cse331-w8-s7-qc-5xx", "server");
    keyIs("cse331-w8-s7-qc-norow", yn(W.HUNT.filter((s) => s.net === null).some((s) => FIXES[s.fixes].some((f) => !f.file.startsWith("static/")))));
    keyIs("cse331-w8-s7-qc-payload", S7.field.message === "number is required." ? "required" : S7.field.message);
    const page = await browser.newPage();
    keyIs("cse331-w8-s7-qc-shorthand", (await page.evaluate(() => { const count = "3"; return new URLSearchParams({ count }).toString(); })).split("=")[0]);
    const r8 = (await run(browser, 6, ["load", "remove 8"])).at(-1)!;
    keyIs("cse331-w8-s7-qc-remove8", r8.net[0]?.status);
    keyIs("cse331-w8-s7-qc-getquery", "query");
    // requests to the fixed server, sent on their own
    const { port, stop } = await serve(6);
    const send = async (method: string, path: string, body?: string) => (await fetch(`http://localhost:${port}${path}`, { method, ...(body ? { body, headers: { "Content-Type": "application/x-www-form-urlencoded" } } : {}) })).status;
    keyIs("cse331-w8-s7-p-status.path", await send("POST", "/api/adds", "number=7"));
    keyIs("cse331-w8-s7-p-status.field", await send("POST", "/api/add", "n=7"));
    keyIs("cse331-w8-s7-p-status.method", await send("GET", "/api/add"));
    keyIs("cse331-w8-s7-p-status.value", await send("POST", "/api/add", "number=seven"));
    keyIs("cse331-w8-s7-p-status.ok", await send("POST", "/api/contains", "number=7"));
    await stop();
    const body = await page.evaluate(() => { const title = "milk", qty = "2"; return [new URLSearchParams({ title, qty }).toString(), new URLSearchParams({ title, count: qty }).toString()]; });
    keyIs("cse331-w8-s7-p-payload.body", body[0] === "title=milk&qty=2" ? "tq" : body[0]);
    keyIs("cse331-w8-s7-p-payload.count", new URLSearchParams(body[0]).get("count") === null ? "null" : "two");
    keyIs("cse331-w8-s7-p-payload.fix", body[1] === "title=milk&count=2" ? "count" : body[1]);
    // the wiring problem's page, as shown
    const wiring = ent(/data-id="cse331-w8-s7-p-wiring"[\s\S]*?<pre class="code" data-not-lecture>([\s\S]*?)<\/pre>/.exec(html)![1]);
    const errs: string[] = [];
    let sent = 0;
    page.on("pageerror", (e) => errs.push(`Uncaught ${e.name}: ${e.message}`));
    // the page served from a made-up origin, so that fetch('/api/save') would have somewhere to go
    await page.route("http://wiring.test/**", (r) => { if (r.request().url().endsWith("/api/save")) { sent++; return r.fulfill({ status: 200, body: "ok" }); } return r.fulfill({ status: 200, contentType: "text/html", body: wiring }); });
    await page.goto("http://wiring.test/");
    const found = await page.evaluate(() => document.getElementById("savebtn"));
    keyIs("cse331-w8-s7-p-wiring.found", found === null ? "null" : "button");
    keyIs("cse331-w8-s7-p-wiring.console", errs[0] === "Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')" ? "null" : JSON.stringify(errs));
    await page.click("#save-btn");
    await page.waitForTimeout(200);
    keyIs("cse331-w8-s7-p-wiring.row", yn(sent > 0));
    // and with the id fixed, the same click does send one: the check above can see a request
    await page.unroute("http://wiring.test/**");
    await page.route("http://wiring.test/**", (r) => { if (r.request().url().endsWith("/api/save")) { sent++; return r.fulfill({ status: 200, body: "ok" }); } return r.fulfill({ status: 200, contentType: "text/html", body: wiring.replace("'savebtn'", "'save-btn'") }); });
    await page.goto("http://wiring.test/");
    await page.click("#save-btn");
    await page.waitForTimeout(200);
    ok("keys", sent === 1, `with the id fixed, Save sends one request (${sent})`);
    await page.close();
    // the GET with a body, on the section server's own page
    await run(browser, 6, ["load"], async (p) => {
      let finds = 0;
      p.on("request", (q) => { if (q.url().includes("/api/find")) finds++; });
      const name = await p.evaluate(async () => { const id = "4"; try { await fetch("/api/find", { method: "GET", body: new URLSearchParams({ id }) }); return "none"; } catch (err) { return (err as Error).name; } });
      keyIs("cse331-w8-s7-p-getbody.name", name);
      keyIs("cse331-w8-s7-p-getbody.row", yn(finds > 0));
    });
    keyIs("cse331-w8-s7-p-getbody.fix", "query");
    keyIs("cse331-w8-s7-trap-200.p", S7.remove.net[0].status === 200 && JSON.parse(S7.remove.net[0].response).set === "[7]" && S7.done.net[0].status === 200 ? "sometimes" : "?");
    keyIs("cse331-w8-s7-trap-norow.p", W.HUNT.filter((s) => s.net === null).every((s) => FIXES[s.fixes].every((f) => f.file.startsWith("static/"))) ? "always" : "?");
    keyIs("cse331-w8-s7-trap-red.p", S7.path.console.length && S7.path.message.startsWith("Could not reach server") && S7.id.console[0].startsWith("Uncaught TypeError") ? "sometimes" : "?");
    keyIs("cse331-w8-s7-trap-json.p", S7.path.net[0].response === "Not Found" && S7.field.net[0].response.startsWith("{") ? "sometimes" : "?");
  }

  // Lecture 20
  {
    const big = made("", "System.out.println(Integer.valueOf(1000) == Integer.valueOf(1000));\nSystem.out.println(Integer.valueOf(1000).equals(Integer.valueOf(1000)));");
    ok("keys", big.out[0] === "false" && mat("text/lecture21-notes.txt").includes("So for\nInteger.valueOf(1000) == Integer.valueOf(1000), the\ndocumentation allows either answer."), `1000 == 1000 printed ${big.out[0]} here, and the notes say the documentation allows either`);
    keyIs("cse331-w8-l20-qc-guess", "open");
    // an item's own code: the first plain pre.code inside it, as shown
    const snippet = (id: string) => ent(new RegExp(`data-id="${id}"[\\s\\S]*?<pre class="code" data-not-lecture>([\\s\\S]*?)</pre>`).exec(html)![1]);
    const indent = (s: string) => s.split("\n").map((l) => (l ? `    ${l}` : l)).join("\n");
    const count = (src: string, s: string) => src.split(s).length - 1;

    // the quick fix page: one new User, inside from; refused outside User; a maker added inside compiles
    const fromUser = classes("FromUser");
    const outside = refusal(fromUser, 'User u = new User("ada");');
    ok("keys", outside?.msg === "User(String) has private access in User", `outside User, new User doesn't compile: ${outside?.msg}`);
    keyIs("cse331-w8-l20-qc-read", count(fromUser, "new User(") === 1 && /static Optional<User> from[\s\S]*new User\(login\)/.test(fromUser) && outside ? "user" : "?");
    const guest = made(fromUser.replace(/\n}$/, `\n\n${indent(snippet("cse331-w8-l20-qc-inside"))}\n}`), 'System.out.println(User.guest() != null);');
    keyIs("cse331-w8-l20-qc-inside", guest.ok && guest.out[0] === "true" ? "reader" : "javac");

    // static factory methods: the cost card quotes javac; a HelpQueue class swapped in compiles and may break the spec
    const card = ent(/<pre class="code" data-not-lecture data-javac-card>([\s\S]*?)<\/pre>/.exec(pageOf("l20-static"))![1]);
    const [cardSrc, cardErr] = card.split("\n// error: ");
    const cardRefusal = refusal(cardSrc, "");
    ok("keys", cardRefusal?.msg === cardErr, `the cost card quotes javac: ${cardRefusal?.msg}`);
    const back = classes("L20BackQueue");
    const switched = made(back, mainOf("L20BackQueue"));
    const firstCome = back.replace("return list.remove(list.size() - 1);", "return list.remove(0);").replace("return new BackQueue();", "return new ListQueue();").replace("class BackQueue implements", "class ListQueue implements");
    const before = made(firstCome, mainOf("L20BackQueue"));
    ok("keys", firstCome !== back && before.ok && before.out[0] === "ada", `with a first-come ListQueue, the client printed ada: ${before.out}`);
    keyIs("cse331-w8-l20-p-switch.compiles", yn(switched.ok));
    keyIs("cse331-w8-l20-p-switch.prints", switched.out[0]);
    keyIs("cse331-w8-l20-p-switch.check", switched.ok && switched.out[0] !== before.out[0] ? "spec" : "?");
    keyIs("cse331-w8-l20-qc-sure", yn(switched.ok));
    keyIs("cse331-w8-l20-qc-behave", yn(switched.out[0] === before.out[0]));
    keyIs("cse331-w8-l20-trap-clients.p", switched.ok ? "always" : "?");

    // the Factory Method: a static emptyQueue doesn't reach run; one unchanged test runs on both classes
    const staticTest = made("abstract class QueueTest {\n    static List<String> emptyQueue() {\n        return new ArrayList<String>();\n    }\n\n    void run() {\n        List<String> queue = emptyQueue();\n        System.out.println(queue.getClass().getSimpleName());\n    }\n}\n\nclass LinkedListTest extends QueueTest {\n    static List<String> emptyQueue() {\n        return new LinkedList<String>();\n    }\n}", "new LinkedListTest().run();");
    ok("keys", staticTest.ok, `the static version compiles: ${staticTest.err}`);
    keyIs("cse331-w8-l20-qc-static", yn(staticTest.out[0] === "LinkedList"));
    keyIs("cse331-w8-l20-qc-where", JSON.stringify(PROGS.factory.cmds[0].out) === '["ArrayList [ada, bob]","LinkedList [ada, bob]"]' ? "override" : "?");
    const shop = classes("L20Shop");
    const cart = made(shop, 'System.out.println(new CornerShop().checkout("milk"));\nShop s = new BagShop();\nSystem.out.println(s.checkout("milk"));');
    keyIs("cse331-w8-l20-p-cart.corner", cart.out[0]);
    keyIs("cse331-w8-l20-p-cart.bag", cart.out[1]);
    keyIs("cse331-w8-l20-p-cart.compiles", yn(cart.ok));
    const linked = made(`${shop}\n\nclass LinkedShop extends Shop {\n    List<String> newCart() {\n        return new LinkedList<String>();\n    }\n}`, 'System.out.println(new LinkedShop().checkout("milk"));');
    keyIs("cse331-w8-l20-p-cart.third", linked.ok && linked.out[0] === "1" ? "sub" : "?");
    const wrongType = made(`${shop}\n\nclass StringShop extends Shop {\n    List<String> newCart() {\n        return "bag";\n    }\n}`, "");
    keyIs("cse331-w8-l20-trap-override.p", !wrongType.ok && cart.ok ? "sometimes" : "?");

    // the singleton: a second new is refused outside the class; theQueue() is one object; with a queue each, nobody to help
    const officeQ = classes("OfficeQueue");
    keyIs("cse331-w8-l20-qc-second", yn(made(`${officeQ}\n\n${classes("DoorTa").replace("private OfficeQueue queue = OfficeQueue.theQueue();", "private OfficeQueue queue = new OfficeQueue();")}`, "").ok));
    const each = made(`${officeQ.replace("private OfficeQueue() {", "OfficeQueue() {")}\n\n${classes("DoorTa").replaceAll("OfficeQueue.theQueue()", "new OfficeQueue()")}`, "Door door = new Door();\nTa ta = new Ta();\ndoor.arrive(\"ada\");\ndoor.arrive(\"bob\");\nta.help();");
    ok("keys", each.out[0] === "nobody to help", `with a queue each, the Ta prints nobody to help: ${each.out}`);
    const oneQueue = made(officeQ, "System.out.println(OfficeQueue.theQueue() == OfficeQueue.theQueue());");
    const secondNew = refusal(officeQ, "OfficeQueue room2 = new OfficeQueue();");
    keyIs("cse331-w8-l20-qc-rooms", oneQueue.out[0] === "true" && secondNew?.msg === "OfficeQueue() has private access in OfficeQueue" ? "change" : "?");
    const counterSrc = classes("Counter");
    keyIs("cse331-w8-l20-p-counter.b", made(counterSrc, `${mainOf("Counter")}\nSystem.out.println(b.next());`).out[0]);
    const counterNew = refusal(counterSrc, "Counter c = new Counter();");
    keyIs("cse331-w8-l20-p-counter.one", counterNew?.msg === "Counter() has private access in Counter" && count(counterSrc, "new Counter(") === 1 ? "counter" : "?");
    keyIs("cse331-w8-l20-p-counter.fresh", yn(!counterNew));

    // interning: the == and equals card, Sharing.java, same(a, b), a mutable interned Point
    // the card's statements run as written; each "expr  // value: why" row prints expr, which must be value
    const internCard = ent(/<pre class="code" data-not-lecture data-intern-card>([\s\S]*?)<\/pre>/.exec(pageOf("l20-intern"))![1]).split("\n").map((l) => /^(.*?)\s+\/\/ (\w+):/.exec(l) ?? l);
    const cardRun = made("", internCard.map((r) => (typeof r === "string" ? r : `System.out.println(${r[1]});`)).join("\n"));
    const cardSays = internCard.flatMap((r) => (typeof r === "string" ? [] : [r[2]]));
    ok("keys", cardSays.length === 2 && JSON.stringify(cardRun.out) === JSON.stringify(cardSays), `the == and equals card says ${cardSays}; the run printed ${cardRun.out}`);
    const sharing = notesListing(notesOf(L21), 104).slice(3, 7).map((r) => r.text.trim()).join("\n");
    ok("keys", sharing === ent(/data-run="sharing">([\s\S]*?)<\/pre>/.exec(html)![1]), "#l20-intern runs Sharing.java's main, line for line");
    const same = made(`class Same {\n${indent(snippet("cse331-w8-l20-qc-same"))}\n}`, "System.out.println(Same.same(Integer.valueOf(100), Integer.valueOf(100)));\nSystem.out.println(Same.same(Integer.valueOf(1000), Integer.valueOf(1000)));");
    ok("keys", same.out[0] === "true", `the test with 100 passes: ${same.out}`);
    keyIs("cse331-w8-l20-qc-same", yn(same.out[1] === "true"));
    const point = made("class Point {\n    private static Map<String, Point> made = new HashMap<String, Point>();\n    int x, y;\n    private Point(int x, int y) {\n        this.x = x;\n        this.y = y;\n    }\n    static Point of(int x, int y) {\n        return made.computeIfAbsent(x + \",\" + y, k -> new Point(x, y));\n    }\n    void setX(int x) {\n        this.x = x;\n    }\n}", "Point.of(1, 2).setX(9);\nSystem.out.println(Point.of(1, 2).x);");
    keyIs("cse331-w8-l20-qc-mutable", point.out[0] === "9" ? "nine" : "fresh");
    const interns = made("", `${mainOf("Interns")}\nSystem.out.println(a == b);\nSystem.out.println(c == d);\nSystem.out.println(c.equals(d));\nSystem.out.println(s.intern() == t.intern());`);
    ok("keys", JSON.stringify(interns.out) === '["true","false","true","true"]', `this JDK: ${interns.out}`);
    keyIs("cse331-w8-l20-p-intern.small", "yes"); // in -128..127: promised
    keyIs("cse331-w8-l20-p-intern.big", interns.out[1] === "false" ? "no" : "?"); // outside: false here, so not promised true
    keyIs("cse331-w8-l20-p-intern.eq", "yes");
    keyIs("cse331-w8-l20-p-intern.str", "yes");
    keyIs("cse331-w8-l20-trap-intern.p", "always");

    // Token: refused outside; of and twice keep it trimmed; padded, added inside as the label shows, compiles and breaks it
    const token = classes("Token");
    keyIs("cse331-w8-l20-p-token.outside", yn(made(token, 'Token t = new Token(" hi ");').ok));
    const trimmed = made(token, 'System.out.println("[" + Token.of("  a b ").twice().text() + "]");');
    keyIs("cse331-w8-l20-p-token.read", trimmed.out[0] === "[a ba b]" && count(token, "new Token(") === 2 ? "token" : "?");
    const padM = /data-part="padded"[^>]*data-label="[^"]*?<code>(Token padded\(\)[^<]*)<\/code>/.exec(html);
    const padded = made(token.replace(/\n}$/, `\n\n    ${ent(padM![1])}\n}`), 'System.out.println("[" + Token.of("hi").padded().text() + "]");');
    keyIs("cse331-w8-l20-p-token.padded", !padded.ok ? "refused" : padded.out[0].startsWith("[ ") ? "breaks" : "holds");
    keyIs("cse331-w8-l20-trap-private.p", made(token, 'System.out.println(Token.of("x").text());').out[0] === "x" ? "never" : "?");
    keyIs("cse331-w8-l20-trap-newobj.p", made("", 'System.out.println(Boolean.valueOf(true) == Boolean.valueOf(true));\nSystem.out.println(new ArrayList<String>() == new ArrayList<String>());').out.join() === "true,false" ? "sometimes" : "?");
  }

  // Lecture 21. Reasoning keys, from the notes: Bloch's four-or-more rule, an adapter only for a class we can't change,
  // a decorator may change only what the specification leaves open (exercise 3), Bloch's form pays when parts are
  // optional (exercise 2), and a lazy proxy that loads every time breaks only its own comment (exercise 4).
  {
    const notes = mat("text/lecture21-notes.txt");
    // the plain pre.code blocks inside one check or task, in order
    const preIn = (id: string) => [...new RegExp(`data-id="${id}"[\\s\\S]*?(?:<p class="feedback"|</article>)`).exec(html)![0].matchAll(/<pre class="code" data-not-lecture>([\s\S]*?)<\/pre>/g)].map((x) => ent(x[1]));
    keyIs("cse331-w8-l21-qc-guess-compiles", made(classes("LoudCounter"), "").ok ? "yes" : "spec");

    // builder
    ok("keys", JSON.stringify(PROGS.positional.cmds[0].out) === JSON.stringify(["bob signs ada's book: hi ada", "ada signs bob's book: hi ada"]) && PROGS.positional.P.b.ok, "the swapped constructor call compiles and signs bob's book");
    const msg = classes("Message");
    const unchecked = msg.replace(/\n {12}if \(author == null[\s\S]*?\n {12}}/, "");
    ok("keys", unchecked !== msg && !unchecked.includes("IllegalStateException") && preIn("cse331-w8-l21-qc-nocheck")[0] === "Message build() {\n    return new Message(this);\n}", "qc-nocheck shows build() as the builder has it, without its check");
    const call = preIn("cse331-w8-l21-qc-nocheck")[1];
    const nc = made(unchecked, `System.out.println(${call});`);
    keyIs("cse331-w8-l21-qc-nocheck", !nc.ok ? "javac" : nc.threw ? "throws" : nc.out[0] === "bob signs null's book: hi ada" ? "null" : nc.out[0]);
    ok("keys", made(msg, `${call};`).threw === "IllegalStateException", "with its check, build() throws for the same call");
    ok("keys", notes.includes("Bloch suggests one when a\nconstructor would take four or more parameters"), "the notes: a builder for four or more parameters");
    keyIs("cse331-w8-l21-qc-when", "account");
    const r1 = refusal("class Message {\n    Message(String author, String owner, String text) {\n    }\n}", 'new Message("bob", "hi ada");');
    ok("keys", r1?.msg.startsWith("constructor Message in class Message cannot be applied to given types"), `a constructor call with a part left out doesn't compile: ${r1?.msg}`);
    const outside = refusal(msg, "Message.Builder b = new Message.Builder();\nMessage m = new Message(b);");
    ok("keys", outside?.msg === "Message(Builder) has private access in Message" && made(msg, 'Message.Builder b = new Message.Builder();\nSystem.out.println(b.author("bob").owner("ada").text("hi ada").build());').out[0] === "bob signs ada's book: hi ada", `the builder cards: new Message(b) outside Message: ${outside?.msg}; the chain builds`);
    const swapB = made(msg,'System.out.println(new Message.Builder().author("ada").owner("bob").text("hi").build());');
    keyIs("cse331-w8-l21-trap-swap.p", swapB.ok ? "never" : "always");

    // adapter: the cards' claims, the run without the check, and the checks
    const deq = made("", 'ArrayDeque<String> d = new ArrayDeque<String>();\nd.addLast("ada");\nd.addLast("bob");\nSystem.out.println(d.removeFirst());\nSystem.out.println(d);\nArrayDeque<String> e = new ArrayDeque<String>();\ne.addLast("ada");\ne.addLast("ada");\nSystem.out.println(e);\nSystem.out.println(e.contains("ada"));\nArrayDeque<String> f = new ArrayDeque<String>();\nf.addLast("ada");\nf.addLast("bob");\nList<String> copy = new ArrayList<String>(f);\ncopy.add("cy");\nSystem.out.println(copy);\nSystem.out.println(f);\nnew ArrayDeque<String>().removeFirst();');
    ok("keys", deq.out.join("|") === "ada|[bob]|[ada, ada]|true|[ada, bob, cy]|[ada, bob]" && deq.threw === "NoSuchElementException", `the ArrayDeque cards: ${deq.out} ${deq.threw}`);
    const noCheck = runs("adapter", (b) => b);
    ok("keys", noCheck.out.join() === "refused: ada,[ada]", "the adapter refuses the second join");
    const without = made(`${classes("DequeHelpQueue")}\n\n${classes("DequeQueue").replace("        if (deque.contains(netid)) {\n            throw new IllegalArgumentException(netid);\n        }\n", "")}`, ent(/data-run="adapter"[^>]*>([\s\S]*?)<\/pre>/.exec(html)![1]));
    ok("keys", without.ok && without.out.join() === "[ada, ada]" && PROGS.adapter.P.display[13].includes("if (deque.contains(netid))") && PROGS.adapter.P.display[15].trim() === "}", `without rows 14 to 16, it compiles and prints [ada, ada]: ${without.out}`);
    ok("keys", refusal(classes("DequeHelpQueue"), "HelpQueue q = new ArrayDeque<String>();")?.msg === "incompatible types: ArrayDeque<String> cannot be converted to HelpQueue", "an ArrayDeque isn't a HelpQueue");
    keyIs("cse331-w8-l21-qc-methods", yn(made(classes("Robot"), "Speaker s = new Robot();").ok));
    const lineQ = "interface HelpQueue {\n    void join(String netid);\n}\n\nclass LineQueue {\n    public void join(String netid) {\n    }\n}";
    const own = made(lineQ.replace("class LineQueue {", "class LineQueue implements HelpQueue {"), 'HelpQueue q = new LineQueue();\nq.join("ada");');
    const cast = made(lineQ, 'HelpQueue q = (HelpQueue) new LineQueue();\nq.join("ada");');
    ok("keys", own.ok && !own.threw && cast.ok && cast.threw === "ClassCastException" && notes.includes("When the class is our own, we\ncan write implements HelpQueue on it instead."), `with implements it works; the cast compiles and throws ${cast.threw}; the notes say so`);
    keyIs("cse331-w8-l21-qc-own", "implements");

    // decorator
    const two = classes("TwoQueue"), logq = classes("LoggingQueue");
    const strict = two.replace("    public void join(String netid) {\n        queue.add(netid);", "    public void join(String netid) {\n        if (queue.contains(netid)) {\n            throw new IllegalArgumentException(netid);\n        }\n        queue.add(netid);");
    ok("keys", strict !== two, "the throwing ListQueue differs");
    const twice = 'HelpQueue q = new LoggingQueue(new ListQueue());\nq.join("ada");\ntry {\n    q.join("ada");\n} catch (IllegalArgumentException e) {\n}';
    const thr = made(`${strict}\n\n${logq}`, twice);
    const joinShown = preIn("cse331-w8-l21-qc-throws")[0];
    ok("keys", logq.includes(joinShown.split("\n").map((l) => `    ${l}`).join("\n")), "qc-throws shows LoggingQueue's join as the page's class has it");
    keyIs("cse331-w8-l21-qc-throws", yn(thr.out.length > 1));
    const around = made(`${two}\n\n${logq}`, preIn("cse331-w8-l21-qc-around")[0]);
    keyIs("cse331-w8-l21-qc-around", JSON.stringify(around.out) === '["log: join ada"]' ? "ada" : JSON.stringify(around.out));
    const noForward = made(`${two}\n\n${logq.replace("        inner.join(netid);\n", "")}`, 'HelpQueue q = new LoggingQueue(new ListQueue());\nq.join("ada");\nq.next();');
    ok("keys", noForward.ok && noForward.out[0] === "log: join ada" && noForward.threw === "IndexOutOfBoundsException", `without the forward, it compiles, logs the join, and next throws: ${noForward.out} ${noForward.threw}`);
    const stacked = made(`${two}\n\n${logq}`, 'HelpQueue q = new LoggingQueue(new LoggingQueue(new ListQueue()));\nq.join("ada");');
    ok("keys", stacked.out.join() === "log: join ada,log: join ada", `two LoggingQueues log each join twice: ${stacked.out}`);
    const printFirst = logq.replace('        inner.join(netid);\n        System.out.println("log: join " + netid);', '        System.out.println("log: join " + netid);\n        inner.join(netid);');
    const pf = made(`${strict}\n\n${printFirst}`, twice);
    ok("keys", printFirst !== logq && pf.out.length === 2, `printing first logs the refused join too: ${pf.out}`);
    keyIs("cse331-w8-l21-trap-refused.p", thr.out.length === 1 && pf.out.length === 2 ? "sometimes" : "?");

    // wrap it or extend it
    const direct = made(`${classes("JoinAllQueue").replace("            join(netid);", "            queue.add(netid);")}\n\n${classes("LoggingListQueue")}`, 'new LoggingListQueue().joinAll(List.of("ada", "bob"));');
    const wrapped = made(`interface HelpQueue {\n    void join(String netid);\n    void joinAll(List<String> netids);\n}\n\n${classes("JoinAllQueue").replace("class ListQueue {", "class ListQueue implements HelpQueue {")}\n\nclass LoggingQueue implements HelpQueue {\n    private HelpQueue inner = new ListQueue();\n    public void join(String netid) {\n        inner.join(netid);\n        System.out.println("log: join " + netid);\n    }\n    public void joinAll(List<String> netids) {\n        inner.joinAll(netids);\n        for (String netid : netids) {\n            System.out.println("log: join " + netid);\n        }\n    }\n}`, 'new LoggingQueue().joinAll(List.of("ada", "bob"));');
    ok("keys", wrapped.out.length === 2, `the wrapper logs each student once: ${wrapped.out}`);
    keyIs("cse331-w8-l21-trap-override.p", direct.out.length === 2 && PROGS.subclass.cmds[0].out.length === 4 ? "sometimes" : "?");
    const hq = preIn("cse331-w8-l21-qc-writes")[0];
    const listQ = "class ListQueue implements HelpQueue {\n    private List<String> queue = new ArrayList<String>();\n\n    public void join(String netid) {\n        queue.add(netid);\n    }\n\n    public String next() {\n        return queue.remove(0);\n    }\n\n    public void clear() {\n        queue.clear();\n    }\n}";
    const subQ = "class LoggingListQueue extends ListQueue {\n    @Override\n    public void join(String netid) {\n        super.join(netid);\n        System.out.println(\"log: join \" + netid);\n    }\n\n    @Override\n    public String next() {\n        String netid = super.next();\n        System.out.println(\"log: next \" + netid);\n        return netid;\n    }\n}";
    const subOk = made(`${hq}\n\n${listQ}\n\n${subQ}`, "").ok, wrapOk = made(`${hq}\n\n${listQ}\n\n${logq}`, "").ok;
    ok("keys", hq.includes("void clear();") && made(`${hq.replace("\n\n    void clear();", "")}\n\n${logq}`, "").ok, "without clear, LoggingQueue implements the check's HelpQueue");
    keyIs("cse331-w8-l21-qc-writes", subOk && !wrapOk ? "wrapper" : !subOk && wrapOk ? "subclass" : "both");
    const office = classes("TheOfficeQueue");
    const subOffice = refusal(`${office}\n\nclass LoggingOfficeQueue extends OfficeQueue {\n    @Override\n    void join(String netid) {\n        super.join(netid);\n        System.out.println("log: join " + netid);\n    }\n}`, "");
    const wrapOffice = made(`${office}\n\nclass LoggingOffice {\n    private OfficeQueue inner = OfficeQueue.theQueue();\n\n    void join(String netid) {\n        inner.join(netid);\n        System.out.println("log: join " + netid);\n    }\n}`, 'new LoggingOffice().join("ada");');
    ok("keys", subOffice?.msg === "OfficeQueue() has private access in OfficeQueue", `the subclass of a class with a private constructor: ${subOffice?.msg}`);
    keyIs("cse331-w8-l21-qc-private", wrapOffice.ok && wrapOffice.out[0] === "log: join ada" ? (subOffice ? "wrapper" : "both") : "subclass");

    // proxy
    const proxyBody = ent(/data-run="proxy"[^>]*>([\s\S]*?)<\/pre>/.exec(html)![1]);
    const photos = `${classes("LoadedPhoto")}\n\n${classes("LazyPhoto")}`;
    const eager = made(photos, proxyBody.replaceAll("new LazyPhoto(", "new LoadedPhoto("));
    ok("keys", eager.out.slice(0, 3).join() === "loading cat.jpg,loading dog.jpg,album ready", `with LoadedPhotos, both photos load before album ready: ${eager.out}`);
    const fieldCopy = preIn("cse331-w8-l21-qc-field")[0];
    ok("keys", fieldCopy === classes("LazyPhoto").replace("return real().show();", "return real.show();") && fieldCopy !== classes("LazyPhoto"), "qc-field's copy differs from LazyPhoto only in show()");
    const viaField = made(`${classes("LoadedPhoto")}\n\n${fieldCopy}`, 'System.out.println(new LazyPhoto("cat.jpg").show());');
    keyIs("cse331-w8-l21-qc-field", !viaField.ok ? "javac" : viaField.threw === "NullPointerException" ? "npe" : "reads");
    const io = refusal(preIn("cse331-w8-l21-qc-throws-io")[0], "");
    ok("keys", io?.msg === "show() in LazyPhoto cannot implement show() in Photo", `a show() that adds throws IOException: ${io?.msg}`);
    keyIs("cse331-w8-l21-qc-throws-io", io ? "no" : "yes");
    keyIs("cse331-w8-l21-trap-start.p", "never");

    // practice
    const bloch = classes("BlochOrder");
    ok("keys", made(bloch, 'System.out.println(new Order.Builder("milk").build());\nSystem.out.println(new Order.Builder("eggs").count(12).build());').out.join() === "1 x milk,12 x eggs", "Bloch's builder makes orders, count 1 unless set");
    const noItem = made(bloch, "new Order.Builder().count(2).build();");
    keyIs("cse331-w8-l21-p-bloch.noitem", yn(noItem.ok));
    keyIs("cse331-w8-l21-p-bloch.nocheck", noItem.ok ? "count" : "javac");
    ok("keys", notes.includes("Bloch's form pays when parts are optional."), "the notes' answer to exercise 2");
    keyIs("cse331-w8-l21-p-bloch.when", "optional");
    const stack = classes("Stack");
    keyIs("cse331-w8-l21-p-stack.direct", yn(made(stack, "Stack t = new ArrayList<String>();").ok));
    keyIs("cse331-w8-l21-p-stack.kind", "adapter");
    const emptyPop = made(stack, "new ListStack().pop();");
    ok("keys", emptyPop.ok && emptyPop.threw === "IndexOutOfBoundsException", `pop on an empty ListStack throws ${emptyPop.threw}`);
    keyIs("cse331-w8-l21-p-stack.empty", yn(emptyPop.threw === "IllegalStateException"));
    const fixed = made(stack.replace("    public String pop() {\n", "    public String pop() {\n        if (list.isEmpty()) {\n            throw new IllegalStateException();\n        }\n"), 'Stack s = new ListStack();\ns.push("a");\ns.push("b");\nSystem.out.println(s.pop());\nSystem.out.println(s.pop());\nnew ListStack().pop();');
    keyIs("cse331-w8-l21-p-stack.fix", fixed.out.join() === "b,a" && fixed.threw === "IllegalStateException" ? "check" : "?");
    const quiet = classes("QuietQueue"), qmain = mainOf("QuietQueue");
    const q = made(quiet, qmain);
    keyIs("cse331-w8-l21-p-quiet.compiles", yn(q.ok));
    const said = (out: string[]) => JSON.stringify(out) === '["[ada]"]' ? "once" : JSON.stringify(out) === '["you\'re already waiting","[ada]"]' ? "caught" : JSON.stringify(out) === '["[ada, ada]"]' ? "twice" : JSON.stringify(out);
    keyIs("cse331-w8-l21-p-quiet.prints", said(q.out));
    ok("keys", said(made(quiet, qmain.replace("new QuietQueue(new ListQueue())", "new ListQueue()")).out) === "caught", "a plain ListQueue throws on the second join, as join's @throws says");
    keyIs("cse331-w8-l21-p-quiet.spec", yn(said(q.out) === "caught"));
    ok("keys", notes.includes("A decorator may change what an\n  object does only where the specification says nothing"), "the notes' answer to exercise 3");
    keyIs("cse331-w8-l21-p-quiet.may", "print");
    const tally = classes("Tally"), tmain = mainOf("Tally");
    const t1 = made(tally, `${tmain}\nSystem.out.println(t.added);\nSystem.out.println(t.sum());`);
    keyIs("cse331-w8-l21-p-tally.added", t1.out[0]);
    keyIs("cse331-w8-l21-p-tally.why", t1.out.join() === "6,18" ? "dispatch" : "twice");
    const tally2 = tally.replace("            add(n);", "            sum = sum + n;");
    ok("keys", tally2 !== tally, "the second Tally differs");
    keyIs("cse331-w8-l21-p-tally.later", made(tally2, `${tmain}\nSystem.out.println(t.added);`).out[0]);
    const tallyOnly = (src: string) => src.replace(/\n\nclass CountingTally[\s\S]*$/, "");
    const wrapT = "class Counter {\n    private Tally inner = new Tally();\n    int added = 0;\n\n    void add(int n) {\n        added = added + 1;\n        inner.add(n);\n    }\n\n    void addAll(List<Integer> ns) {\n        added = added + ns.size();\n        inner.addAll(ns);\n    }\n}";
    const addOnly = "class Counter extends Tally {\n    int added = 0;\n\n    @Override\n    void add(int n) {\n        added = added + 1;\n        super.add(n);\n    }\n}";
    const count = (design: string, more: string) => [tally, tally2].map((v) => made(`${tallyOnly(v)}\n\n${design}`, `Counter c = new Counter();\nc.addAll(List.of(5, 6, 7));\n${more}System.out.println(c.added);`).out[0]).join();
    ok("keys", count(addOnly, "") === "3,0" && count(wrapT, "") === "3,3", `addAll of three: add-only subclass ${count(addOnly, "")}, wrapper ${count(wrapT, "")} (the solution's numbers)`);
    keyIs("cse331-w8-l21-p-tally.fix", count(wrapT, "c.add(4);\n") === "4,4" && count(addOnly, "c.add(4);\n") !== "4,4" ? "wrapper" : "?");
    const forget = `${classes("LoadedPhoto")}\n\n${classes("ForgetfulPhoto")}`;
    const fb = made(forget, mainOf("ForgetfulPhoto"));
    keyIs("cse331-w8-l21-p-again.compiles", yn(fb.ok));
    keyIs("cse331-w8-l21-p-again.reads", fb.out.filter((l) => l.startsWith("loading")).length);
    ok("keys", made(forget, 'Photo cat = new LazyPhoto("cat.jpg");\nSystem.out.println(cat.show());\nSystem.out.println(cat.show());').out.filter((l) => l === "picture of cat.jpg").length === 2, "the forgetful copy still shows the picture each time");
    keyIs("cse331-w8-l21-p-again.spec", "yes");
    keyIs("cse331-w8-l21-p-again.catch", fb.ok ? "run" : "javac");
    const greeter = classes("Greeter");
    const refuses = (from: string, to: string) => { ok("keys", greeter.includes(from), `p-javac: the page has ${from}`); return !made(greeter.replace(from, to), "").ok; };
    ok("keys", made(greeter, 'System.out.println(new Shouting(new Polite()).greet("ada"));').out[0] === "HI ADA, WELCOME", "Shouting around Polite");
    ok("keys", !refuses("    @Override\n    public String greet(String name) {\n        return super", "    public String greets(String name) {\n        return super"), "without @Override, a misspelled greets compiles");
    keyIs("cse331-w8-l21-p-javac.override", yn(refuses("    public String greet(String name) {\n        return super", "    public String greets(String name) {\n        return super")));
    keyIs("cse331-w8-l21-p-javac.returns", yn(refuses("return inner.greet(name).toUpperCase();", "return 5;")));
    keyIs("cse331-w8-l21-p-javac.forwards", yn(refuses("return inner.greet(name).toUpperCase();", 'return inner.greet("bob").toUpperCase();')));
    keyIs("cse331-w8-l21-p-javac.spec", yn(refuses("return inner.greet(name).toUpperCase();", 'return "";')));
    keyIs("cse331-w8-l21-trap-javac.p", without.ok && noForward.ok ? "sometimes" : "?");
  }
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

await browser.close();
rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real runs`);
process.exit(fails ? 1 : 0);
