// Ground truth for CSE 331 week 7 (site/cse331/w07/). Runs every program for real.
//   1. The Lecture 18 code page is the notes' listings, line for line, at the notes' line numbers; and the lecture's own
//      Book, compiled from that page, does what the lecture says (the in-place crash empties the book, the safe save
//      keeps the old book at both crash points, a line break splits a message).
//   2. Every program on the pages (pre[data-run] with the classes its data-with names) compiled, and every terminal
//      session (pre.wp-term[data-out]) replayed command by command in a fresh directory: each output, each file shown
//      with cat, each compiler error.
//   3. Every step-through (sim.ts PROGRAMS) traced under the debugger (java/Tracer.java), with the files read at every
//      step: the rows of each step, the call stack, every value and file content it states, and every line it prints.
//   4. The home page's two saves (sim.ts SAVES) and Section 6's five hash codes (sim.ts HASHES) against real runs.
//   5. The word cards' results, and every answer key, recomputed from runs of the code each item shows.
//   6. Every key grades as correct and every listed wrong answer shows its own feedback; every item has a key and
//      every key an item. No page points at the slides, and the lesson pages show whole programs (no "..." rows).
// Usage: bun checks/cse331/w07/verify.ts            (java 21; uses javac, else `java -m jdk.compiler`)
//        bun checks/cse331/w07/verify.ts --dump <program>   prints the traced run, row by row, to write its steps
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { W7Sim as W } from "../../../site/cse331/w07/sim.ts";
import type { ProgramStep, ProgramTrace } from "../../../site/cse331/w07/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w07/keys.ts";
import type { JavaObject, JavaValue, TraceRow, TraceState } from "../../tracer.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../../site/cse331/w07/index.html"), "utf8");
const notes = readFileSync(join(here, "../../../materials/cse331/w07/text/lecture18-notes.txt"), "utf8").split("\n");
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
const work = mkdtempSync(join(tmpdir(), "cse331-w7-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
let dirs = 0;
const fresh = () => { const d = join(work, `d${dirs++}`); mkdirSync(d); return d; };
function build(files: Record<string, string>, flags: string[] = []) {
  const dir = fresh();
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, `${name}.java`), text);
  const f = [...flags, "-nowarn", "-d", dir, ...Object.keys(files).map((n) => `${n}.java`)];
  const r = hasJavac ? spawnSync("javac", f, { encoding: "utf8", cwd: dir }) : spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...f], { encoding: "utf8", cwd: dir });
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
/** A program with a main body: compiled, then run with arguments and environment in a directory of its own. */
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
/** A made-up program of classes and main's statements, run once in a fresh directory. */
const made = (classesSrc: string, body: string, setup: (dir: string) => void = () => {}, env: Record<string, string> = {}, args: string[] = []) => {
  const b = build({ Main: `${IMPORTS}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n\n${classesSrc}\n` });
  const cwd = fresh();
  setup(cwd);
  const r = b.ok ? spawnSync("java", ["-cp", b.dir, "Main", ...args], { cwd, env: { ...process.env, ...env }, encoding: "utf8" }) : null;
  const read = (f: string) => (existsSync(join(cwd, f)) ? readFileSync(join(cwd, f), "utf8") : null);
  return { ok: b.ok, err: b.err, out: r ? lines(r.stdout) : [], stderr: r ? r.stderr : "", status: r?.status, read, cwd };
};

/* ---------------------------------------------------------------- 1. the code page and the lecture's own Book */
const codePage = pageOf("l18-code");
if (!DUMP) {
const listing = (file: string) => {
  const m = new RegExp(`<pre class="code listing" data-file="${file}">([\\s\\S]*?)</pre>`).exec(codePage)!;
  return [...m[1].matchAll(/<span class="no">(\d+)<\/span><span class="src">([^\n]*?)<\/span><\/div>/g)].map((r) => ({ n: Number(r[1]), text: ent(r[2]) === " " ? "" : ent(r[2]) }));
};
{
  // [file, first notes line, last notes line, first listing number]: the notes print the number list, then the code
  const FROM: [string, number, number, number][] = [["inplace", 222, 272, 117], ["inplace-crash", 394, 399, 158], ["inplace-crash-Crash", 414, 425, 175], ["safe", 499, 512, 154]];
  for (const [file, a, b, first] of FROM) {
    const rows = listing(file);
    const want = notes.slice(a - 1, b).map((l, i) => (i ? l : l.replace(/^\d+/, "")));
    ok("listings", rows.length === want.length && rows.every((r, i) => r.n === first + i && r.text === want[i]), `${file}: the code page's rows are the notes' lines ${a}-${b}, numbered from ${first}`);
    // the notes print the numbers too, one per line, right before the code
    ok("listings", Number(notes[a - 1].match(/^\d+/)![0]) === first + rows.length - 1 && Number(notes[a - 1 - (rows.length - 1)]) === first, `${file}: the notes number it ${first} to ${first + rows.length - 1}`);
  }
  const at = (file: string, n: number) => listing(file).find((r) => r.n === n)!.text.trim();
  ok("listings", at("inplace", 128).startsWith("if (Files.exists(file))") && at("inplace", 154).startsWith("try (FileOutputStream") && at("inplace", 155).startsWith("out.write"), "the notes' line numbers: 128 the exists check, 154 the open, 155 the write");
  ok("listings", at("inplace-crash", 160) === 'Crash.at("opened");' && at("safe", 163) === "out.getFD().sync();" && at("safe", 166).startsWith("Files.move"), "160 the crash point, 163 the sync, 166 the move");

  // the lecture's own Book: the in-place one from the code page, and the safe one with lines 154-167 for its save
  const book = listing("inplace").map((r) => r.text);
  const crashBook = book.flatMap((l, i) => (117 + i === 154 ? [l, '            Crash.at("opened");'] : [l]));
  ok("listings", JSON.stringify(listing("inplace-crash").map((r) => r.text)) === JSON.stringify(crashBook.slice(153 - 117, 153 - 117 + 6)), "inplace-crash's save is inplace's with the crash point added");
  const safeBook = [...book.slice(0, 149 - 117), ...listing("safe").map((r) => r.text), ...book.slice(158 - 117)];
  const crash = listing("inplace-crash-Crash").map((r) => r.text).join("\n");
  const head = `${IMPORTS}import static java.nio.charset.StandardCharsets.UTF_8;\nimport static java.nio.file.StandardCopyOption.ATOMIC_MOVE;\n`;
  const lect = (bookSrc: string[], body: string) => {
    const b = build({ Main: `${head}public class Main {\n    public static void main(String[] args) throws Exception {\n        Book book = new Book(Path.of("book.txt"));\n${body}\n        System.out.println(book.messages());\n    }\n}\n${bookSrc.join("\n")}\n${crash}\n` });
    ok("listings", b.ok, `the lecture's Book compiles: ${b.err}`);
    return (cwd: string, env: Record<string, string> = {}) => lines(spawnSync("java", ["-cp", b.dir, "Main"], { cwd, env: { ...process.env, ...env }, encoding: "utf8" }).stdout);
  };
  const post = (who: string, msg: string) => `        book.add("${who}", "${msg}");`;
  const d1 = fresh();
  lect(book, post("ada", "hello"))(d1);
  ok("lecture", JSON.stringify(lect(book, "")(d1)) === '["[ada: hello]"]', "the in-place Book keeps ada's message through a restart");
  writeFileSync(join(d1, "book.txt"), "ada: hello\nbob: hi\n");
  ok("lecture", JSON.stringify(lect(book, "")(d1)) === '["[ada: hello, bob: hi]"]', "a book.txt written by hand loads, oldest first");
  const crashed = lect(crashBook, post("cy", "hey"));
  ok("lecture", crashed(d1, { CRASH: "opened" }).length === 0 && readFileSync(join(d1, "book.txt"), "utf8") === "" && JSON.stringify(lect(book, "")(d1)) === '["[]"]', "a crash at opened empties book.txt: [] after the restart");
  for (const point of ["opened", "written"]) {
    const d = fresh();
    lect(safeBook, post("ada", "hello"))(d);
    lect(safeBook, post("bob", "hi"))(d, { CRASH: point });
    ok("lecture", JSON.stringify(lect(safeBook, "")(d)) === '["[ada: hello]"]', `the safe save keeps the old book after a crash at ${point}`);
    if (point === "written") {
      ok("lecture", readFileSync(join(d, "book.txt.tmp"), "utf8") === "ada: hello\nbob: hi\n", "after written, book.txt.tmp holds ada and bob");
      ok("lecture", JSON.stringify(lect(safeBook, post("bob", "hi"))(d)) === '["[ada: hello, bob: hi]"]', "the next post saves both");
    }
  }
  const d2 = fresh();
  lect(safeBook, post("ada", "hello") + "\n" + post("bob", "hi") + '\n        book.add("eve", "hi\\nthere");')(d2);
  ok("lecture", JSON.stringify(lect(safeBook, "")(d2)) === '["[ada: hello, bob: hi, eve: hi, there]"]', "exercise 1: eve's message comes back as two");
  console.log(`listings and lecture: ${(counts.listings || 0) + (counts.lecture || 0)} checks on the code page and the lecture's own Book`);
}
}

/* ---------------------------------------------------------------- 2. the programs and their terminals */
type Cmd = { text: string; env: Record<string, string>; kind: "java" | "javac" | "cat"; args: string[]; out: string[] };
const parseTerm = (t: string): Cmd[] => {
  const cmds: Cmd[] = [];
  for (const l of lines(t)) {
    if (!l.startsWith("$ ")) { cmds.at(-1)!.out.push(l); continue; }
    const words = l.slice(2).split(" ");
    const env: Record<string, string> = {};
    while (/^\w+=/.test(words[0])) { const [k, v] = words.shift()!.split("="); env[k] = v; }
    const kind = words[0] === "cat" ? "cat" : words[0] === "javac" ? "javac" : "java";
    ok("java", kind !== "java" || words[1] === "Main", `a terminal command runs Main: ${l}`);
    cmds.push({ text: l, env, kind, args: kind === "java" ? words.slice(2) : words.slice(1), out: [] });
  }
  return cmds;
};
/** Replays commands in a fresh directory; returns what each printed, and the directory. */
const replay = (P: Program, cmds: Cmd[], upTo = cmds.length) => {
  const cwd = fresh();
  const got: string[][] = [];
  for (const c of cmds.slice(0, upTo)) {
    if (c.kind === "cat") { const f = join(cwd, c.args[0]); got.push(existsSync(f) ? lines(readFileSync(f, "utf8")) : [`cat: ${c.args[0]}: No such file or directory`]); continue; }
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
  console.log(`java: ${Object.keys(PROGS).length} programs, ${terms} terminal sessions replayed`);
}

/* ---------------------------------------------------------------- 3. the step-throughs */
function resolve(ev: TraceState, path: string) {
  const [first, ...rest] = path.split(".");
  // inside Book's own methods, "book" is this
  let v: JavaValue | undefined = first in ev.vars ? ev.vars[first] : first === "book" && ev.this ? ev.this : ev.this?.fields?.[first];
  for (const seg of rest) v = (v as JavaObject | null | undefined)?.fields?.[seg];
  return v;
}
const render = (v: JavaValue | undefined): string => (v === undefined ? "(not visible)" : v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : typeof v !== "object" ? String(v) : v.str !== undefined ? v.str : v.items ? `[${v.items.map(render).join(", ")}]` : JSON.stringify(v));
const renderFile = (t: string | null | undefined) => (t === undefined ? "(not watched)" : t === null ? "(no file)" : t === "" ? "(empty)" : t.replace(/\n$/, ""));
const tracerDir = (() => { const d = fresh(); copyFileSync(join(here, "java/Tracer.java"), join(d, "Tracer.java")); const f = ["-nowarn", "-d", d, join(d, "Tracer.java")]; const r = hasJavac ? spawnSync("javac", f, { encoding: "utf8" }) : spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...f], { encoding: "utf8" }); ok("narration", r.status === 0, `Tracer: ${r.stderr}`); return d; })();
type Ev = TraceState & { row: number; frames: string[] };
function traceOf(name: string, k = W.PROGRAMS[name].run ?? 0) {
  const { P, cmds } = PROGS[name];
  const T = W.PROGRAMS[name];
  const { cwd } = replay(P, cmds, k);
  const c = cmds[k];
  const r = spawnSync("java", ["-cp", tracerDir, "Tracer", "Main", "main", "-cp", P.b.dir, "Main", ...c.args], { cwd, env: { ...process.env, ...c.env, ...(T.files ? { TRACE_FILES: T.files.join(",") } : {}) }, encoding: "utf8", maxBuffer: 1 << 26, timeout: 120000 });
  const rows = r.stdout.trim().split("\n").map((l): TraceRow => JSON.parse(l));
  const isBrace = (row: number) => /^\s*}\s*$/.test(P.display[row - 1] ?? "");
  const label = (cls: string, method: string) => (method === "<init>" ? `new ${cls}` : cls === "Crash" ? `Crash.${method}` : method);
  const E: Ev[] = rows.filter((x): x is TraceState => "line" in x && P.toDisplay.has(x.line!) && !isBrace(P.toDisplay.get(x.line!)!))
    .map((x) => ({ ...x, row: P.toDisplay.get(x.line)!, frames: (x.stack || []).filter(([, , l]) => P.toDisplay.has(l)).map(([cls, m, l]) => `${label(cls, m)} at ${P.toDisplay.get(l)}`) }));
  return { E, cmd: c, threw: rows.find((x) => "threw" in x)?.threw };
}
if (DUMP) {
  const { E, cmd } = traceOf(DUMP);
  console.log(`${DUMP}: ${cmd.text}`);
  let last = "";
  for (const e of E) {
    const vars = Object.entries(e.vars).filter(([n]) => n !== "args").map(([n, v]) => `${n}=${render(v)}`).join(" ");
    const self = e.this?.fields ? Object.entries(e.this.fields).map(([n, v]) => `this.${n}=${render(v)}`).join(" ") : "";
    const files = Object.entries(e.files || {}).map(([n, t]) => `${n}=${JSON.stringify(renderFile(t))}`).join(" ");
    const s = `row ${e.row} [${e.frames.join(" < ")}] ${vars} ${self} ${files}`;
    if (s !== last) console.log("  " + s);
    last = s;
  }
  process.exit(0);
}
let facts = 0;
/** Fits steps to the trace of command k: each step consumes the next run of events whose rows it names, and its values
    must hold right after. */
function fitRun(name: string, T: ProgramTrace, list: ProgramStep[], k: number) {
  const { E, cmd } = traceOf(name, k);
  ok("narration", JSON.stringify(list.flatMap((s) => s.out || [])) === JSON.stringify(cmd.out), `${name}: the steps print what ${cmd.text} prints: ${JSON.stringify(cmd.out)}`);
  const N = E.length;
  const steps = list.map((s) => ({ s, lines: new Set(W.lineList(s.line)) }));
  const stateOk = (s: ProgramStep, after: Ev, evs: Ev[]) => {
    const bad: string[] = [];
    for (const [lab, value] of s.state || []) {
      const got = (T.files || []).includes(lab) ? renderFile(after.files?.[lab]) : render(resolve(after, lab));
      if (value !== got) bad.push(`${lab} = ${JSON.stringify(value)} (Java: ${JSON.stringify(got)})`);
    }
    const frames = evs.at(-1)!.frames;
    if (s.stack && JSON.stringify(s.stack) !== JSON.stringify(frames)) bad.push(`stack ${JSON.stringify(s.stack)} (Java: ${JSON.stringify(frames)})`);
    return bad;
  };
  const memo = new Map<string, boolean>();
  let reached = 0, why = "";
  const fit = (i: number, e: number): boolean => {
    const key = `${i},${e}`;
    if (memo.has(key)) return memo.get(key)!;
    reached = Math.max(reached, i);
    let res = false;
    if (i === steps.length) res = e === N;
    else for (let j = e; j < N && steps[i].lines.has(E[j].row); j++) {
      const bad = stateOk(steps[i].s, E[Math.min(j + 1, N - 1)], E.slice(e, j + 1));
      if (!bad.length && fit(i + 1, j + 1)) { res = true; break; }
      if (bad.length && i >= reached - 1) why = bad.join("; ");
    }
    memo.set(key, res);
    return res;
  };
  ok("narration", fit(0, 0), `${name}, ${cmd.text}, doesn't match the run from step ${reached + 1} (${JSON.stringify(list[Math.min(reached, list.length - 1)].line)}): ${why}`);
  list.forEach((s) => { facts += (s.state || []).length + (s.stack ? 1 : 0) + (s.out !== undefined ? 1 : 0); });
}
{
  const placed = [...html.matchAll(/<div class="code-step" data-program="(\w+)">/g)].map((m) => m[1]);
  ok("narration", JSON.stringify([...placed].sort()) === JSON.stringify(Object.keys(W.PROGRAMS).sort()), `every step-through is on a page once: ${placed}`);
  for (const name of placed) {
    const T = W.PROGRAMS[name];
    ok("narration", name in PROGS && PROGS[name].P.b.ok, `${name}: a program on its page`);
    for (const s of T.steps) for (const l of s.line ? W.lineList(s.line) : []) ok("narration", (PROGS[name].P.display[l - 1] ?? "").trim() !== "", `${name}: step "${s.line}" names a blank row ${l}`);
    // a session follows each command in turn: steps say their command, and an ended step (no rows) closes one
    const session = T.steps.some((s) => s.cmd !== undefined);
    ok("narration", !session || T.steps.every((s, i) => s.cmd !== undefined && (s.ended ? !s.line && T.steps[i + 1]?.cmd !== s.cmd : (i === 0 || s.cmd >= T.steps[i - 1].cmd!))), `${name}: a session's steps go command by command, each ended step closing one`);
    const groups = session ? [...new Set(T.steps.map((s) => s.cmd!))] : [T.run ?? 0];
    for (const k of groups) {
      const mine = T.steps.filter((s) => (session ? s.cmd === k : true) && !s.ended);
      fitRun(name, T, mine, k);
      for (const s of T.steps.filter((x) => x.ended && x.cmd === k)) {
        const { cwd } = replay(PROGS[name].P, PROGS[name].cmds, k + 1);
        for (const [lab, value] of s.state || []) {
          const got = (T.files || []).includes(lab) ? renderFile(existsSync(join(cwd, lab)) ? readFileSync(join(cwd, lab), "utf8") : null) : "(gone)";
          ok("narration", value === got, `${name}: after ${PROGS[name].cmds[k].text} ends, ${lab} = ${JSON.stringify(value)}; the run left ${JSON.stringify(got)}`);
          facts++;
        }
      }
    }
  }
  console.log(`narration: ${placed.length} step-throughs, ${facts} stated values, files and frames matched to real runs`);
}

/* ---------------------------------------------------------------- 4. the home page's saves, Section 6's hash codes */
{
  const bookSave = (key: string) => { const c = classes(key).split("\n"); const a = c.findIndex((l) => l.includes("private void save()")); return c.slice(a, c.indexOf("    }", a) + 1).map((l) => l.slice(4)); };
  for (const S of W.SAVES) {
    const prog = S.id === "inplace" ? "inplace" : "moved";
    ok("home", JSON.stringify(S.save) === JSON.stringify(bookSave(prog === "inplace" ? "CrashBook" : "SafeBook")), `save ${S.id} is ${prog}'s save, whole`);
    const cmds = parseTerm(S.term.join("\n"));
    const { got } = replay(PROGS[prog].P, cmds);
    cmds.forEach((c, i) => ok("home", JSON.stringify(c.out) === JSON.stringify(got[i]), `home ${S.id}, ${c.text}: shows ${JSON.stringify(c.out)}; the run printed ${JSON.stringify(got[i])}`));
  }
  const power = /<pre class="code" data-not-lecture data-save="SafeBook">([\s\S]*?)<\/pre>/.exec(pageOf("l18-power"))!;
  ok("home", ent(power[1]) === bookSave("SafeBook").join("\n"), "#l18-power shows the safe save, whole, as the Book on #l18-rename has it");

  const rect = classes("ColoredRectangle");
  for (const H of W.HASHES) {
    const src = rect.replace("return color.hashCode();", H.code);
    ok("hash", src !== rect || H.code === "return color.hashCode();", `${H.id}: one line changed`);
    const r = made(src, W.RECTS.map((x) => `System.out.println(new ColoredRectangle(${x.w}, ${x.h}, "${x.color}").hashCode());`).join("\n"));
    ok("hash", JSON.stringify(r.out.map(Number)) === JSON.stringify(H.codes), `${H.id}: codes ${JSON.stringify(H.codes)}, Java ${JSON.stringify(r.out)}`);
    // the contract, by brute force over small rectangles
    let keeps = true;
    const probe = made(src, `String[] cs = {"red", "blue", "green"};\nfor (int w = 0; w < 4; w++) for (int h = 0; h < 4; h++) for (String c : cs) for (String d : cs) {\n    ColoredRectangle x = new ColoredRectangle(w, h, c), y = new ColoredRectangle(w, h, d);\n    if (x.equals(y) && x.hashCode() != y.hashCode()) System.out.println("broken");\n}`);
    keeps = probe.ok && !probe.out.includes("broken");
    ok("hash", keeps === H.keeps, `${H.id}: keeps the contract ${H.keeps}; brute force ${keeps}`);
  }
  ok("hash", W.RECTS.length === 4 && W.RECTS[0].w === W.RECTS[1].w && W.RECTS[0].h === W.RECTS[1].h && W.RECTS[0].color !== W.RECTS[1].color, "the first two rectangles are equal, with different colors");
  console.log(`home and hash: ${(counts.home || 0) + (counts.hash || 0)} checks`);
}

/* ---------------------------------------------------------------- 5. word cards and answer keys */
{
  // a card: lines "expr → value" are printed and compared; other lines are statements run in order
  for (const [, key, body] of html.matchAll(/<pre class="code" data-not-lecture data-calls="(\w+)">([\s\S]*?)<\/pre>/g)) {
    const ls = lines(ent(body));
    const prog = ls.map((l) => { const m = /^(.*?)\s+→\s+(.*)$/.exec(l); return m ? `System.out.println(${m[1]});` : l; }).join("\n");
    const want = ls.flatMap((l) => { const m = /^(.*?)\s+→\s+(.*)$/.exec(l); return m ? [m[2]] : []; });
    const r = made("", prog);
    ok("cards", r.ok && JSON.stringify(r.out) === JSON.stringify(want), `card ${key}: shows ${JSON.stringify(want)}; Java ${JSON.stringify(r.out)} ${r.err}`);
  }

  // Lecture 18 quick checks
  const forget = PROGS.forget;
  { const { cwd } = replay(forget.P, forget.cmds); const out = forget.P.run(cwd, ["cy"]).out[0]; keyIs("cse331-w7-l18-qc-third", out === "[cy]" ? "cy" : out); }
  keyIs("cse331-w7-l18-qc-batch", "run");
  {
    const S = PROGS.saved; const { cwd } = replay(S.P, S.cmds, 2);
    const out = S.P.run(cwd, []).out;
    ok("keys", out[0] === "[ada, bob]", `java Main with no argument prints the book: ${out}`);
    // does a run with no argument reach save's open? save prints a mark first
    const marker = made(classes("FileBook").replace("try (FileOutputStream", 'System.out.println("saving");\n        try (FileOutputStream'), "Book book = new Book(Path.of(\"book.txt\"));\nif (args.length > 0) {\n    book.add(args[0]);\n}\nSystem.out.println(book.messages());", (d) => writeFileSync(join(d, "book.txt"), "ada\nbob\n"));
    keyIs("cse331-w7-l18-qc-noarg", yn(marker.out.includes("saving")));
  }
  {
    const step = W.PROGRAMS.saved.steps.find((s) => (s.state || []).some(([n, v]) => n === "book.txt" && v === "(empty)"));
    ok("keys", step !== undefined && PROGS.saved.P.display[W.lineList(step.line).at(-1)! - 1].includes("new FileOutputStream"), "the saved step-through shows book.txt empty right after the open (matched to the run above)");
    keyIs("cse331-w7-l18-qc-between", step ? "empty" : "?");
  }
  {
    const r = made(classes("FileBook2"), mainOf_("filetest").replace('"ada\\nbob\\n"', '""'));
    keyIs("cse331-w7-l18-qc-empty", r.ok && r.out[0] === "[]" && !r.stderr ? "empty" : JSON.stringify(r));
  }
  {
    const I = PROGS.inplace; const { cwd } = replay(I.P, [{ text: "", env: { CRASH: "opened" }, kind: "java", args: ["ada"], out: [] }]);
    keyIs("cse331-w7-l18-qc-allowed", "no");
    keyIs("cse331-w7-l18-qc-first", yn(existsSync(join(cwd, "book.txt"))));
    const moved = classes("CrashBook").replace('            Crash.at("opened");\n            out.write(text.getBytes());', '            out.write(text.getBytes());\n            Crash.at("opened");');
    ok("keys", moved !== classes("CrashBook"), "the crash point moves after the write");
    const d = fresh();
    const b = build({ Main: `${IMPORTS}public class Main {\n    public static void main(String[] args) throws Exception {\n        Book book = new Book(Path.of("book.txt"));\n        if (args.length > 0) {\n            book.add(args[0]);\n        }\n        System.out.println(book.messages());\n    }\n}\n${moved}\n${classes("Crash")}\n` });
    const run = (args: string[], env: Record<string, string> = {}) => lines(spawnSync("java", ["-cp", b.dir, "Main", ...args], { cwd: d, env: { ...process.env, ...env }, encoding: "utf8" }).stdout);
    run(["ada"]); run(["bob"]); run(["cy"], { CRASH: "opened" });
    const last = run([])[0];
    keyIs("cse331-w7-l18-qc-after", last === "[ada, bob, cy]" ? "new" : last === "[ada, bob]" ? "old" : last === "[]" ? "empty" : last);
  }
  {
    const M = PROGS.moved; const { cwd } = replay(M.P, M.cmds, 6);
    ok("keys", existsSync(join(cwd, "book.txt.tmp")), "after CRASH=written, book.txt.tmp is there");
    keyIs("cse331-w7-l18-qc-tmp", yn(M.P.run(cwd, []).out[0].includes("cy")));
    rmSync(join(cwd, "book.txt"));
    keyIs("cse331-w7-l18-qc-gap", M.P.run(cwd, []).out[0] === "[]" ? "empty" : "?");
  }
  keyIs("cse331-w7-l18-qc-halt", "no");
  {
    // the crash tests can't see the sync: with it deleted, the rename page's whole session prints the same
    const M = PROGS.moved;
    const noSync = classes("SafeBook").replace("            out.getFD().sync();\n", "");
    ok("keys", noSync !== classes("SafeBook"), "the sync line comes out");
    const d = fresh();
    const b = build({ Main: `${IMPORTS}public class Main {\n    public static void main(String[] args) throws Exception {\n        Book book = new Book(Path.of("book.txt"));\n        if (args.length > 0) {\n            book.add(args[0]);\n        }\n        System.out.println(book.messages());\n    }\n}\n${noSync}\n${classes("Crash")}\n` });
    const outs = M.cmds.map((c) => (c.kind === "cat" ? lines(readFileSync(join(d, c.args[0]), "utf8")) : lines(spawnSync("java", ["-cp", b.dir, "Main", ...c.args], { cwd: d, env: { ...process.env, ...c.env }, encoding: "utf8" }).stdout)));
    ok("keys", M.cmds.every((c, i) => JSON.stringify(c.out) === JSON.stringify(outs[i])), "without the sync, every run on #l18-rename comes out the same (#l18-power says so)");
    keyIs("cse331-w7-l18-qc-lazy", "lazyfs");
  }
  keyIs("cse331-w7-l18-qc-who", "reasoning");
  keyIs("cse331-w7-l18-qc-append", "half");

  // Lecture 18 practice: each runs in a fresh directory, in order
  const crashSrc = classes("Crash");
  const session = (cls: string, body: string) => {
    const b = build({ Main: `${IMPORTS}public class Main {\n    public static void main(String[] args) throws Exception {\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n    }\n}\n${cls}\n${crashSrc}\n` });
    ok("keys", b.ok, `a practice program compiles: ${b.err}`);
    const cwd = fresh();
    const run = (args: string[] = [], env: Record<string, string> = {}) => { const r = spawnSync("java", ["-cp", b.dir, "Main", ...args], { cwd, env: { ...process.env, ...env }, encoding: "utf8" }); return { out: lines(r.stdout), err: r.stderr }; };
    const read = (f: string) => (existsSync(join(cwd, f)) ? readFileSync(join(cwd, f), "utf8") : null);
    return { run, read, cwd };
  };
  {
    const v = session(classes("Visits"), mainOf("Visits"));
    v.run(); v.run();
    keyIs("cse331-w7-l18-p-visits.third", v.run().out[0]);
    writeFileSync(join(v.cwd, "count.txt"), "ten");
    const bad = v.run();
    ok("keys", /NumberFormatException/.test(bad.err), `count.txt holding ten throws: ${bad.err.split("\n")[0]}`);
    keyIs("cse331-w7-l18-p-visits.bad", yn(bad.out.length > 0));
    const again = v.run();
    keyIs("cse331-w7-l18-p-visits.again", yn(again.out.length > 0));
    const m = session(classes("MemVisits"), mainOf("MemVisits"));
    m.run(); m.run();
    keyIs("cse331-w7-l18-qc-memvisits", m.run().out[0]);
  }
  const theme = (t: string | null) => (t === null ? "none" : t === "" ? "empty" : t.replace("theme=", ""));
  {
    const s = session(classes("InPlaceSettings"), mainOf("InPlaceSettings"));
    s.run(["light"]);
    ok("keys", s.read("settings.txt") === "theme=light", "settings start as theme=light");
    s.run(["dark"], { CRASH: "opened" });
    keyIs("cse331-w7-l18-p-inplace.crash", theme(s.read("settings.txt")));
    s.run(["blue"]);
    keyIs("cse331-w7-l18-p-inplace.next", theme(s.read("settings.txt")));
  }
  {
    const s = session(classes("Bank"), mainOf("Bank"));
    const r = s.run([], { CRASH: "told" });
    keyIs("cse331-w7-l18-p-order.told", yn(r.out.includes("deposited 50")));
    keyIs("cse331-w7-l18-p-order.file", yn(s.read("balance.txt") !== null));
    // the other order: a crash between them can only cost a deposit never reported
    const swapped = classes("Bank").replace(/( +System\.out\.println\("deposited " \+ amount\);\n)( +Crash\.at\("told"\);\n)( +Files\.writeString\(file, "" \+ amount\);\n)/, "$3$2$1");
    ok("keys", swapped !== classes("Bank"), "the bank's lines swap");
    const t = session(swapped, mainOf("Bank"));
    const r2 = t.run([], { CRASH: "told" });
    const keeps = (printed: boolean, saved: boolean) => !printed || saved;
    ok("keys", keeps(r2.out.length > 0, t.read("balance.txt") !== null) && !keeps(r.out.length > 0, s.read("balance.txt") !== null), "save-then-print keeps the promise at the crash point; print-then-save breaks it");
    keyIs("cse331-w7-l18-p-order.order", "save");
  }
  {
    const s = session(classes("MovedSettings"), mainOf("MovedSettings"));
    s.run(["light"]);
    ok("keys", s.read("settings.txt") === "theme=light" && s.read("settings.txt.tmp") === null, "settings start as theme=light, no .tmp");
    s.run(["dark"], { CRASH: "written" });
    keyIs("cse331-w7-l18-p-moved.file", theme(s.read("settings.txt")));
    keyIs("cse331-w7-l18-p-moved.tmp", theme(s.read("settings.txt.tmp")));
    s.run(["blue"]);
    keyIs("cse331-w7-l18-p-moved.next", theme(s.read("settings.txt")));
  }
  {
    const withSync = classes("SyncSettings"), noSync = withSync.replace("            out.getFD().sync();\n", "");
    ok("keys", noSync !== withSync, "the sync line comes out");
    const after = (cls: string) => { const s = session(cls, mainOf("SyncSettings")); s.run(["light"]); s.run(["dark"], { CRASH: "written" }); return s.read("settings.txt"); };
    keyIs("cse331-w7-l18-p-sync.same", yn(after(withSync) !== after(noSync)));
    keyIs("cse331-w7-l18-p-sync.when", "power");
  }
  {
    const s = session(classes("Notes"), mainOf("Notes"));
    keyIs("cse331-w7-l18-p-notes.count", s.run().out[0]);
    const t = session(classes("Notes"), 'Path file = Path.of("notes.txt");\nSystem.out.println(Notes.all(file).size());');
    writeFileSync(join(t.cwd, "notes.txt"), s.read("notes.txt")!);
    keyIs("cse331-w7-l18-p-notes.fixed", t.run().out[0]);
  }

  // Section 6
  keyIs("cse331-w7-s6-qc-literal", yn(made("", mainOf("Literal")).out[0] === "true"));
  // which equals runs: Thing's prints a mark when it runs
  const marked = (src: string, cls: string) => src.replace(/(public boolean equals\(\w+ other\) \{\n)/, `$1        System.out.print("[${cls}]");\n`);
  {
    const r = made(marked(classes("Thing"), "Thing"), "Thing t = new Thing(17);\nObject o = t;\nSystem.out.println(o.equals(o));");
    keyIs("cse331-w7-s6-qc-oo", r.out[0] === "true" ? "object" : r.out[0]);
    const things = made(marked(classes("Thing"), "Thing"), PROGS.things.P.display.slice(classes("Thing").split("\n").length + 1).join("\n"));
    ok("keys", JSON.stringify(things.out) === JSON.stringify(["true", "[Thing]true", "false", "false", "[Thing]true"]), `Thing's equals runs for calls 2 and 5 only, as the table says: ${JSON.stringify(things.out)}`);
    const tbl = [...pageOf("s6-overload").matchAll(/<tr><td><code>([^<]+)<\/code><\/td><td>[^<]*<\/td><td>(\w+)'s[^<]*<\/td><td><code>(\w+)<\/code>/g)].map((m) => [ent(m[1]), m[2], m[3]]);
    ok("keys", JSON.stringify(tbl) === JSON.stringify([["t.equals(o)", "Object", "true"], ["t.equals(u)", "Thing", "true"], ["o.equals(u)", "Object", "false"], ["u.equals(o)", "Object", "false"], ["u.equals((Thing) o)", "Thing", "true"]]), `the five calls' table: ${JSON.stringify(tbl)}`);
    keyIs("cse331-w7-s6-qc-contains", yn(PROGS.contains.P.run(fresh()).out[0] === "true"));
  }
  {
    const rect = classes("ColoredRectangle");
    const keepsH = (code: string) => { const r = made(rect.replace("return color.hashCode();", code), "for (int w = 0; w < 5; w++) for (int h = 0; h < 5; h++) if (new ColoredRectangle(w, h, \"red\").hashCode() != new ColoredRectangle(w, h, \"blue\").hashCode()) System.out.println(\"broken\");"); return r.ok && !r.out.length; };
    keyIs("cse331-w7-s6-qc-height", yn(keepsH("return height;")));
    const area = made(rect.replace("return color.hashCode();", "return width * height;"), 'System.out.println(new ColoredRectangle(2, 3, "red").hashCode() == new ColoredRectangle(1, 6, "red").hashCode());');
    keyIs("cse331-w7-s6-qc-area", yn(area.out[0] === "true"));
  }
  {
    const coins = mainOf("Coins");
    const call = (e: string) => made(marked(classes("Coin"), "Coin"), `${coins}\nSystem.out.println(${e});`).out[0];
    const which = (s: string) => (s.startsWith("[Coin]") ? "coin" : "object"), val = (s: string) => s.replace("[Coin]", "");
    const ab = call("a.equals(b)"), aob = call("a.equals(ob)"), cast = call("a.equals((Coin) ob)");
    keyIs("cse331-w7-s6-p-coin.ab", which(ab)); keyIs("cse331-w7-s6-p-coin.abv", val(ab));
    keyIs("cse331-w7-s6-p-coin.aob", which(aob)); keyIs("cse331-w7-s6-p-coin.aobv", val(aob));
    keyIs("cse331-w7-s6-p-coin.cast", val(cast));
    const tag = (line: string) => made(classes("Coin2").replace("    // one line goes here", `    ${line}`), "").ok;
    keyIs("cse331-w7-s6-p-tag.override", yn(tag("@Override")));
    keyIs("cse331-w7-s6-p-tag.comment", yn(tag("// @Override")));
    ok("keys", classes("Coin2").replace("    // one line goes here\n", "") === classes("Coin"), "Tag it's Coin is the Coin above");
  }
  {
    const ticket = classes("Ticket");
    const T = (code: string) => ticket.replace("return 0;   // one line from below", code);
    const keepsT = (code: string) => { const r = made(T(code), 'String[] shows = {"Hamlet", "Macbeth"};\nString[] buyers = {"ada", "bob"};\nfor (String s : shows) for (int seat = 1; seat < 4; seat++) for (String x : buyers) for (String y : buyers) {\n    Ticket p = new Ticket(s, seat, x), q = new Ticket(s, seat, y);\n    if (p.equals(q) && p.hashCode() != q.hashCode()) System.out.println("broken");\n}'); ok("keys", r.ok, `Ticket with ${code} compiles: ${r.err}`); return r.ok && !r.out.length; };
    const label = (part: string) => ent(new RegExp(`data-id="cse331-w7-s6-p-ticket"[\\s\\S]*?data-part="${part}"[^>]*?data-label="<code>([^<]*)</code>"`).exec(html)![1]);
    for (const part of ["seat", "buyer", "sum", "all"]) keyIs(`cse331-w7-s6-p-ticket.${part}`, yn(keepsT(label(part))));
    const pair = (a: string, b: string) => `{ Ticket p = ${a}, q = ${b}; System.out.println(!p.equals(q) && p.hashCode() == q.hashCode()); }`;
    const opts = { show: pair('new Ticket("Hamlet", 5, "ada")', 'new Ticket("Macbeth", 5, "ada")'), buyer: pair('new Ticket("Hamlet", 5, "ada")', 'new Ticket("Hamlet", 5, "bob")'), seat: pair('new Ticket("Hamlet", 5, "ada")', 'new Ticket("Hamlet", 6, "ada")') };
    const r = made(T("return seat;"), Object.values(opts).join("\n"));
    keyIs("cse331-w7-s6-p-ticket.collide", Object.keys(opts).filter((_, i) => r.out[i] === "true").join("|"));
    keyIs("cse331-w7-s6-qc-nohash", yn(PROGS.spots.P.run(fresh()).out[0] === "true"));
  }
  {
    const w = made(classes("Word"), 'System.out.println(new Word("hi").equals("HI"));\nSystem.out.println("HI".equals(new Word("hi")));\nWord x = new Word("hi");\nSystem.out.println(x.equals(x));\nSystem.out.println(x.equals(null));');
    keyIs("cse331-w7-s6-p-word.ws", w.out[0]);
    keyIs("cse331-w7-s6-p-word.sw", w.out[1]);
    ok("keys", w.out[2] === "true" && w.out[3] === "false", "Word is reflexive and false on null");
    keyIs("cse331-w7-s6-p-word.which", w.out[0] !== w.out[1] ? "symmetric" : "?");
  }
  {
    const r = made("", `${mainOf("Arrs")}\nSystem.out.println(a == b);\nSystem.out.println(Arrays.equals(a, b));\na[0] = 9;\nSystem.out.println(b[0]);`);
    keyIs("cse331-w7-s6-p-arrays.same", yn(r.out[0] === "true"));
    keyIs("cse331-w7-s6-p-arrays.elems", yn(r.out[1] === "true"));
    keyIs("cse331-w7-s6-p-arrays.kind", r.out[1] === "true" && r.out[2] === "1" ? "obs" : "?");
  }
  console.log(`cards: ${counts.cards} checks; keys: ${counts.keys} checks`);
}
function mainOf_(run: string) { return ent(new RegExp(`data-run="${run}"[^>]*>([\\s\\S]*?)</pre>`).exec(html)![1]); }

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
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.add(`${t[1]}.${p[1]}`);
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
